import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const vercel = JSON.parse(readFileSync('./vercel.json', 'utf8'))
const headers = Object.fromEntries(vercel.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]))

// Em desenvolvimento, executa a mesma função que a Vercel executa em produção.
const localApi = (): Plugin => ({
  name: 'local-api',
  configureServer(server) {
    Object.assign(process.env, loadEnv('development', process.cwd(), ''))
    for (const route of ['/api/sync', '/api/login'])
      server.middlewares.use(route, async (req, res) => {
        const chunks: Buffer[] = []
        for await (const c of req) chunks.push(c as Buffer)
        const { default: handler } = await server.ssrLoadModule(`${route}.ts`)
        const r: Response = await handler.fetch(new Request(`http://localhost${route}`, {
          method: req.method, headers: { cookie: req.headers.cookie ?? '', 'content-type': req.headers['content-type'] ?? '' },
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }))
        res.statusCode = r.status
        r.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(await r.text())
      })
  },
})

export default defineConfig({ plugins: [react(), localApi()], preview: { headers }, build: { assetsInlineLimit: 0 } })
