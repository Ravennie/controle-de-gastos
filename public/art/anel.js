// Anel de luz das telas de entrada. Vale para o login e para o cofre: <light-ring></light-ring>
const DARK = { mix: 'lighter', dots: ['#ffffff', '#f5f5f7', '#8b8b90', '#e0007a', '#ff2d95'], streaks: ['255,255,255', '245,245,247', '122,122,128', '224,0,122', '255,45,149'], ring: [[0, '#ffffff'], [.16, '#c7c7cc'], [.3, '#ff2d95'], [.45, '#e0007a'], [.58, '#e0007a'], [.7, '#8b8b90'], [.85, '#7a7a80'], [1, '#ffffff']] }
// Fundo claro: a luz não soma, então o anel vira tinta preta, prata e rosa
const LIGHT = { mix: 'source-over', dots: ['#1d1d1f', '#6e6e73', '#a1a1a6', '#e0007a', '#ff2d95'], streaks: ['142,142,147', '110,110,115', '180,180,186', '224,0,122', '255,45,149'], ring: [[0, '#1d1d1f'], [.16, '#6e6e73'], [.3, '#ff2d95'], [.45, '#e0007a'], [.58, '#e0007a'], [.7, '#8b8b90'], [.85, '#8e8e93'], [1, '#1d1d1f']] }
const palette = () => document.documentElement.dataset.theme === 'light' ? LIGHT : DARK
const TAU = Math.PI * 2, REACH = 170

/** Rastro macio pronto para esticar: forte à esquerda, some à direita e nas bordas. */
const trail = rgb => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32
  const g = c.getContext('2d')
  for (let y = 0; y < 32; y++) {
    const soft = Math.exp(-(((y - 15.5) / 7) ** 2)), k = g.createLinearGradient(0, 0, 128, 0)
    for (const [p, a] of [[0, 0], [.04, 1], [.35, .42], [.7, .1], [1, 0]]) k.addColorStop(p, `rgba(${rgb},${a * soft})`)
    g.fillStyle = k; g.fillRect(0, y, 128, 1)
  }
  return c
}

class LightRing extends HTMLElement {
  connectedCallback() {
    this.colors = palette()
    this.canvas = this.appendChild(document.createElement('canvas'))
    this.canvas.setAttribute('aria-hidden', 'true')
    this.g = this.canvas.getContext('2d')
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.mouse = { x: 0, y: 0, tx: 0, ty: 0, on: 0, goal: 0, speed: 0 }
    this.trails = this.colors.streaks.map(trail)
    const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 1.2
    this.dots = Array.from({ length: innerWidth < 700 ? 1700 : 4400 }, () => {
      const a = Math.random() * TAU, warm = Math.sin(a) > .2 && Math.cos(a) > -.8, far = this.still ? 0 : 1
      return { a, d: gauss() * (Math.random() < .3 ? 62 : 17), size: .7 + Math.random() * 1.5, light: .15 + Math.random() * .75, spin: (.2 + Math.random()) * .00012,
        color: warm ? (Math.random() < .7 ? 3 : 4) : (Math.random() < .6 ? 0 : Math.random() < .6 ? 1 : 2), x: gauss() * 420 * far, y: gauss() * 420 * far, vx: 0, vy: 0 }
    }).sort((p, q) => p.color - q.color)
    this.lines = Array.from({ length: 30 }, () => {
      const a = (Math.random() - .5) * 2.6, warm = a > .1 ? Math.random() < .8 : Math.random() < .12
      return { a, len: .5 + Math.random(), h: 8 + Math.random() * 34, light: .12 + Math.random() * .3, beat: Math.random() * TAU, img: this.trails[warm ? (Math.random() < .6 ? 3 : 4) : Math.floor(Math.random() * 3)] }
    })
    this.stop = new AbortController()
    const on = (type, fn) => addEventListener(type, fn, { signal: this.stop.signal, passive: true })
    on('resize', () => this.resize())
    if (!this.still) {
      const move = e => {
        const m = this.mouse
        if (!m.goal) { m.x = e.clientX; m.y = e.clientY } else m.speed = Math.min(1, m.speed + Math.hypot(e.clientX - m.tx, e.clientY - m.ty) / 500)
        m.tx = e.clientX; m.ty = e.clientY; m.goal = 1; this.awake = performance.now()
      }
      on('pointermove', move)
      on('pointerdown', e => { move(e); this.burst(e.clientX, e.clientY) })
      on('pointerup', e => { if (e.pointerType !== 'mouse') this.mouse.goal = 0 })
      document.documentElement.addEventListener('pointerleave', () => { this.mouse.goal = 0 }, { signal: this.stop.signal })
    }
    this.awake = performance.now()
    this.resize()
    if (!this.still) this.frame = requestAnimationFrame(t => this.tick(t))
  }
  disconnectedCallback() { cancelAnimationFrame(this.frame); this.stop.abort(); this.canvas.remove() }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.w = this.clientWidth; this.h = this.clientHeight
    this.canvas.width = this.w * dpr; this.canvas.height = this.h * dpr
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.r = Math.min(this.h * .43, 400)
    this.draw(performance.now(), 1)
  }
  /** Clique ou toque: uma onda empurra as partículas. */
  burst(x, y) {
    for (const p of this.dots) {
      const dx = this.w / 2 + Math.cos(p.a) * this.r + p.x - x, dy = this.h / 2 + Math.sin(p.a) * this.r + p.y - y, far = Math.hypot(dx, dy) || 1
      if (far < 420) { const f = (1 - far / 420) * 11; p.vx += (dx / far) * f; p.vy += (dy / far) * f }
    }
  }
  tick(t) {
    this.frame = requestAnimationFrame(n => this.tick(n))
    // Sem ninguém mexendo, metade dos quadros basta e poupa bateria.
    if (t - this.awake > 8000 && t - this.last < 30) return
    const step = Math.min(t - (this.last ?? t), 34) / 16.7
    this.last = t
    this.draw(t, step)
  }
  draw(t, step) {
    const { g, w, h, r, mouse: m } = this, ease = 1 - Math.pow(.86, step)
    m.x += (m.tx - m.x) * ease; m.y += (m.ty - m.y) * ease; m.on += (m.goal - m.on) * ease * .6; m.speed *= Math.pow(.95, step)
    const cx = w / 2 + (m.x - w / 2) * .014 * m.on, cy = h / 2 + (m.y - h / 2) * .014 * m.on
    g.clearRect(0, 0, w, h); g.globalCompositeOperation = this.colors.mix

    // Rastros à direita: respiram devagar e esticam com a velocidade do mouse
    for (const l of this.lines) {
      const near = m.on * Math.max(0, 1 - Math.abs(cy + Math.sin(l.a) * r - m.y) / 120)
      g.globalAlpha = Math.min(1, l.light * (.75 + .25 * Math.sin(t * .0008 + l.beat)) + near * .28)
      g.drawImage(l.img, cx + Math.cos(l.a) * r * .985, cy + Math.sin(l.a) * r - l.h / 2, r * l.len * (1.5 + m.speed * .9 + near * .4), l.h)
    }

    // Linha do anel: cede perto do mouse
    const path = new Path2D(), side = Math.tanh((r - Math.hypot(m.x - cx, m.y - cy)) / 45)
    for (let i = 0; i <= 240; i++) {
      const a = (i / 240) * TAU, c = Math.cos(a), s = Math.sin(a)
      const push = 34 * m.on * side * Math.exp(-(((cx + c * r - m.x) ** 2 + (cy + s * r - m.y) ** 2) / 11000))
      path[i ? 'lineTo' : 'moveTo'](cx + c * (r + push), cy + s * (r + push))
    }
    const ring = g.createConicGradient(-Math.PI / 2 + Math.sin(t * .00025) * .25, cx, cy)
    for (const [p, c] of this.colors.ring) ring.addColorStop(p, c)
    g.strokeStyle = ring; g.lineJoin = 'round'
    for (let i = 0; i < 16; i++) { g.lineWidth = 6 + i * i * .5; g.globalAlpha = .075 * (1 - i / 17) * (1 + m.on * .3); g.stroke(path) }
    g.lineWidth = 2.5; g.globalAlpha = .95; g.stroke(path)

    // Partículas: giram, fogem do mouse e voltam como mola
    const spring = .02 * step, drag = Math.pow(.91, step), scale = r / 380
    let color = -1
    for (const p of this.dots) {
      if (!this.still) p.a += p.spin * step * 16.7 * .35
      const bx = cx + Math.cos(p.a) * (r + p.d * scale), by = cy + Math.sin(p.a) * (r + p.d * scale)
      const dx = bx + p.x - m.x, dy = by + p.y - m.y, far = Math.hypot(dx, dy) || 1
      let glow = 0
      if (far < REACH && m.on > .02) {
        glow = (1 - far / REACH) * m.on
        const f = glow * glow * 1.25 * step
        p.vx += ((dx - dy * .7) / far) * f; p.vy += ((dy + dx * .7) / far) * f
      }
      p.vx = (p.vx - p.x * spring) * drag; p.vy = (p.vy - p.y * spring) * drag
      p.x += p.vx * step; p.y += p.vy * step
      if (p.color !== color) { color = p.color; g.fillStyle = this.colors.dots[color] }
      const size = p.size * (1 + glow * .9)
      g.globalAlpha = Math.min(1, p.light + glow * .6)
      g.fillRect(bx + p.x, by + p.y, size, size)
    }
    g.globalAlpha = 1
  }
}
customElements.define('light-ring', LightRing)
