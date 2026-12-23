import { createElement, useState, type FormEvent } from 'react'
import { ArrowRight, Fingerprint } from 'lucide-react'
import { MIN_PASS, Vault, type Envelope } from './lib/vault'
import { emptyData, type Data } from './lib/bank'
import { Logo, ThemeButton } from './ui'

type Opened = (vault: Vault<Data> | null, data: Data) => void

export function Lock({ env, onOpen, onDemo }: { env?: Envelope; onOpen: Opened; onDemo: () => void }) {
  const [pass, setPass] = useState('')
  const [again, setAgain] = useState('')
  const [file, setFile] = useState<string>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const creating = !env && !file

  const run = async (fn: () => Promise<{ vault: Vault<Data>; data: Data }>) => {
    setBusy(true); setError('')
    try { const r = await fn(); onOpen(r.vault, r.data) }
    catch (e) { setError(e instanceof DOMException ? 'Não foi possível usar a biometria. Tente a senha.' : (e as Error).message) }
    finally { setBusy(false) }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (creating && pass !== again) return setError('As senhas não são iguais.')
    void run(async () => {
      if (file) return Vault.restore<Data>(file, pass)
      if (env) return Vault.unlock<Data>(env, pass)
      const data = emptyData()
      return { vault: await Vault.create(pass, data), data }
    })
  }

  return (
    <main className="lock">
      {createElement('light-ring')}
      <ThemeButton />
      <div className="lock-body">
        <div className="brand"><Logo />Folgômetro</div>
        <h1>{env ? 'Seu dinheiro, mês a mês.' : 'Veja a folga antes do mês chegar.'}</h1>
        <p>{file ? 'Digite a senha usada quando este backup foi feito.' : env ? 'Abra seu cofre para continuar.' : `Crie uma senha com ${MIN_PASS} caracteres ou mais. Ela cifra tudo neste aparelho e não pode ser recuperada.`}</p>
        <form onSubmit={submit}>
          <input type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder="Senha do cofre" aria-label="Senha do cofre" autoComplete={creating ? 'new-password' : 'current-password'} minLength={creating ? MIN_PASS : 1} required />
          {creating && <input type="password" value={again} onChange={e => setAgain(e.target.value)} placeholder="Repita a senha" aria-label="Repita a senha" autoComplete="new-password" required />}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="cta" disabled={busy}>{busy ? 'Abrindo…' : file ? 'Restaurar backup' : env ? 'Abrir cofre' : 'Criar meu cofre'}<ArrowRight size={18} /></button>
        </form>
        {env?.passkey && <button className="ghost" disabled={busy} onClick={() => run(() => Vault.unlockPasskey<Data>(env))}><Fingerprint size={18} />Entrar com biometria</button>}
        {env ? <button className="ghost" onClick={onDemo}>Ver com dados de exemplo</button> : (
          <div className="lock-links">
            <label className="ghost">Restaurar backup<input type="file" className="hidden" onChange={async e => setFile(await e.target.files?.[0]?.text())} /></label>
            <button className="ghost" onClick={onDemo}>Ver com dados de exemplo</button>
          </div>
        )}
      </div>
    </main>
  )
}
