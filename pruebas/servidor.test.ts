import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { expect } from 'expect'
import { crearAplicacion } from '../servidor/app'

const PIN = '123456'
let reloj = new Date('2026-11-28T10:00:00Z')
const avanzar = (s: number) => (reloj = new Date(reloj.getTime() + s * 1000))

let app: ReturnType<typeof crearAplicacion>
let servidor: Server
let base: string

beforeEach(async () => {
  reloj = new Date('2026-11-28T10:00:00Z')
  app = crearAplicacion({ pin: PIN, latidoS: 10, plazoMin: 30, ahora: () => reloj, dist: 'no-existe' })
  servidor = createServer(app.manejar)
  await new Promise<void>((r) => servidor.listen(0, r))
  base = `http://localhost:${(servidor.address() as AddressInfo).port}`
})

afterEach(async () => {
  app.cerrar()
  servidor.closeAllConnections()
  await new Promise((r) => servidor.close(r))
})

async function pedir(ruta: string, cuerpo?: unknown, pin?: string) {
  const r = await fetch(base + ruta, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: pin ? { 'x-pin': pin } : {},
    body: cuerpo === undefined ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  })
  return { codigo: r.status, datos: (await r.json()) as any }
}
const gestion = (ruta: string, cuerpo?: unknown) => pedir(`/api/gestion/${ruta}`, cuerpo, PIN)
// IT-19 (C3-09): validar exige además cargo e identificador profesional.
const declaracion = { segura: true, quien: 'Responsable', cargo: 'Responsable de la actuación', identificador: 'EMP-0001' }
const identidad = { quien: 'Responsable', cargo: 'Responsable de la actuación', identificador: 'EMP-0001' }
const publico = async (id: string) =>
  (await pedir('/api/publicacion')).datos.publicacion.tramos.find((t: any) => t.id === id)
const sensor = (tipo: string, tramo = 'T-04') => gestion('sensor', { tramo, tipo })

describe('acceso', () => {
  it('sin PIN no se ve ni se cambia nada de gestión', async () => {
    expect((await pedir('/api/gestion/estado')).codigo).toBe(401)
    expect((await pedir('/api/gestion/tramos/T-04/cerrar', {})).codigo).toBe(401)
    expect((await pedir('/api/gestion/sensor', { tramo: 'T-04', tipo: 'vuelco' }, '000000')).codigo).toBe(401)
    expect((await publico('T-04')).estado).toBe('validado')
  })

  it('frena los intentos repetidos de adivinar el PIN', async () => {
    let ultimo = 0
    for (let i = 0; i < 25; i++) ultimo = (await pedir('/api/gestion/acceso', { pin: 'x' })).codigo
    expect(ultimo).toBe(429)
    // Pasado el límite, tampoco el PIN bueno abre la puerta.
    expect((await pedir('/api/gestion/acceso', { pin: PIN })).codigo).toBe(429)
  })

  it('limita los avisos repetidos desde un mismo origen', async () => {
    const aviso = { nodo: 'N-SS', categoria: 'otro' }
    for (let i = 0; i < 10; i++) expect((await pedir('/api/reportes', aviso)).codigo).toBe(201)
    expect((await pedir('/api/reportes', aviso)).codigo).toBe(429)
  })

  it('rechaza mensajes mal formados sin caerse', async () => {
    expect((await pedir('/api/reportes', '{roto')).codigo).toBe(400)
    expect((await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'constructor' })).codigo).toBe(400)
    expect((await gestion('tramos/T-99/cerrar', {})).codigo).toBe(404)
    expect((await pedir('/api/publicacion')).codigo).toBe(200)
  })
})

describe('sensor', () => {
  it('A-03: un vuelco retira el tramo en la siguiente consulta', async () => {
    await sensor('armar')
    avanzar(1)
    await sensor('vuelco')
    expect(await publico('T-04')).toMatchObject({ estado: 'sin_verificar', motivoEstado: 'sensor_valla' })
  })

  it('A-04: tres latidos perdidos retiran el tramo', async () => {
    await sensor('armar')
    avanzar(25)
    app.vigilar()
    expect((await publico('T-04')).estado).toBe('validado')
    avanzar(10)
    app.vigilar()
    expect((await publico('T-04')).motivoEstado).toBe('sensor_sin_conexion')
  })

  it('un latido no revalida y sin señal no se puede validar', async () => {
    await sensor('armar')
    avanzar(60)
    app.vigilar()
    const medida = (await gestion('estado')).datos.estado.tramos.find((t: any) => t.id === 'T-04')
    avanzar(1)
    await gestion('tramos/T-04/medir', { medidas: medida, pendientes: [1, -1] })
    expect((await gestion('tramos/T-04/validar', { declaracion })).codigo).toBe(409)
    await sensor('latido')
    expect((await publico('T-04')).estado).toBe('pendiente')
    expect((await gestion('tramos/T-04/validar', { declaracion })).codigo).toBe(200)
  })
})

describe('avisos de peatones', () => {
  it('se ven antes de la ruta, sin texto ni contacto, y no cambian el estado', async () => {
    const r = await pedir('/api/reportes', {
      nodo: 'N-CHB', tramo: 'T-04', categoria: 'obstaculo', peligro: true, texto: 'Hay un saco', contacto: '600 000 000',
    })
    expect(r.codigo).toBe(201)
    const p = (await pedir('/api/publicacion')).datos.publicacion
    expect(p.avisosSinRevisar).toEqual([{ nodo: 'N-CHB', tramo: 'T-04', categoria: 'obstaculo', peligro: true }])
    expect(JSON.stringify(p)).not.toContain('600 000 000')
    expect(JSON.stringify(p)).not.toContain('Hay un saco')
    expect((await publico('T-04')).estado).toBe('validado')
  })

  it('si indica peligro y vence el plazo, el tramo se retira', async () => {
    await pedir('/api/reportes', { nodo: 'N-CHB', tramo: 'T-04', categoria: 'zanja', peligro: true })
    avanzar(31 * 60)
    app.vigilar()
    expect((await publico('T-04')).motivoEstado).toBe('aviso_peligro_vencido')
  })

  it('resuelto a tiempo, no se retira', async () => {
    const { datos } = await pedir('/api/reportes', { nodo: 'N-CHB', tramo: 'T-04', categoria: 'zanja', peligro: true })
    // IT-19 (C3-04): cerrar un peligro exige quién lo comprobó.
    await gestion(`incidencias/${datos.id}/resolver`, { resolucion: 'Retirado', comprobadaPor: 'Capataz' })
    avanzar(31 * 60)
    app.vigilar()
    expect((await publico('T-04')).estado).toBe('validado')
  })
})

describe('cierre', () => {
  it('A-44: cerrar, asegurar y escuchar un mensaje que no indica por dónde cruzar', async () => {
    const mensaje = async () => (await pedir('/api/aviso/T-01')).datos
    const soloCortado = { cortado: true, mensaje: 'Paso cortado por obras. Dé la vuelta.' }
    await gestion('tramos/T-01/cerrar', {})
    expect((await publico('T-01')).cierreAsegurado).toBe(false)
    expect(await mensaje()).toMatchObject(soloCortado)
    await gestion('tramos/T-01/confirmar-cierre', {
      puntoConGiro: true, pavimentoAdvertencia: true, accesoViviendas: true, avisoSonoro: true, cruceAlternativo: 'T-03',
    })
    expect((await publico('T-01')).cierreAsegurado).toBe(true)
    // T-03 toca el tramo y está validado: aun así no se anuncia, porque el cierre se oye desde los dos extremos.
    expect(await mensaje()).toMatchObject(soloCortado)
  })

  it('reiniciar devuelve la demo al principio', async () => {
    await gestion('tramos/T-01/cerrar', {})
    await gestion('reiniciar', {})
    expect((await publico('T-01')).estado).toBe('validado')
  })
})

describe('IT-03', () => {
  it('A-23: un peligro sin paso elegido retira los tramos del punto', async () => {
    await pedir('/api/reportes', { nodo: 'N-CHB', categoria: 'zanja', peligro: true })
    avanzar(31 * 60)
    app.vigilar()
    for (const id of ['T-02', 'T-03', 'T-04']) expect((await publico(id)).motivoEstado).toBe('aviso_peligro_vencido')
    expect((await publico('T-06')).estado).toBe('validado')
  })
})

describe('IT-06', () => {
  const estadoCompleto = async () => (await gestion('estado')).datos.estado
  const interno = async (id: string) => (await estadoCompleto()).tramos.find((t: any) => t.id === id)
  const medir = async (id: string, cambios: Record<string, unknown> = {}, pendientes: unknown[] = [1, -1]) => {
    const t = await interno(id)
    avanzar(1)
    return gestion(`tramos/${id}/medir`, { medidas: { ...t, ...cambios }, pendientes })
  }

  it('A-35: el aviso urgente de un punto retira sus pasos en un solo cambio', async () => {
    await gestion('tramos/T-02/cerrar', {})
    const antes = (await estadoCompleto()).version
    avanzar(1)
    expect((await gestion('puntos/N-ESP/aviso-urgente', {})).codigo).toBe(200)
    const e = await estadoCompleto()
    expect(e.version).toBe(antes + 1)
    expect((await publico('T-01')).motivoEstado).toBe('aviso_urgente')
    expect((await publico('T-02')).estado).toBe('cerrado')
    expect(e.incidencias[0]).toMatchObject({ origen: 'personal', categoria: 'urgente', nodo: 'N-ESP' })
    expect(e.incidencias[0].venceEn).not.toBeNull()
    expect((await pedir('/api/publicacion')).datos.publicacion.avisosSinRevisar).toEqual([])
    expect((await gestion('puntos/N-XX/aviso-urgente', {})).codigo).toBe(404)
  })

  it('A-32: rechaza medidas imposibles y el «no aplica» en vallado y señalización', async () => {
    for (const cambios of [{ anchuraLibreMinCm: 0 }, { alturaLibreCm: -1 }, { escalones: -1 }, { escalones: 1.5 }, { anchuraLibreMinCm: 'ancha' }, { vallado: 'no_aplica' }, { senalizacion: 'no_aplica' }])
      expect({ cambios, codigo: (await medir('T-04', cambios)).codigo }).toEqual({ cambios, codigo: 400 })
    expect((await medir('T-04', {}, [101, -1])).codigo).toBe(400)
    expect((await publico('T-04')).estado).toBe('validado')
    expect((await medir('T-04', { escalones: null }, [1.5, -1.5])).codigo).toBe(200)
  })

  it('A-31: con el sensor en mantenimiento no se valida; quitándolo, sí', async () => {
    await sensor('armar')
    await sensor('desarmar')
    await medir('T-04')
    expect((await gestion('tramos/T-04/validar', { declaracion })).codigo).toBe(409)
    await sensor('retirar')
    // Un latido tardío del móvil no vuelve a poner el sensor en el tramo.
    await sensor('latido')
    await sensor('desarmar')
    expect((await estadoCompleto()).sensores['T-04']).toBeUndefined()
    expect((await gestion('tramos/T-04/validar', { declaracion })).codigo).toBe(200)
  })

  it('A-33: un cierre sin asegurar avisa una sola vez y se resuelve al asegurarlo', async () => {
    const avisos = async () => (await estadoCompleto()).incidencias.filter((i: any) => i.categoria === 'cierre')
    await gestion('tramos/T-01/cerrar', {})
    avanzar(29 * 60)
    app.vigilar()
    expect(await avisos()).toHaveLength(0)
    avanzar(2 * 60)
    app.vigilar()
    app.vigilar()
    expect(await avisos()).toMatchObject([{ origen: 'sistema', tramo: 'T-01', escalada: true, estado: 'abierta' }])
    expect((await pedir('/api/publicacion')).datos.publicacion.avisosSinRevisar).toEqual([])
    await gestion('tramos/T-01/confirmar-cierre', { puntoConGiro: true, pavimentoAdvertencia: true, accesoViviendas: true, avisoSonoro: true })
    expect((await avisos())[0].estado).toBe('resuelta')
  })

  it('A-36: la validación guarda quién declara', async () => {
    await medir('T-04')
    expect((await gestion('tramos/T-04/validar', {})).codigo).toBe(409)
    expect((await gestion('tramos/T-04/validar', { declaracion })).codigo).toBe(200)
    expect((await estadoCompleto()).auditoria[0].que).toContain('declara Responsable')
  })
})

describe('IT-09', () => {
  const estadoCompleto = async () => (await gestion('estado')).datos.estado
  const avisos = async () => (await estadoCompleto()).incidencias

  it('A-40: «sigue igual» no renueva un tramo con el sensor en mantenimiento o sin señal', async () => {
    await sensor('armar')
    await sensor('desarmar')
    expect((await gestion('tramos/T-04/sigue-igual', {})).codigo).toBe(409)
    avanzar(40 * 3600)
    expect((await gestion('tramos/T-04/sigue-igual', {})).codigo).toBe(409)
    expect((await publico('T-04')).estado).toBe('caducado')
    await sensor('retirar')
    expect((await gestion('tramos/T-04/sigue-igual', {})).codigo).toBe(200)
  })

  it('A-41: el servidor solo da por detectando un sensor que lo declara', async () => {
    const deteccion = async () => (await estadoCompleto()).sensores['T-04'].deteccion
    await sensor('armar')
    expect(await deteccion()).toBe(false)
    await gestion('sensor', { tramo: 'T-04', tipo: 'armar', deteccion: true })
    expect(await deteccion()).toBe(true)
  })

  it('A-42: un aviso retrasado retira el paso y una antigüedad imposible se rechaza', async () => {
    const golpe = (antiguedadS: unknown) => gestion('sensor', { tramo: 'T-04', tipo: 'golpe', antiguedadS })
    for (const mala of [-1, 1e20, 'ayer', 8 * 86_400])
      expect({ mala, codigo: (await golpe(mala)).codigo }).toEqual({ mala, codigo: 400 })
    expect((await publico('T-04')).estado).toBe('validado')
    expect((await golpe(20)).codigo).toBe(200)
    expect((await publico('T-04')).estado).toBe('sin_verificar')
  })

  it('A-43: un evento repetido es un solo aviso mientras siga abierto', async () => {
    await sensor('vuelco', 'T-01')
    await sensor('vuelco', 'T-01')
    expect(await avisos()).toHaveLength(1)
    await sensor('golpe', 'T-01')
    await sensor('vuelco', 'T-02')
    expect(await avisos()).toHaveLength(3)
    const primero = (await avisos()).at(-1)
    await gestion(`incidencias/${primero.id}/resolver`, {})
    await sensor('vuelco', 'T-01')
    expect(await avisos()).toHaveLength(4)
  })

  it('A-43: tras medir de nuevo, el mismo evento vuelve a avisar aunque el anterior siga abierto', async () => {
    await sensor('vuelco')
    const t = (await estadoCompleto()).tramos.find((x: any) => x.id === 'T-04')
    avanzar(60)
    await gestion('tramos/T-04/medir', { medidas: { ...t, anchuraLibreMinCm: 200, alturaLibreCm: 250 }, pendientes: [1, -1] })
    avanzar(60)
    await sensor('vuelco')
    await sensor('vuelco')
    expect(await avisos()).toHaveLength(2)
  })

  it('A-43: al llenarse la lista no se pierde un aviso de peligro sin revisar', async () => {
    await pedir('/api/reportes', { nodo: 'N-APA', tramo: 'T-06', categoria: 'zanja', peligro: true })
    for (let i = 0; i < 305; i++) {
      await sensor('vuelco', 'T-01')
      await gestion(`incidencias/${(await avisos())[0].id}/resolver`, {})
    }
    const lista = await avisos()
    expect(lista).toHaveLength(300)
    expect(lista.at(-1)).toMatchObject({ tramo: 'T-06', peligro: true, estado: 'abierta' })
    avanzar(31 * 60)
    app.vigilar()
    expect((await publico('T-06')).motivoEstado).toBe('aviso_peligro_vencido')
  })
})

describe('IT-10: observaciones', () => {
  const estadoCompleto = async () => (await gestion('estado')).datos.estado
  const interno = async (id: string) => (await estadoCompleto()).tramos.find((t: any) => t.id === id)
  const medir = async (id: string, cambios: Record<string, unknown> = {}) => {
    const t = await interno(id)
    avanzar(1)
    return gestion(`tramos/${id}/medir`, { medidas: { ...t, ...cambios }, pendientes: [1, -1] })
  }

  it('la longitud del vallado es la del tramo, no la que envíe el cliente', async () => {
    const { vallado } = await interno('T-04')
    await medir('T-04', { vallado: { ...vallado, longitudM: 1, senalesEnM: [0, 1] } })
    expect((await interno('T-04')).vallado.longitudM).toBe(40)
    expect((await gestion('tramos/T-04/validar', { declaracion })).datos.error).toContain('R-13')
  })

  it('dar por revisado un cierre sin asegurar no lo silencia: vuelve a avisar', async () => {
    const abiertos = async () =>
      (await estadoCompleto()).incidencias.filter((i: any) => i.categoria === 'cierre' && i.estado === 'abierta')
    await gestion('tramos/T-01/cerrar', {})
    avanzar(31 * 60)
    app.vigilar()
    await gestion(`incidencias/${(await abiertos())[0].id}/resolver`, {})
    avanzar(29 * 60)
    app.vigilar()
    expect(await abiertos()).toHaveLength(0)
    avanzar(2 * 60)
    app.vigilar()
    expect(await abiertos()).toHaveLength(1)
  })

  it('el aviso urgente de un tramo también deja la tarea de ir a medir', async () => {
    await gestion('tramos/T-04/aviso-urgente', {})
    const [tarea] = (await estadoCompleto()).incidencias
    expect(tarea).toMatchObject({ categoria: 'urgente', origen: 'personal', tramo: 'T-04' })
    expect(tarea.venceEn).not.toBeNull()
    expect((await pedir('/api/publicacion')).datos.publicacion.avisosSinRevisar).toEqual([])
  })

  it('no se valida una medición distinta de la que se tenía delante', async () => {
    await medir('T-04')
    const visto = (await interno('T-04')).medidoEn
    await medir('T-04', { anchuraLibreMinCm: 190 })
    expect((await gestion('tramos/T-04/validar', { declaracion, medidoEn: visto })).codigo).toBe(409)
    const actual = (await interno('T-04')).medidoEn
    expect((await gestion('tramos/T-04/validar', { declaracion, medidoEn: actual })).codigo).toBe(200)
  })
})

describe('F-30: plazo de los avisos', () => {
  const estadoCompleto = async () => (await gestion('estado')).datos.estado
  const avisos = async () => (await estadoCompleto()).incidencias

  it('A-53: todo aviso tiene plazo y escala sin respuesta; sin peligro no retira nada', async () => {
    await pedir('/api/reportes', { nodo: 'N-CHB', tramo: 'T-04', categoria: 'obstaculo' })
    await sensor('vuelco', 'T-01')
    await sensor('armar', 'T-05')
    avanzar(40)
    app.vigilar() // T-05 se queda sin señal
    const lista = await avisos()
    expect(lista.map((a: any) => a.origen)).toEqual(['sensor', 'sensor', 'peaton'])
    for (const a of lista) expect(Date.parse(a.venceEn) - Date.parse(a.creadaEn)).toBe(30 * 60_000)
    avanzar(28 * 60)
    app.vigilar()
    expect((await avisos()).map((a: any) => a.escalada)).toEqual([false, false, false])
    avanzar(3 * 60)
    app.vigilar()
    expect((await avisos()).map((a: any) => a.escalada)).toEqual([true, true, true])
    // El aviso sin peligro escala, pero su paso sigue como estaba.
    expect((await publico('T-04')).estado).toBe('validado')
  })

  it('A-53: el aviso de un cierre sin asegurar nace escalado, sin un plazo nuevo', async () => {
    await gestion('tramos/T-06/cerrar', {})
    avanzar(31 * 60)
    app.vigilar()
    expect((await avisos())[0]).toMatchObject({ categoria: 'cierre', escalada: true, venceEn: null })
  })

  it('A-53: con la lista llena no se pierde antes una petición de ayuda sin atender', async () => {
    await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'ayuda' })
    const medidas = (await estadoCompleto()).tramos.find((t: any) => t.id === 'T-01')
    // Cada vuelta deja un aviso de sensor escalado y distinto del anterior.
    for (let i = 0; i < 301; i++) {
      await sensor('vuelco', 'T-01')
      avanzar(31 * 60)
      app.vigilar()
      await gestion('tramos/T-01/medir', { medidas, pendientes: [1, -1] })
      avanzar(1)
    }
    const lista = await avisos()
    expect(lista).toHaveLength(300)
    expect(lista.at(-1)).toMatchObject({ categoria: 'ayuda', estado: 'abierta', escalada: true })
  })
})

describe('fusión IT-03: datos del paso', () => {
  const interno = async (id: string) => (await gestion('estado')).datos.estado.tramos.find((t: any) => t.id === id)

  it('guarda pendiente transversal y firme y rechaza valores imposibles', async () => {
    const t = await interno('T-04')
    avanzar(1)
    expect((await gestion('tramos/T-04/medir', { medidas: { ...t, pendienteTransversalPct: 1.5, firme: 'irregular' }, pendientes: [1, -1] })).codigo).toBe(200)
    expect(await interno('T-04')).toMatchObject({ pendienteTransversalPct: 1.5, firme: 'irregular' })
    const r = await gestion('tramos/T-04/validar', { declaracion })
    expect(r.codigo).toBe(409)
    expect(r.datos.error).toContain('R-07')
    for (const cambios of [{ firme: 'barro' }, { pendienteTransversalPct: -1 }, { pendienteTransversalPct: 'mucha' }])
      expect((await gestion('tramos/T-04/medir', { medidas: { ...t, ...cambios }, pendientes: [1, -1] })).codigo).toBe(400)
  })
})

describe('fusión IT-06: foto y guardia', () => {
  const FOTO = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(150_000).fill(7)]).toString('base64')}`
  const avisos = async () => (await gestion('estado')).datos.estado.incidencias

  it('guarda la foto solo para el personal y la borra al revisar', async () => {
    const r = await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'valla', texto: 'Caída', foto: FOTO })
    expect(r.codigo).toBe(201)
    expect((await avisos())[0].foto).toBe(FOTO)
    expect(JSON.stringify((await pedir('/api/publicacion')).datos)).not.toContain('data:image')
    await gestion(`incidencias/${r.datos.id}/resolver`, { resolucion: 'Colocada' })
    expect((await avisos())[0].foto).toBe(null)
  })

  it('rechaza fotos falsas y cuerpos enormes', async () => {
    const falsa = `data:image/png;base64,${Buffer.from('<svg onload=alert(1)>').toString('base64')}`
    expect((await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'valla', foto: falsa })).codigo).toBe(400)
    expect((await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'valla', foto: 'x'.repeat(300_001) })).codigo).toBe(413)
    // El límite grande es solo para los avisos.
    expect((await gestion('tramos/T-04/medir', { relleno: 'x'.repeat(30_000) })).codigo).toBe(413)
  })

  it('con la guardia activa los avisos nuevos tienen 60 minutos', async () => {
    expect((await gestion('guardia', { activa: true })).datos).toEqual({ fueraDeHorario: true, plazoMin: 60 })
    expect((await pedir('/api/publicacion')).datos.publicacion.obra.fueraDeHorario).toBe(true)
    await pedir('/api/reportes', { nodo: 'N-SS', tramo: 'T-04', categoria: 'obstaculo', peligro: true })
    avanzar(31 * 60)
    app.vigilar()
    expect((await publico('T-04')).estado).toBe('validado')
    avanzar(30 * 60)
    app.vigilar()
    expect((await publico('T-04')).motivoEstado).toBe('aviso_peligro_vencido')
    expect((await gestion('guardia', { activa: 'si' })).codigo).toBe(400)
  })
})

describe('fusión IT-08: cambio de fase', () => {
  const estado = async () => (await gestion('estado')).datos.estado

  it('retira todo, pone los sensores en mantenimiento y terminar no valida nada', async () => {
    await gestion('tramos/T-03/cerrar', {})
    await sensor('armar')
    expect((await gestion('fase/empezar', {})).datos.tramos).toEqual(['T-01', 'T-02', 'T-04', 'T-05', 'T-06'])
    expect((await gestion('fase/empezar', {})).codigo).toBe(409)
    let e = await estado()
    expect(e.tramos.map((t: any) => [t.id, t.estado, t.motivoEstado])).toEqual([
      ['T-01', 'sin_verificar', 'cambio_fase'],
      ['T-02', 'sin_verificar', 'cambio_fase'],
      ['T-03', 'cerrado', 'manual'],
      ['T-04', 'sin_verificar', 'cambio_fase'],
      ['T-05', 'sin_verificar', 'cambio_fase'],
      ['T-06', 'sin_verificar', 'cambio_fase'],
    ])
    expect(e.sensores['T-04'].armado).toBe(false)
    expect(e.incidencias[0]).toMatchObject({ origen: 'personal', categoria: 'urgente' })
    expect((await pedir('/api/publicacion')).datos.publicacion.obra.cambioDeFaseDesde).toBeTruthy()

    expect((await gestion('fase/terminar', {})).datos).toEqual({ validados: 0 })
    e = await estado()
    expect(e.obra.cambioDeFaseDesde).toBe(null)
    expect(e.tramos.filter((t: any) => t.estado === 'validado')).toEqual([])
    expect((await gestion('fase/terminar', {})).codigo).toBe(409)
  })
})

describe('fusión IT-11: PIN opcional', () => {
  it('dice si hace falta PIN y, sin él, la gestión queda abierta', async () => {
    expect((await pedir('/api/acceso')).datos).toEqual({ conPin: true })
    expect((await pedir('/api/gestion/estado')).codigo).toBe(401)
    app.fijarPin('')
    expect((await pedir('/api/acceso')).datos).toEqual({ conPin: false })
    expect((await pedir('/api/gestion/estado')).codigo).toBe(200)
    expect((await pedir('/api/gestion/tramos/T-04/cerrar', {})).codigo).toBe(200)
  })

  it('preguntar no cuenta como intento fallido', async () => {
    for (let i = 0; i < 25; i++) await pedir('/api/acceso')
    expect((await gestion('estado')).codigo).toBe(200)
  })
})

describe('IT-12 (C-03): sin PIN, gestión solo desde el propio ordenador', () => {
  const ip = Object.values(networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address

  it('la simulación ya no está en el servidor', async () => {
    expect((await gestion('sensores-anchura/x/simular', { tipo: 'libre' })).codigo).toBe(404)
  })

  it('desde la red se rechaza y se explica; desde este ordenador entra', { skip: !ip && 'sin interfaz de red' }, async () => {
    app.fijarPin('')
    const remota = createServer(app.manejar)
    await new Promise<void>((r) => remota.listen(0, ip, r))
    const url = `http://${ip}:${(remota.address() as AddressInfo).port}`
    try {
      const acceso = await (await fetch(`${url}/api/acceso`)).json()
      expect(acceso).toMatchObject({ conPin: false, bloqueada: expect.stringContaining('AQUAPATH_PIN') })
      expect((await fetch(`${url}/api/gestion/estado`)).status).toBe(403)
      expect((await fetch(`${url}/api/publicacion`)).status).toBe(200)
      expect((await pedir('/api/gestion/estado')).codigo).toBe(200)
    } finally {
      remota.closeAllConnections()
      await new Promise((r) => remota.close(r))
    }
  })
})

describe('IT-13: correcciones de prioridad media', () => {
  it('C-20 y C-23: gestión cambia el sitio para girar de un punto y el modo de publicación', async () => {
    expect((await gestion('puntos/N-CHA/giro', { espacioGiro: true })).codigo).toBe(200)
    const pub = (await pedir('/api/publicacion')).datos.publicacion
    expect(pub.nodos.find((n: any) => n.id === 'N-CHA').espacioGiro).toBe(true)
    expect((await gestion('puntos/N-CHA/giro', { espacioGiro: 'sí' })).codigo).toBe(400)
    expect((await gestion('puntos/N-XX/giro', { espacioGiro: true })).codigo).toBe(404)
    expect((await gestion('modo', { modo: 'aviso' })).codigo).toBe(200)
    expect((await pedir('/api/publicacion')).datos.publicacion.obra.modo).toBe('aviso')
    expect((await gestion('modo', { modo: 'todo' })).codigo).toBe(400)
  })

  it('C-08: el aviso sonoro de un extremo existe solo para los extremos del tramo', async () => {
    await gestion('tramos/T-04/cerrar', {})
    expect((await pedir('/api/aviso/T-04/N-CHB')).datos).toMatchObject({ cortado: true, extremo: 'Churruca, acera B', mensaje: 'Paso cortado por obras. Dé la vuelta.' })
    expect((await pedir('/api/aviso/T-04/N-POR')).codigo).toBe(404)
  })

  it('C-10: a los 30 días de resolver un aviso se borran texto, contacto y foto', async () => {
    const r = await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'valla', texto: 'Caída', contacto: '600000000' })
    await gestion(`incidencias/${r.datos.id}/resolver`, { resolucion: 'Hecho' })
    const aviso = async () => (await gestion('estado')).datos.estado.incidencias.find((i: any) => i.id === r.datos.id)
    expect(await aviso()).toMatchObject({ texto: 'Caída', contacto: '600000000', resueltaEn: expect.any(String) })
    avanzar(29 * 86_400)
    app.vigilar()
    expect((await aviso()).contacto).toBe('600000000')
    avanzar(2 * 86_400)
    app.vigilar()
    expect(await aviso()).toMatchObject({ texto: '', contacto: null, foto: null, categoria: 'valla', nodo: 'N-SS' })
  })

  it('C-25: los avisos nuevos llevan un UUID', async () => {
    const r = await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'valla' })
    expect(r.datos.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

describe('IT-13 (C-09): IP real tras un proxy de confianza', () => {
  it('el límite de avisos cuenta por cliente, no por proxy, y solo se fía del proxy declarado', async () => {
    const tras = crearAplicacion({ pin: PIN, dist: 'no-existe', proxies: ['127.0.0.1', '::ffff:127.0.0.1', '::1'] })
    const s = createServer(tras.manejar)
    await new Promise<void>((r) => s.listen(0, r))
    const url = `http://localhost:${(s.address() as AddressInfo).port}/api/reportes`
    const avisar = (cliente: string) =>
      fetch(url, { method: 'POST', headers: { 'x-forwarded-for': `${cliente}, 127.0.0.1` }, body: JSON.stringify({ nodo: 'N-SS', categoria: 'valla' }) }).then((r) => r.status)
    try {
      for (let i = 0; i < 10; i++) expect(await avisar('203.0.113.1')).toBe(201)
      expect(await avisar('203.0.113.1')).toBe(429)
      expect(await avisar('203.0.113.2')).toBe(201)
    } finally {
      tras.cerrar()
      s.closeAllConnections()
      await new Promise((r) => s.close(r))
    }
    // Sin proxy declarado, la cabecera no cuenta: todo es la misma IP.
    for (let i = 0; i < 10; i++)
      await fetch(`${base}/api/reportes`, { method: 'POST', headers: { 'x-forwarded-for': `198.51.100.${i}` }, body: JSON.stringify({ nodo: 'N-SS', categoria: 'valla' }) })
    expect((await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'valla' })).codigo).toBe(429)
  })
})

describe('IT-14 (C-30): archivos que no existen', () => {
  it('responden 404 y no la página de la aplicación', async () => {
    expect((await fetch(`${base}/favicon.ico`)).status).toBe(404)
    expect((await fetch(`${base}/assets/nada.js`)).status).toBe(404)
    // Una ruta de la aplicación sigue llevando a la página (aquí, sin construir: 503).
    expect((await fetch(`${base}/c/C-0001`)).status).toBe(503)
  })
})

describe('IT-18 (C3-05): medir un cruce', () => {
  it('guarda las condiciones por extremo y rechaza un semáforo desconocido', async () => {
    const t = (await gestion('estado')).datos.estado.tramos.find((x: any) => x.id === 'T-02')
    avanzar(60)
    const cruce = { rebajes: { 'N-ESP': true, 'N-CHB': false }, pavimentoTactil: true, semaforo: 'visual', provisional: false }
    expect((await gestion('tramos/T-02/medir', { medidas: { ...t, cruce }, pendientes: [1, -1] })).codigo).toBe(200)
    const medido = (await gestion('estado')).datos.estado.tramos.find((x: any) => x.id === 'T-02')
    expect(medido.cruce).toEqual({ ...cruce, autorizacion: null })
    const r = await gestion('tramos/T-02/validar', { declaracion })
    expect(r.codigo).toBe(409)
    expect(r.datos.error).toContain('R-19')
    expect((await gestion('tramos/T-02/medir', { medidas: { ...t, cruce: { ...cruce, semaforo: 'intermitente' } }, pendientes: [1, -1] })).codigo).toBe(400)
  })
})

describe('IT-19 (C3-04, C3-09): incidencias de extremo a extremo y acta', () => {
  const avisos = async () => (await gestion('estado')).datos.estado.incidencias

  it('acuse de recibo y asignación; sin acuse en plazo se escala, con acuse no', async () => {
    const a = (await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'valla' })).datos.id
    const b = (await pedir('/api/reportes', { nodo: 'N-SS', categoria: 'obstaculo' })).datos.id
    expect((await gestion(`incidencias/${a}/recibir`, {})).codigo).toBe(400)
    expect((await gestion(`incidencias/${a}/recibir`, { quien: 'Responsable', asignadaA: 'Capataz' })).codigo).toBe(200)
    avanzar(31 * 60)
    app.vigilar()
    const lista = await avisos()
    expect(lista.find((i: any) => i.id === a)).toMatchObject({ recibidaPor: 'Responsable', asignadaA: 'Capataz', escalada: false })
    expect(lista.find((i: any) => i.id === b)).toMatchObject({ escalada: true })
    expect((await gestion('estado')).datos.estado.auditoria.some((e: any) => /sin acuse de recibo en plazo, escalado/.test(e.que))).toBe(true)
  })

  it('un peligro recibido pero sin resolver retira el paso igualmente, y cerrarlo exige quién lo comprobó', async () => {
    const id = (await pedir('/api/reportes', { nodo: 'N-CHB', tramo: 'T-04', categoria: 'zanja', peligro: true })).datos.id
    await gestion(`incidencias/${id}/recibir`, { quien: 'Responsable' })
    avanzar(31 * 60)
    app.vigilar()
    expect((await publico('T-04')).motivoEstado).toBe('aviso_peligro_vencido')
    expect((await gestion(`incidencias/${id}/resolver`, { resolucion: 'Tapada' })).codigo).toBe(400)
    expect((await gestion(`incidencias/${id}/resolver`, { resolucion: 'Tapada', comprobadaPor: 'Capataz' })).codigo).toBe(200)
    expect((await avisos()).find((i: any) => i.id === id)).toMatchObject({ estado: 'resuelta', comprobadaPor: 'Capataz' })
  })

  it('validar y reabrir exigen nombre, cargo e identificador profesional', async () => {
    const t = (await gestion('estado')).datos.estado.tramos.find((x: any) => x.id === 'T-04')
    avanzar(60)
    await gestion('tramos/T-04/medir', { medidas: t, pendientes: [1, -1] })
    const sinCargo = await gestion('tramos/T-04/validar', { declaracion: { segura: true, quien: 'Ana' } })
    expect(sinCargo.codigo).toBe(409)
    expect(sinCargo.datos.error).toMatch(/identificador profesional .*no el DNI/)
    expect((await gestion('tramos/T-04/validar', { declaracion })).codigo).toBe(200)
    expect((await gestion('estado')).datos.estado.tramos.find((x: any) => x.id === 'T-04').validadoPor).toMatchObject({ ...identidad, en: expect.any(String) })
    await gestion('tramos/T-04/cerrar', {})
    expect((await gestion('tramos/T-04/reabrir', {})).codigo).toBe(409)
    expect((await gestion('tramos/T-04/reabrir', identidad)).codigo).toBe(200)
    // Nada de esto llega al público.
    expect(JSON.stringify((await pedir('/api/publicacion')).datos)).not.toContain('EMP-0001')
  })

  it('el acta recoge medidas, reglas, declaración y huella; el registro se comprueba', async () => {
    const t = (await gestion('estado')).datos.estado.tramos.find((x: any) => x.id === 'T-01')
    avanzar(60)
    await gestion('tramos/T-01/medir', { medidas: t, pendientes: [1, -1] })
    await gestion('tramos/T-01/validar', { declaracion, justificaciones: [{ regla: 'R-01', motivo: 'Zanja', alternativa: 'Acera B', aprobadoPor: 'Técnica municipal' }] })
    const { html } = (await gestion('tramos/T-01/acta')).datos
    for (const texto of ['Acta de comprobación y apertura', 'no tiene validez como documento oficial', 'Datos ficticios de demostración', 'Anchura libre mínima', '100 cm', 'R-01', 'Técnica municipal', 'Responsable de la actuación', 'EMP-0001', 'Huella SHA-256 de esta acta'])
      expect(html).toContain(texto)
    expect((await gestion('registro/verificar')).datos).toMatchObject({ integra: true })
    expect((await pedir('/api/gestion/tramos/T-01/acta')).codigo).toBe(401)
  })
})

describe('IT-20 (C3-03, C3-08): otra obra en GeoJSON', () => {
  const ejemplo = () => JSON.parse(readFileSync('docs/ejemplos/obra-ejemplo.geojson', 'utf8'))

  it('importar crea la obra con todo pendiente y sin recomendar nada', async () => {
    const r = await gestion('obra/importar', ejemplo())
    expect(r.datos).toEqual({ nodos: 4, tramos: 4, codigos: 8 })
    const pub = (await pedir('/api/publicacion')).datos.publicacion
    expect(pub.obra).toMatchObject({ nombre: 'Obra de ejemplo (ficticia)', datosFicticios: true })
    expect(pub.tramos.map((t: any) => t.estado)).toEqual(['pendiente', 'pendiente', 'pendiente', 'pendiente'])
    expect(pub.tramos.find((t: any) => t.id === 'TE-1').distanciaM).toBe(131)
    expect(pub.nodos[0].geo).toEqual({ lon: -0.484, lat: 38.345 })
    // Un cruce importado pide sus condiciones al medirlo.
    expect((await gestion('estado')).datos.estado.tramos.find((t: any) => t.id === 'TE-2').cruce.rebajes).toEqual({ 'E-B': null, 'E-C': null })
  })

  it('medir y validar un paso importado lo publica; exportar y volver a importar conserva la red', async () => {
    await gestion('obra/importar', ejemplo())
    const t = (await gestion('estado')).datos.estado.tramos.find((x: any) => x.id === 'TE-1')
    const medidas = {
      ...t, anchuraLibreMinCm: 200, alturaLibreCm: 250, pendienteTransversalPct: 1, firme: 'estable', escalones: 0, espacioGiro: true,
      vallado: { alturaCm: 100, estableYRigido: true, sinAristas: true, detectable: true, basesFuera: true, contraste: true, senalesEnM: [0, 50, 100, 131] },
      senalizacion: { fondoObra: true, reflectante: true, luzNocturna: true },
    }
    avanzar(60)
    expect((await gestion('tramos/TE-1/medir', { medidas, pendientes: [1, -1], medidoPor: 'Capataz' })).codigo).toBe(200)
    expect((await gestion('tramos/TE-1/validar', { declaracion })).codigo).toBe(200)
    const geo = (await pedir('/api/obra.geojson')).datos
    const te1 = geo.features.find((f: any) => f.properties.id === 'TE-1')
    expect(te1).toMatchObject({ geometry: { type: 'LineString' }, properties: { estado: 'validado', anchuraLibreMinCm: 200 } })
    expect(JSON.stringify(geo)).not.toContain('Capataz')
    // Reimportar: la red se conserva y las medidas no (todo vuelve a pendiente).
    expect((await gestion('obra/importar', geo)).datos).toEqual({ nodos: 4, tramos: 4, codigos: 8 })
    expect((await pedir('/api/publicacion')).datos.publicacion.tramos.every((t: any) => t.estado === 'pendiente')).toBe(true)
  })

  it('rechaza archivos que no describen una red válida', async () => {
    const malo = ejemplo()
    malo.features[4].properties.hasta = 'E-NADA'
    const r = await gestion('obra/importar', malo)
    expect(r.codigo).toBe(400)
    expect(r.datos.error).toMatch(/TE-1 necesita «desde» y «hasta»/)
    expect((await gestion('obra/importar', { type: 'Feature' })).codigo).toBe(400)
  })

  it('la demo de Reyes Católicos no tiene coordenadas y marca sus medidas como ficticias', async () => {
    const pub = (await pedir('/api/publicacion')).datos.publicacion
    expect(pub.nodos.every((n: any) => !n.geo)).toBe(true)
    expect(pub.tramos.every((t: any) => t.procedencia === 'ficticia')).toBe(true)
    const geo = (await pedir('/api/obra.geojson')).datos
    expect(geo.features[0].geometry).toBeNull()
  })
})
