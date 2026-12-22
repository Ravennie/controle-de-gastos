// Login único: usuário e senha vêm das variáveis de ambiente. Sem configuração válida, ninguém entra.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

const COOKIE = '__Host-session'
const DAYS = 30
const same = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

const config = () => {
  const { APP_LOGIN = '', APP_PASSWORD = '', SESSION_SECRET = '' } = process.env
  return APP_LOGIN && APP_PASSWORD.length >= 12 && SESSION_SECRET.length >= 32 ? { APP_LOGIN, APP_PASSWORD, SESSION_SECRET } : null
}
export const configured = () => !!config()

/** Trocar login, senha ou segredo derruba todas as sessões abertas. */
const sign = (exp: string) => {
  const c = config()!
  return createHmac('sha256', c.SESSION_SECRET).update(JSON.stringify([exp, c.APP_LOGIN, c.APP_PASSWORD])).digest('base64url')
}

export function validLogin(user: unknown, password: unknown) {
  const c = config()
  if (!c || typeof user !== 'string' || typeof password !== 'string') return false
  const u = same(user.trim().toLowerCase(), c.APP_LOGIN.trim().toLowerCase()), p = same(password, c.APP_PASSWORD)
  return u && p
}
const cookie = (value: string, age: number) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`
export const newSession = (now = Date.now()) => {
  const exp = String(now + DAYS * 864e5)
  return cookie(`${exp}.${sign(exp)}`, DAYS * 86400)
}
export const endSession = () => cookie('', 0)

export function hasSession(req: Request, now = Date.now()) {
  if (!config()) return false
  const raw = (req.headers.get('cookie') ?? '').split(/;\s*/).find(c => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
  const [exp, mac, extra] = (raw ?? '').split('.')
  return !!exp && !!mac && extra === undefined && same(mac, sign(exp)) && Number(exp) > now
}
