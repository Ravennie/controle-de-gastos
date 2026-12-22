// Filme "Controle de Gastos". Tudo é função do tempo: seek(segundos) desenha qualquer instante.
const B = 60 / 167.995, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, p) => a + (b - a) * p
const out = p => 1 - Math.pow(1 - p, 4), expo = p => p >= 1 ? 1 : 1 - Math.pow(2, -11 * p), io = p => p < .5 ? 8 * p ** 4 : 1 - Math.pow(-2 * p + 2, 4) / 2, inq = p => p * p * p
const back = p => { if (p <= 0) return 0; const c = 1.9; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2 }
const soft = p => { if (p <= 0) return 0; const c = .35; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2 }
/** progresso de b, começando em a e durando d batidas */
const go = (b, a, d, e = out) => e(clamp((b - a) / d))
const hit = (b, a, d = 1) => b < a ? 0 : Math.exp(-(b - a) / d * 3.2)
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const brl = c => 'R$\u00a0' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
const money = (el, c) => { const [a, z] = brl(Math.round(c)).split(','); el.innerHTML = `${a}<span class="cents">,${z}</span>` }

for (const n in TELAS) $('#' + n).innerHTML = TELAS[n]
const rects = new Map(), W = { inicio: $('#inicio'), parcelas: $('#parcelas'), planilha: $('#planilha'), reduzir: $('#reduzir') }
const rect = e => rects.get(e) ?? (rects.set(e, (r => ({ x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }))(e.getBoundingClientRect())), rects.get(e))
const I = { quick: $('.quick-add'), free: $('.free'), where: $('.where', W.inicio), mini: $('.col > section:last-child'), ledger: $('.ledger'), top: $('.top'), nav: $('.nav', W.inicio) }
const amount = $('.amount', I.quick), what = $('.what', I.quick), add = $('.add', I.quick), status = $('[role=status] span', I.quick), undo = $('[role=status] button', I.quick)
const big = $('.big', I.free), outTile = $('.coral p', I.free), flow = $$('.flow i', I.free), keys = $$('.flow-key dd', I.free), entries = $('.entries')
const pizza = $$('.list li', I.ledger).find(l => l.textContent.includes('Pizza')), arcs = $$('.arc', I.where), legend = $$('.legend button', I.where), center = $('.donut-center', I.where), donut = $('.donut svg', I.where)
const lead = $('.lead', W.parcelas), plans = $$('.plan', W.parcelas), loads = $$('.load i', lead).map(e => [e, parseFloat(e.style.height)])
const planBig = $('.big', lead), wide = $('.wide'), stats = $('.stats'), bars = $$('.col-bar i', wide).map(e => [e, parseFloat(e.style.height)]), cols = $$('thead button', wide), body = $$('tbody tr', wide)
const cutLead = $('.lead', W.reduzir), cut = $$('.split', W.reduzir)[1].children[0], switches = $$('.switch', cut), cutBig = $('.big', cutLead), [cutTop, cutSub] = $$('.sub', cutLead)
$('.spend', W.reduzir).style.display = 'none'; $$('.split', W.reduzir)[1].children[1].style.visibility = 'hidden'
cutTop.textContent = 'Você liberaria por ano'
for (const e of [...Object.values(I), pizza, lead, ...plans, wide, stats, cutLead, cut, add, bars[1][0], entries]) rect(e)
rects.set(entries, { ...rect(entries), max: entries.scrollHeight - entries.clientHeight })
for (const n of ['parcelas', 'planilha', 'reduzir']) $('.nav', W[n]).style.visibility = 'hidden'

/** posiciona um painel real pelo centro, na escala pedida */
const place = (e, cx, cy, s = 1, rz = 0, op = 1, rx = 0, ry = 0) => { const r = rect(e); e.style.transform = `translate(${cx - r.cx}px,${cy - r.cy}px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${rz}deg) scale(${s})`; e.style.opacity = op }
const nudge = (e, x, y, s = 1, rz = 0, op = 1) => { e.style.transform = `translate(${x}px,${y}px) rotate(${rz}deg) scale(${s})`; e.style.opacity = op }
const show = (e, on) => { e.style.visibility = on ? 'visible' : 'hidden'; return on }
const cam = (w, fx, fy, s, x, y, rot = 0) => { w.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg) scale(${s}) translate(${-fx}px,${-fy}px)` }

// ---------- letreiros ----------
const LINES = [
  { t: 'Gastou?', a: .15, z: 5.95, y: 150, s: 132 }, { t: 'Anotou.', a: 6, z: 7.8, y: 150, s: 132, snap: 1 },
  { t: 'Seu mês inteiro numa tela.', a: 8.7, z: 15.6, y: 52, s: 84 },
  { t: 'Pra onde foi cada real.', a: 16.5, z: 23.6, y: 92, s: 96 },
  { t: 'Quando cada parcela acaba.', a: 24.5, z: 31.6, y: 92, s: 96 },
  { t: 'E os próximos 12 meses.', a: 32.5, z: 38.3, y: 92, s: 96 },
  { t: 'Janeiro apertou?', a: 40.1, z: 42.9, y: 450, s: 170 }, { t: 'Testa um corte.', a: 43, z: 49.7, y: 450, y2: 74, move: 44.1, s: 170, s2: 96, snap: 1 },
  { t: 'Tudo criptografado.', a: 50.2, z: 53.6, y: 92, s: 96 },
  { t: 'Só você abre.', a: 54, z: 57.8, y: 440, s: 104 },
  { t: 'De graça.', a: 58, z: 63.8, y: 446, s: 168, snap: 1 },
  { t: 'Controle de Gastos', a: 64, z: 99, y: 474, s: 86, snap: 1 },
].map(l => { const e = document.createElement('div'); e.className = 'line'; e.innerHTML = l.t.split(' ').map(w => `<span>${w}</span>`).join(' '); $('#type').append(e); return { ...l, e, w: $$('span', e) } })
function type(b) {
  for (const l of LINES) {
    if (!show(l.e, b >= l.a - .05 && b < l.z)) continue
    const m = l.move ? go(b, l.move, 1.1, io) : 0, exit = l.z > 90 ? 0 : go(b, l.z - .5, .5, inq)
    l.e.style.fontSize = l.s + 'px'; l.e.style.top = l.y + 'px'
    l.e.style.transform = `translateY(${mix(0, (l.y2 ?? l.y) - l.y - (l.s - (l.s2 ?? l.s)) * .55, m) - exit * 70}px) scale(${mix(1, (l.s2 ?? l.s) / l.s, m)})`
    l.w.forEach((w, i) => {
      const p = clamp((b - l.a - i * (l.snap ? .14 : .3)) / (l.snap ? .8 : 1)), q = back(p)
      w.style.transform = l.snap ? `scale(${mix(1.35, 1, out(p))})` : `translateY(${mix(84, 0, q)}px) rotate(${mix(5, 0, q)}deg)`
      w.style.opacity = clamp(p * 3.5) * (1 - exit); const f = mix(16, 0, clamp(p * 1.7)) + exit * 14; w.style.filter = f > .2 ? `blur(${f.toFixed(2)}px)` : 'none'
    })
  }
}

// ---------- cenas ----------
const DIG = [0, 6, 62, 625, 6250], NAME = 'Pizza', TAP = 6
function sceneHome(b) {
  if (!show(W.inicio, b < 25)) return
  const q = rect(I.quick), w = rect(I.where), beat = hit(b, Math.floor(b / 2) * 2, 2)
  // câmera: bloco laranja → tela inteira → rosca → sai para cima
  const p1 = go(b, 7.75, 1.7, x => x < .16 ? -.055 * Math.sin(x / .16 * Math.PI) : expo((x - .16) / .84)), p2 = go(b, 15.75, 1.35, io), p3 = go(b, 23.7, .9, inq)
  const start = go(b, -.5, 1.4, back), s0 = 1.98 * mix(.8, 1, start) + b * .008
  let fx = mix(q.cx, 960, p1), fy = mix(q.cy, 540, p1), s = mix(s0, .815 + (b - 9) * .0022, p1), y = mix(610, 612, p1), x = 960
  const zoom = go(b, 9.9, 1.3, io) * (1 - go(b, 13, 1.2, io)), fr = rect(I.free); fx = mix(fx, fr.cx + 330, zoom); fy = mix(fy, fr.y + 300, zoom); s = mix(s, 1.42, zoom)
  const s2 = Math.min(1560 / w.w, 720 / w.h) + (b - 16) * .006
  fx = mix(fx, w.cx, p2); fy = mix(fy, w.cy, p2); s = mix(s, s2, p2); y = mix(y, 620, p2) - p3 * 1300
  cam(W.inicio, fx, fy, s, x, y, mix(-5, 0, start) * (1 - p1) + Math.sin(clamp((b - 7.9) / 2) * Math.PI) * -1.6)
  // painéis entram de fora, um por meia batida
  const fly = (e, at, dx, dy, r) => { const p = go(b, at, 1.7, back), away = go(b, 15.75, 1, inq); nudge(e, mix(dx, 0, p) + Math.sign(dx) * away * 500, mix(dy, 0, p) + (dx ? 0 : Math.sign(dy) * away * 400), mix(.8, 1, p) + beat * .006, mix(r, 0, p), clamp((b - at) * 3) * (1 - away)) }
  fly(I.free, 8, -1300, 120, -14); fly(I.ledger, 8.35, 1300, 160, 14); fly(I.mini, 9, 0, 900, 6); fly(I.top, 9.3, 0, -500, 0); fly(I.nav, 9.5, 0, -400, 0); I.top.style.opacity *= 1 - zoom; I.nav.style.opacity *= 1 - zoom
  { const p = go(b, 8.7, 1.7, soft); nudge(I.where, 0, mix(1000, 0, p), mix(.8, 1, p) + (b < 16 ? beat * .006 : 0), mix(-7, 0, p), clamp((b - 8.7) * 3)) }
  const tap = hit(b, TAP, .9), awayQ = go(b, 15.75, 1, inq); nudge(I.quick, 0, -awayQ * 500, 1 + (b < 8 ? tap * .035 : beat * .006), 0, 1 - awayQ)
  // digitação e lançamento
  const n = b < TAP ? DIG[clamp(Math.floor((b - 1) / .45) + 1, 0, 4)] : 0, k = b < TAP ? clamp(Math.floor((b - 3.1) / .3) + 1, 0, 5) : 0
  amount.value = brl(n); what.value = NAME.slice(0, k)
  status.textContent = b >= TAP ? 'Pizza, R$\u00a062,50, entrou em Alimentação.' : k > 4 ? 'Vai entrar em Alimentação.' : 'A categoria é preenchida pelo nome.'; undo.style.display = b >= TAP ? '' : 'none'
  amount.style.outline = b > .8 && b < 3 ? '2px solid #f4efee' : 'none'; what.style.outline = b >= 3 && b < 5.3 ? '2px solid #f4efee' : 'none'
  add.style.transform = `scale(${1 - .1 * go(b, TAP - .18, .18) * (1 - go(b, TAP, .9, back))})`; add.style.boxShadow = `0 0 0 ${(1 - tap) * 46 * (tap > 0)}px rgba(244,239,238,${tap * .5})`
  // o gasto chega nos números
  const c = go(b, 10.6, 1.7, io); money(big, mix(291960, 285710, c)); money(outTile, mix(583040, 589290, c)); big.style.transform = `scale(${1 + hit(b, 12, 1.4) * .09 * (b < 16)})`; big.style.transformOrigin = '0 50%'
  const paid = mix(538420, 544670, c), left = mix(291960, 285710, c), grow = go(b, 9.2, 2.2); [paid, 44620, left].forEach((v, i) => { flow[i].style.width = v / 8750 * grow + '%'; keys[i].textContent = brl(Math.round(v)) })
  const P = rect(pizza), E = rect(entries), end = clamp(P.y - E.y - E.h * .55, 0, E.max); entries.scrollTop = end * go(b, 12.6, 1.4, io)
  const z = go(b, 13.9, 1.1, back); pizza.style.transform = `scale(${mix(.6, 1, z)})`; pizza.style.opacity = clamp((b - 13.9) * 3); pizza.style.background = `rgba(227,75,38,${.55 * go(b, 13.9, .4) * (1 - go(b, 15, 1.2))})`; pizza.style.borderRadius = '18px'; pizza.style.boxShadow = '0 0 0 8px ' + pizza.style.background
  // rosca: desenha, depois cada fatia salta com o seu valor
  const sweep = go(b, 9.3, 2.6, io) * 360; donut.style.maskImage = sweep < 360 ? `conic-gradient(#000 ${sweep}deg, transparent ${sweep + 1}deg)` : 'none'
  donut.style.transform = `rotate(${mix(-90, 0, go(b, 9.3, 2.8)) + mix(0, 360, go(b, 15.9, 2, io))}deg)`
  const on = b >= 18 ? Math.min(2, Math.floor((b - 18) / 2)) : -1, V = [[317000, 'Fixas'], [107040, 'Parcelas'], [165250, 'Variáveis']], ang = [.538, 1.257, 1.72].map((_, i, a) => { const f = V.map(v => v[0] / 589290); return (f.slice(0, i).reduce((x, y) => x + y, 0) + f[i] / 2) * Math.PI * 2 })
  arcs.forEach((a, i) => { const pop = i === on ? go(b, 18 + i * 2, .7, back) : i === on - 1 ? 1 - go(b, 18 + on * 2, .4) : 0; a.setAttribute('transform', `translate(${Math.sin(ang[i]) * pop * 9} ${-Math.cos(ang[i]) * pop * 9})`); a.setAttribute('opacity', on < 0 ? 1 : i === on ? 1 : .3) })
  legend.forEach((l, i) => { const h = i === on ? go(b, 18 + i * 2, .7, back) : 0; l.style.transform = `scale(${1 + h * .035})`; l.style.opacity = on < 0 ? 1 : mix(.45, 1, i === on ? 1 : 0) })
  $('small', center).textContent = on < 0 ? 'Saídas' : V[on][1]; money($('strong', center), on < 0 ? mix(583040, 589290, c) : V[on][0]); center.style.transform = `scale(${1 + (on >= 0 ? hit(b, 18 + on * 2, 1) * .16 : 0)})`
}
const DONE = [8, 2, 4], TOT = [10, 6, 10], GO = [25.6, 27, 28]
function scenePlans(b) {
  if (!show(W.parcelas, b >= 23.7 && b < 33)) return
  const x = go(b, 31.7, .9, inq), L = rect(lead), P = rect(plans[0]), beat = hit(b, Math.floor(b / 2) * 2, 2) * .007
  const sL = 660 / L.h, sP = 200 / P.h, wL = L.w * sL, wP = P.w * sP, x0 = (1920 - wL - wP - 36) / 2
  const a = go(b, 23.9, 1.8, soft); place(lead, x0 + wL / 2 - x * 2200, mix(1700, 620, a), sL + beat, mix(-9, 0, a))
  plans.forEach((e, i) => {
    const p = go(b, 24.2 + i * .35, 1.8, soft), end = GO[i] + DONE[i] * .16
    place(e, x0 + wL + 36 + wP / 2 - x * (2400 + i * 200), mix(1800, 390 + i * 230, p), sP + beat + hit(b, end, 1) * .035, mix(9, 0, p))
    const n = clamp(Math.floor((b - GO[i]) / .16) + 1, 0, DONE[i])
    $$('.blocks i', e).forEach((c, j) => { const born = GO[i] + j * .16, lit = j < n, nx = j === DONE[i] && b >= end; c.className = lit ? 'on' : nx ? 'next' : ''; c.style.transform = `scaleY(${1 + (j <= DONE[i] ? hit(b, born, .9) : 0) * 1.7})` })
    $('.count strong', e).textContent = n
    const f = $('.plan-foot span:last-child', e), h = go(b, end + .2, .8, back); f.style.transform = `scale(${1 + h * .12})`; f.style.transformOrigin = '100% 50%'; f.style.color = h > .3 ? '#f4aa91' : ''
  })
  loads.forEach(([e, h], i) => { e.style.height = h * go(b, 25 + i * .16, 1.2, soft) + '%' })
  money(planBig, 392680 * go(b, 24.6, 3, io))
}
const JAN = 39.2
function sceneYear(b) {
  const f = $('#flood'); show(f, b >= JAN && b < 45.4)
  if (show(W.planilha, b >= 31.7 && b < 40.2)) {
    const r = rect(wide), a = go(b, 31.8, 1.6, expo), s = 1840 / r.w, z = go(b, 37.8, 1.4, io), jan = rect(bars[1][0])
    stats.style.visibility = 'hidden'; const X = 960, Y = 625
    // aproxima de janeiro
    const jx = (jan.cx - r.cx) * s + X, jy = (jan.y + jan.h - r.cy) * s + Y
    W.planilha.style.transform = `translate(${mix(0, 960 - jx, z)}px,${mix(0, 600 - jy, z)}px) scale(${mix(1, 2.8, z)})`; W.planilha.style.transformOrigin = `${jx}px ${jy}px`
    place(wide, mix(3100, X, a), Y, s, mix(3, 0, a))
    bars.forEach(([e, h], i) => { const p = go(b, 32.6 + i * .3, 1.3, soft); e.style.height = h * p + '%'; e.style.filter = i === 1 ? `brightness(${1 + hit(b, 37, 1.4) * .7})` : ''; e.style.opacity = i === 1 ? 1 : mix(1, .35, go(b, 36.9, .6)) })
    cols.forEach((c, i) => { const p = go(b, 32.8 + i * .3, .9, back); for (const t of $$('small,strong', c)) { t.style.opacity = clamp((b - 32.8 - i * .3) * 3); t.style.transform = `translateY(${mix(26, 0, p)}px) scale(${i === 1 ? 1 + go(b, 37, .8, back) * .3 : 1})`; if (i === 1) t.style.color = b >= 37 ? '#ff9478' : '' } })
    body.forEach((t, i) => { t.style.opacity = go(b, 34 + i * .4, .9); t.style.transform = `translateX(${mix(260, 0, go(b, 34 + i * .4, 1.2))}px)` })
  }
  // a barra de janeiro vira a cena seguinte
  const p = go(b, JAN, .9, inq), u = go(b, 44, 1.2, io), w = mix(rect(bars[1][0]).w * 1840 / rect(wide).w * 2.8, 2200, p), h = mix(40, 1400, p)
  f.style.width = w + 'px'; f.style.height = h + 'px'; f.style.left = 960 - w / 2 + 'px'; f.style.top = mix(580, 540, p) - h / 2 - u * 1400 + 'px'; f.style.borderRadius = mix(28, 60, u) + 'px'; f.style.transform = `rotate(${u * -5}deg)`
}
const FLIP = [45.6, 46.6, 47.6], SAVE = [13990, 5990, 2390]
const GLY = 'A7#x9Kf%2Qz&8Rb$4Lm@6Tw*3Hd=1Vp+5Ns/0Cy'
let texts
function sceneCut(b) {
  if (!show(W.reduzir, b >= 43.9 && b < 53.3)) return
  const A = rect(cutLead), C = rect(cut), beat = hit(b, Math.floor(b / 2) * 2, 2) * .006, a = go(b, 44.65, 1.3, soft), c = go(b, 44.8, 1.3, soft), v = go(b, 52, 1.2, inq), s = 1260 / C.w
  const pay = hit(b, 48, 1.6) * .05
  place(cutLead, 960, mix(mix(1500, 322, a), 540, v), mix(1260 / A.w + beat + pay, .02, v), v * -50, 1 - v * v); place(cut, 960, mix(mix(1900, 322 + A.h * 1260 / A.w / 2 + 26 + C.h * s / 2, c), 540, v), mix(s + beat, .02, v), v * 60, 1 - v * v)
  let year = 0, month = 0
  switches.forEach((w, i) => { const p = go(b, FLIP[i], .45, back); w.checked = b >= FLIP[i] + .1; w.style.setProperty('--k', p); w.parentElement.style.transform = `scale(${1 + hit(b, FLIP[i], .9) * .035})`; const g = go(b, FLIP[i], .9); year += SAVE[i] * 12 * g; month += SAVE[i] * g })
  if (texts) for (const [n, t] of texts) n.data = t
  cutBig.textContent = brl(Math.round(year)); cutSub.textContent = `${brl(Math.round(month))} a mais de folga por mês`; cutBig.style.fontVariantNumeric = 'tabular-nums'
  if (b >= 50) { // tudo vira código
    texts = []; let k = 0; for (const root of [cutLead, cut]) { const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (it.nextNode()) texts.push([it.currentNode, it.currentNode.data]) }
    for (const [n, t] of texts) n.data = [...t].map(ch => { k++; return ch === ' ' || rnd(k) > (b - 50) / 1.5 ? ch : GLY[Math.floor(rnd(k * 3.7 + Math.floor(b * 3) * 17) * GLY.length)] }).join('')
  } else texts = null
}

// ---------- luz ----------
const TAU = Math.PI * 2, COL = ['#aadae6', '#f4efee', '#cdbbb9', '#f05026', '#f4aa91'], gs = i => (rnd(i) + rnd(i + .31) + rnd(i + .57) + rnd(i + .83) - 2) / 1.2
const trails = ['170,218,230', '244,239,238', '73,150,170', '240,80,38', '244,170,145'].map(rgb => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); for (let y = 0; y < 32; y++) { const k = g.createLinearGradient(0, 0, 256, 0), s = Math.exp(-(((y - 15.5) / 7) ** 2)); for (const [p, a] of [[0, 0], [.04, 1], [.35, .42], [.7, .1], [1, 0]]) k.addColorStop(p, `rgba(${rgb},${a * s})`); g.fillStyle = k; g.fillRect(0, y, 256, 1) } return c })
const DOTS = Array.from({ length: 5200 }, (_, i) => { const a = rnd(i + 1) * TAU, warm = Math.sin(a) > .2 && Math.cos(a) > -.8, r = rnd(i + 9.1); return { a, d: gs(i * 1.7 + 3) * (rnd(i + 5.5) < .3 ? 64 : 18), z: 1 + rnd(i + 2.2) * 2, l: .18 + rnd(i + 7.7) * .78, sp: .25 + rnd(i + 4.4), c: warm ? (r < .7 ? 3 : 4) : (r < .6 ? 0 : r < .85 ? 1 : 2), k: .4 + rnd(i + 6.6) * 1.6, t: gs(i * 2.3 + 40) } }).sort((p, q) => p.c - q.c)
const BURST = [[53, 1.1], [58, 1], [64, 1.35]], g1 = $('#rays').getContext('2d'), g2 = $('#ring').getContext('2d')
/** Rajadas de luz que acompanham as trocas de cena. [batida, direção] */
const RAYS = [[7.9, 'z'], [15.7, 'z'], [23.7, 'y'], [31.7, 'x'], [43.9, 'y'], [52.4, 'z'], [58, 'z'], [64, 'z']]
function light(b) {
  g1.clearRect(0, 0, 1920, 1080); g1.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 26; i++) { const sp = 90 + rnd(i) * 260, x = 2100 - ((rnd(i + 20) * 2900 + b * sp * .5) % 2900); g1.globalAlpha = .1 + rnd(i + 3) * .16; g1.drawImage(trails[i % 5], x, rnd(i + 50) * 1080, 400 + rnd(i + 8) * 500, 6 + rnd(i + 4) * 26) }
  for (const [at, dir] of RAYS) { const t = (b - at) / 2; if (t < 0 || t > 1) continue
    for (let i = 0; i < 46; i++) { const u = clamp((t - rnd(i + at) * .3) / .7); if (u <= 0 || u >= 1) continue; const e = out(u); g1.save(); g1.globalAlpha = Math.sin(u * Math.PI) * (.35 + rnd(i) * .6)
      if (dir === 'z') { g1.translate(960, 560); g1.rotate(rnd(i + at * 2) * TAU); g1.drawImage(trails[i % 5], 200 + e * 1000, 0, 560 * (1 - u * .5), 5 + rnd(i + 2) * 20) }
      else { if (dir === 'y') { g1.translate(960, 540); g1.rotate(Math.PI / 2); g1.translate(-540, -960) } const span = dir === 'y' ? 1080 : 1920, wide = dir === 'y' ? 1920 : 1080; g1.drawImage(trails[i % 5], mix(span + 200, -1100, e), rnd(i + at * 3) * wide, 1000, 5 + rnd(i + 2) * 26) }
      g1.restore() } }
  g2.clearRect(0, 0, 1920, 1080); const S = $('#shade'); if (!show(S, b > 52.9)) return
  const born = go(b, 52.9, 1.8, back), beat = hit(b, Math.floor(b / 2) * 2, 2) * (b < 64), cx = 960, cy = 540, r = 410 * born * (1 + beat * .022 + go(b, 63, 1, inq) * -.12 * (b < 64) + hit(b, 58, 2) * .05 + hit(b, 64, 2.4) * .09), fade = clamp((b - 52.9) * 2)
  S.style.opacity = fade; g2.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 34; i++) { const a = (rnd(i + 70) - .5) * 2.6, warm = a > .1 ? rnd(i + 33) < .8 : rnd(i + 33) < .12; g2.globalAlpha = fade * Math.min(1, (.14 + rnd(i + 12) * .3) * (.8 + .25 * Math.sin(b * .5 + i)) + beat * .1); const h = 8 + rnd(i + 90) * 34; g2.drawImage(trails[warm ? (rnd(i) < .6 ? 3 : 4) : i % 3], cx + Math.cos(a) * r * .985, cy + Math.sin(a) * r - h / 2, r * (.5 + rnd(i + 14)) * (1.6 + beat * .5), h) }
  const ring = g2.createConicGradient(-Math.PI / 2 + b * .05, cx, cy); for (const [p, c] of [[0, '#e6f2f5'], [.16, '#82c3d4'], [.3, '#f08a68'], [.45, '#f05026'], [.58, '#e8694a'], [.7, '#cda096'], [.85, '#4996aa'], [1, '#e6f2f5']]) ring.addColorStop(p, c)
  g2.strokeStyle = ring; g2.beginPath(); g2.arc(cx, cy, Math.max(r, 1), 0, TAU); for (let i = 0; i < 16; i++) { g2.lineWidth = 6 + i * i * .5; g2.globalAlpha = fade * .075 * (1 - i / 17) * (1 + beat * .5); g2.stroke() } g2.lineWidth = 3; g2.globalAlpha = fade * .95; g2.stroke()
  let push = 0; for (const [at, k] of BURST) if (b > at) { const x = (b - at) * B; push += k * 9 * x * Math.exp(-3.6 * x) }
  let c = -1; for (const p of DOTS) { const a = p.a + p.sp * b * .012 + push * p.t * .16, q = r + p.d * r / 380 + push * 125 * p.k * (p.t > -.25 ? 1 : -.8); if (p.c !== c) { c = p.c; g2.fillStyle = COL[c] } g2.globalAlpha = fade * p.l; const z = p.z * (1 + push * .35); g2.fillRect(cx + Math.cos(a) * q, cy + Math.sin(a) * q, z, z) }
}

function seek(sec) {
  const b = sec / B
  $('#bg').style.transform = `translate(${Math.sin(b * .09) * 40}px,${Math.cos(b * .07) * 26}px) scale(${1.05 + Math.sin(b * .05) * .02})`
  sceneHome(b); scenePlans(b); sceneYear(b); sceneCut(b); light(b); type(b)
  // ponteiro chega ao botão Adicionar no toque
  const P = $('#pointer'); if (show(P, b > 4 && b < 8)) { const q = rect(I.quick), a = rect(add), s = 1.98 + b * .008, tx = 960 + (a.cx - q.cx) * s, ty = 610 + (a.cy - q.cy) * s, p = go(b, 4.3, 1.5, io), o = go(b, 7.2, .8, inq); P.style.transform = `translate(${mix(1960, tx - 14, p) + o * 300}px,${mix(1120, ty - 6, p) + o * 500}px) scale(${1 - .16 * go(b, TAP - .2, .2) * (1 - go(b, TAP, .6))})` }
  // frase-senha
  const K = $('#pass'); if (show(K, b >= 54.4 && b < 58)) { const p = go(b, 54.4, 1, back), n = clamp(Math.floor((b - 55) / .25) + 1, 0, 11), x = go(b, 57.5, .5, inq); K.firstChild.textContent = '•'.repeat(n); K.style.opacity = clamp((b - 54.4) * 3) * (1 - x); K.style.transform = `translateY(${mix(60, 0, p)}px) scale(${1 + hit(b, 57.25, .8) * .06})`; K.style.borderColor = b > 57.25 ? '#a3d0db' : '#7d9098' }
  const T = $('#cta'); if (show(T, b >= 65)) { const p = go(b, 65, 1.4, back); T.style.transform = `scale(${mix(.4, 1, p)})`; T.style.opacity = clamp((b - 65) * 3) }
}
window.seek = seek; window.B = B
window.ready = document.fonts.load('600 20px "Inter Variable"').then(() => document.fonts.ready)
if (location.hash === '#play') ready.then(() => { const t0 = performance.now(); const f = () => { seek(((performance.now() - t0) / 1000) % 26.4); requestAnimationFrame(f) }; f() })
