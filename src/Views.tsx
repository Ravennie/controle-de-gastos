import { useState } from 'react'
import { Download, Fingerprint, Lock, LogOut } from 'lucide-react'
import { acceptAll, apply, inbox, suggest, type Data } from './lib/bank'
import { amountIn, brl, byCategory, monthName, occursIn, risingCategories, summarize } from './lib/finance'
import { Donut } from './Donut'
import { CategoryIcon, Money, Sheet, useTheme, type Theme } from './ui'

// ---------------------------------------------------------------- Reduzir
export function ReduceView({ data, today }: { data: Data; today: string }) {
  const now = today.slice(0, 7)
  const [cut, setCut] = useState<Set<string>>(new Set())
  const s = summarize(data.entries, now, now)
  const cuttable = data.entries.filter(e => e.kind === 'expense' && e.nature === 'fixed' && !e.essential && occursIn(e, now)).sort((a, b) => amountIn(b, now) - amountIn(a, now))
  const saved = cuttable.filter(e => cut.has(e.id)).reduce((t, e) => t + e.amount, 0)
  const cats = byCategory(data.entries, now), spent = cats.reduce((t, c) => t + c[1], 0)
  const rising = risingCategories(data.entries, now)
  const committed = s.income ? Math.round(((s.fixed + s.installment) / s.income) * 100) : 0
  const toggle = (id: string) => setCut(c => { const n = new Set(c); if (!n.delete(id)) n.add(id); return n })

  return <>
    <div className="split">
    <section className="panel lead">
      <p className="sub">{saved ? 'Você liberaria por ano' : 'Compromisso com fixas e parcelas'}</p>
      <p className="big">{saved ? brl(saved * 12) : s.income ? `${committed}%` : '—'}</p>
      <p className="sub">{saved ? `${brl(saved)} a mais de folga por mês` : s.income ? 'das entradas deste mês' : 'Cadastre suas entradas para calcular'}</p>
    </section>
      <section className="panel where spend"><h2>Para onde vai em {monthName(now, 'short')}</h2>
      {cats.length ? <Donut total={spent} slices={cats.map(([c, value], i) => ({ key: c, label: c, value, tone: i < 5 ? `c${i}` : 'estimate' }))}>
        {p => <><small>{p?.label ?? 'Saídas'}</small><strong><Money cents={p?.value ?? spent} /></strong></>}</Donut> : <p className="hint">Sem gastos neste mês.</p>}
    </section>
    </div>
    <div className="split">
    <section className="panel">
      <h2>E se eu cortasse?</h2>
      <p className="hint">Marque para simular. Nada é alterado no seu planejamento.</p>
      {cuttable.length ? <ul className="list">{cuttable.map(e => (
        <li key={e.id}><label className="row"><CategoryIcon name={e.category} /><span className="row-text"><strong>{e.name}</strong><small>{brl(e.amount * 12)} por ano</small></span><span className="value">{brl(e.amount)}</span>
          <input type="checkbox" className="switch" checked={cut.has(e.id)} onChange={() => toggle(e.id)} /></label></li>
      ))}</ul> : <p className="hint">Nenhum gasto fixo não essencial em {monthName(now)}.</p>}
      </section>
      {rising.length > 0 && <section className="panel"><h2>Acima do seu normal</h2>
        <ul className="list plain">{rising.map(c => <li key={c.category}><span className="row"><CategoryIcon name={c.category} /><span className="row-text"><strong>{c.category}</strong><small>Média recente: {brl(c.avg)}</small></span><span className="value late">+{brl(c.now - c.avg)}</span></span></li>)}</ul></section>}
    </div>
  </>
}

// ---------------------------------------------------------------- Ajustes
interface SettingsProps { data: Data; demo: boolean; syncing: boolean; hasPasskey: boolean; onSync: () => void; onLock: () => void; onLogout: () => void; onBackup: () => void; onPasskey: (pass: string) => Promise<void>; offPasskey: () => void }
const THEMES: [Theme, string][] = [['dark', 'Escuro'], ['light', 'Claro'], ['system', 'Sistema']]

export function SettingsView({ data, demo, syncing, hasPasskey, onSync, onLock, onLogout, onBackup, onPasskey, offPasskey }: SettingsProps) {
  const theme = useTheme()
  const [asking, setAsking] = useState(false)
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const total = data.accounts.filter(a => a.type === 'BANK').reduce((s, a) => s + a.balance, 0)
  return <>
    <section className="panel lead">
      <p className="sub">Saldo nas contas</p>
      <p className="big">{data.accounts.length ? brl(total) : '—'}</p>
      <p className="sub">{data.syncedAt ? `Atualizado em ${new Date(data.syncedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Nenhum banco conectado ainda'}</p>
    </section>
    <section className="panel">
      <h2>Bancos</h2>
      {data.accounts.length > 0 && <ul className="list plain">{data.accounts.map(a => <li key={a.id}><span className="row"><CategoryIcon name="Impostos e taxas" /><span className="row-text"><strong>{a.bank}</strong><small>{a.name}{a.type === 'CREDIT' && ' · cartão'}</small></span><span className="value">{brl(a.balance)}</span></span></li>)}</ul>}
      {!demo && <button className="primary" disabled={syncing} onClick={onSync}>{syncing ? 'Buscando…' : 'Buscar agora'}</button>}
      <h2>Aparência</h2>
      <div className="segments" role="group" aria-label="Aparência">{THEMES.map(([id, label]) => <button key={id} aria-pressed={theme === id} onClick={() => { window.tema?.set(id) }}>{label}</button>)}</div>
      <h2>Segurança</h2>
      {demo ? <p className="hint">Você está vendo dados de exemplo. Nada é salvo.</p> : <>
        <button className="setting" onClick={() => (hasPasskey ? offPasskey() : setAsking(true))}><Fingerprint size={20} /><span><strong>{hasPasskey ? 'Desativar biometria' : 'Ativar biometria'}</strong><small>Digital ou rosto, neste aparelho</small></span></button>
        <button className="setting" onClick={onBackup}><Download size={20} /><span><strong>Baixar backup cifrado</strong><small>Só abre com a sua senha. Guarde fora do celular</small></span></button>
      </>}
      <button className="setting" onClick={onLock}><Lock size={20} /><span><strong>{demo ? 'Sair do exemplo' : 'Bloquear agora'}</strong><small>{demo ? 'Voltar para a tela do cofre' : 'Também bloqueia sozinho após 5 min parado ou 1 min em segundo plano'}</small></span></button>
      {!demo && <button className="setting" onClick={onLogout}><LogOut size={20} /><span><strong>Sair do login</strong><small>Pede login e senha na próxima vez. Seu cofre continua neste aparelho</small></span></button>}
    </section>
    {asking && <Sheet title="Ativar biometria" onClose={() => { setAsking(false); setPass(''); setError('') }}>
      <form className="form" onSubmit={async e => {
        e.preventDefault(); setBusy(true); setError('')
        try { await onPasskey(pass); setAsking(false); setPass('') }
        catch (x) { setError(x instanceof DOMException ? 'O aparelho não concluiu a biometria. Tente de novo.' : (x as Error).message) }
        finally { setBusy(false) }
      }}>
        <label><span>Confirme a senha do cofre</span><input type="password" value={pass} onChange={e => setPass(e.target.value)} autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Aguardando…' : 'Continuar'}</button>
      </form>
    </Sheet>}
  </>
}

// ---------------------------------------------------------------- Revisão do banco
export function InboxSheet({ data, update, onClose }: { data: Data; update: (f: (d: Data) => Data) => void; onClose: () => void }) {
  const list = inbox(data)
  return (
    <Sheet title="Do banco para o plano" wide onClose={onClose}>
      {!list.length ? <div className="empty"><p>Tudo revisado.</p><button className="primary" onClick={onClose}>Voltar ao mês</button></div> : <>
        <button className="primary" onClick={() => update(acceptAll)}>Aceitar as {list.length} sugestões</button>
        <ul className="list plain">{list.slice(0, 60).map(tx => {
          const s = suggest(tx, data, `bank-${tx.id}`)
          const text = s.action === 'ignore' ? `Ignorar: ${s.reason}` : s.action === 'match' ? `Dar baixa em ${s.name}, ${monthName(s.month, 'short')}` : `Adicionar em ${monthName(s.month, 'short')} · ${s.entry.category}${s.entry.total ? ` · ${tx.n} de ${s.entry.total}` : ''}`
          return <li key={tx.id} className="inbox-item">
            <span className="row"><span className="row-text"><strong>{tx.description}</strong><small>{text}</small></span><span className={tx.amount > 0 ? 'value in' : 'value'}>{tx.amount > 0 ? '+' : '−'}{brl(Math.abs(tx.amount))}</span></span>
            <span className="inbox-actions"><button className="secondary" onClick={() => update(d => apply(d, tx, suggest(tx, d)))}>Aceitar</button>
              {s.action !== 'ignore' && <button className="secondary" onClick={() => update(d => apply(d, tx, { action: 'ignore', reason: '' }))}>Ignorar</button>}</span>
          </li>
        })}</ul>
        {list.length > 60 && <p className="hint">Mostrando as 60 mais recentes de {list.length}.</p>}
      </>}
    </Sheet>
  )
}
