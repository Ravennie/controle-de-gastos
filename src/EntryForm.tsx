import { useState, type FormEvent } from 'react'
import { addMonths, amountIn, brl, changeFrom, dueDate, lastInstallment, monthDiff, monthName, type Entry, type Kind, type Month, type Nature } from './lib/finance'
import { categorize } from './lib/bank'
import type { Draft } from './QuickAdd'
import { CATEGORIES, Segments, Sheet } from './ui'

interface Props { entry?: Entry; nature?: Nature; draft?: Draft; month: Month; today: string; onSave: (e: Entry) => void; onDelete: (id: string) => void; onClose: () => void }

/** Em lançamentos novos, estas categorias já entram como essenciais; dá para mudar ao editar. */
const ESSENTIAL = new Set(['Moradia', 'Contas da casa'])

export function EntryForm({ entry, nature: preset, draft, month, today, onSave, onDelete, onClose }: Props) {
  const [kind, setKind] = useState<Kind>(entry?.kind ?? draft?.kind ?? 'expense')
  const [nature, setNature] = useState<Nature>(entry?.nature ?? draft?.nature ?? preset ?? 'variable')
  const [name, setName] = useState(entry?.name ?? draft?.name ?? '')
  const [cents, setCents] = useState(entry ? amountIn(entry, month) : draft?.cents ?? 0)
  const [category, setCategory] = useState(entry?.category ?? categorize({ description: draft?.name ?? '', category: '', amount: draft?.kind === 'income' ? 1 : -1 }))
  const [auto, setAuto] = useState(!entry)
  const [date, setDate] = useState(entry ? dueDate(month, entry.day) : today.startsWith(month) ? today : `${month}-01`)
  const [day, setDay] = useState(String(entry?.day ?? Number(today.slice(8))))
  const [n, setN] = useState(String(entry?.nature === 'installment' ? monthDiff(entry.start, month) + 1 : 1))
  const [total, setTotal] = useState(String(entry?.total ?? 2))
  const [essential, setEssential] = useState(entry?.essential ?? false)
  const [scope, setScope] = useState<'on' | 'one'>('on')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const options = CATEGORIES[kind].includes(category) ? CATEGORIES[kind] : [category, ...CATEGORIES[kind]]
  const amountChanged = !!entry && nature === 'fixed' && entry.nature === 'fixed' && cents !== amountIn(entry, month)

  // A categoria acompanha o nome até ser escolhida à mão.
  const guess = (text: string, k: Kind) => categorize({ description: text, category: '', amount: k === 'income' ? 1 : -1 })
  const changeName = (text: string) => { setName(text); if (auto) setCategory(guess(text, kind)) }
  const changeKind = (k: Kind) => {
    setKind(k); setCategory(guess(name, k)); setAuto(true)
    if (k === 'income' && nature === 'installment') setNature('fixed')
  }
  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!cents) return setError('Informe um valor.')
    const N = Number(n), T = Number(total)
    if (nature === 'installment' && !(N >= 1 && T >= 2 && N <= T)) return setError('Confira o número da parcela e o total.')
    let e: Entry = entry
      ? { ...entry }
      : { id: crypto.randomUUID(), kind, nature, name, category, amount: cents, day: 1, start: month, overrides: {}, paid: {}, links: {} }
    const sameNature = !entry || entry.nature === nature
    e = { ...e, kind, nature, name: name.trim(), category, essential: kind === 'expense' && nature === 'fixed' && (entry ? essential : ESSENTIAL.has(category)) }
    if (nature === 'variable') {
      const start = date.slice(0, 7)
      const paid = entry?.paid[month] ? { [start]: true as const } : {}
      const links = entry?.links[month] ? { [start]: entry.links[month] } : {}
      e = { ...e, day: Number(date.slice(8)), start, amount: cents, overrides: {}, paid, links, total: undefined, end: undefined }
    } else if (nature === 'installment') {
      e = { ...e, day: Number(day), start: addMonths(month, 1 - N), total: T, amount: cents, overrides: cents === entry?.amount ? e.overrides : {}, end: undefined }
    } else {
      e = { ...e, day: Number(day), total: undefined }
      if (!sameNature) e = { ...e, start: month, amount: cents, overrides: {} }
      else if (amountChanged) e = scope === 'one' ? { ...e, overrides: { ...e.overrides, [month]: cents } } : changeFrom(e, month, cents)
    }
    onSave(e)
  }
  const endHere = () => { if (entry) { if (entry.start >= month) onDelete(entry.id); else onSave({ ...entry, end: addMonths(month, -1) }) } }

  const categoryField = <label><span>Categoria</span><select value={category} onChange={e => { setCategory(e.target.value); setAuto(false) }}>{options.map(c => <option key={c}>{c}</option>)}</select></label>

  return (
    <Sheet title={entry ? 'Editar' : 'Adicionar'} onClose={onClose}>
      <form className="form quick" onSubmit={submit}>
        <Segments label="Tipo" value={kind} onChange={changeKind} options={[['expense', 'Saída'], ['income', 'Entrada']]} />
        <label className="amount-field"><span className="hidden">Valor</span>
          <input data-autofocus={entry ? undefined : ''} inputMode="numeric" value={brl(cents)} onChange={e => setCents(Number(e.target.value.replace(/\D/g, '').slice(0, 11)))} />
          {nature === 'installment' && <small>cada parcela</small>}
        </label>
        <input aria-label="Nome" value={name} onChange={e => changeName(e.target.value)} required maxLength={60} placeholder={kind === 'income' ? 'De onde vem? Ex.: Salário' : 'Com o quê? Ex.: Aluguel'} />
        <Segments label="Recorrência" value={nature} onChange={setNature}
          options={[['variable', 'Só uma vez'], ['fixed', 'Todo mês'], ...(kind === 'expense' ? [['installment', 'Parcelado'] as [Nature, string]] : [])]} />
        <div className="row-fields">
          {nature === 'variable'
            ? <label><span>Quando</span><input type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>
            : <label><span>{kind === 'income' ? 'Cai no dia' : 'Vence no dia'}</span><input type="number" inputMode="numeric" min={1} max={31} value={day} onChange={e => setDay(e.target.value)} required /></label>}
          {nature === 'installment' && <>
            <label><span>Parcela</span><input type="number" inputMode="numeric" min={1} value={n} onChange={e => setN(e.target.value)} required /></label>
            <label><span>De quantas</span><input type="number" inputMode="numeric" min={2} max={480} value={total} onChange={e => setTotal(e.target.value)} required /></label>
          </>}
          {nature !== 'installment' && categoryField}
        </div>
        {nature === 'installment' && categoryField}
        {nature === 'installment' && Number(total) >= Number(n) && Number(n) >= 1 && (
          <p className="hint">Termina em {monthName(lastInstallment({ start: addMonths(month, 1 - Number(n)), total: Number(total) } as Entry))}.</p>
        )}
        {entry && nature === 'fixed' && kind === 'expense' && <label className="check"><input type="checkbox" checked={essential} onChange={e => setEssential(e.target.checked)} /><span>É essencial (não sugerir corte)</span></label>}
        {amountChanged && <Segments label="Aplicar o novo valor" value={scope} onChange={setScope} options={[['on', 'Deste mês em diante'], ['one', 'Só este mês']]} />}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">Salvar</button>
        {entry && !confirm && <button type="button" className="danger" onClick={() => setConfirm(true)}>Excluir</button>}
        {entry && confirm && <div className="confirm">
          {entry.nature === 'fixed' && entry.start < month && <button type="button" className="danger" onClick={endHere}>Encerrar a partir de {monthName(month, 'short')}</button>}
          <button type="button" className="danger" onClick={() => onDelete(entry.id)}>Excluir de todos os meses</button>
          <button type="button" className="secondary" onClick={() => setConfirm(false)}>Manter</button>
        </div>}
      </form>
    </Sheet>
  )
}
