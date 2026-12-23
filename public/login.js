const form = document.querySelector('form'), error = document.querySelector('.error'), button = document.querySelector('form button')
document.querySelector('.theme').addEventListener('click', () => tema.set(tema.shown() === 'light' ? 'dark' : 'light'))
form.addEventListener('submit', async e => {
  e.preventDefault()
  button.disabled = true; error.hidden = true
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) })
    if (r.ok) return location.replace('/')
    error.textContent = (await r.json().catch(() => ({}))).error || 'O servidor não respondeu como esperado.'
  } catch { error.textContent = 'Sem conexão com a internet.' }
  error.hidden = false; button.disabled = false
})
