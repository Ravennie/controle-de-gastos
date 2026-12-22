import { configured, endSession, newSession, validLogin } from '../server/session.js'

const json = (body: unknown, status = 200, cookie?: string) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...(cookie && { 'Set-Cookie': cookie }) } })

// Freio por instância do servidor; a proteção principal é uma senha longa.
const MAX = 5, WINDOW = 15 * 60_000
const fails = new Map<string, { n: number; until: number }>()

export default {
  async fetch(req: Request) {
    if (req.method === 'DELETE') return json({ ok: true }, 200, endSession())
    if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)
    if (!req.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Formato inválido.' }, 415)
    if (!configured()) return json({ error: 'O login ainda não foi configurado no servidor.' }, 503)
    const ip = req.headers.get('x-real-ip') ?? 'local', now = Date.now()
    const f = fails.get(ip)
    if (f && f.until > now && f.n >= MAX) return json({ error: 'Muitas tentativas. Espere 15 minutos.' }, 429)
    const body = await req.json().catch(() => null) as { user?: unknown; password?: unknown } | null
    if (validLogin(body?.user, body?.password)) { fails.delete(ip); return json({ ok: true }, 200, newSession()) }
    if (fails.size > 5000) fails.clear()
    fails.set(ip, { n: f && f.until > now ? f.n + 1 : 1, until: now + WINDOW })
    await new Promise(r => setTimeout(r, 600))
    return json({ error: 'Login ou senha incorretos.' }, 401)
  },
}
