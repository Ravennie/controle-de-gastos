// Única rota do servidor: lê os bancos na Pluggy e devolve ao seu aparelho. Não grava nem registra dados.
import { hasSession } from '../server/session.js'

const API = 'https://api.pluggy.ai'
const DAYS = 120
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const cents = (n: unknown) => Math.round(Number(n ?? 0) * 100)

/** Datas com horário vêm em UTC; o dia que importa é o de Brasília. */
export const localDay = (iso: string) =>
  /T00:00:00(\.0+)?Z$/.test(iso) || iso.length === 10
    ? iso.slice(0, 10)
    : new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })

/* eslint-disable @typescript-eslint/no-explicit-any */
export const slimTx = (t: any) => {
  const abs = Math.abs(cents(t.amountInAccountCurrency ?? t.amount))
  const c = t.creditCardMetadata ?? {}
  return {
    id: t.id, accountId: t.accountId, date: localDay(t.date), description: String(t.merchant?.name || t.description || 'Sem descrição'),
    category: String(t.category ?? ''), amount: t.type === 'DEBIT' ? -abs : abs, pending: t.status === 'PENDING',
    billId: c.billId ?? undefined, n: c.installmentNumber ?? undefined, total: c.totalInstallments ?? undefined,
    purchaseDate: c.purchaseDate ? localDay(c.purchaseDate) : undefined,
  }
}

async function sync(clientId: string, clientSecret: string, itemIds: string[]) {
  const call = async (path: string, init?: RequestInit): Promise<any> => {
    const r = await fetch(API + path, { ...init, signal: AbortSignal.timeout(20_000) })
    if (!r.ok) throw new Error(`Pluggy respondeu ${r.status}`)
    return r.json()
  }
  const { apiKey } = await call('/auth', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, clientSecret }),
  })
  const read = (path: string) => call(path, { headers: { 'X-API-KEY': apiKey } })
  const since = new Date(Date.now() - DAYS * 864e5).toISOString().slice(0, 10)
  const out = { accounts: [] as any[], bills: [] as any[], txs: [] as any[], complete: [] as string[], since, errors: [] as string[] }

  await Promise.all(itemIds.map(async (itemId, i) => {
    try {
      const [item, accounts] = await Promise.all([
        read(`/items/${encodeURIComponent(itemId)}`).catch(() => null),
        read(`/accounts?itemId=${encodeURIComponent(itemId)}`),
      ])
      const bank = item?.connector?.name ?? `Banco ${i + 1}`
      if (item && item.status !== 'UPDATED' && item.status !== 'UPDATING') out.errors.push(`${bank}: a conexão precisa de atenção no Meu Pluggy.`)
      await Promise.all(accounts.results.map(async (a: any) => {
        const id = encodeURIComponent(a.id)
        out.accounts.push({
          id: a.id, bank, name: a.marketingName || a.name, type: a.type, balance: cents(a.balance),
          closeDate: a.creditData?.balanceCloseDate?.slice(0, 10), dueDate: a.creditData?.balanceDueDate?.slice(0, 10),
        })
        try {
          if (a.type === 'CREDIT') {
            const bills = await read(`/bills?accountId=${id}`)
            for (const b of bills.results) out.bills.push({ id: b.id, accountId: a.id, dueDate: b.dueDate.slice(0, 10) })
          }
          let next: string | null = `?accountId=${id}&dateFrom=${since}`
          for (let page = 0; next; page++) {
            if (page >= 20 || !next.startsWith('?')) throw new Error('Paginação inesperada')
            const r: any = await read(`/v2/transactions${next}`)
            out.txs.push(...r.results.map(slimTx))
            next = r.next
          }
          out.complete.push(a.id)
        } catch { out.errors.push(`${bank}: não consegui ler todos os lançamentos de ${a.marketingName || a.name}.`) }
      }))
    } catch { out.errors.push(`Conexão ${i + 1}: não consegui acessar o banco.`) }
  }))
  return out
}

export default {
  async fetch(req: Request) {
    if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)
    // Confere de novo aqui, sem depender só do middleware.
    if (!hasSession(req)) return json({ error: 'Faça login de novo.' }, 401)
    const { PLUGGY_CLIENT_ID = '', PLUGGY_CLIENT_SECRET = '', PLUGGY_ITEM_IDS = '' } = process.env
    const items = PLUGGY_ITEM_IDS.split(',').map(s => s.trim()).filter(Boolean)
    if (!PLUGGY_CLIENT_ID || !PLUGGY_CLIENT_SECRET || !items.length) return json({ error: 'Os bancos ainda não foram conectados no servidor.' }, 503)
    try {
      return json(await sync(PLUGGY_CLIENT_ID, PLUGGY_CLIENT_SECRET, items))
    } catch {
      return json({ error: 'A Pluggy não respondeu. Confira as credenciais e tente de novo.' }, 502)
    }
  },
}
