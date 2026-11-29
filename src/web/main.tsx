import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { esAutonomo } from './navegar'
// Tipografía servida desde la propia aplicación. Licencia en public/licencias/.
import '@fontsource/pt-sans/latin-400.css'
import '@fontsource/pt-sans/latin-700.css'
import './estilos.css'

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// IT-21 (C3-07): la aplicación abre sin red una vez visitada. Solo con HTTPS o en este ordenador (lo exige el navegador)
// y nunca en el modo autónomo, que ya es un archivo local.
if (import.meta.env?.PROD && !esAutonomo() && 'serviceWorker' in navigator && (isSecureContext || location.hostname === 'localhost'))
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // sin Service Worker, la web funciona igual con red
  })
