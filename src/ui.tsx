import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import {
  Baby, Banknote, Bus, Car, CircleDollarSign, GraduationCap, HeartPulse, House, Landmark, Moon, PartyPopper, Plug, Repeat, ShoppingBag, ShoppingCart, Sun, Utensils, X, type LucideIcon,
} from 'lucide-react'
import { brl } from './lib/finance'

export const CATEGORIES: Record<'expense' | 'income', string[]> = {
  expense: ['Moradia', 'Contas da casa', 'Mercado', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Assinaturas', 'Compras', 'Lazer', 'Família', 'Impostos e taxas', 'Outros'],
  income: ['Salário', 'Freelance', 'Outras entradas'],
}
const ICONS: Record<string, LucideIcon> = {
  Moradia: House, 'Contas da casa': Plug, Mercado: ShoppingCart, Alimentação: Utensils, Transporte: Bus, Saúde: HeartPulse, Educação: GraduationCap,
  Assinaturas: Repeat, Compras: ShoppingBag, Lazer: PartyPopper, Família: Baby, 'Impostos e taxas': Landmark, Salário: Banknote, Carro: Car,
}
export function CategoryIcon({ name }: { name: string }) {
  const I = ICONS[name] ?? CircleDollarSign
  return <span className="avatar" aria-hidden><I size={18} strokeWidth={1.8} /></span>
}

export function Sheet({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [])
  return (
    <dialog ref={ref} className={wide ? 'modal large' : 'modal'} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === ref.current) onClose() }}>
      <div className="modal-body">
        <header className="modal-head"><h2>{title}</h2><button className="round" onClick={onClose} aria-label="Fechar"><X size={18} /></button></header>
        {children}
      </div>
    </dialog>
  )
}

export function Segments<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map(([v, text]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  )
}

const desktop = matchMedia('(min-width: 960px)')
export const useDesktop = () => useSyncExternalStore(f => { desktop.addEventListener('change', f); return () => desktop.removeEventListener('change', f) }, () => desktop.matches)

/** Valor com os centavos mais discretos. */
export function Money({ cents }: { cents: number }) {
  const [whole, dec] = brl(cents).split(',')
  return <>{whole}<span className="cents">,{dec}</span></>
}

/** Um bloco por parcela; planos longos viram uma barra contínua. */
export function Blocks({ done, total }: { done: number; total: number }) {
  return (
    <span className="blocks" role="img" aria-label={`${done} de ${total} parcelas pagas`}>
      {total <= 24
        ? Array.from({ length: total }, (_, i) => <i key={i} className={i < done ? 'on' : i === done ? 'next' : ''} />)
        : <><i className="on" style={{ flexGrow: done }} /><i style={{ flexGrow: total - done }} /></>}
    </span>
  )
}

/** Medidor da folga: coral é o que saiu, azul é o que sobra. */
export type Theme = 'dark' | 'light' | 'system'
declare global { interface Window { tema?: { get: () => Theme; shown: () => 'dark' | 'light'; set: (t: Theme) => void } } }
const onTheme = (f: () => void) => { addEventListener('tema', f); return () => removeEventListener('tema', f) }
export const useTheme = () => useSyncExternalStore(onTheme, () => window.tema?.get() ?? 'dark')
export function ThemeButton() {
  const light = useSyncExternalStore(onTheme, () => window.tema?.shown() === 'light')
  const label = light ? 'Usar tema escuro' : 'Usar tema claro'
  return <button type="button" className="theme" aria-label={label} title={label} onClick={() => window.tema?.set(light ? 'dark' : 'light')}>{light ? <Moon size={19} /> : <Sun size={19} />}</button>
}

export const Logo = () => <svg className="logo" aria-hidden viewBox="4 5 92 84"><g fill="none" strokeWidth="13" strokeLinecap="round"><path stroke="#e0007a" d="M23.13 76.87A38 38 0 0 1 65.46 15.29"/><path stroke="#8b8b90" d="M81.50 28.75A38 38 0 0 1 76.87 76.87"/><path stroke="currentColor" strokeWidth="9" d="M50 50 63.50 33.91"/></g></svg>
