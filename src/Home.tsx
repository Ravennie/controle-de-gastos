import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, Inbox, RefreshCw } from 'lucide-react'
import { inbox, type Data } from './lib/bank'
import { addMonths, amountIn, best, brl, dueDate, installments, monthDiff, monthName, occursIn, project, summarize, type Entry, type Month } from './lib/finance'
import { Donut } from './Donut'
import { QuickAdd, type Draft } from './QuickAdd'
import { Blocks, CategoryIcon, Money, Segments, ThemeButton } from './ui'

const dayLabel = (iso: string, today: string) =>
  iso === today ? 'Hoje' : new Date(`${iso}T12:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

interface Props { data: Data; month: Month; today: string; syncing: boolean; setMonth: (m: Month) => void; update: (f: (d: Data) => Data) => void; onEdit: (e: Entry) => void; onAdd: (d?: Draft) => void; onSync: () => void; onInbox: () => void; onInstallments: () => void; onSheet: () => void }
type Filter = 'all' | 'due' | 'expense' | 'income'

export function HomeView({ data, month, today, syncing, setMonth, update, onEdit, onAdd, onSync, onInbox, onInstallments, onSheet }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const s = summarize(data.entries, month, today.slice(0, 7))
  const pending = inbox(data).length
  const paid = data.entries.filter(e => e.kind === 'expense' && occursIn(e, month) && e.paid[month]).reduce((t, e) => t + amountIn(e, month), 0)
  const scale = Math.max(s.income, s.out, 1), width = (v: number) => ({ width: `${(v / scale) * 100}%` })
  const plans = installments(data.entries, month)
  const top = useMemo(() => best(project(data.entries, today.slice(0, 7))), [data.entries, today])
  const groups = useMemo(() => {
    const list = data.entries
      .filter(e => occursIn(e, month) && (filter === 'all' || (filter === 'due' ? e.kind === 'expense' && !e.paid[month] : e.kind === filter)))
      .map(e => ({ e, date: dueDate(month, e.day), late: e.kind === 'expense' && !e.paid[month] && dueDate(month, e.day) < today }))
      .sort((a, b) => a.date.localeCompare(b.date))
    const map = new Map<string, typeof list>()
    for (const x of list) {
      const key = x.late ? 'Vencidos' : dayLabel(x.date, today)
      map.set(key, [...(map.get(key) ?? []), x])
    }
    return [...map].sort((a, b) => Number(b[0] === 'Vencidos') - Number(a[0] === 'Vencidos'))
  }, [data.entries, month, filter, today])
  const toggle = (e: Entry) => update(d => ({
    ...d, entries: d.entries.map(x => {
      if (x.id !== e.id) return x
      const { [month]: was, ...rest } = x.paid
      return { ...x, paid: was ? rest : { ...rest, [month]: true } }
    }),
  }))

  return <div className="home">
    <header className="top">
      <div className="month-nav">
        <button className="round white" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior"><ChevronLeft size={20} /></button>
        <h1>{monthName(month)}</h1>
        <button className="round white" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês"><ChevronRight size={20} /></button>
      </div>
      <ThemeButton />
      {pending > 0
        ? <button className="bank" onClick={onInbox} aria-label={`Revisar ${pending} do banco`}><Inbox size={18} /><span>Revisar do banco</span><b>{pending}</b></button>
        : <button className="bank" onClick={onSync} disabled={syncing} aria-label={syncing ? 'Buscando…' : 'Buscar nos bancos'}><RefreshCw size={18} /><span>{syncing ? 'Buscando…' : 'Buscar nos bancos'}</span></button>}
    </header>

    <section className="panel free">
      <div>
        <h2>{s.free < 0 ? 'Vai faltar' : 'Folga do mês'}</h2>
        <p className={s.free < 0 ? 'big late' : 'big'}><Money cents={Math.abs(s.free)} /></p>
      </div>
      <div className="tiles">
        <div className="tile ice"><i><ArrowDownLeft size={20} /></i><h3>Entradas</h3><p><Money cents={s.income} /></p></div>
        <div className="tile coral"><i><ArrowUpRight size={20} /></i><h3>Saídas</h3><p><Money cents={s.out} /></p></div>
      </div>
      <div>
        <div className="flow" aria-hidden><i className="paid" style={width(paid)} /><i className="togo" style={width(s.out - paid)} />{s.free > 0 && <i className="left" style={width(s.free)} />}</div>
        <dl className="flow-key">
          <div><dt><i className="paid" />Já saiu</dt><dd>{brl(paid)}</dd></div>
          <div><dt><i className="togo" />Ainda vai sair</dt><dd>{brl(s.out - paid)}</dd></div>
          {s.free > 0 && <div><dt><i className="left" />Sobra</dt><dd>{brl(s.free)}</dd></div>}
        </dl>
      </div>
      {data.entries.length > 0 && top.free > 0 && <button className="shortcut" onClick={onSheet}><span><small>Mês com maior folga</small><strong>{monthName(top.month)}</strong></span><strong>{brl(top.free)}</strong><ChevronRight size={18} /></button>}
    </section>

    <div className="col">
      <QuickAdd key={month} month={month} today={today} onMore={onAdd} onSave={e => update(d => ({ ...d, entries: [...d.entries, e] }))} onUndo={id => update(d => ({ ...d, entries: d.entries.filter(x => x.id !== id) }))} />
      <section className="panel where">
        <h2>Para onde vai</h2>
        <Donut key={month} total={s.out} slices={[
          { key: 'fixed', label: 'Fixas', value: s.fixed }, { key: 'installment', label: 'Parcelas', value: s.installment },
          { key: 'variable', label: 'Variáveis', value: s.variable }, { key: 'estimate', label: 'Variáveis estimadas', value: s.estimate },
        ]}>{p => <><small>{p?.label ?? 'Saídas'}</small><strong><Money cents={p?.value ?? s.out} /></strong></>}</Donut>
        {s.estimate > 0 && <p className="hint">A estimativa vem da sua média recente de gastos variáveis.</p>}
      </section>
      {plans.length > 0 && <section className="panel">
        <h2>Parcelas<button className="round" onClick={onInstallments} aria-label="Ver todas as parcelas"><ArrowUpRight size={18} /></button></h2>
        <ul className="mini">{plans.slice(0, 3).map(p => <li key={p.entry.id}><span><strong>{p.entry.name}</strong><small>{p.n} de {p.total}</small></span><Blocks done={p.done} total={p.total} /></li>)}</ul>
      </section>}
    </div>

    <section className="panel ledger">
      <h2>Lançamentos</h2>
      <Segments label="Filtrar lançamentos" value={filter} onChange={setFilter} options={[['all', 'Tudo'], ['due', 'A pagar'], ['expense', 'Saídas'], ['income', 'Entradas']]} />
      <div className="entries">
      {groups.map(([label, list]) => (
        <section key={label}>
          <h3 className={label === 'Vencidos' ? 'group late' : 'group'}>{label}</h3>
          <ul className="list">{list.map(({ e }) => (
            <li key={e.id}>
              <button className="row" onClick={() => onEdit(e)}>
                <CategoryIcon name={e.category} />
                <span className="row-text"><strong>{e.name}</strong><small>{e.category}{e.nature === 'installment' && ` · ${monthDiff(e.start, month) + 1} de ${e.total}`}{label === 'Vencidos' && ` · dia ${e.day}`}</small></span>
                <span className={e.kind === 'income' ? 'value in' : 'value'}>{e.kind === 'income' ? '+' : '−'}{brl(amountIn(e, month))}</span>
              </button>
              <button className="tick" aria-pressed={!!e.paid[month]} onClick={() => toggle(e)} aria-label={`${e.name}: marcar como ${e.kind === 'income' ? 'recebido' : 'pago'}`}><Check size={15} strokeWidth={3} /></button>
            </li>
          ))}</ul>
        </section>
      ))}
      {!groups.length && <div className="empty"><p>{filter === 'due' ? 'Tudo pago por aqui.' : 'Nenhum lançamento neste mês.'}</p>{filter === 'all' && <button className="primary" onClick={() => onAdd()}>Adicionar o primeiro</button>}</div>}
      </div>
    </section>
  </div>
}
