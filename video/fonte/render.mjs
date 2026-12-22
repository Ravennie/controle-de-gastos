// uso: node render.mjs pasta parte de [quadro inicial] [quadro final]: cada processo desenha uma fração dos quadros
import { chromium } from 'playwright-core'
const [,, out, part, of, from = 0, to = 1575] = process.argv, FPS = 60, N = 1575, SUB = 8, SHUTTER = .55
const FAST = [[-1,1],[7.7,9.9],[9.9,11.2],[12.4,14.3],[15.7,17.2],[23.6,26],[31.6,33.4],[37.8,40.2],[43.9,46],[52,54.4],[57.9,58.9],[63.9,65]]
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage(process.env.STORIES ? { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 } : { viewport: { width: 1920, height: 1080 } })
p.on('pageerror', e => { console.log('ERRO', e.message); process.exitCode = 1 })
await p.goto(new URL(process.env.STORIES ? 'src/stories.html' : 'src/film.html', import.meta.url).href); await p.evaluate(() => ready); const c = await p.context().newCDPSession(p)
import fs from 'node:fs'
for (let f = +from + +part; f < Math.min(N, +to); f += +of) {
  const t = f / FPS, beat = t * 167.995 / 60, n = FAST.some(([a, z]) => beat >= a && beat <= z) ? SUB : 1
  for (let k = 0; k < n; k++) { await p.evaluate(v => seek(Math.max(0, v)), t + (n > 1 ? ((k + .5) / n - .5) * SHUTTER / FPS : 0))
    const { data } = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true, ...(process.env.STORIES && { clip: { x: 0, y: 0, width: 432, height: 768, scale: 2.5 } }) }); fs.writeFileSync(`${out}/${String(f).padStart(5, '0')}_${k}.jpg`, Buffer.from(data, 'base64')) }
}
await b.close()
