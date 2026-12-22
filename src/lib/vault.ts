// Cofre: os dados só existem em disco cifrados com AES-256-GCM.
// Uma chave aleatória cifra os dados; essa chave é cifrada pela senha (Argon2id) e, se você
// quiser, também pela biometria (passkey com PRF). Sem uma das duas, não há como abrir.
import { argon2id } from 'hash-wasm'
import { get, set } from 'idb-keyval'

type Bytes = Uint8Array<ArrayBuffer>
interface Box { iv: string; ct: string }
export interface Envelope {
  app: 'controle-de-gastos'; v: 1
  kdf: { salt: string; m: number; t: number; p: number }
  pass: Box
  passkey?: { id: string; salt: string; box: Box }
  data: Box
}
const KEY = 'vault'
export const MIN_PASS = 12
const KDF = { m: 65536, t: 3, p: 1 }

const b64 = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s) }
const un64 = (s: string): Bytes => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n))
const aad = (label: string): Bytes => new TextEncoder().encode(`controle-de-gastos/v1/${label}`)

const aes = (raw: Bytes) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
async function seal(key: CryptoKey, plain: Bytes, label: string): Promise<Box> {
  const iv = random(12)
  return { iv: b64(iv), ct: b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(label) }, key, plain))) }
}
const open = async (key: CryptoKey, box: Box, label: string): Promise<Bytes> =>
  new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(box.iv), additionalData: aad(label) }, key, un64(box.ct)))

async function passKey(pass: string, k: Envelope['kdf']) {
  // Limites evitam que um backup adulterado trave o aparelho ou enfraqueça a chave.
  if (k.m < 19456 || k.m > 262144 || k.t < 2 || k.t > 10 || k.p !== 1) throw new Error('Backup inválido.')
  const raw = await argon2id({
    password: pass.normalize('NFKC'), salt: un64(k.salt), memorySize: k.m, iterations: k.t, parallelism: k.p, hashLength: 32, outputType: 'binary',
  })
  return aes(new Uint8Array(raw))
}

export class Vault<T> {
  private queue: Promise<unknown> = Promise.resolve()
  private constructor(private key: CryptoKey, public env: Envelope) {}

  static stored = () => get<Envelope>(KEY)

  static async create<T>(pass: string, data: T) {
    if (pass.length < MIN_PASS) throw new Error(`Use pelo menos ${MIN_PASS} caracteres.`)
    const raw = random(32)
    const kdf = { ...KDF, salt: b64(random(16)) }
    const key = await aes(raw)
    const env: Envelope = {
      app: 'controle-de-gastos', v: 1, kdf,
      pass: await seal(await passKey(pass, kdf), raw, 'pass'),
      data: await seal(key, new TextEncoder().encode(JSON.stringify(data)), 'data'),
    }
    raw.fill(0)
    const vault = new Vault<T>(key, env)
    await set(KEY, env)
    return vault
  }

  private static async rawKey(env: Envelope, pass: string) {
    const k = await passKey(pass, env.kdf)
    return open(k, env.pass, 'pass').catch(() => { throw new Error('Senha incorreta.') })
  }
  private static async load<T>(env: Envelope, raw: Bytes) {
    const key = await aes(raw)
    raw.fill(0)
    const data = JSON.parse(new TextDecoder().decode(await open(key, env.data, 'data'))) as T
    return { vault: new Vault<T>(key, env), data }
  }
  static unlock = async <T,>(env: Envelope, pass: string) => Vault.load<T>(env, await Vault.rawKey(env, pass))

  save(data: T) {
    const plain = new TextEncoder().encode(JSON.stringify(data))
    const run = this.queue.catch(() => {}).then(async () => {
      this.env = { ...this.env, data: await seal(this.key, plain, 'data') }
      await set(KEY, this.env)
    })
    this.queue = run
    return run
  }

  // --- Biometria -----------------------------------------------------------
  async enablePasskey(pass: string) {
    const raw = await Vault.rawKey(this.env, pass)
    const salt = random(32)
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: random(32), rp: { name: 'Controle de Gastos' },
        user: { id: random(16), name: 'Meu cofre', displayName: 'Meu cofre' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
        extensions: { prf: { eval: { first: salt } } },
      },
    }) as PublicKeyCredential | null
    if (!cred) throw new Error('Biometria cancelada.')
    const id = b64(new Uint8Array(cred.rawId))
    const box = await seal(await Vault.prfKey(id, b64(salt)), raw, 'passkey')
    raw.fill(0)
    await this.queue.catch(() => {})
    this.env = { ...this.env, passkey: { id, salt: b64(salt), box } }
    await set(KEY, this.env)
  }
  async disablePasskey() {
    await this.queue.catch(() => {})
    const { passkey: _, ...env } = this.env
    this.env = env
    await set(KEY, env)
  }
  private static async prfKey(id: string, salt: string) {
    const got = await navigator.credentials.get({
      publicKey: {
        challenge: random(32), userVerification: 'required', allowCredentials: [{ type: 'public-key', id: un64(id) }],
        extensions: { prf: { eval: { first: un64(salt) } } },
      },
    }) as PublicKeyCredential | null
    const out = got?.getClientExtensionResults().prf?.results?.first
    if (!out) throw new Error('Este aparelho não oferece biometria com criptografia. Continue usando a senha.')
    const hk = await crypto.subtle.importKey('raw', out as ArrayBuffer, 'HKDF', false, ['deriveKey'])
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: aad('prf') }, hk, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  }
  static async unlockPasskey<T>(env: Envelope) {
    if (!env.passkey) throw new Error('Biometria não configurada.')
    return Vault.load<T>(env, await open(await Vault.prfKey(env.passkey.id, env.passkey.salt), env.passkey.box, 'passkey'))
  }

  // --- Backup (continua cifrado) -------------------------------------------
  static async restore<T>(text: string, pass: string) {
    let env: Envelope
    try { env = JSON.parse(text) } catch { throw new Error('Arquivo de backup inválido.') }
    if (env?.app !== 'controle-de-gastos' || env.v !== 1 || !env.kdf || !env.pass || !env.data) throw new Error('Arquivo de backup inválido.')
    const opened = await Vault.unlock<T>(env, pass)
    await set(KEY, env)
    return opened
  }
}
