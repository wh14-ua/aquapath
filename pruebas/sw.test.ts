// IT-21 (C3-07, DF-132): el Service Worker guarda la aplicación y nunca responde a la API desde la caché.
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import vm from 'node:vm'
import { expect } from 'expect'

function entorno(red: { caida: boolean }) {
  const almacen = new Map<string, Response>()
  const oyentes: Record<string, (e: any) => void> = {}
  const pedidas: string[] = []
  const clave = (r: RequestInfo | URL) => new URL(typeof r === 'string' ? r : r instanceof URL ? r.href : r.url, 'https://obra.example').pathname
  const caches = {
    open: async () => ({
      put: async (r: RequestInfo, resp: Response) => void almacen.set(clave(r), resp),
      addAll: async (lista: string[]) => {
        for (const u of lista) almacen.set(u, new Response(`contenido de ${u}`))
      },
    }),
    match: async (r: RequestInfo) => almacen.get(clave(r))?.clone(),
    keys: async () => ['aquapath-v0', 'aquapath-v1'],
    delete: async () => true,
  }
  const fetch = async (r: RequestInfo | URL) => {
    pedidas.push(clave(r))
    if (red.caida) throw new TypeError('sin red')
    if (clave(r) === '/') return new Response('<script src="/assets/index-abc.js"></script><link href="/assets/index-abc.css">')
    return new Response(`red: ${clave(r)}`)
  }
  const self = {
    location: { origin: 'https://obra.example' },
    addEventListener: (tipo: string, f: (e: any) => void) => (oyentes[tipo] = f),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  }
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, caches, fetch, URL, Response })
  /** Lanza un evento fetch; devuelve la respuesta o null si el SW no la toma (va a la red del navegador). */
  async function pedir(ruta: string, modo = 'cors') {
    let respuesta: Promise<Response> | null = null
    oyentes.fetch({ request: { url: `https://obra.example${ruta}`, method: 'GET', mode: modo }, respondWith: (p: Promise<Response>) => (respuesta = p) })
    return respuesta ? await (respuesta as Promise<Response>).then((r) => r.text()) : null
  }
  return { oyentes, almacen, pedidas, pedir }
}

describe('IT-21 (C3-07): Service Worker', () => {
  it('al instalarse guarda la portada, sus recursos y lo básico', async () => {
    const red = { caida: false }
    const sw = entorno(red)
    let espera: Promise<unknown> = Promise.resolve()
    sw.oyentes.install({ waitUntil: (p: Promise<unknown>) => (espera = p) })
    await espera
    expect([...sw.almacen.keys()]).toEqual(expect.arrayContaining(['/', '/assets/index-abc.js', '/assets/index-abc.css', '/manifest.webmanifest', '/audio/aviso-cierre.wav']))
  })

  it('sin red abre la aplicación en cualquier ruta, pero la API nunca sale de la caché', async () => {
    const red = { caida: false }
    const sw = entorno(red)
    let espera: Promise<unknown> = Promise.resolve()
    sw.oyentes.install({ waitUntil: (p: Promise<unknown>) => (espera = p) })
    await espera
    red.caida = true
    expect(await sw.pedir('/c/C-0001', 'navigate')).toContain('/assets/index-abc.js')
    expect(await sw.pedir('/assets/index-abc.js')).toBe('contenido de /assets/index-abc.js')
    expect(await sw.pedir('/api/publicacion')).toBeNull()
    expect(await sw.pedir('/api/gestion/estado')).toBeNull()
  })
})
