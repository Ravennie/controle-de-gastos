// Transforma transações do banco em sugestões para o planejamento, sem contar nada em dobro.
import { addMonths, amountIn, dueDate, occursIn, type Entry, type Month } from './finance'

export interface Account {
  id: string; bank: string; name: string; type: 'BANK' | 'CREDIT'; balance: number
  closeDate?: string; dueDate?: string
}
export interface Bill { id: string; accountId: string; dueDate: string }
export interface BankTx {
  id: string; accountId: string; date: string; description: string; category: string
  /** Centavos; negativo é saída. */
  amount: number
  pending: boolean
  billId?: string; n?: number; total?: number; purchaseDate?: string
}
export interface SyncPayload {
  accounts: Account[]; bills: Bill[]; txs: BankTx[]
  /** Contas lidas por completo e desde quando. */
  complete: string[]; since: string; errors: string[]
}
export interface Data {
  entries: Entry[]; accounts: Account[]; bills: Bill[]; txs: BankTx[]
  handled: Record<string, 'linked' | 'ignored'>
  syncedAt?: string
}
export const emptyData = (): Data => ({ entries: [], accounts: [], bills: [], txs: [], handled: {} })

export type Suggestion =
  | { action: 'match'; entryId: string; name: string; month: Month }
  | { action: 'add'; entry: Entry; month: Month }
  | { action: 'ignore'; reason: string }

const RULES: [RegExp, string][] = [
  [/mercado|supermerc|grocer|padaria|hortifruti|a[çc]ougue/i, 'Mercado'],
  [/ifood|restaurant|lanch|food|eating|delivery|caf[eé]|pizz/i, 'Alimentação'],
  [/uber|\b99\b|taxi|transport|posto|combust|gas station|automotive|parking|estacion|pedágio/i, 'Transporte'],
  [/netflix|spotify|disney|hbo|prime video|streaming|assinatura|digital services|icloud|google one/i, 'Assinaturas'],
  [/academia|smart ?fit|farm[aá]c|drog|pharmac|health|hospital|cl[ií]nic|m[eé]dic|dent/i, 'Saúde'],
  [/aluguel|condom|rent\b|housing|imobili/i, 'Moradia'],
  [/energia|enel|cpfl|sabesp|[aá]gua|electric|water|utilities|internet|telecom|vivo|claro|\btim\b/i, 'Contas da casa'],
  [/escola|curso|faculdade|education|livraria/i, 'Educação'],
  [/cinema|show|ingresso|leisure|entertainment|travel|hotel|airline|viag/i, 'Lazer'],
  [/tax|imposto|iptu|ipva|tarifa|\biof\b|juros|interest|fee/i, 'Impostos e taxas'],
  [/shopping|loja|clothing|electronics|amazon|mercado livre|shopee|magalu/i, 'Compras'],
]
export const categorize = (tx: Pick<BankTx, 'description' | 'category' | 'amount'>) => {
  if (tx.amount > 0) return /sal[aá]r|salary|payroll|folha/i.test(tx.description + tx.category) ? 'Salário' : 'Outras entradas'
  // "Mercado Livre/Pago" não é supermercado.
  if (/mercado ?(livre|pago)/i.test(tx.description)) return 'Compras'
  return RULES.find(([r]) => r.test(tx.description))?.[1] ?? RULES.find(([r]) => r.test(tx.category))?.[1] ?? 'Outros'
}

/** Mês e dia em que o dinheiro sai: no cartão vale o vencimento da fatura, não a data da compra. */
export function competence(tx: BankTx, data: Pick<Data, 'accounts' | 'bills'>): { month: Month; day: number } {
  const own = { month: tx.date.slice(0, 7), day: Number(tx.date.slice(8, 10)) }
  const acc = data.accounts.find(a => a.id === tx.accountId)
  if (acc?.type !== 'CREDIT') return own
  const bill = data.bills.find(b => b.id === tx.billId)
  if (bill) return { month: bill.dueDate.slice(0, 7), day: Number(bill.dueDate.slice(8, 10)) }
  // Alguns bancos repetem a data da compra em todas as parcelas.
  const sameDate = (tx.n ?? 1) > 1 && tx.purchaseDate?.slice(0, 7) === own.month
  const month = sameDate ? addMonths(own.month, tx.n! - 1) : own.month
  if (!acc.dueDate) return { month, day: own.day }
  const due = Number(acc.dueDate.slice(8, 10))
  const close = acc.closeDate ? Number(acc.closeDate.slice(8, 10)) : ((due + 22) % 30) + 1
  const closing = own.day < close ? month : addMonths(month, 1)
  return { month: due > close ? closing : addMonths(closing, 1), day: due }
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b\d{1,2}\s*\/\s*\d{1,2}\b|parcela|parc\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
const similar = (a: string, b: string) => {
  const y = new Set(norm(b).split(' '))
  return norm(a).split(' ').some(w => w.length > 3 && y.has(w))
}
const dayOf = (iso: string) => Date.parse(iso) / 864e5
const isCredit = (tx: BankTx, d: Data) => d.accounts.find(a => a.id === tx.accountId)?.type === 'CREDIT'
/** Compra no cartão só está paga quando entra em uma fatura já vencida. */
const settled = (tx: BankTx, d: Data) => {
  if (!isCredit(tx, d)) return !tx.pending
  const bill = d.bills.find(b => b.id === tx.billId)
  return !!bill && bill.dueDate <= (d.syncedAt ?? '').slice(0, 10)
}

export function suggest(tx: BankTx, data: Data, id: string = crypto.randomUUID()): Suggestion {
  const text = `${tx.description} ${tx.category}`
  const credit = isCredit(tx, data)
  if (credit && tx.amount > 0 && /pagamento|payment|pagto|pgto/i.test(text)) return { action: 'ignore', reason: 'Pagamento da fatura' }
  if (!credit && /fatura|credit card payment|pagamento.*cart[aã]o/i.test(text))
    return { action: 'ignore', reason: 'Pagamento da fatura: as compras já entram uma a uma' }
  if (/same person|mesma titularidade/i.test(text)) return { action: 'ignore', reason: 'Transferência entre suas contas' }
  if (/aplica[cç][aã]o|resgate|\brdb\b|\bcdb\b|investment/i.test(text)) return { action: 'ignore', reason: 'Movimento de investimento' }

  const { month, day } = competence(tx, data)
  const kind = tx.amount > 0 ? 'income' : 'expense'
  const amount = Math.abs(tx.amount)
  const parcel = kind === 'expense' && (tx.total ?? 1) > 1 && !!tx.n
  const start = parcel ? addMonths(month, 1 - tx.n!) : month
  const date = dueDate(month, day)

  const match = data.entries.find(e => {
    if (e.kind !== kind || !occursIn(e, month) || e.links[month]) return false
    const planned = amountIn(e, month)
    const diff = Math.abs(planned - amount) / Math.max(planned, 1)
    if (parcel) return e.nature === 'installment' && e.total === tx.total && e.start === start && diff < 0.05 && similar(e.name, tx.description)
    if (e.nature === 'installment' || e.fromBank && e.nature === 'variable') return false
    const days = Math.abs(dayOf(dueDate(month, e.day)) - dayOf(date))
    if (e.nature === 'variable') return diff === 0 && days <= 3
    return (diff <= 0.02 && days <= 5) || (similar(e.name, tx.description) && diff <= 0.35)
  })
  if (match) return { action: 'match', entryId: match.id, name: match.name, month }

  return {
    action: 'add', month,
    entry: {
      id, kind, nature: parcel ? 'installment' : 'variable', name: tx.description, category: categorize(tx),
      amount, day, start, ...(parcel && { total: tx.total }), overrides: {}, paid: {}, links: {}, fromBank: true,
    },
  }
}

export function apply(data: Data, tx: BankTx, s: Suggestion): Data {
  if (s.action === 'ignore') return { ...data, handled: { ...data.handled, [tx.id]: 'ignored' } }
  const amount = Math.abs(tx.amount)
  const link = (e: Entry): Entry => ({
    ...e,
    links: { ...e.links, [s.month]: tx.id },
    paid: settled(tx, data) ? { ...e.paid, [s.month]: true } : e.paid,
    overrides: amount === e.amount ? e.overrides : { ...e.overrides, [s.month]: amount },
  })
  const entries = s.action === 'add'
    ? [...data.entries, link(s.entry)]
    : data.entries.map(e => (e.id === s.entryId ? link(e) : e))
  return { ...data, entries, handled: { ...data.handled, [tx.id]: 'linked' } }
}

export const inbox = (d: Data) => d.txs.filter(t => !d.handled[t.id]).sort((a, b) => b.date.localeCompare(a.date))
export const acceptAll = (d: Data) =>
  // As parcelas entram em ordem, para que a primeira crie o plano e as demais se vinculem a ele.
  inbox(d).sort((a, b) => (a.n ?? 0) - (b.n ?? 0)).reduce((acc, tx) => apply(acc, tx, suggest(tx, acc)), d)

/** Desfaz o vínculo de uma transação que o banco removeu ou substituiu. */
function unlink(d: Data, id: string): Data {
  const { [id]: _, ...handled } = d.handled
  const entries = d.entries.flatMap(e => {
    const month = Object.keys(e.links).find(m => e.links[m] === id)
    if (!month) return [e]
    if (e.fromBank && Object.keys(e.links).length === 1) return []
    const drop = <T,>(r: Record<Month, T>) => Object.fromEntries(Object.entries(r).filter(([m]) => m !== month))
    return [{ ...e, links: drop(e.links), paid: drop(e.paid), overrides: drop(e.overrides) }]
  })
  return { ...d, entries, handled }
}

export function mergeSync(old: Data, p: SyncPayload, now: string): Data {
  const fresh = new Map(p.txs.map(t => [t.id, t]))
  const complete = new Set(p.complete)
  // O banco pode trocar o id de uma compra pendente quando ela é confirmada.
  const gone = old.txs.filter(t => t.pending && complete.has(t.accountId) && t.date >= p.since && !fresh.has(t.id))
  let d = gone.reduce((acc, t) => unlink(acc, t.id), old)
  const dead = new Set(gone.map(t => t.id))
  const mergeById = <T extends { id: string }>(a: T[], b: T[]) => [...new Map([...a, ...b].map(x => [x.id, x])).values()]
  d = {
    ...d, syncedAt: now,
    accounts: mergeById(d.accounts, p.accounts), bills: mergeById(d.bills, p.bills),
    txs: mergeById(d.txs.filter(t => !dead.has(t.id)), p.txs),
  }
  const byId = new Map(d.txs.map(t => [t.id, t]))
  const entries = d.entries.map(e => {
    const paid = { ...e.paid }, overrides = { ...e.overrides }
    for (const [m, id] of Object.entries(e.links)) {
      const tx = byId.get(id)
      if (!tx) continue
      if (settled(tx, d)) paid[m] = true
      if (Math.abs(tx.amount) !== amountIn(e, m)) overrides[m] = Math.abs(tx.amount)
    }
    return { ...e, paid, overrides }
  })
  return { ...d, entries }
}
