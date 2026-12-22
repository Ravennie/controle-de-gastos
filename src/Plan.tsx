import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Data } from './lib/bank'
import { addMonths, amountIn, best, brl, installments, monthDiff, monthName, occursIn, project, summarize, type Entry, type Month, type Summary } from './lib/finance'
import { Blocks, CategoryIcon, Money, useDesktop } from './ui'

const whole = (c: number) => Math.round(c / 100).toLocaleString('pt-BR')

// ---------------------------------------------------------------- Planilha
type Group = 'income' | 'fixed' | 'installment' | 'variable'
interface SheetProps { data: Data; today: string; openMonth: (m: Month) => void; onEdit: (e: Entry, m: Month) => void }
export function SheetView({ data, today, openMonth, onEdit }: SheetProps) {
  const now = today.slice(0, 7), desktop = useDesktop()
  const [from, setFrom] = useState(now)
  const [open, setOpen] = useState<Group[]>([])
  const months = Array.from({ length: 12 }, (_, i) => addMonths(from, i))
  const list = useMemo(() => project(data.entries, now), [data.entries, now])
  const top = best(list), low = list.reduce((a, b) => (b.free < a.free ? b : a))
  if (!data.entries.length) return <section className="panel"><div className="empty"><p>Cadastre suas entradas, contas e parcelas no Início. Elas aparecem aqui mês a mês.</p></div></section>

  const sums = months.map(m => summarize(data.entries, m, now))
  const inRange = (f: (e: Entry) => boolean) => data.entries.filter(e => f(e) && months.some(m => occursIn(e, m)))
  const variable = (kind: Entry['kind']) => {
    const map = new Map<string, Entry[]>()
    for (const e of inRange(x => x.kind === kind && x.nature === 'variable')) map.set(e.category, [...(map.get(e.category) ?? []), e])
    return [...map]
  }
  // Valor igual ao do mês anterior fica apagado: o olho vai direto para o que muda.
  const tone = (values: number[], i: number) => [months[i] === now && 'now', i > 0 && values[i] === values[i - 1] && 'same'].filter(Boolean).join(' ')
  const entryRow = (e: Entry) => {
    const values = months.map(m => (occursIn(e, m) ? amountIn(e, m) : 0))
    return (
      <tr key={e.id}><th scope="row">{e.name}</th>{months.map((m, i) => (
        <td key={m} className={tone(values, i)}>{occursIn(e, m) ? <button onClick={() => onEdit(e, m)} className={e.paid[m] ? 'done' : ''} aria-label={`${e.name}, ${monthName(m)}: ${brl(values[i])}. Editar`}>{whole(values[i])}{e.nature === 'installment' && <small>{monthDiff(e.start, m) + 1}/{e.total}</small>}</button> : <span className="nil">–</span>}</td>
      ))}</tr>
    )
  }
  const variableRow = ([category, es]: [string, Entry[]]) => {
    const values = months.map(m => es.filter(e => occursIn(e, m)).reduce((t, e) => t + amountIn(e, m), 0))
    return (
      <tr key={category}><th scope="row">{category}</th>{months.map((m, i) => (
        <td key={m} className={tone(values, i)}>{values[i] ? <button onClick={() => openMonth(m)} aria-label={`${category}, ${monthName(m)}: ${brl(values[i])}. Abrir o mês`}>{whole(values[i])}</button> : <span className="nil">–</span>}</td>
      ))}</tr>
    )
  }
  const estimates = sums.map(s => s.estimate), varOut = variable('expense')
  const groups = [
    { key: 'income' as Group, label: 'Entradas', values: sums.map(s => s.income), rows: () => [...inRange(e => e.kind === 'income' && e.nature === 'fixed').map(entryRow), ...variable('income').map(variableRow)] },
    { key: 'fixed' as Group, label: 'Fixas', values: sums.map(s => s.fixed), rows: () => inRange(e => e.kind === 'expense' && e.nature === 'fixed').map(entryRow) },
    { key: 'installment' as Group, label: 'Parcelas', values: sums.map(s => s.installment), rows: () => inRange(e => e.nature === 'installment').map(entryRow) },
    { key: 'variable' as Group, label: 'Variáveis', values: sums.map(s => s.variable + s.estimate), rows: () => [...varOut.map(variableRow),
      ...(estimates.some(v => v > 0) ? [<tr key="estimate"><th scope="row">Estimativa</th>{estimates.map((v, i) => <td key={months[i]} className={tone(estimates, i)}><span className="cell">{v ? whole(v) : '–'}</span></td>)}</tr>] : [])] },
  ].filter(g => g.values.some(v => v > 0))
  const all = open.length >= groups.length
  const toggle = (k: Group) => setOpen(o => (o.includes(k) ? o.filter(x => x !== k) : [...o, k]))

  const max = Math.max(1, ...sums.map(s => s.free)), min = Math.min(0, ...sums.map(s => s.free))
  const pct = (v: number) => `${(v / (max - min)) * 100}%`
  const mark = (s: Summary) => (s.month === top.month ? 'best' : s.month === low.month && low.free < top.free ? 'tight' : '')

  return <>
    <dl className="panel stats">
      <div><dt><i className="best" />{top.free > 0 ? 'Maior folga' : 'Menos apertado'}</dt><dd><span>{monthName(top.month)}</span><strong>{brl(top.free)}</strong></dd></div>
      <div><dt><i className="tight" />Mês mais apertado</dt><dd><span>{monthName(low.month)}</span><strong>{brl(low.free)}</strong></dd></div>
      <div><dt>Folga somada</dt><dd><span>Próximos 12 meses</span><strong>{brl(list.reduce((t, s) => t + s.free, 0))}</strong></dd></div>
    </dl>
    {!desktop && <Forecast list={list} mark={mark} top={top} openMonth={openMonth} />}
    <section className="panel wide">
      <h2>Mês a mês<span className="range">
        <button className="text-button" onClick={() => setOpen(all ? [] : groups.map(g => g.key))}>{all ? 'Fechar tudo' : 'Abrir tudo'}</button>
        <button className="round" onClick={() => setFrom(addMonths(from, -6))} aria-label="6 meses antes"><ChevronLeft size={18} /></button>
        <span className="span">{monthName(months[0], 'short')} a {monthName(months[11], 'short')}</span>
        <button className="round" onClick={() => setFrom(addMonths(from, 6))} aria-label="6 meses depois"><ChevronRight size={18} /></button>
      </span></h2>
      <div className="grid-scroll" tabIndex={0} role="region" aria-label="Planilha de 12 meses">
        <table className="grid">
          <thead><tr><th scope="col">Folga</th>{sums.map(s => (
            <th scope="col" key={s.month} className={s.month === now ? 'now' : ''}>
              <button className={mark(s)} onClick={() => openMonth(s.month)} aria-label={`Abrir ${monthName(s.month)}. Folga: ${brl(s.free)}`}>
                {desktop && <span className="col-bar"><i className={s.free < 0 ? 'neg' : ''} style={{ height: pct(Math.abs(s.free)), bottom: pct(s.free < 0 ? s.free - min : -min) }} /></span>}
                <small>{monthName(s.month, 'short')}</small><strong className={s.free < 0 ? 'late' : ''}>{whole(s.free)}</strong>
              </button>
            </th>
          ))}</tr></thead>
          {groups.map(g => (
            <tbody key={g.key}>
              <tr className="g-head"><th scope="row"><button aria-expanded={open.includes(g.key)} onClick={() => toggle(g.key)}><i className={g.key} />{g.label}<ChevronRight size={16} /></button></th>
                {g.values.map((v, i) => <td key={months[i]} className={tone(g.values, i)}><span className="cell">{v ? whole(v) : '–'}</span></td>)}</tr>
              {open.includes(g.key) && g.rows()}
            </tbody>
          ))}
        </table>
      </div>
      <p className="hint">Em reais, sem centavos. Valor apagado: igual ao mês anterior.{open.length > 0 && ' Toque em um valor para ver ou editar. ✓ já foi pago ou recebido.'}</p>
    </section>
  </>
}

/** No celular a tabela rola de lado, então o ano inteiro aparece antes, em um gráfico só. */
function Forecast({ list, top, mark, openMonth }: { list: Summary[]; top: Summary; mark: (s: Summary) => string; openMonth: (m: Month) => void }) {
  const [picked, setPicked] = useState<Month>(top.month)
  const sel = list.find(s => s.month === picked) ?? top
  const max = Math.max(1, ...list.map(s => s.free)), min = Math.min(0, ...list.map(s => s.free))
  const step = 29, w = 18, W = step * 12
  const H = 130, y = (v: number) => ((max - v) / (max - min)) * H
  return (
    <section className="panel">
      <h2>Folga por mês</h2>
      <svg className="chart" viewBox={`0 0 ${W} ${H + 40}`} role="group" aria-label="Folga prevista nos próximos 12 meses">
        <line x1="0" x2={W} y1={y(0) + 8} y2={y(0) + 8} className="axis" />
        {list.map((s, i) => {
          const x = i * step + (step - w) / 2, h = Math.max(2, Math.abs(y(s.free) - y(0))), up = s.free >= 0
          const r = Math.min(4, h), t = 8 + (up ? y(s.free) : y(0)), b = t + h
          const d = up ? `M${x},${b}V${t + r}q0,-${r} ${r},-${r}h${w - 2 * r}q${r},0 ${r},${r}V${b}Z` : `M${x},${t}V${b - r}q0,${r} ${r},${r}h${w - 2 * r}q${r},0 ${r},-${r}V${t}Z`
          return (
            <g key={s.month} className="bar" role="button" tabIndex={0} aria-pressed={s.month === sel.month} aria-label={`${monthName(s.month)}: ${brl(s.free)}`}
              onClick={() => setPicked(s.month)} onMouseEnter={() => setPicked(s.month)} onFocus={() => setPicked(s.month)}>
              <rect x={i * step} y="0" width={step} height={H + 40} fill="transparent" />
              <path d={d} className={!up ? 'neg' : mark(s)} />
              <text x={x + w / 2} y={H + 32}>{monthName(s.month, 'short').slice(0, 3)}</text>
            </g>
          )
        })}
      </svg>
      <button className="picked" onClick={() => openMonth(sel.month)}><span>{monthName(sel.month)}</span><strong>{brl(sel.free)}</strong><ChevronRight size={18} /></button>
    </section>
  )
}

// ---------------------------------------------------------------- Parcelas
export function InstallmentsView({ data, today, onEdit, onAdd }: { data: Data; today: string; onEdit: (e: Entry, m: Month) => void; onAdd: () => void }) {
  const now = today.slice(0, 7)
  const plans = installments(data.entries, now)
  const load = project(data.entries, now).map(s => ({ month: s.month, value: s.installment }))
  const [picked, setPicked] = useState(now)
  const sel = load.find(l => l.month === picked) ?? load[0]
  const max = Math.max(1, ...load.map(l => l.value))
  if (!plans.length) return <section className="panel"><div className="empty"><p>Nenhuma parcela em aberto.</p><button className="primary" onClick={onAdd}>Adicionar um parcelamento</button></div></section>
  const last = plans.reduce((m, p) => (p.last > m ? p.last : m), now)
  return <>
    <section className="panel lead">
      <h2>Falta pagar em parcelas</h2>
      <p className="big"><Money cents={plans.reduce((t, p) => t + p.left, 0)} /></p>
      <p className="sub">Livre de parcelas em {monthName(addMonths(last, 1))}</p>
      <div className="load" role="group" aria-label="Total de parcelas por mês">{load.map(l => (
        <button key={l.month} aria-pressed={l.month === sel.month} aria-label={`${monthName(l.month)}: ${brl(l.value)}`} onClick={() => setPicked(l.month)} onMouseEnter={() => setPicked(l.month)}>
          <span><i style={{ height: `${(l.value / max) * 100}%` }} /></span><small>{monthName(l.month, 'short').slice(0, 3)}</small>
        </button>
      ))}</div>
      <p className="load-value" aria-live="polite"><span>{monthName(sel.month)}</span><strong>{brl(sel.value)}</strong></p>
    </section>
    <div className="plan-list">{plans.map(p => (
      <button key={p.entry.id} className="panel plan" onClick={() => onEdit(p.entry, p.month)}>
        <span className="plan-head"><CategoryIcon name={p.entry.category} /><span className="row-text"><strong>{p.entry.name}</strong><small>{brl(amountIn(p.entry, p.month))} por mês, dia {p.entry.day}</small></span>
          <span className="count"><strong>{p.done}</strong>/{p.total}</span></span>
        <Blocks done={p.done} total={p.total} />
        <span className="plan-foot"><span>Faltam <strong>{brl(p.left)}</strong></span><span>Termina em <strong>{monthName(p.last, 'short')}</strong></span></span>
      </button>
    ))}</div>
  </>
}
