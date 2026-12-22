import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { categorize } from './lib/bank'
import { brl, monthName, type Entry, type Kind, type Month, type Nature } from './lib/finance'

export interface Draft { kind: Kind; nature: Nature; name: string; cents: number }

/** Lançar um gasto direto na página: valor, nome e pronto. O resto abre o pop-up já preenchido. */
export function QuickAdd({ month, today, onSave, onUndo, onMore }: { month: Month; today: string; onSave: (e: Entry) => void; onUndo: (id: string) => void; onMore: (d: Draft) => void }) {
  const [cents, setCents] = useState(0)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<Entry>()
  const date = today.startsWith(month) ? today : `${month}-01`
  const category = categorize({ description: name, category: '', amount: -1 })
  const clear = () => { setCents(0); setName('') }
  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!cents) return setError('Informe o valor.')
    // Gasto de hoje ou de antes já saiu do bolso; o de um mês futuro fica a pagar.
    const e: Entry = { id: crypto.randomUUID(), kind: 'expense', nature: 'variable', name: name.trim(), category, amount: cents, day: Number(date.slice(8)), start: month, overrides: {}, paid: date <= today ? { [month]: true } : {}, links: {}, essential: false }
    onSave(e); setSaved(e); setError(''); clear()
  }
  const more = (kind: Kind, nature: Nature) => { onMore({ kind, nature, name: name.trim(), cents }); setSaved(undefined); setError(''); clear() }
  return (
    <section className="panel quick-add">
      <h2>{today.startsWith(month) ? 'Quanto você gastou?' : `Novo gasto em ${monthName(month)}`}</h2>
      <form onSubmit={submit}>
        <input className="amount" aria-label="Valor do gasto" inputMode="numeric" value={brl(cents)} onChange={e => { setCents(Number(e.target.value.replace(/\D/g, '').slice(0, 11))); setError(''); setSaved(undefined) }} />
        <input className="what" aria-label="Com o quê?" value={name} onChange={e => { setName(e.target.value); setSaved(undefined) }} required maxLength={60} placeholder="Com o quê?" autoComplete="off" />
        <button className="add"><Plus size={18} />Adicionar</button>
      </form>
      <p role="status"><span>{error || (saved ? `${saved.name}, ${brl(saved.amount)}, entrou em ${saved.category}.` : name.trim() ? `Vai entrar em ${category}.` : 'A categoria é preenchida pelo nome.')}</span>
        {saved && !error && <button onClick={() => { onUndo(saved.id); setSaved(undefined) }}>Desfazer</button>}</p>
      <div className="chips">
        <button onClick={() => more('income', 'variable')}>Nova entrada</button>
        <button onClick={() => more('expense', 'fixed')}>Conta fixa</button>
        <button onClick={() => more('expense', 'installment')}>Parcelamento</button>
        <button onClick={() => more('expense', 'variable')}>Outra data</button>
      </div>
    </section>
  )
}
