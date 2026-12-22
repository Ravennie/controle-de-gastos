const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>'

// Abertura: rolar atravessa o anel. Fora da vista ele sai da página e para de gastar bateria.
const luz = $('#luz'), ring = luz.firstElementChild
const cross = () => {
  const p = Math.min(1, scrollY / (innerHeight * .85))
  luz.style.opacity = 1 - p
  if (!still) luz.style.transform = `scale(${1 + p * p * 1.8})`
  if (p === 1) ring.remove()
  else if (!ring.isConnected) luz.append(ring)
}
let queued = false
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; cross() }) } }, { passive: true })
addEventListener('resize', cross)
cross()

// Telas do app
const tabs = $$('.nav button')
const show = tab => {
  for (const t of tabs) { t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1 }
  const { tela, texto, alt } = tab.dataset, img = $('#tela img')
  $('#tela').setAttribute('aria-labelledby', tab.id)
  $('#legenda').textContent = texto
  $('#tela source').srcset = `telas/${tela}-cel.webp`
  img.src = `telas/${tela}-pc.webp`; img.alt = alt
  if (!still) img.animate([{ opacity: .2, transform: 'translateY(14px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' })
}
tabs.forEach((tab, i) => {
  tab.onclick = () => show(tab)
  tab.onkeydown = e => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const next = tabs.at(to % tabs.length); next.focus(); show(next)
  }
})

// Sistema: começa no do visitante
if (!/Windows/.test(navigator.userAgent) && /Mac|Linux|X11/.test(navigator.userAgent) && !/Android|iPhone|iPad/.test(navigator.userAgent)) $('[value=unix]').checked = true

// Copiar comandos
for (const pre of $$('pre')) {
  const b = document.createElement('button'), code = pre.firstElementChild
  b.className = 'copiar'; b.type = 'button'; b.textContent = 'Copiar'; b.setAttribute('aria-live', 'polite')
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(code.textContent + '\n'); b.textContent = 'Copiado' }
    catch { getSelection().selectAllChildren(code); b.textContent = 'Use Ctrl+C' }
    setTimeout(() => { b.textContent = 'Copiar' }, 1800)
  }
  pre.append(b)
}

// Progresso: cada passo concluído acende um arco
const steps = $$('.passo'), KEY = 'passos-feitos'
let done = new Set()
try { done = new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')) } catch {}
const at = a => `${100 + 92 * Math.sin(a)},${100 - 92 * Math.cos(a)}`
const part = Math.PI * 2 / steps.length, gap = .075
$('#arcos').innerHTML = steps.map((_, i) => `<path d="M${at(i * part + gap)}A92,92 0 0 1 ${at((i + 1) * part - gap)}"/>`).join('')
const arcs = $$('#arcos path')
const paint = () => {
  const next = steps.findIndex((_, i) => !done.has(i)), all = next < 0
  steps.forEach((s, i) => {
    const ok = done.has(i)
    s.classList.toggle('feito', ok)
    s.querySelector('.marcar').setAttribute('aria-pressed', ok)
    arcs[i].setAttribute('class', ok ? 'feito' : i === next ? 'agora' : '')
  })
  $('.progresso').classList.toggle('pronto', all)
  $('#conta').textContent = all ? 'Pronto' : `${steps.filter((_, i) => done.has(i)).length} de ${steps.length}`
  $('#agora').textContent = all ? 'Seu app está instalado' : `Agora: ${steps[next].dataset.nome.toLowerCase()}`
}
steps.forEach((s, i) => {
  const b = document.createElement('button')
  b.className = 'marcar'; b.type = 'button'; b.innerHTML = `${CHECK}Feito`
  b.setAttribute('aria-label', `Passo ${i + 1} feito`)
  b.onclick = () => {
    done.has(i) ? done.delete(i) : done.add(i)
    try { localStorage.setItem(KEY, JSON.stringify([...done])) } catch {}
    paint()
    if (done.has(i) && !still) arcs[i].animate([{ strokeWidth: '22px' }, { strokeWidth: getComputedStyle(arcs[i]).strokeWidth }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' })
  }
  s.append(b)
})
paint()
