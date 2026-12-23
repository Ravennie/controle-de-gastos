import { afterEach, describe, expect, it, vi } from 'vitest'
import { acceptAll, apply, categorize, competence, emptyData, inbox, mergeSync, suggest, type BankTx, type Data, type SyncPayload } from './bank'
import { addMonths, amountIn, best, changeFrom, dueDate, installments, occursIn, project, summarize, variableAverage, type Entry } from './finance'

const store = new Map<string, unknown>()
vi.mock('idb-keyval', () => ({ get: async (k: string) => store.get(k), set: async (k: string, v: unknown) => void store.set(k, v) }))
import { Vault } from './vault'
import handler, { localDay, slimTx } from '../../api/sync'
import login from '../../api/login'
import middleware, { config as gate } from '../../middleware'
import { hasSession, newSession } from '../../server/session'

let n = 0
const entry = (p: Partial<Entry>): Entry => ({
  id: `e${n++}`, kind: 'expense', nature: 'fixed', name: 'Item', category: 'Outros', amount: 10000, day: 10, start: '2026-01',
  overrides: {}, paid: {}, links: {}, ...p,
})
const tx = (p: Partial<BankTx>): BankTx => ({
  id: `t${n++}`, accountId: 'cc', date: '2026-12-05', description: 'Loja', category: '', amount: -10000, pending: false, ...p,
})
const base = (): Data => ({
  ...emptyData(), syncedAt: '2026-12-22T12:00:00Z',
  accounts: [
    { id: 'cc', bank: 'Inter', name: 'Conta', type: 'BANK', balance: 0 },
    { id: 'card', bank: 'Nubank', name: 'Cartão', type: 'CREDIT', balance: 0, closeDate: '2026-12-03', dueDate: '2026-12-10' },
  ],
})

describe('finanças', () => {
  it('soma meses atravessando o ano e ajusta o dia 31', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(dueDate('2027-02', 31)).toBe('2027-02-28')
  })
  it('parcelamento acaba na última parcela e libera folga no mês seguinte', () => {
    const e = entry({ nature: 'installment', start: '2026-11', total: 3 })
    expect(['2026-10', '2026-11', '2027-01', '2027-02'].map(m => occursIn(e, m))).toEqual([false, true, true, false])
    expect(installments([e], '2026-12')[0]).toMatchObject({ n: 2, done: 1, left: 20000, last: '2027-01' })
    expect(installments([{ ...e, paid: { '2026-12': true } }], '2026-12')[0]).toMatchObject({ done: 2, left: 10000 })
    expect(installments([e], '2026-09')[0]).toMatchObject({ done: 0, left: 30000, month: '2026-11' })
    expect(installments([{ ...e, paid: { '2027-01': true } }], '2027-01')).toHaveLength(0)
    const list = project([e, entry({ kind: 'income', amount: 50000 })], '2026-12')
    expect(list[0].free).toBe(40000)
    expect(best(list).month).toBe('2027-02')
  })
  it('estima variáveis pela média e não soma a estimativa ao que já foi gasto', () => {
    const v = (start: string, amount: number) => entry({ nature: 'variable', start, amount })
    const list = [v('2026-10', 20000), v('2026-11', 40000), v('2026-12', 10000)]
    expect(variableAverage(list, '2026-12')).toBe(30000)
    expect(summarize(list, '2026-12', '2026-12')).toMatchObject({ variable: 10000, estimate: 20000, out: 30000 })
    expect(summarize(list, '2026-11', '2026-12').estimate).toBe(0)
    // IPVA em janeiro não substitui o gasto de rotina; compra já lançada pelo banco, sim.
    expect(summarize([...list, v('2027-01', 90000)], '2027-01', '2026-12').out).toBe(120000)
    expect(summarize([...list, { ...v('2027-01', 10000), fromBank: true }], '2027-01', '2026-12').out).toBe(30000)
  })
  it('reajuste vale daqui para a frente sem reescrever o passado', () => {
    const e = changeFrom(entry({ start: '2026-10' }), '2026-12', 15000)
    expect(['2026-10', '2026-11', '2026-12', '2027-05'].map(m => amountIn(e, m))).toEqual([10000, 10000, 15000, 15000])
  })
})

describe('bancos', () => {
  it('compra no cartão conta no vencimento da fatura', () => {
    expect(competence(tx({ accountId: 'card', date: '2026-12-02' }), base())).toEqual({ month: '2026-12', day: 10 })
    expect(competence(tx({ accountId: 'card', date: '2026-12-05' }), base())).toEqual({ month: '2027-01', day: 10 })
    const d = { ...base(), bills: [{ id: 'b', accountId: 'card', dueDate: '2026-11-10' }] }
    expect(competence(tx({ accountId: 'card', billId: 'b' }), d).month).toBe('2026-11')
  })
  it('pagamento de fatura e transferência própria não contam como gasto', () => {
    for (const t of [tx({ description: 'Pagamento de fatura' }), tx({ category: 'Same person transfer' }), tx({ accountId: 'card', amount: 9000, description: 'Pagamento recebido' })])
      expect(suggest(t, base()).action).toBe('ignore')
  })
  it('vincula a conta fixa existente em vez de duplicar', () => {
    const d = { ...base(), entries: [entry({ name: 'Energia Enel', amount: 18000, day: 7 })], txs: [tx({ description: 'ENEL SP', amount: -20000 })] }
    const r = acceptAll(d)
    expect(r.entries).toHaveLength(1)
    expect(amountIn(r.entries[0], '2026-12')).toBe(20000)
    expect(r.entries[0].paid['2026-12']).toBe(true)
  })
  it('junta parcelas do mesmo plano e separa duas compras iguais', () => {
    const p = (k: number, date: string) => tx({ accountId: 'card', description: `Magalu ${k}/3`, date, n: k, total: 3, pending: true })
    const r = acceptAll({ ...base(), txs: [p(2, '2026-12-05'), p(1, '2026-11-05'), p(3, '2027-01-05')] })
    expect(r.entries).toHaveLength(1)
    expect(r.entries[0]).toMatchObject({ nature: 'installment', start: '2026-12', total: 3 })
    const two = acceptAll({ ...base(), txs: [p(1, '2026-11-05'), p(1, '2026-11-05')] })
    expect(two.entries).toHaveLength(2)
  })
  it('compra pendente que troca de id não duplica', () => {
    const t = tx({ accountId: 'card', pending: true })
    let d: Data = { ...base(), txs: [t] }
    d = apply(d, t, suggest(t, d))
    const payload: SyncPayload = { accounts: d.accounts, bills: [], txs: [tx({ ...t, id: 'novo', pending: false })], complete: ['card'], since: '2026-09-01', errors: [] }
    const ok = mergeSync(d, payload, '2026-12-23T00:00:00Z')
    expect(ok.entries).toHaveLength(0)
    expect(inbox(ok).map(x => x.id)).toEqual(['novo'])
    // Leitura incompleta não apaga nada.
    expect(mergeSync(d, { ...payload, complete: [] }, '2026-12-23T00:00:00Z').entries).toHaveLength(1)
  })
  it('categoriza sem confundir Mercado Livre com supermercado', () => {
    expect(categorize(tx({ description: 'MERCADO LIVRE' }))).toBe('Compras')
    expect(categorize(tx({ description: 'Supermercado Dia' }))).toBe('Mercado')
  })
})

describe('cofre', () => {
  it('cifra, abre com a senha certa e recusa a errada e a adulteração', async () => {
    const v = await Vault.create('uma frase bem longa', { segredo: 'SALARIO' })
    await v.save({ segredo: 'SALARIO2' })
    const env = (await Vault.stored())!
    expect(JSON.stringify(env)).not.toContain('SALARIO')
    expect((await Vault.unlock<{ segredo: string }>(env, 'uma frase bem longa')).data.segredo).toBe('SALARIO2')
    await expect(Vault.unlock(env, 'uma frase errada')).rejects.toThrow('Senha incorreta')
    const bad = { ...env, data: { ...env.data, ct: 'AAAA' + env.data.ct.slice(4) } }
    await expect(Vault.unlock(bad, 'uma frase bem longa')).rejects.toThrow()
    await expect(Vault.restore('{}', 'x')).rejects.toThrow('inválido')
  }, 20000)
})

describe('servidor', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })
  const PASS = 'senha-bem-comprida'
  const env = () => { vi.stubEnv('APP_LOGIN', 'nanda'); vi.stubEnv('APP_PASSWORD', PASS); vi.stubEnv('SESSION_SECRET', 's'.repeat(40)) }
  const cookie = () => newSession().split(';')[0]
  const call = (c = '', method = 'POST') => handler.fetch(new Request('http://x/api/sync', { method, headers: { cookie: c } }))
  const enter = (user: string, password: string, ip = '1') => login.fetch(new Request('http://x/api/login', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip }, body: JSON.stringify({ user, password }) }))
  it('login: fecha sem configuração, aceita só o par certo e freia tentativas', async () => {
    vi.stubEnv('APP_LOGIN', ''); vi.stubEnv('APP_PASSWORD', '')
    expect((await enter('', '')).status).toBe(503)
    env()
    const ok = await enter('Nanda', PASS)
    expect(ok.status).toBe(200)
    expect(ok.headers.get('set-cookie')).toMatch(/HttpOnly; Secure; SameSite=Lax/)
    expect((await enter('outra', PASS, '2')).status).toBe(401)
    await Promise.all([1, 2, 3].map(() => enter('nanda', 'x', '3')))
    await enter('nanda', 'x', '3'); await enter('nanda', 'x', '3'); 
    for (let i = 0; i < 4; i++) await enter('nanda', 'x', '3')
    expect((await enter('nanda', PASS, '3')).status).toBe(429)
  }, 15000)
  it('sessão adulterada, vencida ou de senha antiga não vale', () => {
    env()
    const req = (c: string) => new Request('http://x/', { headers: { cookie: c } })
    const c = cookie()
    expect(hasSession(req(c))).toBe(true)
    expect(hasSession(req(c.replace(/=\d/, '=9')))).toBe(false)
    expect(hasSession(req(c), Date.now() + 31 * 864e5)).toBe(false)
    vi.stubEnv('APP_PASSWORD', 'outra-senha-comprida')
    expect(hasSession(req(c))).toBe(false)
  })
  it('middleware barra o app e libera só a tela de login', () => {
    env()
    expect(middleware(new Request('http://x/', { headers: { accept: 'text/html' } })).status).toBe(302)
    expect(middleware(new Request('http://x/assets/a.js')).status).toBe(401)
    expect(middleware(new Request('http://x/', { headers: { cookie: cookie() } })).headers.get('x-middleware-next')).toBe('1')
    const m = new RegExp(`^${gate.matcher[0]}$`)
    for (const p of ['/', '/index.html', '/assets/a.js', '/api/sync', '/sw.js', '/api/login/x', '/login.html/x']) expect(m.test(p), p).toBe(true)
    for (const p of ['/login.html', '/login.js', '/api/login', '/icon-192.png', '/fonts/inter.woff2', '/art/fundo.jpg', '/art/fundo-claro.jpg', '/art/anel.js', '/art/tema.js']) expect(m.test(p), p).toBe(false)
  })
  it('sincronização exige sessão', async () => {
    env()
    expect((await call()).status).toBe(401)
    expect((await call(cookie(), 'GET')).status).toBe(405)
  })
  it('normaliza sinal e data', () => {
    expect(slimTx({ id: '1', accountId: 'a', date: '2026-12-05T01:30:00.000Z', amount: 75.1, type: 'DEBIT', status: 'POSTED' })).toMatchObject({ amount: -7510, date: '2026-12-04' })
    expect(localDay('2026-12-05T00:00:00.000Z')).toBe('2026-12-05')
  })
  it('lê todas as páginas da Pluggy', async () => {
    env(); vi.stubEnv('PLUGGY_CLIENT_ID', 'i'); vi.stubEnv('PLUGGY_CLIENT_SECRET', 's'); vi.stubEnv('PLUGGY_ITEM_IDS', 'item1')
    const t = (id: string) => ({ id, accountId: 'a', date: '2026-12-05', amount: -1, type: 'DEBIT', status: 'POSTED', description: id })
    vi.stubGlobal('fetch', async (u: string) => Response.json(
      u.endsWith('/auth') ? { apiKey: 'x' } : u.includes('/items/') ? { status: 'UPDATED', connector: { name: 'Inter' } }
      : u.includes('/accounts') ? { results: [{ id: 'a', type: 'BANK', name: 'Conta', balance: 10.5 }] }
      : u.includes('after=2') ? { results: [t('2')], next: null } : { results: [t('1')], next: '?accountId=a&after=2' }))
    const r = await call(cookie())
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(await r.json()).toMatchObject({ txs: [{ id: '1' }, { id: '2' }], complete: ['a'], errors: [], accounts: [{ bank: 'Inter', balance: 1050 }] })
  })
})
