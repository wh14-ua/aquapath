// Fusión IT-09: modo autónomo. La API se atiende en el navegador con el mismo núcleo.
import { describe, it } from 'node:test'
import { expect } from 'expect'
import { atenderLocal, olvidarLocal } from '../src/web/local'
import { enlace, fijarModoAutonomo, parametros, rutaActual } from '../src/web/navegar'

describe('fusión IT-09: API local', () => {
  it('responde como el servidor y conserva los cambios entre peticiones', () => {
    olvidarLocal()
    expect(atenderLocal('GET', '/api/publicacion', undefined).codigo).toBe(200)
    // Sin PIN en el modo local (DF-59).
    expect(atenderLocal('GET', '/api/acceso', undefined).datos).toEqual({ conPin: false })
    expect(atenderLocal('GET', '/api/gestion/estado', undefined).codigo).toBe(200)
    expect(atenderLocal('POST', '/api/gestion/tramos/T-04/cerrar', {}).codigo).toBe(200)
    const pub = atenderLocal('GET', '/api/publicacion', undefined).datos as any
    expect(pub.publicacion.tramos.find((t: any) => t.id === 'T-04').estado).toBe('cerrado')
    olvidarLocal()
    const nueva = atenderLocal('GET', '/api/publicacion', undefined).datos as any
    expect(nueva.publicacion.tramos.find((t: any) => t.id === 'T-04').estado).toBe('validado')
  })

  it('devuelve copias: cambiar lo recibido no cambia el estado', () => {
    olvidarLocal()
    const a = atenderLocal('GET', '/api/gestion/estado', undefined).datos as any
    a.estado.tramos[0].estado = 'cerrado'
    const b = atenderLocal('GET', '/api/gestion/estado', undefined).datos as any
    expect(b.estado.tramos[0].estado).toBe('validado')
  })
})

describe('IT-12 (C-16): sensor de anchura simulado en modo autónomo', () => {
  it('aparece en gestión, se arma con el paso libre y un estrechamiento retira T-04', () => {
    olvidarLocal()
    const lista = (atenderLocal('GET', '/api/gestion/estado', undefined).datos as any).anchura
    expect(lista).toEqual([expect.objectContaining({ id: 'anchura-sim', tramo: 'T-04', armado: false })])
    expect(atenderLocal('POST', '/api/gestion/sensores-anchura/anchura-sim/simular', { tipo: 'estrecho' }).codigo).toBe(409)
    expect(atenderLocal('POST', '/api/gestion/sensores-anchura/anchura-sim/simular', { tipo: 'libre' }).datos).toEqual({ armado: true, referenciaCm: 200 })
    expect(atenderLocal('POST', '/api/gestion/sensores-anchura/anchura-sim/simular', { tipo: 'estrecho' }).datos).toEqual({ estado: 'sin_verificar' })
    const e = (atenderLocal('GET', '/api/gestion/estado', undefined).datos as any).estado
    expect(e.tramos.find((t: any) => t.id === 'T-04').motivoEstado).toBe('paso_estrechado')
    expect(e.sensores['anchura-sim'].armado).toBe(false)
  })
})

describe('fusión IT-09: direcciones con almohadilla', () => {
  it('lee ruta y parámetros detrás de la almohadilla solo en modo autónomo', () => {
    const antes = (globalThis as any).location
    ;(globalThis as any).location = { pathname: '/AquaPath.html', search: '', hash: '#/c/C-0001?ancho=110' }
    try {
      fijarModoAutonomo(true)
      expect(rutaActual()).toBe('/c/C-0001')
      expect(parametros().get('ancho')).toBe('110')
      expect(enlace('/gestion')).toBe('#/gestion')
      fijarModoAutonomo(false)
      expect(rutaActual()).toBe('/AquaPath.html')
      expect(enlace('/gestion')).toBe('/gestion')
    } finally {
      fijarModoAutonomo(false)
      ;(globalThis as any).location = antes
    }
  })
})
