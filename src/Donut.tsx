import { useState, type ReactNode } from 'react'
import { brl } from './lib/finance'

export interface Slice { key: string; label: string; value: number; tone?: string }
const OUT = 97, IN = 69, ROUND = 5, GAP = 1.1

/** Setor de anel recuado: o contorno da mesma cor, com junta redonda, completa a forma e arredonda os cantos. */
function sector(from: number, to: number) {
  const half = (to - from) / 2, round = Math.max(0.4, Math.min(ROUND, half * IN - GAP)) // fatia fina, canto menor
  const r1 = OUT - round, r0 = IN + round
  const at = (r: number, a: number) => `${(100 + r * Math.sin(a)).toFixed(2)},${(100 - r * Math.cos(a)).toFixed(2)}`
  const inset = (r: number) => Math.min((round + GAP) / r, half * 0.98)
  const [a1, b1, a0, b0] = [from + inset(r1), to - inset(r1), from + inset(r0), to - inset(r0)]
  return { strokeWidth: round * 2, d: `M${at(r1, a1)}A${r1},${r1} 0 ${b1 - a1 > Math.PI ? 1 : 0} 1 ${at(r1, b1)}L${at(r0, b0)}A${r0},${r0} 0 ${b0 - a0 > Math.PI ? 1 : 0} 0 ${at(r0, a0)}Z` }
}

export function Donut({ slices, total, children }: { slices: Slice[]; total: number; children: (picked?: Slice) => ReactNode }) {
  const [key, setKey] = useState<string>()
  const list = slices.filter(s => s.value > 0)
  const picked = list.find(s => s.key === key)
  const hover = (k?: string) => ({ onPointerEnter: (e: { pointerType: string }) => { if (e.pointerType === 'mouse') setKey(k) }, onPointerLeave: (e: { pointerType: string }) => { if (e.pointerType === 'mouse') setKey(undefined) } })
  const percent = (v: number) => { const p = (v / total) * 100; return `${p.toFixed(p < 10 && p % 1 ? 1 : 0).replace('.', ',')}%` }
  let at = 0
  return <>
    <div className="donut">
      <svg viewBox="0 0 200 200" aria-hidden>
        <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="currentColor" fillOpacity=".08" /><rect width="2.4" height="6" fill="#8b8b90" fillOpacity=".75" /></pattern></defs>
        {list.length < 2 && <circle cx="100" cy="100" r={(OUT + IN) / 2} strokeWidth={OUT - IN} className={`whole ${list[0]?.tone ?? list[0]?.key ?? 'none'}`} />}
        {list.length > 1 && list.map(s => {
          const from = at; at += (s.value / total) * Math.PI * 2
          return <path key={s.key} {...sector(from, at)} className={`arc ${s.tone ?? s.key}`} opacity={picked && picked !== s ? 0.3 : 1} onClick={() => setKey(s.key)} {...hover(s.key)} />
        })}
      </svg>
      <div className="donut-center" aria-live="polite">{children(picked)}</div>
    </div>
    <ul className="legend">{list.map(s => (
      <li key={s.key}><button aria-pressed={key === s.key} onClick={() => setKey(o => (o === s.key ? undefined : s.key))}><i className={s.tone ?? s.key} /><span>{s.label}</span><strong>{brl(s.value)}</strong><small>{percent(s.value)}</small></button></li>
    ))}</ul>
  </>
}
