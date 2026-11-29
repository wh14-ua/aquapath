// Fusión IT-02: estado guardado en disco y reinicio del servidor.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { expect } from 'expect'
import { ErrorDeAlmacen, guardarEstado, leerEstado } from '../servidor/almacen'
import { crearAplicacion } from '../servidor/app'
import { estadoInicial } from '../src/dominio/semilla'

const PIN = '123456'
let carpeta: string
let archivo: string
let servidor: Server | null = null
let app: ReturnType<typeof crearAplicacion> | null = null

beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), 'aquapath-'))
  archivo = join(carpeta, 'datos', 'estado.json')
})

afterEach(async () => {
  await parar()
  rmSync(carpeta, { recursive: true, force: true })
})

async function arrancar() {
  app = crearAplicacion({ pin: PIN, dist: 'no-existe', archivo })
  servidor = createServer(app.manejar)
  await new Promise<void>((r) => servidor!.listen(0, r))
  return `http://localhost:${(servidor!.address() as AddressInfo).port}`
}

async function parar() {
  app?.cerrar()
  if (servidor) {
    servidor.closeAllConnections()
    await new Promise((r) => servidor!.close(r))
  }
  servidor = null
  app = null
}

const pedir = async (base: string, ruta: string, cuerpo?: unknown) => {
  const r = await fetch(base + ruta, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: { 'x-pin': PIN },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  })
  return { codigo: r.status, datos: await r.json() }
}

describe('fusión IT-02: almacén', () => {
  it('sin archivo devuelve null y guardar crea la carpeta', () => {
    expect(leerEstado(archivo)).toBe(null)
    guardarEstado(archivo, estadoInicial(new Date()))
    expect(leerEstado(archivo)?.tramos).toHaveLength(6)
  })

  it('la escritura no deja temporales', () => {
    guardarEstado(archivo, estadoInicial(new Date()))
    guardarEstado(archivo, estadoInicial(new Date()))
    expect(readdirSync(join(carpeta, 'datos'))).toEqual(['estado.json'])
  })

  it('un archivo roto o con otra forma no se carga', () => {
    guardarEstado(archivo, estadoInicial(new Date()))
    writeFileSync(archivo, '{"version":')
    expect(() => leerEstado(archivo)).toThrow(ErrorDeAlmacen)
    writeFileSync(archivo, JSON.stringify({ version: 3, tramos: [] }))
    expect(() => leerEstado(archivo)).toThrow(ErrorDeAlmacen)
    const e = estadoInicial(new Date())
    e.tramos[0].nodos = ['N-ESP', 'N-NOEXISTE']
    writeFileSync(archivo, JSON.stringify(e))
    expect(() => leerEstado(archivo)).toThrow(ErrorDeAlmacen)
  })

  it('el servidor no arranca con un estado roto', () => {
    guardarEstado(archivo, estadoInicial(new Date()))
    writeFileSync(archivo, 'no es json')
    expect(() => crearAplicacion({ pin: PIN, archivo })).toThrow(ErrorDeAlmacen)
  })
})

describe('fusión IT-02: reinicio del servidor', () => {
  it('guarda la semilla al arrancar por primera vez', async () => {
    await arrancar()
    expect(JSON.parse(readFileSync(archivo, 'utf8')).tramos).toHaveLength(6)
  })

  it('un cierre y un aviso sobreviven al reinicio', async () => {
    let base = await arrancar()
    expect((await pedir(base, '/api/gestion/tramos/T-04/cerrar', {})).codigo).toBe(200)
    expect((await pedir(base, '/api/reportes', { nodo: 'N-SS', categoria: 'valla', texto: 'Valla caída' })).codigo).toBe(201)
    const version = (await pedir(base, '/api/publicacion')).datos.publicacion.version
    await parar()

    base = await arrancar()
    const { datos } = await pedir(base, '/api/gestion/estado')
    expect(datos.estado.tramos.find((t: any) => t.id === 'T-04').estado).toBe('cerrado')
    expect(datos.estado.incidencias.some((i: any) => i.texto === 'Valla caída')).toBe(true)
    expect(datos.estado.version).toBe(version)
  })

  it('un sensor armado queda sin conexión y su tramo sin comprobar tras reiniciar (DF-14)', async () => {
    let base = await arrancar()
    await pedir(base, '/api/gestion/sensor', { tramo: 'T-04', tipo: 'armar', deteccion: true })
    await parar()

    base = await arrancar()
    const { datos } = await pedir(base, '/api/gestion/estado')
    expect(datos.estado.sensores['T-04'].sinConexion).toBe(true)
    const t = datos.estado.tramos.find((x: any) => x.id === 'T-04')
    expect(t.estado).toBe('sin_verificar')
    expect(t.motivoEstado).toBe('sensor_sin_conexion')
  })

  it('reiniciar la demo también se guarda', async () => {
    let base = await arrancar()
    await pedir(base, '/api/gestion/tramos/T-04/cerrar', {})
    await pedir(base, '/api/gestion/reiniciar', {})
    await parar()
    base = await arrancar()
    const { datos } = await pedir(base, '/api/gestion/estado')
    expect(datos.estado.tramos.find((t: any) => t.id === 'T-04').estado).toBe('validado')
  })
})

describe('IT-13 (C-04): estados guardados incompletos', () => {
  const romper: [string, (e: any) => void][] = [
    ['sin instrucción', (e) => delete e.tramos[0].sentidos[0].instruccion.corta],
    ['un solo sentido', (e) => e.tramos[0].sentidos.pop()],
    ['sentido de otro tramo', (e) => (e.tramos[0].sentidos[0].hasta = 'N-POR')],
    ['fecha imposible', (e) => (e.tramos[0].validoHasta = 'mañana')],
    ['cierre a medias', (e) => (e.tramos[0].cierre = { puntoConGiro: 'sí' })],
    ['aviso sin fecha', (e) => e.incidencias.push({ id: 'x', nodo: 'N-SS', tramo: null, estado: 'abierta', peligro: false, categoria: 'valla' })],
    ['obra sin teléfono', (e) => delete e.obra.telefono],
    ['distancia cero', (e) => (e.tramos[0].distanciaM = 0)],
  ]
  for (const [que, f] of romper)
    it(`rechaza: ${que}`, () => {
      const e = JSON.parse(JSON.stringify(estadoInicial(new Date())))
      f(e)
      guardarEstado(archivo, estadoInicial(new Date()))
      writeFileSync(archivo, JSON.stringify(e))
      expect(() => leerEstado(archivo)).toThrow(ErrorDeAlmacen)
    })
})

describe('IT-19 (DF-127): la cadena de huellas sobrevive al reinicio y delata cambios', () => {
  it('se comprueba íntegra tras reiniciar y rota si alguien edita el archivo', async () => {
    let base = await arrancar()
    await pedir(base, '/api/gestion/tramos/T-04/cerrar', {})
    await pedir(base, '/api/reportes', { nodo: 'N-SS', categoria: 'valla' })
    await parar()
    base = await arrancar()
    expect((await pedir(base, '/api/gestion/registro/verificar')).datos).toMatchObject({ integra: true })
    await parar()
    const e = JSON.parse(readFileSync(archivo, 'utf8'))
    e.auditoria[0].que = 'T-04: nada'
    e.auditoria[1].que = 'T-04: cerrar → validado'
    writeFileSync(archivo, JSON.stringify(e))
    base = await arrancar()
    expect((await pedir(base, '/api/gestion/registro/verificar')).datos).toMatchObject({ integra: false })
  })
})
