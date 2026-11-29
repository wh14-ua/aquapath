// Fusión IT-02: el núcleo funciona sin HTTP y sin Node.
import { readdirSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { expect } from 'expect'
import { crearApi } from '../src/nucleo/api'
import { ErrorDeOperacion } from '../src/nucleo/errores'
import { crearObra } from '../src/nucleo/obra'

const reloj = () => new Date('2026-11-28T10:00:00Z')

describe('fusión IT-02: núcleo', () => {
  it('no importa módulos de Node', () => {
    for (const carpeta of ['src/nucleo', 'src/dominio'])
      for (const f of readdirSync(carpeta)) expect(readFileSync(`${carpeta}/${f}`, 'utf8')).not.toMatch(/from 'node:/)
  })

  it('publica cada cambio a quien escucha', () => {
    const obra = crearObra({ ahora: reloj })
    const versiones: number[] = []
    obra.escuchar((e) => versiones.push(e.version))
    obra.accionTramo('T-04', 'cerrar', {})
    obra.reportar({ nodo: 'N-SS', categoria: 'valla' })
    expect(versiones).toEqual([2, 3])
    expect(obra.publicacion().publicacion.tramos.find((t) => t.id === 'T-04')?.estado).toBe('cerrado')
  })

  it('los errores llevan su código', () => {
    const obra = crearObra({ ahora: reloj })
    expect(() => obra.accionTramo('T-99', 'cerrar', {})).toThrow(ErrorDeOperacion)
    expect(() => obra.reportar({ nodo: 'N-SS', categoria: 'urgente' })).toThrow('Falta el tipo de problema.')
  })

  it('la API común exige PIN y convierte los errores en respuestas', () => {
    const obra = crearObra({ ahora: reloj })
    const atender = crearApi(obra, {
      exigirPin: (pin) => {
        if (pin !== '1') throw new ErrorDeOperacion(401, 'PIN incorrecto.')
      },
    })
    expect(atender({ metodo: 'GET', ruta: '/api/gestion/estado', cuerpo: {} }).codigo).toBe(401)
    expect(atender({ metodo: 'GET', ruta: '/api/gestion/estado', cuerpo: {}, pin: '1' }).codigo).toBe(200)
    expect(atender({ metodo: 'POST', ruta: '/api/gestion/tramos/T-04/validar', cuerpo: {}, pin: '1' }).codigo).toBe(409)
    expect(atender({ metodo: 'GET', ruta: '/api/nada', cuerpo: {} }).codigo).toBe(404)
    expect(atender({ metodo: 'POST', ruta: '/api/reportes', cuerpo: { nodo: 'N-SS', categoria: 'valla' } }).codigo).toBe(201)
  })

  it('parte de un estado dado y avisa tras cargar si había sensores armados', () => {
    const primera = crearObra({ ahora: reloj })
    primera.sensor({ tramo: 'T-04', tipo: 'armar', deteccion: true })
    const copia = JSON.parse(JSON.stringify(primera.estado))
    const segunda = crearObra({ ahora: reloj, estado: copia })
    segunda.trasCargar()
    expect(segunda.estado.sensores['T-04'].sinConexion).toBe(true)
    expect(segunda.estado.incidencias[0].texto).toMatch(/reiniciado/)
  })
})

describe('fusión IT-06: fotos', async () => {
  const { fotoValida } = await import('../src/nucleo/foto')
  const dataUrl = (tipo: string, bytes: number[], relleno = 0) =>
    `data:image/${tipo};base64,${Buffer.from([...bytes, ...new Array(relleno).fill(0)]).toString('base64')}`
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const WEBP = [...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP')]

  it('acepta PNG, JPEG y WebP reales', () => {
    expect(fotoValida(dataUrl('png', PNG, 10))).toBe(true)
    expect(fotoValida(dataUrl('jpeg', [0xff, 0xd8, 0xff], 10))).toBe(true)
    expect(fotoValida(dataUrl('webp', WEBP, 10))).toBe(true)
  })

  it('rechaza lo que no lo es, lo que pesa demasiado y otros formatos', () => {
    expect(fotoValida(dataUrl('png', [0xff, 0xd8, 0xff], 10))).toBe(false)
    expect(fotoValida(dataUrl('gif', [...Buffer.from('GIF89a')], 10))).toBe(false)
    expect(fotoValida(dataUrl('png', PNG, 200_001))).toBe(false)
    expect(fotoValida('data:image/png;base64,iVBOR w0K')).toBe(false)
    expect(fotoValida(42)).toBe(false)
  })
})

describe('IT-12: estados guardados con el modelo anterior de sensores', async () => {
  const { normalizar } = await import('../src/nucleo/normalizar')
  it('un sensor de anchura guardado con la clave del tramo pasa a la suya', () => {
    const obra = crearObra({ ahora: reloj })
    const e = JSON.parse(JSON.stringify(obra.estado))
    e.sensores['T-04'] = { armado: true, deteccion: true, ultimoLatido: null, sinConexion: false, fisico: 'anchura-1', referenciaCm: 180 }
    const n = normalizar(e)
    expect(n.sensores['T-04']).toBeUndefined()
    expect(n.sensores['anchura-1']).toMatchObject({ tramo: 'T-04', referenciaCm: 180 })
  })
})

describe('IT-13 (C-25): identificadores', async () => {
  const { nuevoId } = await import('../src/nucleo/entrada')
  it('son UUID v4 distintos', () => {
    const ids = Array.from({ length: 50 }, nuevoId)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(new Set(ids).size).toBe(50)
  })
})
