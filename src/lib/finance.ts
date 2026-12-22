// Regras financeiras. Valores sempre em centavos (inteiros) e meses no formato 'AAAA-MM'.
export type Month = string
export type Kind = 'income' | 'expense'
export type Nature = 'fixed' | 'variable' | 'installment'

export interface Entry {
  id: string
  kind: Kind
  nature: Nature
  name: string
  category: string
  amount: number
  day: number
  start: Month
  /** Último mês de um lançamento fixo encerrado. */
  end?: Month
  /** Total de parcelas; `start` é o mês da parcela 1. */
  total?: number
  essential?: boolean
  overrides: Record<Month, number>
  paid: Record<Month, true>
  /** Transação do banco vinculada em cada mês. */
  links: Record<Month, string>
  /** Criado a partir de uma transação do banco. */
  fromBank?: boolean
}

const index = (m: Month) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1
export const addMonths = (m: Month, n: number): Month => {
  const i = index(m) + n
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`
}
export const monthDiff = (a: Month, b: Month) => index(b) - index(a)
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Dia 31 em fevereiro vira o último dia do mês. */
export const dueDate = (m: Month, day: number) => {
  const last = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate()
  return `${m}-${String(Math.min(day, last)).padStart(2, '0')}`
}

export function occursIn(e: Entry, m: Month): boolean {
  if (e.nature === 'variable') return m === e.start
  if (e.nature === 'installment') {
    const d = monthDiff(e.start, m)
    return d >= 0 && d < (e.total ?? 1)
  }
  return m >= e.start && (!e.end || m <= e.end)
}
export const amountIn = (e: Entry, m: Month) => e.overrides[m] ?? e.amount
export const lastInstallment = (e: Entry): Month => addMonths(e.start, (e.total ?? 1) - 1)

const sum = (list: Entry[], m: Month) => list.reduce((s, e) => s + amountIn(e, m), 0)

/** Média de gastos variáveis nos últimos meses fechados (até 3) com histórico. */
export function variableAverage(entries: Entry[], current: Month): number {
  const list = entries.filter(e => e.kind === 'expense' && e.nature === 'variable' && e.start < current)
  if (!list.length) return 0
  const first = list.reduce((min, e) => (e.start < min ? e.start : min), current)
  const n = Math.min(3, monthDiff(first, current))
  const from = addMonths(current, -n)
  return Math.round(list.filter(e => e.start >= from).reduce((s, e) => s + amountIn(e, e.start), 0) / n)
}

export interface Summary {
  month: Month
  income: number
  fixed: number
  installment: number
  variable: number
  /** Quanto ainda se espera gastar em variáveis, pela média. */
  estimate: number
  out: number
  free: number
}

export function summarize(entries: Entry[], m: Month, current: Month): Summary {
  const now = entries.filter(e => occursIn(e, m))
  const spent = (n: Nature) => sum(now.filter(e => e.kind === 'expense' && e.nature === n), m)
  const income = sum(now.filter(e => e.kind === 'income'), m)
  const fixed = spent('fixed'), installment = spent('installment'), variable = spent('variable')
  // Gasto avulso planejado para o futuro (ex.: IPVA) soma à rotina; só compras já vindas do banco a consomem.
  const routine = m > current ? sum(now.filter(e => e.kind === 'expense' && e.nature === 'variable' && e.fromBank), m) : variable
  const estimate = m >= current ? Math.max(0, variableAverage(entries, current) - routine) : 0
  const out = fixed + installment + variable + estimate
  return { month: m, income, fixed, installment, variable, estimate, out, free: income - out }
}

export const project = (entries: Entry[], current: Month, months = 12) =>
  Array.from({ length: months }, (_, i) => summarize(entries, addMonths(current, i), current))

export const best = (list: Summary[]) => list.reduce((a, b) => (b.free > a.free ? b : a))

/** Parcelamentos ainda abertos em um mês. `done` conta as parcelas anteriores e a do mês, se já paga. */
export const installments = (entries: Entry[], m: Month) =>
  entries
    .filter(e => e.nature === 'installment' && lastInstallment(e) >= m)
    .map(e => {
      const total = e.total ?? 1, n = Math.min(total, Math.max(0, monthDiff(e.start, m)) + 1)
      const paidNow = occursIn(e, m) && !!e.paid[m]
      const done = n - 1 + (paidNow ? 1 : 0)
      let left = 0
      for (let i = done; i < total; i++) left += amountIn(e, addMonths(e.start, i))
      // `month`: mês da parcela atual, ou da primeira quando ainda não começou.
      return { entry: e, n, total, done, left, last: lastInstallment(e), month: addMonths(e.start, n - 1) }
    })
    .filter(p => p.left > 0)
    .sort((a, b) => a.last.localeCompare(b.last))

export function byCategory(entries: Entry[], m: Month): [string, number][] {
  const map = new Map<string, number>()
  for (const e of entries)
    if (e.kind === 'expense' && occursIn(e, m)) map.set(e.category, (map.get(e.category) ?? 0) + amountIn(e, m))
  return [...map].sort((a, b) => b[1] - a[1])
}

/** Categorias acima da própria média dos 3 meses anteriores (mais de 15% e R$ 50). */
export function risingCategories(entries: Entry[], m: Month) {
  const first = entries.reduce((min, e) => (e.start < min ? e.start : min), m)
  const n = Math.min(3, monthDiff(first, m))
  if (n < 1) return []
  const past = Array.from({ length: n }, (_, i) => new Map(byCategory(entries, addMonths(m, -i - 1))))
  return byCategory(entries, m)
    .map(([category, now]) => ({ category, now, avg: Math.round(past.reduce((s, p) => s + (p.get(category) ?? 0), 0) / n) }))
    .filter(c => c.avg > 0 && c.now > c.avg * 1.15 && c.now - c.avg > 5000)
    .sort((a, b) => b.now - b.avg - (a.now - a.avg))
}

/** Muda o valor de um fixo deste mês em diante, preservando o que já passou. */
export function changeFrom(e: Entry, m: Month, amount: number): Entry {
  const overrides: Entry['overrides'] = {}
  for (let x = e.start; x < m; x = addMonths(x, 1)) overrides[x] = amountIn(e, x)
  return { ...e, amount, overrides }
}

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const monthName = (m: Month, style: 'long' | 'short' = 'long') => {
  const s = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1)
  const name = s.toLocaleDateString('pt-BR', { month: style }).replace('.', '')
  return style === 'long' ? `${name} de ${m.slice(0, 4)}` : `${name}/${m.slice(2, 4)}`
}
