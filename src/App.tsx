import { useCallback, useEffect, useRef, useState } from 'react'
import { CreditCard, House, Scissors, Settings, Table2 } from 'lucide-react'
import { emptyData, mergeSync, type Data } from './lib/bank'
import { demoData } from './lib/demo'
import { isoDate, type Entry, type Month } from './lib/finance'
import { Vault, type Envelope } from './lib/vault'
import { EntryForm } from './EntryForm'
import { Lock } from './Lock'
import { HomeView } from './Home'
import type { Draft } from './QuickAdd'
import { InstallmentsView, SheetView } from './Plan'
import { InboxSheet, ReduceView, SettingsView } from './Views'
import { Credit } from './Credit'
import { Logo, ThemeButton } from './ui'

type Tab = 'month' | 'sheet' | 'plans' | 'reduce' | 'settings'
const TABS: [Tab, string, typeof Settings][] = [['month', 'Início', House], ['sheet', 'Planilha', Table2], ['plans', 'Parcelas', CreditCard], ['reduce', 'Reduzir', Scissors], ['settings', 'Ajustes', Settings]]
const IDLE = 5 * 60_000, HIDDEN = 60_000

export function App() {
  const [env, setEnv] = useState<Envelope | null>()
  const [data, setData] = useState<Data | null>(null)
  const [vault, setVault] = useState<Vault<Data> | null>(null)
  const [tab, setTab] = useState<Tab>('month')
  const [today, setToday] = useState(() => isoDate(new Date()))
  const [month, setMonth] = useState(today.slice(0, 7))
  const [form, setForm] = useState<{ entry?: Entry; month: Month; nature?: Entry['nature']; draft?: Draft } | null>(null)
  const [showInbox, setShowInbox] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [notice, setNotice] = useState('')
  const current = useRef<Data | null>(null)
  const session = useRef(0)

  useEffect(() => { Vault.stored().then(e => setEnv(e ?? null), () => setEnv(null)) }, [])

  const lock = useCallback(() => {
    session.current++
    current.current = null
    setData(null); setVault(null); setForm(null); setShowInbox(false); setNotice(''); setSyncing(false); setTab('month')
    // Lê de novo para que a tela de entrada use sempre a versão gravada mais recente.
    setEnv(undefined)
    setTimeout(() => Vault.stored().then(e => setEnv(e ?? null)), 150)
  }, [])

  // Bloqueio automático, e apenas uma aba aberta por vez para não haver gravações concorrentes.
  const isOpen = !!data
  useEffect(() => {
    if (!isOpen) return
    let last = Date.now(), hidden = 0
    const active = () => { last = Date.now() }
    const visibility = () => {
      if (document.hidden) hidden = Date.now()
      else { if (hidden && Date.now() - hidden > HIDDEN) lock(); setToday(isoDate(new Date())) }
    }
    const timer = setInterval(() => { if (Date.now() - last > IDLE || (document.hidden && hidden && Date.now() - hidden > HIDDEN)) lock() }, 10_000)
    const channel = new BroadcastChannel('vault')
    channel.postMessage('opened')
    channel.onmessage = lock
    addEventListener('pointerdown', active); addEventListener('keydown', active); document.addEventListener('visibilitychange', visibility)
    return () => { clearInterval(timer); channel.close(); removeEventListener('pointerdown', active); removeEventListener('keydown', active); document.removeEventListener('visibilitychange', visibility) }
  }, [isOpen, lock])

  const start = (v: Vault<Data> | null, d: Data) => {
    current.current = { ...emptyData(), ...d }
    setVault(v); setData(current.current)
    const t = isoDate(new Date()); setToday(t); setMonth(t.slice(0, 7))
    if (v) void navigator.storage?.persist?.()
  }
  const update = useCallback((f: (d: Data) => Data) => {
    if (!current.current) return
    const next = f(current.current)
    current.current = next
    setData(next)
    vault?.save(next).catch(() => setNotice('Não consegui salvar neste aparelho. Baixe um backup e verifique o espaço livre.'))
  }, [vault])

  const sync = async () => {
    if (!vault) return setNotice('No exemplo não há banco conectado.')
    const id = session.current
    setSyncing(true); setNotice('')
    try {
      const r = await fetch('/api/sync', { method: 'POST' })
      const body = await r.json().catch(() => ({ error: 'O servidor não respondeu como esperado.' }))
      if (id !== session.current) return
      if (r.status === 401) return location.assign('/login.html')
      if (!r.ok) throw new Error(body.error)
      update(d => mergeSync(d, body, new Date().toISOString()))
      setNotice(body.errors.length ? body.errors.join(' ') : 'Bancos atualizados.')
    } catch (e) {
      if (id === session.current) setNotice(e instanceof TypeError ? 'Sem conexão. Seus dados continuam disponíveis aqui.' : (e as Error).message)
    } finally { if (id === session.current) setSyncing(false) }
  }
  const go = (t: Tab) => { setTab(t); scrollTo(0, 0) }
  const logout = async () => {
    try { await fetch('/api/login', { method: 'DELETE' }); location.assign('/login.html') }
    catch { setNotice('Sem conexão. Tente sair quando estiver online.') }
  }
  const backup = () => {
    if (!vault) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(vault.env)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `backup-${today}.gastos` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  if (env === undefined && !data) return <main className="lock" aria-busy="true" />
  if (!data) return <Lock env={env ?? undefined} onOpen={start} onDemo={() => start(null, demoData())} />

  return (
    <div className="app">
      {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')}>Ok</button></div>}
      <main key={tab} className={tab}>
        {tab === 'month' && <HomeView {...{ data, month, today, syncing, setMonth, update }} onEdit={entry => setForm({ entry, month })} onAdd={draft => setForm({ month, draft })} onInstallments={() => go('plans')} onSheet={() => go('sheet')} onSync={sync} onInbox={() => setShowInbox(true)} />}
        {tab === 'sheet' && <SheetView data={data} today={today} openMonth={m => { setMonth(m); go('month') }} onEdit={(entry, m) => setForm({ entry, month: m })} />}
        {tab === 'plans' && <InstallmentsView data={data} today={today} onEdit={(entry, m) => setForm({ entry, month: m })} onAdd={() => setForm({ month: today.slice(0, 7), nature: 'installment' })} />}
        {tab === 'reduce' && <ReduceView data={data} today={today} />}
        {tab === 'settings' && <SettingsView data={data} demo={!vault} syncing={syncing} hasPasskey={!!vault?.env.passkey} onSync={sync} onLock={lock} onLogout={logout} onBackup={backup}
          onPasskey={async p => { await vault!.enablePasskey(p); setNotice('Biometria ativada.') }}
          offPasskey={() => void vault!.disablePasskey().then(() => setNotice('Biometria desativada.'))} />}
      </main>
      <Credit />
      <nav className="nav" aria-label="Principal">
        <Logo />
        {TABS.map(([id, label, Icon]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon size={20} /><span>{label}</span></button>)}
        <ThemeButton />
      </nav>
      {form && <EntryForm entry={form.entry} nature={form.nature} draft={form.draft} month={form.month} today={today} onClose={() => setForm(null)}
        onSave={e => { update(d => ({ ...d, entries: d.entries.some(x => x.id === e.id) ? d.entries.map(x => (x.id === e.id ? e : x)) : [...d.entries, e] })); setForm(null) }}
        onDelete={id => { update(d => ({ ...d, entries: d.entries.filter(x => x.id !== id) })); setForm(null) }} />}
      {showInbox && <InboxSheet data={data} update={update} onClose={() => setShowInbox(false)} />}
    </div>
  )
}
