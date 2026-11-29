import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Evita que otra web cargue la app dentro de un iframe (clickjacking)
if (window.top !== window.self && !import.meta.env.VITE_DEMO) {
  document.documentElement.innerText = ''
  throw new Error('La app no puede abrirse dentro de otra página')
}

if (import.meta.env.VITE_DEMO) await (await import('./demo')).seedDemo()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD && !import.meta.env.VITE_DEMO) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'))
}
