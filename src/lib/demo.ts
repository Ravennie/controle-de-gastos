// Dados fictícios para conhecer o app. Ficam só na memória.
import { emptyData, type Data } from './bank'
import { addMonths, isoDate, type Entry } from './finance'

export function demoData(): Data {
  const now = isoDate(new Date()).slice(0, 7)
  let i = 0
  const e = (name: string, category: string, reais: number, day: number, p: Partial<Entry> = {}): Entry => ({
    id: `demo${i++}`, kind: 'expense', nature: 'fixed', name, category, amount: Math.round(reais * 100), day,
    start: addMonths(now, -4), overrides: {}, paid: {}, links: {}, ...p,
  })
  const entries = [
    e('Salário', 'Salário', 7800, 5, { kind: 'income' }),
    e('Freela', 'Outras entradas', 950, 18, { kind: 'income', nature: 'variable', start: now }),
    e('Aluguel', 'Moradia', 2100, 10, { essential: true }),
    e('Condomínio', 'Moradia', 540, 10, { essential: true }),
    e('Energia', 'Contas da casa', 186.4, 23, { essential: true }),
    e('Internet', 'Contas da casa', 119.9, 26, { essential: true }),
    e('Netflix', 'Assinaturas', 59.9, 14),
    e('Spotify', 'Assinaturas', 23.9, 20),
    e('Academia', 'Saúde', 139.9, 28),
    e('Notebook', 'Compras', 489.9, 10, { nature: 'installment', start: addMonths(now, -7), total: 10 }),
    e('Geladeira', 'Compras', 312.5, 10, { nature: 'installment', start: addMonths(now, -3), total: 10 }),
    e('Passagem aérea', 'Lazer', 268, 10, { nature: 'installment', start: addMonths(now, -1), total: 6 }),
    ...[-3, -2, -1, 0].flatMap((d, k) => [
      e('Supermercado', 'Mercado', [890, 930, 905, 760][k], 8, { nature: 'variable', start: addMonths(now, d) }),
      e('Restaurantes', 'Alimentação', [410, 380, 445, 690][k], 16, { nature: 'variable', start: addMonths(now, d) }),
      e('Uber', 'Transporte', [160, 210, 185, 140][k], 19, { nature: 'variable', start: addMonths(now, d) }),
    ]),
    e('IPVA', 'Impostos e taxas', 1890, 15, { nature: 'variable', start: addMonths(now, 1) }),
  ]
  const today = isoDate(new Date())
  for (const x of entries) if (x.day < Number(today.slice(8)) - 1) x.paid[now] = true
  return {
    ...emptyData(), entries, syncedAt: new Date().toISOString(),
    accounts: [
      { id: 'a1', bank: 'Nubank', name: 'Conta', type: 'BANK', balance: 184230 },
      { id: 'a2', bank: 'Inter', name: 'Conta', type: 'BANK', balance: 96015 },
      { id: 'a3', bank: 'Banco do Brasil', name: 'Conta', type: 'BANK', balance: 41277 },
    ],
    txs: [
      { id: 'x1', accountId: 'a1', date: today, description: 'Farmácia São João', category: 'Pharmacy', amount: -6840, pending: false },
      { id: 'x2', accountId: 'a2', date: today, description: 'Energia Enel', category: 'Electricity', amount: -19110, pending: false },
      { id: 'x3', accountId: 'a1', date: today, description: 'Pagamento de fatura', category: 'Credit card payment', amount: -84300, pending: false },
    ],
  }
}
