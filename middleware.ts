// Porteiro: roda antes de qualquer arquivo ou rota. Só a tela de login e os ícones são públicos.
import { next } from '@vercel/functions'
import { hasSession } from './server/session.js'

export const config = {
  runtime: 'nodejs',
  matcher: ['/((?!login\\.(?:html|css|js)$|api/login$|manifest\\.webmanifest$|icon-\\d+\\.png$|fonts/[a-z]+\\.woff2$|art/(?:fundo(?:-claro)?\\.jpg|(?:anel|tema)\\.js)$).*)'],
}

export default function middleware(req: Request) {
  if (hasSession(req)) return next()
  const page = req.method === 'GET' && (req.headers.get('accept') ?? '').includes('text/html')
  return page
    ? new Response(null, { status: 302, headers: { Location: '/login.html', 'Cache-Control': 'no-store' } })
    : Response.json({ error: 'Faça login de novo.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
}
