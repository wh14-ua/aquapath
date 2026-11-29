// Fusión IT-07: sensor físico de anchura (ESP32 + VL53L1X) con clave propia.
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { expect } from 'expect'
import { crearAplicacion } from '../servidor/app'
import { ErrorDeConfiguracion } from '../servidor/sensores'

const PIN = '123456'
const CLAVE = 'clave-de-prueba-larga'
let reloj = new Date('2026-11-28T10:00:00Z')
const avanzar = (ms: number) => (reloj = new Date(reloj.getTime() + ms))
let app: ReturnType<typeof crearAplicacion>
let servidor: Server
let base: string

beforeEach(async () => {
  reloj = new Date('2026-11-28T10:00:00Z')
  app = crearAplicacion({ pin: PIN, ahora: () => reloj, dist: 'no-existe', sensores: { 'anchura-1': { clave: CLAVE, tramo: 'T-04' } } })
  servidor = createServer(app.manejar)
  await new Promise<void>((r) => servidor.listen(0, r))
  base = `http://localhost:${(servidor.address() as AddressInfo).port}`
})

afterEach(async () => {
  app.cerrar()
  servidor.closeAllConnections()
  await new Promise((r) => servidor.close(r))
})

async function pedir(ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}) {
  const r = await fetch(base + ruta, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: cabeceras,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  })
  return { codigo: r.status, datos: (await r.json()) as any }
}
const gestion = (ruta: string, cuerpo?: unknown) => pedir(`/api/gestion/${ruta}`, cuerpo, { 'x-pin': PIN })
const leer = (cm: number | null, clave = CLAVE) => pedir('/api/sensores/anchura-1/lectura', { cm }, { 'x-sensor-clave': clave })
const T04 = async () => (await gestion('estado')).datos.estado.tramos.find((t: any) => t.id === 'T-04')
const sensores = async () => (await gestion('estado')).datos.anchura

/** n lecturas, una por segundo. */
async function serie(n: number, cm: number | null) {
  for (let i = 0; i < n; i++) {
    avanzar(1000)
    expect((await leer(cm)).codigo).toBe(202)
  }
}

describe('fusión IT-07: sensor físico de anchura', () => {
  it('exige su clave y lecturas posibles, a un ritmo razonable', async () => {
    expect((await leer(150, 'otra-clave-cualquiera')).codigo).toBe(403)
    expect((await pedir('/api/sensores/nadie/lectura', { cm: 150 }, { 'x-sensor-clave': CLAVE })).codigo).toBe(403)
    expect((await leer(150)).codigo).toBe(202)
    expect((await leer(150)).codigo).toBe(429)
    avanzar(400)
    expect((await pedir('/api/sensores/anchura-1/lectura', { cm: -3 }, { 'x-sensor-clave': CLAVE })).codigo).toBe(400)
    expect((await pedir('/api/sensores/anchura-1/lectura', {}, { 'x-sensor-clave': CLAVE })).codigo).toBe(400)
    // Las lecturas rechazadas no cuentan para el ritmo.
    expect((await leer(150)).codigo).toBe(202)
    expect((await leer(150)).codigo).toBe(429)
  })

  it('solo se arma con el tramo validado y tres lecturas estables; la referencia es la mediana', async () => {
    expect((await gestion('sensores-anchura/anchura-1/armar', {})).codigo).toBe(409)
    for (const cm of [180, 181, 179]) {
      avanzar(1000)
      await leer(cm)
    }
    expect(await sensores()).toEqual([expect.objectContaining({ id: 'anchura-1', tramo: 'T-04', ultimaCm: 179, armado: false })])
    await gestion('tramos/T-04/sin-verificar', {})
    expect((await gestion('sensores-anchura/anchura-1/armar', {})).datos.error).toMatch(/valida el tramo/)
    await gestion('reiniciar', {})
    for (const cm of [180, 190, 181]) {
      avanzar(1000)
      await leer(cm)
    }
    expect((await gestion('sensores-anchura/anchura-1/armar', {})).datos.error).toMatch(/estables/)
    await serie(3, 180)
    expect((await gestion('sensores-anchura/anchura-1/armar', {})).datos).toEqual({ armado: true, referenciaCm: 180 })
  })

  it('un estrechamiento sostenido retira el tramo y volver a la anchura normal no lo reabre', async () => {
    await serie(3, 180)
    await gestion('sensores-anchura/anchura-1/armar', {})
    await serie(5, 168)
    await serie(1, 180) // una obstrucción pasajera no dispara
    expect((await T04()).estado).toBe('validado')
    await serie(11, 168)
    const t = await T04()
    expect(t.estado).toBe('sin_verificar')
    expect(t.motivoEstado).toBe('paso_estrechado')
    expect(t.anchuraLibreMinCm).toBe(200)
    const e = (await gestion('estado')).datos.estado
    expect(e.sensores['anchura-1']).toMatchObject({ armado: false, fisico: 'anchura-1', tramo: 'T-04' })
    expect(e.incidencias[0]).toMatchObject({ origen: 'sensor', tramo: 'T-04', texto: 'El paso se ha estrechado.' })
    await serie(5, 180)
    expect((await T04()).estado).toBe('sin_verificar')
    // En mantenimiento no se puede validar hasta volver a armarlo.
    const validar = await gestion('tramos/T-04/sigue-igual', {})
    expect(validar.codigo).toBe(409)
  })

  it('lecturas nulas durante 10 s o el silencio del aparato también retiran', async () => {
    await serie(3, 180)
    await gestion('sensores-anchura/anchura-1/armar', {})
    await serie(11, null)
    expect((await T04()).motivoEstado).toBe('anchura_no_fiable')

    await gestion('reiniciar', {})
    await serie(3, 180)
    await gestion('sensores-anchura/anchura-1/armar', {})
    avanzar(31_000)
    app.vigilar()
    expect((await T04()).motivoEstado).toBe('sensor_sin_conexion')
  })

  it('IT-12 (C-17): convive con el sensor de valla del mismo tramo y validar exige los dos', async () => {
    await gestion('sensor', { tramo: 'T-04', tipo: 'armar', deteccion: true })
    await serie(3, 180)
    await gestion('sensores-anchura/anchura-1/armar', {})
    let e = (await gestion('estado')).datos.estado
    expect(e.sensores['T-04']).toMatchObject({ armado: true, deteccion: true })
    expect(e.sensores['anchura-1']).toMatchObject({ armado: true, tramo: 'T-04', referenciaCm: 180 })
    // Volver a armar la valla no borra el de anchura, ni al revés.
    await gestion('sensor', { tramo: 'T-04', tipo: 'armar', deteccion: true })
    expect((await gestion('estado')).datos.estado.sensores['anchura-1'].armado).toBe(true)
    // Con el de anchura en mantenimiento, «sigue igual» se rechaza aunque la valla esté armada.
    await gestion('sensores-anchura/anchura-1/desarmar', {})
    const r = await gestion('tramos/T-04/sigue-igual', {})
    expect(r.codigo).toBe(409)
    expect(r.datos.error).toContain('anchura anchura-1')
    e = (await gestion('estado')).datos.estado
    expect(e.sensores['T-04'].armado).toBe(true)
  })

  it('IT-14 (C-34): reiniciar la demo vacía las lecturas', async () => {
    await serie(3, 180)
    await gestion('reiniciar', {})
    expect((await gestion('sensores-anchura/anchura-1/armar', {})).codigo).toBe(409)
    expect((await gestion('estado')).datos.anchura[0]).toMatchObject({ conLecturas: false, ultimaCm: null })
  })

  it('una declaración mal hecha impide arrancar', () => {
    for (const sensores of [
      { 'Mal Id': { clave: CLAVE, tramo: 'T-04' } },
      { a: { clave: 'corta', tramo: 'T-04' } },
      { a: { clave: CLAVE, tramo: 'T-99' } },
    ])
      expect(() => crearAplicacion({ pin: PIN, sensores: sensores as any })).toThrow(ErrorDeConfiguracion)
  })
})
