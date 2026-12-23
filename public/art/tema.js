// Tema da página, definido antes de ela aparecer: escuro por padrão. Vale para o app e para o login.
{
  const light = matchMedia('(prefers-color-scheme: light)')
  const get = () => { try { return localStorage.getItem('tema') ?? 'dark' } catch { return 'dark' } }
  let choice = get()
  const shown = () => choice === 'system' ? (light.matches ? 'light' : 'dark') : choice === 'light' ? 'light' : 'dark'
  const apply = () => {
    document.documentElement.dataset.theme = shown()
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', shown() === 'light' ? '#e9e9eb' : '#0e0e10')
    dispatchEvent(new Event('tema'))
  }
  light.addEventListener('change', apply)
  addEventListener('storage', () => { choice = get(); apply() })
  window.tema = { get: () => choice, shown, set(next) { choice = next; try { localStorage.setItem('tema', next) } catch { /* vale só até fechar */ } apply() } }
  apply()
}
