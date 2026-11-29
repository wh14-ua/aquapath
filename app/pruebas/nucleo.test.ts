import { afterEach, describe, expect, it, vi } from 'vitest'
import { aEvitar, afectaA, anillo } from '../src/lib/obstaculos'
import { conNecesidades, costePeatonal, PERFIL_INICIAL } from '../src/lib/perfil'
import { calcularRutas, clasificar, decodificar, ErrorDeRuta, instruccionFacil } from '../src/lib/rutas'
import type { Obra, Obstaculo, Perfil, Ruta } from '../src/lib/tipos'

const perfil = (ns: Perfil['necesidades']): Perfil => conNecesidades({ ...PERFIL_INICIAL, configurado: true }, ns)

const obstaculo = (o: Partial<Obstaculo>): Obstaculo => ({
  id: 'o1',
  categoria: 'escalon',
  descripcion: '',
  posicion: [-0.49, 38.344],
  radioM: 5,
  gravedad: 'bloquea',
  estado: 'confirmado',
  necesidades: ['silla_ruedas'],
  confianza: null,
  origen: 'gestion',
  creado: '2026-11-29T10:00:00Z',
  ...o,
})

describe('perfil → coste de Valhalla', () => {
  it('silla de ruedas usa el tipo wheelchair y castiga las escaleras', () => {
    const c = costePeatonal(perfil(['silla_ruedas']))
    expect(c.type).toBe('wheelchair')
    expect(c.step_penalty).toBe(3600)
  })
  it('quien ve poco recibe voz y el tipo blind', () => {
    const p = perfil(['vision'])
    expect(p.voz).toBe(true)
    expect(costePeatonal(p).type).toBe('blind')
  })
  it('caminar despacio baja la velocidad para estimar el tiempo real', () => {
    expect(costePeatonal(perfil(['paso_lento'])).walking_speed).toBeLessThan(4)
  })
})

describe('obstáculos', () => {
  it('un escalón afecta a quien va en silla y no a quien no lo necesita', () => {
    const o = obstaculo({})
    expect(afectaA(o, perfil(['silla_ruedas']))).toBe(true)
    expect(afectaA(o, perfil([]))).toBe(false)
  })
  it('sin necesidades declaradas en el obstáculo, afecta a todo el mundo', () => {
    expect(afectaA(obstaculo({ necesidades: [] }), perfil([]))).toBe(true)
  })
  it('lo no confirmado no se evita salvo que la persona lo pida', () => {
    const o = obstaculo({ estado: 'detectado' })
    expect(aEvitar([o], perfil(['silla_ruedas']), true)).toHaveLength(0)
    expect(aEvitar([o], { ...perfil(['silla_ruedas']), evitarSinConfirmar: true }, true)).toHaveLength(1)
  })
  it('lo que solo dificulta se evita en modo estricto y no en el relajado', () => {
    const o = obstaculo({ gravedad: 'dificulta' })
    expect(aEvitar([o], perfil(['silla_ruedas']), true)).toHaveLength(1)
    expect(aEvitar([o], perfil(['silla_ruedas']), false)).toHaveLength(0)
  })
  it('resueltos y rechazados nunca se evitan', () => {
    expect(aEvitar([obstaculo({ estado: 'resuelto' }), obstaculo({ estado: 'rechazado' })], perfil(['silla_ruedas']), true)).toHaveLength(0)
  })
  it('el anillo de exclusión es cerrado y rodea el punto', () => {
    const a = anillo(obstaculo({}))
    expect(a[0]).toEqual(a[a.length - 1])
    expect(a.length).toBeGreaterThan(8)
  })
})

describe('rutas', () => {
  it('decodifica la polilínea de 6 decimales de Valhalla', () => {
    // Codificada con precisión 6: (38.5, -120.2), (40.7, -120.95)
    expect(decodificar('_izlhA~rlgdF_{geC~ywl@')).toEqual([
      [-120.2, 38.5],
      [-120.95, 40.7],
    ])
  })
  it('la lectura fácil da una acción y una distancia redonda', () => {
    expect(instruccionFacil(10, 47, 'Calle Mayor')).toBe('Gira a la derecha por Calle Mayor. Luego sigue unos 50 metros.')
    expect(instruccionFacil(4, 0)).toBe('Has llegado.')
  })
  it('un tramo junto a un aviso sin confirmar se marca como incierto', () => {
    const ruta: Ruta = {
      id: 'r', distanciaM: 100, duracionS: 60, pasos: [], avisos: [], motor: 'x',
      geometria: [[-0.4900, 38.3440], [-0.4895, 38.3440], [-0.4890, 38.3440]],
      tramos: [{ desde: 0, hasta: 2, evidencia: 'cartografia' }],
    }
    const dudoso = obstaculo({ estado: 'detectado', posicion: [-0.48925, 38.3440], radioM: 3 })
    const t = clasificar(ruta, { obstaculos: [dudoso], obras: [] })
    expect(t.map((x) => x.evidencia)).toEqual(['cartografia', 'incierta'])
  })
  it('un itinerario inspeccionado hace menos de 48 h cuenta como inspeccionado', () => {
    const ruta: Ruta = {
      id: 'r', distanciaM: 100, duracionS: 60, pasos: [], avisos: [], motor: 'x',
      geometria: [[-0.4900, 38.3440], [-0.4895, 38.3440]],
      tramos: [{ desde: 0, hasta: 1, evidencia: 'cartografia' }],
    }
    const obra: Obra = {
      id: 'b', nombre: 'Obra', descripcion: '', entidad: 'x', estado: 'activa', fuente: 'x', creado: '',
      zona: [[-0.4, 38], [-0.41, 38], [-0.41, 38.01], [-0.4, 38]],
      pasosVerificados: [[[-0.4901, 38.3440], [-0.4894, 38.3440]]],
      inspeccionadaEn: new Date().toISOString(),
    }
    expect(clasificar(ruta, { obstaculos: [], obras: [obra] })[0].evidencia).toBe('inspeccionada')
  })
})

describe('calcularRutas con Valhalla simulado', () => {
  afterEach(() => vi.unstubAllGlobals())
  const viaje = { summary: { length: 0.2, time: 180 }, legs: [{ shape: '_izlhA~rlgdF_{geC~ywl@', maneuvers: [{ type: 1, instruction: 'Camine', length: 0.2, time: 180, begin_shape_index: 0, street_names: ['Calle'] }] }] }

  it('si evitando todo no hay camino, reintenta evitando solo lo que bloquea y lo dice', async () => {
    const llamadas: any[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      const cuerpo = JSON.parse(decodeURIComponent(url.split('json=')[1]))
      llamadas.push(cuerpo)
      if (llamadas.length === 1) return new Response(JSON.stringify({ error_code: 442, error: 'No path could be found' }), { status: 400 })
      return new Response(JSON.stringify({ trip: viaje }))
    })
    const dificulta = obstaculo({ id: 'd', gravedad: 'dificulta' })
    const r = await calcularRutas([-0.49, 38.34], [-0.48, 38.35], perfil(['silla_ruedas']), { obstaculos: [dificulta], obras: [] })
    expect(llamadas[0].exclude_polygons).toHaveLength(1)
    expect(llamadas[1].exclude_polygons).toHaveLength(0)
    expect(r.relajada).toBe(true)
    expect(r.rutas[0].distanciaM).toBe(200)
  })

  it('sin conexión, el error lo dice claramente', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(calcularRutas([-0.49, 38.34], [-0.48, 38.35], perfil([]), { obstaculos: [], obras: [] })).rejects.toBeInstanceOf(ErrorDeRuta)
  })
})

describe('instrucciones de Valhalla en castellano claro', () => {
  it('la acera no es la calzada y no quedan restos en inglés', async () => {
    const { limpiarInstruccion } = await import('../src/lib/rutas')
    expect(limpiarInstruccion('Camine hacia el este por la calzada.')).toBe('Camina hacia el este por la acera.')
    expect(limpiarInstruccion('Gire a la izquierda hacia the crosswalk.')).toBe('Gira a la izquierda hacia el paso de peatones.')
  })
  it('el nombre bilingüe de la calle se dice una vez, en castellano', async () => {
    const { limpiarInstruccion, nombreCalle } = await import('../src/lib/rutas')
    expect(nombreCalle('Carrer dels Reis Catòlics/Calle Reyes Católicos/Carrer dels Reis Catòlics / Calle Reyes Católicos')).toBe('Calle Reyes Católicos')
    expect(limpiarInstruccion('Gire a la derecha hacia Carrer de Portugal/Calle Portugal/Carrer de Portugal / Calle Portugal.')).toBe('Gira a la derecha hacia Calle Portugal.')
  })
})

describe('prioridad de actuación', () => {
  it('lo que bloquea a todo el mundo y está confirmado va antes que un aviso dudoso', async () => {
    const { prioridad } = await import('../src/lib/obstaculos')
    const grave = prioridad(obstaculo({ gravedad: 'bloquea', necesidades: [], estado: 'confirmado' }))
    const leve = prioridad(obstaculo({ gravedad: 'aviso', necesidades: ['vision'], estado: 'detectado', confianza: 0.4 }))
    expect(grave).toBeGreaterThan(leve)
  })
})

describe('búsqueda bilingüe', () => {
  it('«Mercado Central» también se busca como «mercat Central»', async () => {
    const { variantes } = await import('../src/lib/buscar')
    expect(variantes('Mercado Central')).toEqual(['Mercado Central', 'mercat Central'])
    expect(variantes('Plaza de los Luceros')).toEqual(['Plaza de los Luceros', 'plaça dels estels'])
    expect(variantes('farmacia')).toEqual(['farmacia'])
  })
})

describe('obstáculo junto a la persona', () => {
  afterEach(() => vi.unstubAllGlobals())
  const viaje = (shape: string, m: number) => ({ summary: { length: m / 1000, time: 120 }, legs: [{ shape, maneuvers: [{ type: 1, instruction: 'Camine', length: m / 1000, time: 120, begin_shape_index: 0 }] }] })
  it('si solo hay ruta sin excluirlo, se acepta únicamente si no pasa por él', async () => {
    // La ruta (decodificada) va de (-120.2, 38.5) a (-120.95, 40.7): el obstáculo está lejos de ella pero junto a la salida.
    let n = 0
    vi.stubGlobal('fetch', async () => {
      n++
      if (n < 3) return new Response(JSON.stringify({ error_code: 442, error: 'No path could be found' }), { status: 400 })
      return new Response(JSON.stringify({ trip: viaje('_izlhA~rlgdF_{geC~ywl@', 300) }))
    })
    const origen: [number, number] = [-120.2, 38.5]
    const zanja = obstaculo({ id: 'z', categoria: 'zanja', necesidades: [], posicion: [-120.2003, 38.4998], radioM: 4 })
    const r = await calcularRutas(origen, [-120.95, 40.7], perfil([]), { obstaculos: [zanja], obras: [] })
    expect(n).toBe(3)
    expect(r.rutas).toHaveLength(1)
  })
  it('nunca devuelve una ruta que atraviesa el obstáculo que no se pudo excluir', async () => {
    let n = 0
    vi.stubGlobal('fetch', async () => {
      n++
      if (n < 3) return new Response(JSON.stringify({ error_code: 442, error: 'No path could be found' }), { status: 400 })
      return new Response(JSON.stringify({ trip: viaje('_izlhA~rlgdF_{geC~ywl@', 300) }))
    })
    const enElCamino = obstaculo({ id: 'z', categoria: 'zanja', necesidades: [], posicion: [-120.2, 38.5], radioM: 4 })
    await expect(calcularRutas([-120.2001, 38.5001], [-120.95, 40.7], perfil([]), { obstaculos: [enElCamino], obras: [] })).rejects.toBeInstanceOf(ErrorDeRuta)
  })
})

describe('orden de los resultados de búsqueda', () => {
  const l = (nombre: string, lon: number) => ({ nombre, detalle: '', posicion: [lon, 38.34] as [number, number] })
  it('«farmacia»: primero la más cercana', async () => {
    const { ordenar, variantes } = await import('../src/lib/buscar')
    const r = ordenar([l('Farmacia Lejos', -0.45), l('Farmacia Cerca', -0.4905)], variantes('farmacia'), [-0.49, 38.34])
    expect(r[0].nombre).toBe('Farmacia Cerca')
  })
  it('«Mercado Central»: el mercado antes que una academia «Central» más cercana', async () => {
    const { ordenar, variantes } = await import('../src/lib/buscar')
    const r = ordenar([l('Central Park Idiomas', -0.4901), l("Mercat Central d'Alacant", -0.486)], variantes('Mercado Central'), [-0.49, 38.34])
    expect(r[0].nombre).toBe("Mercat Central d'Alacant")
  })
})

describe('cambios entre inspecciones', () => {
  it('agrupa fotos en visitas y dice qué aparece y qué desaparece', async () => {
    const { visitas, comparar } = await import('../src/lib/cambios')
    const v = visitas([
      { creado: '2026-11-28T09:00:00Z', barreras: ['valla', 'zanja'] },
      { creado: '2026-11-28T09:20:00Z', barreras: ['estrechamiento'] },
      { creado: '2026-11-30T09:00:00Z', barreras: ['valla', 'bordillo_sin_rebaje'] },
    ])
    expect(v).toHaveLength(2)
    expect(v[0].fotos).toBe(2)
    const c = comparar(v[0], v[1])
    expect(c.aparecen).toEqual(['bordillo_sin_rebaje'])
    expect(c.desaparecen.sort()).toEqual(['estrechamiento', 'zanja'])
    expect(c.siguen).toEqual(['valla'])
  })
})

describe('veredicto de «¿Puedo pasar por aquí?»', () => {
  const analisis = (barreras: any[], existe: boolean | null): any => ({ modelo: 'x', escena: '', barreras, pasoLibre: { existe, comentario: 'Hay un pasillo señalizado a la izquierda.' }, desconocido: [], privacidad: [], duracionMs: 1 })
  const valla = { categoria: 'valla', descripcion: '', caja: null, gravedad: 'bloquea', necesidades: [], confianza: 0.9, evidencia: 'observado', anchuraLibreCm: null, metodoMedida: 'desconocida', recomendacion: '' }
  it('si hay barrera que bloquea y no hay paso: no pases', async () => {
    const { veredicto } = await import('../src/lib/veredicto')
    expect(veredicto(analisis([valla], false), perfil(['silla_ruedas'])).clase).toBe('alerta')
  })
  it('si la IA ve un paso alternativo, no se contradice diciendo «no pases»', async () => {
    const { veredicto } = await import('../src/lib/veredicto')
    const v = veredicto(analisis([valla], true), perfil(['silla_ruedas']))
    expect(v.clase).toBe('duda')
    expect(v.titulo).toMatch(/paso alternativo/)
  })
  it('lo que solo afecta a otras necesidades no cuenta para esta persona', async () => {
    const { veredicto } = await import('../src/lib/veredicto')
    const escalon = { ...valla, categoria: 'escalon', necesidades: ['silla_ruedas'] }
    expect(veredicto(analisis([escalon], true), perfil(['audicion'])).clase).toBe('bien')
  })
})

describe('escáner en directo: cuándo gastar una llamada a la IA', () => {
  const base = { ahora: 100_000, ultimoEnvio: 90_000, enVuelo: 0, enviosMinuto: 3, nitidez: 100, nitidezMediana: 100, brillo: 120, movimiento: 5, novedad: 5, colorObra: 0, rumbo: 10, rumboUltimo: 10, posicion: [-0.49, 38.34] as [number, number], posicionUltima: [-0.49, 38.34] as [number, number] }
  it('no envía si nada ha cambiado, y sí al girar 30° o más', async () => {
    const { decidirEnvio } = await import('../src/lib/escaneo')
    expect(decidirEnvio(base).enviar).toBe(false)
    expect(decidirEnvio({ ...base, rumbo: 45 })).toEqual({ enviar: true, motivo: 'nueva dirección' })
  })
  it('respeta el límite de coste por minuto, la luz y las imágenes movidas', async () => {
    const { decidirEnvio } = await import('../src/lib/escaneo')
    expect(decidirEnvio({ ...base, rumbo: 90, enviosMinuto: 10 }).motivo).toBe('límite de coste por minuto')
    expect(decidirEnvio({ ...base, rumbo: 90, brillo: 10 }).motivo).toBe('poca luz')
    expect(decidirEnvio({ ...base, rumbo: 90, movimiento: 60 }).motivo).toBe('imagen movida')
  })
  it('caminando sin parar envía los fotogramas menos movidos de lo habitual, no exige quietud total', async () => {
    const { decidirEnvio } = await import('../src/lib/escaneo')
    expect(decidirEnvio({ ...base, rumbo: 90, movimiento: 40, movimientoMediana: 45 })).toEqual({ enviar: true, motivo: 'nueva dirección' })
    expect(decidirEnvio({ ...base, rumbo: 90, movimiento: 70, movimientoMediana: 45 }).motivo).toBe('imagen movida')
  })
  it('no envía mientras el móvil gira deprisa (giroscopio) y dice a quién afecta cada barrera', async () => {
    const { decidirEnvio, textoAfecta } = await import('../src/lib/escaneo')
    expect(decidirEnvio({ ...base, rumbo: 90, giroGradosS: 200 }).motivo).toBe('girando deprisa')
    expect(decidirEnvio({ ...base, rumbo: 90, giroGradosS: 40 }).enviar).toBe(true)
    expect(textoAfecta(['silla_ruedas', 'vision'])).toBe('silla de ruedas, visión')
    expect(textoAfecta([])).toBe('todo el mundo')
  })
  it('una sola llamada en vuelo y un mínimo de 3,5 s entre envíos', async () => {
    const { decidirEnvio } = await import('../src/lib/escaneo')
    expect(decidirEnvio({ ...base, rumbo: 90, enVuelo: 1 }).enviar).toBe(false)
    expect(decidirEnvio({ ...base, rumbo: 90, ultimoEnvio: 98_000 }).motivo).toBe('demasiado pronto')
  })
})

describe('escáner en directo: hallazgos sin duplicados', () => {
  const barrera = (categoria: any, confianza = 0.7): any => ({ categoria, descripcion: categoria, caja: [100, 100, 500, 500], gravedad: 'dificulta', necesidades: ['silla_ruedas'], confianza, evidencia: 'observado', anchuraLibreCm: null, metodoMedida: 'desconocida', recomendacion: 'r' })
  const av = (categoria: string, posicion: [number, number], rumbo: number, confianza?: number): any => ({ barrera: barrera(categoria, confianza), inspeccionId: 'i', fotoUrl: null, posicion, rumbo, hora: 1 })
  it('la misma valla vista dos veces desde cerca es un solo hallazgo con dos vistas', async () => {
    const { consolidar } = await import('../src/lib/escaneo')
    let n = 0
    const id = () => `h${++n}`
    let r = consolidar([], av('valla', [-0.49, 38.34], 10), id)
    r = consolidar(r.hallazgos, av('valla', [-0.49002, 38.34001], 25), id)
    expect(r.hallazgos).toHaveLength(1)
    expect(r.hallazgos[0].vistas).toBe(2)
    expect(r.nuevo).toBe(false)
  })
  it('otra categoría, o la misma a 50 m, o mirando al lado contrario, son hallazgos distintos', async () => {
    const { consolidar } = await import('../src/lib/escaneo')
    let n = 0
    const id = () => `h${++n}`
    let r = consolidar([], av('valla', [-0.49, 38.34], 10), id)
    r = consolidar(r.hallazgos, av('zanja', [-0.49, 38.34], 10), id)
    r = consolidar(r.hallazgos, av('valla', [-0.4905, 38.34], 10), id)
    r = consolidar(r.hallazgos, av('valla', [-0.49, 38.34], 190), id)
    expect(r.hallazgos).toHaveLength(4)
  })
  it('se envía al panel una sola vez, cuando hay base suficiente', async () => {
    const { consolidar, listoParaEnviar } = await import('../src/lib/escaneo')
    let n = 0
    const id = () => `h${++n}`
    let r = consolidar([], av('valla', [-0.49, 38.34], 10, 0.6), id)
    expect(listoParaEnviar(r.hallazgos[0])).toBe(false)
    r = consolidar(r.hallazgos, av('valla', [-0.49, 38.34], 12, 0.6), id)
    expect(listoParaEnviar(r.hallazgos[0])).toBe(true)
    expect(listoParaEnviar({ ...r.hallazgos[0], backendId: 'x' })).toBe(false)
  })
  it('una sola vista: solo va al panel si bloquea con confianza alta', async () => {
    const { consolidar, listoParaEnviar } = await import('../src/lib/escaneo')
    const id = () => 'h1'
    const dificulta = consolidar([], av('valla', [-0.49, 38.34], 10, 0.95), id).hallazgos[0]
    expect(listoParaEnviar(dificulta)).toBe(false)
    expect(listoParaEnviar({ ...dificulta, gravedad: 'bloquea', confianza: 0.85 })).toBe(true)
    expect(listoParaEnviar({ ...dificulta, gravedad: 'bloquea', confianza: 0.6 })).toBe(false)
  })
  it('una valla larga recorrida a pie es un solo hallazgo, aunque la primera y la última vista disten más de 12 m', async () => {
    const { consolidar } = await import('../src/lib/escaneo')
    let r = { hallazgos: [] as any[] }
    // Cada 8 m hacia el norte (≈0,000072° de latitud), mirando al este.
    for (let i = 0; i < 6; i++) r = consolidar(r.hallazgos, av('valla', [-0.49, 38.34 + i * 0.000072], 90), () => `h${i}`)
    expect(r.hallazgos).toHaveLength(1)
    expect(r.hallazgos[0].vistas).toBe(6)
  })
  it('una zanja vista a 18 m de la última vista es la misma; un escalón a 18 m, otro distinto', async () => {
    const { consolidar } = await import('../src/lib/escaneo')
    const a18 = 18 / 111320
    let z = consolidar([], av('zanja', [-0.49, 38.34], 90), () => 'z1')
    z = consolidar(z.hallazgos, av('zanja', [-0.49, 38.34 + a18], 90), () => 'z2')
    expect(z.hallazgos).toHaveLength(1)
    let e = consolidar([], av('escalon', [-0.49, 38.34], 90), () => 'e1')
    e = consolidar(e.hallazgos, av('escalon', [-0.49, 38.34 + a18], 90), () => 'e2')
    expect(e.hallazgos).toHaveLength(2)
  })
  it('las barreras del mismo fotograma van juntas en un aviso; sin posición no se agrupan', async () => {
    const { agruparParaEnviar, consolidar, centroDe } = await import('../src/lib/escaneo')
    let n = 0
    const id = () => `h${++n}`
    let r = consolidar([], { ...av('valla', [-0.49, 38.34], 10, 0.9), barrera: { ...av('valla', [-0.49, 38.34], 10, 0.9).barrera, gravedad: 'bloquea' } }, id)
    r = consolidar(r.hallazgos, { ...av('zanja', [-0.49, 38.34], 10, 0.9), barrera: { ...av('zanja', [-0.49, 38.34], 10, 0.9).barrera, gravedad: 'bloquea' } }, id)
    expect(agruparParaEnviar(r.hallazgos)).toHaveLength(1)
    expect(agruparParaEnviar(r.hallazgos)[0]).toHaveLength(2)
    expect(agruparParaEnviar(r.hallazgos.map((h: any) => ({ ...h, posicion: null })))).toHaveLength(0)
    expect(centroDe([[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]])).toEqual([1, 1])
  })
  it('cobertura: dice qué direcciones faltan por mirar', async () => {
    const { faltan, sectorDe } = await import('../src/lib/escaneo')
    expect(sectorDe(359)).toBe(0)
    expect(sectorDe(92)).toBe(2)
    expect(faltan(new Set([0, 1, 2, 3, 4, 5]))).toEqual(['oeste', 'noroeste'])
  })
})

describe('compatibilidad con iOS antiguos', () => {
  it('AbortSignal.any y timeout funcionan aunque falten en la plataforma', async () => {
    const original = { any: AbortSignal.any, timeout: AbortSignal.timeout }
    // @ts-expect-error se simula un WKWebView de iOS 15
    delete AbortSignal.any
    // @ts-expect-error se simula un WKWebView de iOS 15
    delete AbortSignal.timeout
    try {
      vi.resetModules()
      await import('../src/lib/compat')
      const a = new AbortController()
      const s = AbortSignal.any([a.signal, AbortSignal.timeout(10_000)])
      expect(s.aborted).toBe(false)
      a.abort()
      expect(s.aborted).toBe(true)
      const t = AbortSignal.timeout(5)
      await new Promise((ok) => setTimeout(ok, 20))
      expect(t.aborted).toBe(true)
    } finally {
      Object.assign(AbortSignal, original)
    }
  })
})

describe('avisos sin conexión: no se pierden si el servidor está saturado o caído', () => {
  it('se reintenta sin conexión, con 429 y con 5xx; no con un 400', async () => {
    const { reintentable } = await import('../src/lib/datos')
    expect(reintentable(new Error('Sin conexión. Comprueba los datos móviles e inténtalo de nuevo.'))).toBe(true)
    expect(reintentable(Object.assign(new Error('Demasiadas peticiones'), { estado: 429 }))).toBe(true)
    expect(reintentable(Object.assign(new Error('Error del servidor.'), { estado: 500 }))).toBe(true)
    expect(reintentable(Object.assign(new Error('La IA no responde'), { estado: 504 }))).toBe(true)
    expect(reintentable(Object.assign(new Error('Ningún obstáculo tiene una categoría válida.'), { estado: 400 }))).toBe(false)
  })
})

describe('instrucciones de tú, como el resto de la app', () => {
  it('convierte los verbos de Valhalla sin tocar sustantivos ni preposiciones', async () => {
    const { limpiarInstruccion } = await import('../src/lib/rutas')
    expect(limpiarInstruccion('Continúe recto y gire a la derecha. Su destino está a la izquierda.')).toBe('Continúa recto y gira a la derecha. Tu destino está a la izquierda.')
    expect(limpiarInstruccion('Manténgase a la derecha para tomar la acera.')).toBe('Mantente a la derecha para tomar la acera.')
    expect(limpiarInstruccion('Entre en la plaza y siga por el cruce.')).toBe('Entra en la plaza y sigue por el cruce.')
    expect(limpiarInstruccion('Pase entre los bancos hasta el cruce.')).toBe('Pase entre los bancos hasta el cruce.')
    expect(limpiarInstruccion('Ha llegado a su destino.')).toBe('Has llegado a tu destino.')
  })
})
