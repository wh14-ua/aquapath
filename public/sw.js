// Service Worker de AquaPath (IT-21, C3-07, DF-132).
// Guarda la APLICACIÓN para que abra sin red. La API va SIEMPRE a la red: sin conexión, la página enseña el último
// dato que ya guardaba, rotulado como no confirmado (propuesta §11: «nada se presenta como vigente»).
const VERSION = 'aquapath-v1'
const BASICOS = ['/', '/manifest.webmanifest', '/favicon.svg', '/icono-192.png', '/icono-512.png', '/audio/aviso-cierre.wav']

/** Archivos que pide la página principal (JS, CSS y fuentes con huella en el nombre). */
async function recursosDe(respuesta) {
  const html = await respuesta.clone().text()
  return [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
}

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION)
      const portada = await fetch('/', { cache: 'no-store' })
      await cache.put('/', portada.clone())
      await cache.addAll([...BASICOS.slice(1), ...(await recursosDe(portada))])
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      for (const clave of await caches.keys()) if (clave !== VERSION) await caches.delete(clave)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request
  const url = new URL(peticion.url)
  // Solo lo propio y solo lecturas. La API, nunca desde la caché.
  if (peticion.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (peticion.mode === 'navigate') {
    // Rutas de la aplicación (/c/C-0001, /gestion…): primero la red; sin red, la página guardada.
    evento.respondWith(fetch(peticion).catch(async () => (await caches.match('/')) ?? Response.error()))
    return
  }
  // Recursos: lo guardado y, si no está, la red (y se guarda para la próxima vez).
  evento.respondWith(
    (async () => {
      const guardado = await caches.match(peticion)
      if (guardado) return guardado
      const respuesta = await fetch(peticion)
      if (respuesta.ok) (await caches.open(VERSION)).put(peticion, respuesta.clone())
      return respuesta
    })(),
  )
})
