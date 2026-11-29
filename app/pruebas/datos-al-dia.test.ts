// D-22: una ruta pedida mientras se recargan los datos tras un aviso en tiempo real no puede ignorar lo recién confirmado.
import { describe, expect, it, vi } from 'vitest'
import { conNecesidades, PERFIL_INICIAL } from '../src/lib/perfil'
import { calcularAlDia, type EstadoDatos, type ResultadoRutas } from '../src/lib/rutas'
import type { LonLat, Obstaculo, Perfil, Ruta } from '../src/lib/tipos'

const silla: Perfil = conNecesidades({ ...PERFIL_INICIAL, configurado: true }, ['silla_ruedas'])

const zanja: Obstaculo = {
  id: 'z',
  categoria: 'zanja',
  descripcion: '',
  posicion: [-0.489, 38.344],
  radioM: 6,
  gravedad: 'bloquea',
  estado: 'confirmado',
  necesidades: [],
  confianza: null,
  origen: 'gestion',
  creado: '2026-11-29T20:00:00Z',
}
const lejos: Obstaculo = { ...zanja, id: 'l', estado: 'detectado', posicion: [-0.47, 38.36] }

// Por la calle donde aparece la zanja, o dando un rodeo 200 m al norte si ya se conoce.
const recta: LonLat[] = [[-0.49, 38.344], [-0.489, 38.344], [-0.488, 38.344]]
const rodeo: LonLat[] = [[-0.49, 38.344], [-0.49, 38.346], [-0.488, 38.346], [-0.488, 38.344]]
const ruta = (geometria: LonLat[]): Ruta => ({ id: 'r0', distanciaM: 200, duracionS: 150, geometria, pasos: [], avisos: [], motor: 'x', tramos: [{ desde: 0, hasta: geometria.length - 1, evidencia: 'cartografia' }] })

/** Como Valhalla con zonas excluidas: si la zanja está en los datos, la rodea; si no, pasa por encima. */
const motor = () =>
  vi.fn(async (d: { obstaculos: Obstaculo[] }): Promise<ResultadoRutas> => {
    const conoce = d.obstaculos.some((o) => o.id === 'z')
    return { rutas: [ruta(conoce ? rodeo : recta)], relajada: false, evitados: conoce ? [zanja] : [] }
  })

/** Reloj falso: cada espera adelanta el tiempo, y el estado de los datos depende de la hora. */
function reloj(estado: (t: number) => Partial<EstadoDatos>) {
  let t = 0
  return {
    ahora: () => t,
    esperar: async (ms: number) => {
      t += ms
    },
    leer: (): EstadoDatos => ({ obras: [], obstaculos: [], cargando: false, actualizando: false, ...estado(t) }),
  }
}

describe('ruta con datos al día tras un aviso en tiempo real (D-22)', () => {
  it('con una recarga anunciada en curso, espera a que llegue y calcula ya con el obstáculo nuevo', async () => {
    const r = reloj((t) => (t < 4000 ? { actualizando: true } : { obstaculos: [zanja] }))
    const calcular = motor()
    const motivos: (string | null)[] = []
    const res = await calcularAlDia({ ...r, calcular, perfil: silla, limiteMs: 10_000, alEsperar: (m) => motivos.push(m) })
    expect(calcular).toHaveBeenCalledTimes(1)
    expect(calcular.mock.calls[0][0].obstaculos.map((o) => o.id)).toEqual(['z'])
    expect(res?.r.rutas[0].geometria).toEqual(rodeo)
    expect(res?.pendiente).toBeNull()
    expect(motivos).toEqual(['cambios', null])
  })

  it('si mientras calcula llega un obstáculo que corta la ruta, no la devuelve: la calcula otra vez', async () => {
    let datos: Partial<EstadoDatos> = {}
    const calcular = vi.fn(async (d: { obstaculos: Obstaculo[] }) => {
      const r = await motor()(d)
      datos = { obstaculos: [zanja] } // la recarga llega justo ahora
      return r
    })
    const res = await calcularAlDia({ leer: () => ({ obras: [], obstaculos: [], cargando: false, actualizando: false, ...datos }), calcular, perfil: silla, limiteMs: 10_000, esperar: async () => {} })
    expect(calcular).toHaveBeenCalledTimes(2)
    expect(res?.r.rutas[0].geometria).toEqual(rodeo)
    expect(res?.datos.obstaculos.map((o) => o.id)).toEqual(['z'])
  })

  it('si lo que llega no corta la ruta, no se recalcula: solo se ponen al día sus avisos', async () => {
    let datos: Partial<EstadoDatos> = {}
    const calcular = vi.fn(async (d: { obstaculos: Obstaculo[] }) => {
      const r = await motor()(d)
      datos = { obstaculos: [lejos] }
      return r
    })
    const res = await calcularAlDia({ leer: () => ({ obras: [], obstaculos: [], cargando: false, actualizando: false, ...datos }), calcular, perfil: silla, limiteMs: 10_000, esperar: async () => {} })
    expect(calcular).toHaveBeenCalledTimes(1)
    expect(res?.datos.obstaculos.map((o) => o.id)).toEqual(['l'])
  })

  it('si la recarga no llega a tiempo, calcula con lo que hay y avisa de que faltan cambios', async () => {
    const r = reloj(() => ({ actualizando: true }))
    const calcular = motor()
    const res = await calcularAlDia({ ...r, calcular, perfil: silla, limiteMs: 1000 })
    expect(calcular).toHaveBeenCalledTimes(1)
    expect(res?.pendiente).toBe('cambios')
  })

  it('sin la primera carga, lo que falta es la carga', async () => {
    const r = reloj(() => ({ cargando: true }))
    const res = await calcularAlDia({ ...r, calcular: motor(), perfil: silla, limiteMs: 600 })
    expect(res?.pendiente).toBe('carga')
  })

  it('«Calcular sin esperar» no espera, pero lo que se calcula dice que faltan cambios', async () => {
    const r = reloj(() => ({ actualizando: true }))
    const calcular = motor()
    const res = await calcularAlDia({ ...r, calcular, perfil: silla, limiteMs: 10_000, saltar: () => true })
    expect(r.ahora()).toBe(0)
    expect(calcular).toHaveBeenCalledTimes(1)
    expect(res?.pendiente).toBe('cambios')
  })

  it('si la persona cancela mientras espera, no calcula nada', async () => {
    const r = reloj(() => ({ actualizando: true }))
    const calcular = motor()
    const res = await calcularAlDia({ ...r, calcular, perfil: silla, limiteMs: 10_000, sigue: () => r.ahora() < 400 })
    expect(res).toBeNull()
    expect(calcular).not.toHaveBeenCalled()
  })
})
