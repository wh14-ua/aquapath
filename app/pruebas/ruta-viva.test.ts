// La ruta frente a datos que cambian (D-11, D-12), el ruido como preferencia (D-14) y la precisión del GPS (D-15).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { conNecesidades, PERFIL_INICIAL } from '../src/lib/perfil'
import {
  actualizarAvisos,
  calcularRutas,
  cruzaZona,
  distanciaAZonaM,
  ErrorDeRuta,
  huellaDatos,
  revisarRuta,
  textoCortaRuta,
  VIGIA_GPS_INICIAL,
  vigilarGps,
  type ResultadoRutas,
} from '../src/lib/rutas'
import type { LonLat, Obra, Obstaculo, Perfil, Ruta } from '../src/lib/tipos'

const perfil = (ns: Perfil['necesidades'], extra: Partial<Perfil> = {}): Perfil => ({ ...conNecesidades({ ...PERFIL_INICIAL, configurado: true }, ns), ...extra })

const obstaculo = (o: Partial<Obstaculo>): Obstaculo => ({
  id: 'z1',
  categoria: 'zanja',
  descripcion: '',
  posicion: [-0.489, 38.344],
  radioM: 4,
  gravedad: 'bloquea',
  estado: 'confirmado',
  necesidades: [],
  confianza: null,
  origen: 'gestion',
  creado: '2026-11-29T10:00:00Z',
  ...o,
})

/** Rectángulo cerrado [lon, lat] entre dos esquinas. */
const caja = (lon1: number, lat1: number, lon2: number, lat2: number): LonLat[] => [
  [lon1, lat1],
  [lon2, lat1],
  [lon2, lat2],
  [lon1, lat2],
  [lon1, lat1],
]

const obra = (o: Partial<Obra>): Obra => ({
  id: 'b1',
  nombre: 'Obra de prueba',
  descripcion: '',
  entidad: 'Aguas',
  estado: 'activa',
  fuente: 'x',
  creado: '',
  pasosVerificados: [],
  zona: caja(-0.4892, 38.3439, -0.4888, 38.3441),
  ...o,
})

// Calle recta de oeste a este (unos 175 m) por la latitud 38.344.
const calle: LonLat[] = [
  [-0.49, 38.344],
  [-0.4895, 38.344],
  [-0.489, 38.344],
  [-0.4885, 38.344],
  [-0.488, 38.344],
]

describe('revisar la ruta cuando llegan datos nuevos (D-11, D-12)', () => {
  const silla = perfil(['silla_ruedas'])

  it('una zanja confirmada que aparece en la ruta que queda obliga a buscar otro camino y se dice cuál', () => {
    const zanja = obstaculo({})
    const r = revisarRuta(calle, new Set(), { obras: [], obstaculos: [zanja] }, silla)
    expect(r.corta.obstaculos.map((o) => o.id)).toEqual(['z1'])
    expect(textoCortaRuta(r.corta)).toBe('Aviso confirmado en tu ruta: zanja. Buscamos otro camino.')
  })

  it('lo que ya se tuvo en cuenta al calcular la ruta no vuelve a disparar el recálculo', () => {
    const zanja = obstaculo({})
    const datos = { obras: [], obstaculos: [zanja] }
    const r = revisarRuta(calle, huellaDatos(datos), datos, silla)
    expect(r.corta.obstaculos).toHaveLength(0)
    expect(r.cambia).toBe(false)
  })

  it('un aviso sin confirmar que el personal confirma cuenta como nuevo', () => {
    const antes = { obras: [], obstaculos: [obstaculo({ estado: 'detectado' })] }
    const despues = { obras: [], obstaculos: [obstaculo({ estado: 'confirmado' })] }
    const r = revisarRuta(calle, huellaDatos(antes), despues, silla)
    expect(r.corta.obstaculos).toHaveLength(1)
  })

  it('lo que queda atrás no importa: solo cuenta la ruta que falta por recorrer', () => {
    const zanja = obstaculo({ posicion: [-0.4895, 38.344] })
    const r = revisarRuta(calle.slice(2), new Set(), { obras: [], obstaculos: [zanja] }, silla)
    expect(r.corta.obstaculos).toHaveLength(0)
  })

  it('un escalón no corta la ruta de quien no lo necesita evitar', () => {
    const escalon = obstaculo({ categoria: 'escalon', necesidades: ['silla_ruedas'] })
    const r = revisarRuta(calle, new Set(), { obras: [], obstaculos: [escalon] }, perfil(['audicion']))
    expect(r.corta.obstaculos).toHaveLength(0)
    expect(r.avisos).toHaveLength(0)
  })

  it('un aviso sin confirmar no se esquiva (salvo que la persona lo pida), pero se avisa', () => {
    const dudoso = obstaculo({ estado: 'detectado' })
    const r = revisarRuta(calle, new Set(), { obras: [], obstaculos: [dudoso] }, silla)
    expect(r.corta.obstaculos).toHaveLength(0)
    expect(r.avisos.map((o) => o.id)).toEqual(['z1'])
    const prudente = revisarRuta(calle, new Set(), { obras: [], obstaculos: [dudoso] }, { ...silla, evitarSinConfirmar: true })
    expect(prudente.corta.obstaculos).toHaveLength(1)
    expect(textoCortaRuta(prudente.corta)).toMatch(/^Aviso sin confirmar en tu ruta: zanja\./)
  })

  it('si la ruta se calculó sin datos (aún no habían llegado), una obra que la cruza obliga a recalcular', () => {
    const b = obra({ nombre: 'Reyes Católicos: acera sur' })
    const r = revisarRuta(calle, new Set(), { obras: [b], obstaculos: [] }, silla)
    expect(r.corta.obras.map((o) => o.id)).toEqual(['b1'])
    expect(r.corta.soloRuido).toBe(false)
    expect(textoCortaRuta(r.corta)).toBe('Obra en tu ruta: Reyes Católicos: acera sur. Buscamos otro camino.')
  })

  it('una obra a 15 m de la ruta solo cuenta para quien quiere evitar el ruido', () => {
    // 15 m al norte de la calle (1 m de latitud ≈ 0,000009°).
    const b = obra({ zona: caja(-0.4892, 38.344135, -0.4888, 38.3443) })
    expect(revisarRuta(calle, new Set(), { obras: [b], obstaculos: [] }, silla).corta.obras).toHaveLength(0)
    const ruido = revisarRuta(calle, new Set(), { obras: [b], obstaculos: [] }, perfil(['evitar_ruido']))
    expect(ruido.corta.obras).toHaveLength(1)
    expect(ruido.corta.soloRuido).toBe(true)
    expect(textoCortaRuta(ruido.corta)).toMatch(/^Obra junto a tu ruta/)
  })

  it('si desaparece algo conocido, cambia (para refrescar avisos), pero no hay que recalcular', () => {
    const datos = { obras: [], obstaculos: [obstaculo({ estado: 'detectado' })] }
    const r = revisarRuta(calle, huellaDatos(datos), { obras: [], obstaculos: [] }, silla)
    expect(r.cambia).toBe(true)
    expect(r.corta.obstaculos).toHaveLength(0)
  })
})

describe('geometría de obras', () => {
  it('un tramo que atraviesa la zona sin dejar ningún vértice dentro también la cruza', () => {
    expect(cruzaZona([[-0.49, 38.344], [-0.488, 38.344]], caja(-0.4892, 38.3439, -0.4888, 38.3441))).toBe(true)
    expect(cruzaZona([[-0.49, 38.345], [-0.488, 38.345]], caja(-0.4892, 38.3439, -0.4888, 38.3441))).toBe(false)
  })
  it('mide la distancia de la ruta a la zona', () => {
    const d = distanciaAZonaM(calle, caja(-0.4892, 38.344135, -0.4888, 38.3443))
    expect(d).toBeGreaterThan(13)
    expect(d).toBeLessThan(17)
  })
})

describe('evitar el ruido es una preferencia, no un muro (D-14)', () => {
  afterEach(() => vi.unstubAllGlobals())
  // Polilínea de Valhalla (6 decimales): de (-120.2, 38.5) a (-120.95, 40.7).
  const viaje = { summary: { length: 0.3, time: 240 }, legs: [{ shape: '_izlhA~rlgdF_{geC~ywl@', maneuvers: [{ type: 1, instruction: 'Camine', length: 0.3, time: 240, begin_shape_index: 0 }] }] }
  // Obra a unos 10 m al este de la salida (a 38,5° de latitud, 1 m ≈ 0,0000115° de longitud).
  const junto = obra({ id: 'a', nombre: 'Obra junto a la salida', zona: caja(-120.199885, 38.499955, -120.19977, 38.500045) })
  const lejos = obra({ id: 'l', nombre: 'Obra lejana', zona: caja(-120.6, 39.9, -120.599, 39.901) })

  it('si la salida está en la zona de ruido de una obra, esa obra se excluye solo por su valla y la ruta lo dice', async () => {
    const llamadas: any[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      llamadas.push(JSON.parse(decodeURIComponent(url.split('json=')[1])))
      if (llamadas.length === 1) return new Response(JSON.stringify({ error_code: 442, error: 'No path could be found' }), { status: 400 })
      return new Response(JSON.stringify({ trip: viaje }))
    })
    const r = await calcularRutas([-120.2, 38.5], [-120.95, 40.7], perfil(['evitar_ruido']), { obstaculos: [], obras: [junto, lejos] })
    expect(llamadas).toHaveLength(2)
    // Segunda petición: la obra de la salida, solo su valla; la lejana conserva el margen de ruido.
    expect(llamadas[1].exclude_polygons[0]).toEqual(junto.zona)
    expect(llamadas[1].exclude_polygons[1]).not.toEqual(lejos.zona)
    expect(r.ruido?.obra).toBe('Obra junto a la salida')
    expect(r.ruido?.distanciaM).toBeGreaterThan(5)
    expect(r.ruido?.distanciaM).toBeLessThan(15)
    expect(r.rutas[0].avisos[0].texto).toBe('No hay forma de evitar el ruido de la obra: esta ruta pasa a unos 10 m.')
    expect(r.relajada).toBe(false)
  })

  it('si aun así no hay camino, prueba sin ningún margen de ruido antes de rendirse', async () => {
    const llamadas: any[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      llamadas.push(JSON.parse(decodeURIComponent(url.split('json=')[1])))
      if (llamadas.length < 3) return new Response(JSON.stringify({ error_code: 442, error: 'No path could be found' }), { status: 400 })
      return new Response(JSON.stringify({ trip: viaje }))
    })
    const r = await calcularRutas([-120.2, 38.5], [-120.95, 40.7], perfil(['evitar_ruido']), { obstaculos: [], obras: [junto, lejos] })
    expect(llamadas).toHaveLength(3)
    expect(llamadas[2].exclude_polygons).toEqual([junto.zona, lejos.zona])
    expect(r.ruido?.obra).toBe('Obra junto a la salida')
  })

  it('con margen de ruido respetado no se dice nada; sin la necesidad de ruido, una sola petición como siempre', async () => {
    let n = 0
    vi.stubGlobal('fetch', async () => {
      n++
      return new Response(JSON.stringify({ trip: viaje }))
    })
    const r = await calcularRutas([-120.2, 38.5], [-120.95, 40.7], perfil([]), { obstaculos: [], obras: [junto] })
    expect(n).toBe(1)
    expect(r.ruido).toBeNull()
    expect(r.rutas[0].avisos.some((a) => /ruido/.test(a.texto))).toBe(false)
  })

  it('dentro de la propia valla sigue sin haber ruta (nadie puede pasar por ahí)', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error_code: 442, error: 'No path could be found' }), { status: 400 }))
    await expect(calcularRutas([-120.2, 38.5], [-120.95, 40.7], perfil(['evitar_ruido']), { obstaculos: [], obras: [junto] })).rejects.toBeInstanceOf(ErrorDeRuta)
  })
})

describe('avisos de la ruta con datos nuevos', () => {
  it('se añade el aviso sin confirmar que llega después y se conserva el aviso de ruido', () => {
    const ruta: Ruta = {
      id: 'r0', distanciaM: 175, duracionS: 120, pasos: [], motor: 'x', geometria: calle,
      tramos: [{ desde: 0, hasta: 4, evidencia: 'cartografia' }],
      avisos: [{ tipo: 'obra_cerca', texto: 'No hay forma de evitar el ruido de la obra: esta ruta pasa a unos 10 m.' }],
    }
    const res: ResultadoRutas = { rutas: [ruta], relajada: false, evitados: [], ruido: { obra: 'x', distanciaM: 10 } }
    const nuevo = actualizarAvisos(res, { obras: [], obstaculos: [obstaculo({ estado: 'detectado', posicion: [-0.48925, 38.344] })] }, perfil(['silla_ruedas']))
    const textos = nuevo.rutas[0].avisos.map((a) => a.texto)
    expect(textos[0]).toMatch(/ruido/)
    expect(textos).toContain('Zanja: aviso sin confirmar junto a tu ruta')
    expect(nuevo.rutas[0].tramos.some((t) => t.evidencia === 'incierta')).toBe(true)
  })
})

describe('precisión del GPS durante la navegación (D-15)', () => {
  it('avisa una vez cuando pasa de 60 m unos segundos seguidos, y otra al recuperarse', () => {
    let v = VIGIA_GPS_INICIAL
    const paso = (precision: number | null, t: number) => {
      const r = vigilarGps(v, precision, t)
      v = r.vigia
      return r.evento
    }
    expect(paso(8, 0)).toBeNull()
    expect(paso(150, 1000)).toBeNull()
    expect(paso(150, 3000)).toBeNull()
    expect(paso(150, 4000)).toBe('empeora')
    expect(paso(150, 9000)).toBeNull()
    expect(paso(150, 30_000)).toBeNull()
    expect(paso(10, 31_000)).toBeNull()
    expect(paso(10, 35_000)).toBeNull()
    expect(paso(10, 36_000)).toBe('mejora')
    expect(paso(10, 60_000)).toBeNull()
  })
  it('una señal que va y viene no repite el aviso', () => {
    let v = VIGIA_GPS_INICIAL
    const eventos: (string | null)[] = []
    for (let t = 0; t < 60_000; t += 1000) {
      const mala = Math.floor(t / 4000) % 2 === 0 // 4 s mala, 4 s buena…
      const r = vigilarGps(v, mala ? 150 : 10, t)
      v = r.vigia
      eventos.push(r.evento)
    }
    expect(eventos.filter((e) => e === 'empeora')).toHaveLength(1)
    expect(eventos.filter((e) => e === 'mejora')).toHaveLength(0)
  })
  it('sin señal cuenta como precisión mala', () => {
    let v = VIGIA_GPS_INICIAL
    v = vigilarGps(v, null, 0).vigia
    expect(vigilarGps(v, null, 3500).evento).toBe('empeora')
  })
  it('un empeoramiento breve (menos de 3 s) no avisa', () => {
    let v = VIGIA_GPS_INICIAL
    v = vigilarGps(v, 150, 0).vigia
    v = vigilarGps(v, 150, 2000).vigia
    expect(vigilarGps(v, 10, 2500).evento).toBeNull()
    expect(vigilarGps(VIGIA_GPS_INICIAL, 150, 6000).evento).toBeNull()
  })
})
