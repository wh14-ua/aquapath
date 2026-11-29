// Pruebas de aceptación (A-NN) heredadas de AquaPath y de la fusión. Ver docs/pruebas-y-demo.md.
import { describe, it } from 'node:test'
import { expect } from 'expect'
import * as E from '../src/dominio/estados'
import { crearPublicacion } from '../src/dominio/publicacion'
import { comprobarTramo, puedeValidar } from '../src/dominio/reglas'
import { aptitud, calcularRuta, flechaDePanel, opcionesDesde, type Preferencias } from '../src/dominio/rutas'
import { evaluarAnchura, inclinacion } from '../src/dominio/sensor'
import { estadoInicial } from '../src/dominio/semilla'
import type { Estado, Tramo, Vallado } from '../src/dominio/tipos'

const ahora = new Date('2026-11-28T10:00:00Z')
const despues = (min: number) => new Date(ahora.getTime() + min * 60_000)
const base = () => estadoInicial(ahora)
// IT-19 (C3-09): validar exige además cargo e identificador profesional.
const DECLARACION = { segura: true, quien: 'Responsable', cargo: 'Responsable de la actuación', identificador: 'EMP-0001' }
const IDENTIDAD = { quien: 'Responsable', cargo: 'Responsable de la actuación', identificador: 'EMP-0001' }
const tramo = (e: Estado, id: string) => e.tramos.find((t) => t.id === id)!
const cambiar = (e: Estado, id: string, f: (t: Tramo) => Tramo): Estado => ({
  ...e,
  tramos: e.tramos.map((t) => (t.id === id ? f(t) : t)),
})
const ruta = (e: Estado, p: Preferencias = {}, cuando = ahora, origen = 'N-ESP', destino = 'N-SS') =>
  calcularRuta(crearPublicacion(e, cuando), origen, destino, p, cuando)
const tramosDe = (r: ReturnType<typeof ruta>) => (r.tipo === 'ruta' ? r.pasos.map((p) => p.tramo) : [])
const medidas = (t: Tramo, cambios: Partial<Tramo> = {}) => ({ ...t, ...cambios })
const remedir = (t: Tramo, cambios: Partial<Tramo>, cuando = ahora) =>
  E.medir(t, medidas(t, cambios), t.sentidos.map((s) => s.pendientePct), cuando)

describe('datos de demostración', () => {
  it('todos los tramos se pueden validar con sus excepciones', () => {
    for (const t of base().tramos) expect({ id: t.id, ...puedeValidar(t) }).toMatchObject({ id: t.id, ok: true })
  })
})

describe('motor de rutas', () => {
  it('cambiar la anchura cambia la ruta', () => {
    expect(tramosDe(ruta(base(), { anchuraMinCm: 80 }))).toEqual(['T-01', 'T-03', 'T-04'])
    expect(tramosDe(ruta(base(), { anchuraMinCm: 110 }))).toEqual(['T-02', 'T-04'])
    expect(ruta(base(), { anchuraMinCm: 140 }).tipo).toBe('sin_alternativa')
  })

  it('A-01: descarta un tramo estrecho y explica el motivo', () => {
    const r = ruta(base(), { anchuraMinCm: 140 })
    expect(r.tipo === 'sin_alternativa' && r.motivos.join(' ')).toContain('Anchura de 100 cm: necesitas 140 cm')
  })

  it('A-02: un dato sin medir impide usar el tramo', () => {
    const e = cambiar(base(), 'T-04', (t) => ({ ...t, anchuraLibreMinCm: null }))
    expect(ruta(e, { anchuraMinCm: 80 }).tipo).toBe('sin_alternativa')
  })

  it('A-05: con todo cerrado no inventa una ruta', () => {
    const e = base()
    e.tramos = e.tramos.map(E.cerrar)
    expect(ruta(e)).toMatchObject({ tipo: 'sin_alternativa', alcanzables: [] })
  })

  it('A-12: en el otro sentido da su propia instrucción y pendiente', () => {
    const ida = ruta(base(), {}, ahora, 'N-CHB', 'N-SS')
    const vuelta = ruta(base(), {}, ahora, 'N-SS', 'N-CHB')
    if (ida.tipo !== 'ruta' || vuelta.tipo !== 'ruta') throw new Error('sin ruta')
    expect(ida.pasos[0].instruccion.corta).not.toBe(vuelta.pasos[0].instruccion.corta)
    const sentidos = tramo(base(), 'T-04').sentidos
    expect(sentidos[0].pendientePct).toBe(-sentidos[1].pendientePct!)
  })

  it('A-13: una ruta con excepciones avisa del valor real aunque no haya preferencias', () => {
    const r = ruta(base())
    expect(r.tipo === 'ruta' && r.avisos.map((a) => a.texto)).toContain('Anchura de 100 cm; la norma pide 180 cm.')
  })

  it('A-16: con datos caducados lo dice, en vez de negar que haya paso', () => {
    expect(ruta(base(), {}, despues(60 * 40)).tipo).toBe('sin_informacion_vigente')
  })

  it('un tramo sin comprobar nunca se usa', () => {
    const e = cambiar(base(), 'T-04', (t) => E.registrarEvento(t, 'sensor_valla', ahora))
    expect(ruta(e).tipo).toBe('sin_alternativa')
  })

  it('avisa antes de entrar en un paso sin giro ni salida', () => {
    const e = cambiar(base(), 'T-03', E.cerrar)
    const op = opcionesDesde(crearPublicacion(e, ahora), 'N-ESP', { necesitaGiro: true }, ahora)
    expect(op.find((o) => o.tramo.id === 'T-01')).toMatchObject({ apto: false, sinSalida: true })
  })

  it('con un aviso urgente en todas las salidas solo informa', () => {
    let e = base()
    for (const id of ['T-01', 'T-02']) e = cambiar(e, id, (t) => E.registrarEvento(t, 'aviso_urgente', ahora))
    expect(ruta(e).tipo).toBe('solo_aviso')
  })
})

describe('reglas', () => {
  it('A-07: sin señal en el vallado no se puede validar', () => {
    const t = tramo(base(), 'T-04')
    const malo = { ...t, vallado: { ...(t.vallado as Exclude<Tramo['vallado'], 'no_aplica' | null>), senalesEnM: [] } }
    expect(comprobarTramo(malo).map((h) => h.regla)).toContain('R-13')
  })

  it('A-08: menos de 180 cm pide justificación y alternativa', () => {
    const t = remedir(tramo(base(), 'T-01'), {}, despues(1))
    expect(() => E.validar(t, [], despues(2), DECLARACION)).toThrow('R-01')
    const j = { regla: 'R-01', motivo: 'Zanja', alternativa: 'Acera B', aprobadoPor: 'Responsable' }
    expect(E.validar(t, [j], despues(2), DECLARACION).estado).toBe('validado')
    expect(() => E.validar(t, [{ ...j, alternativa: ' ' }], despues(2), DECLARACION)).toThrow('R-01')
  })

  it('A-15: sin declarar un paso seguro y accesible, solo se puede cerrar', () => {
    const t = remedir(tramo(base(), 'T-04'), { pasoSeguroYAccesible: false }, despues(1))
    expect(() => E.validar(t, [], despues(2), DECLARACION)).toThrow('R-17')
    expect(E.cerrar(t).estado).toBe('cerrado')
  })

  it('A-19: la señalización tiene que ser de obra, reflectante y con luz', () => {
    const t = tramo(base(), 'T-04')
    const malo = { ...t, senalizacion: { fondoObra: true, reflectante: false, luzNocturna: true } }
    expect(comprobarTramo(malo).map((h) => h.regla)).toContain('R-20')
  })

  it('A-02: falta un dato, no se valida', () => {
    const t = remedir(tramo(base(), 'T-04'), { alturaLibreCm: null }, despues(1))
    expect(() => E.validar(t, [], despues(2), DECLARACION)).toThrow('R-00')
  })
})

describe('estados', () => {
  it('A-10: un aviso sobre un tramo pendiente impide validar la medición anterior', () => {
    const pendiente = remedir(tramo(base(), 'T-04'), {}, despues(1))
    const avisado = E.registrarEvento(pendiente, 'sensor_valla', despues(2))
    expect(avisado.estado).toBe('sin_verificar')
    expect(() => E.validar(avisado, [], despues(3), DECLARACION)).toThrow()
    expect(E.validar(remedir(avisado, {}, despues(4)), [], despues(5), DECLARACION).estado).toBe('validado')
  })

  it('un aviso anterior a la última medición no invalida', () => {
    const t = remedir(tramo(base(), 'T-04'), {}, despues(10))
    expect(E.registrarEvento(t, 'sensor_valla', despues(5)).estado).toBe('pendiente')
  })

  it('A-11: «sigue igual» renueva la vigencia, pero no sirve sin comprobar', () => {
    const t = tramo(base(), 'T-04')
    const renovado = E.confirmarSigueIgual(t, despues(60 * 40))
    expect(E.estadoEfectivo(renovado, despues(60 * 41))).toBe('validado')
    expect(() => E.confirmarSigueIgual(E.registrarEvento(t, 'aviso_personal', ahora), ahora)).toThrow()
  })

  it('al reabrir hay que volver a medir', () => {
    const abierto = E.reabrir(E.cerrar(tramo(base(), 'T-04')), IDENTIDAD, ahora)
    expect(() => E.validar(abierto, [], despues(1), DECLARACION)).toThrow('medición')
  })

  it('el público no ve medidas sin validar', () => {
    const e = cambiar(base(), 'T-04', (t) => remedir(t, { anchuraLibreMinCm: 55 }, despues(1)))
    const publico = crearPublicacion(e, despues(2)).tramos.find((t) => t.id === 'T-04')!
    expect(publico.anchuraLibreMinCm).toBeNull()
  })
})

describe('cierre y aviso sonoro', () => {
  const checks = {
    puntoConGiro: true,
    pavimentoAdvertencia: true,
    accesoViviendas: true,
    avisoSonoro: true,
    cruceAlternativo: 'T-03',
  }

  it('A-20: sin todas las comprobaciones el cierre queda sin asegurar', () => {
    const c = E.cerrar(tramo(base(), 'T-04'))
    expect(E.confirmarCierre(c, { ...checks, pavimentoAdvertencia: false }, ahora).cierre?.aseguradoEn).toBeNull()
    expect(E.confirmarCierre(c, checks, ahora).cierre?.aseguradoEn).not.toBeNull()
  })
})

describe('sensores', () => {
  const lecturas = (cm: number | null, segundos: number) =>
    Array.from({ length: segundos + 1 }, (_, t) => ({ t, cm }))

  it('A-17: 80 cm durante 10 s con referencia de 100 cm es un estrechamiento', () => {
    expect(evaluarAnchura(lecturas(80, 10), 100)).toBe('estrechamiento')
  })

  it('A-18: alguien que pasa unos segundos no invalida', () => {
    expect(evaluarAnchura([...lecturas(80, 3), { t: 4, cm: 100 }, { t: 20, cm: 100 }], 100)).toBeNull()
  })

  it('una lectura no válida mantenida no es fiable', () => {
    expect(evaluarAnchura(lecturas(null, 10), 100)).toBe('anchura_no_fiable')
  })

  it('mide la inclinación respecto al reposo', () => {
    expect(inclinacion({ x: 0, y: 9.8, z: 0 }, { x: 0, y: 0, z: 9.8 })).toBeCloseTo(90)
  })
})

describe('IT-03', () => {
  it('A-22: con necesidad de giro no ofrece como alcanzable un fondo de saco', () => {
    let e = base()
    for (const id of ['T-02', 'T-03']) e = cambiar(e, id, (t) => E.cerrar(t))
    const r = ruta(e, { anchuraMinCm: 90, necesitaGiro: true })
    expect(r).toMatchObject({ tipo: 'sin_alternativa', alcanzables: [] })
  })

  it('A-22: dos fondos de saco seguidos tampoco valen', () => {
    let e = base()
    e = { ...e, nodos: e.nodos.map((n) => (n.id === 'N-CHB' ? { ...n, espacioGiro: false } : n)) }
    for (const id of ['T-02', 'T-04']) e = cambiar(e, id, (t) => E.cerrar(t))
    const opciones = opcionesDesde(crearPublicacion(e, ahora), 'N-ESP', { necesitaGiro: true }, ahora)
    expect(opciones.find((o) => o.tramo.id === 'T-01')).toMatchObject({ apto: false, sinSalida: true })
  })

  it('A-25: una valla que no cumple bloquea la validación', () => {
    const t = tramo(base(), 'T-04')
    const casos = [['estableYRigido', 'R-09'], ['sinAristas', 'R-09'], ['detectable', 'R-09'], ['basesFuera', 'R-11'], ['contraste', 'R-12']] as const
    for (const [campo, regla] of casos) {
      const malo = { ...t, vallado: { ...(t.vallado as Vallado), [campo]: false } }
      expect(comprobarTramo(malo).map((h) => h.regla)).toContain(regla)
    }
  })

  it('A-22: si el destino no deja girar, ofrece solo puntos donde sí se puede', () => {
    const e = cambiar(base(), 'T-03', (t) => E.cerrar(t))
    const r = ruta(e, { anchuraMinCm: 90, necesitaGiro: true }, ahora, 'N-ESP', 'N-CHA')
    expect(r.tipo).toBe('sin_alternativa')
    if (r.tipo !== 'sin_alternativa') return
    expect(r.alcanzables).toContain('N-CHB')
    expect(r.alcanzables).not.toContain('N-CHA')
  })
})

describe('IT-04: paneles', () => {
  it('A-34: solo se imprime la flecha comprobada para el primer paso que indica el panel', () => {
    const pub = crearPublicacion(base(), ahora)
    const cara = pub.codigos.find((c) => c.codigo === 'C-0001')!
    const conFlecha = { ...cara, flechas: { 'T-01': 'recto' as const } }
    const porT01 = calcularRuta(pub, 'N-ESP', 'N-SS', {}, ahora)
    expect(flechaDePanel(cara, porT01)).toBeNull()
    expect(flechaDePanel(conFlecha, porT01)).toBe('recto')
    // Con T-01 cortado, el panel indica otro paso: la flecha de T-01 ya no sirve.
    const cortado = ruta(cambiar(base(), 'T-01', (t) => E.cerrar(t)))
    expect(tramosDe(cortado)[0]).toBe('T-02')
    expect(flechaDePanel(conFlecha, cortado)).toBeNull()
    expect(flechaDePanel(conFlecha, { tipo: 'solo_aviso' })).toBeNull()
  })

  it('A-34: cada punto intermedio tiene una cara por sentido, con su referencia', () => {
    const { codigos } = base()
    for (const nodo of ['N-CHA', 'N-CHB', 'N-SS', 'N-APA'])
      expect(new Set(codigos.filter((c) => c.nodo === nodo).map((c) => c.hacia)).size).toBe(2)
    expect(new Set(codigos.map((c) => c.referencia)).size).toBe(codigos.length)
  })

  it('las flechas de ejemplo están vacías hasta comprobarlas sobre el plano', () => {
    for (const c of base().codigos) expect(c.flechas).toEqual({})
  })
})

describe('IT-06', () => {
  const peligrosas = { anchuraMinCm: 90, necesitaGiro: true }

  it('A-35: con una salida cerrada y otra con aviso urgente, solo informa', () => {
    let e = cambiar(base(), 'T-02', (t) => E.cerrar(t))
    e = cambiar(e, 'T-01', (t) => E.registrarEvento(t, 'aviso_urgente', ahora))
    expect(ruta(e).tipo).toBe('solo_aviso')
  })

  it('A-36: sin declaración, o sin nombre, no se valida aunque la medición sea correcta', () => {
    const t = remedir(tramo(base(), 'T-04'), { pasoSeguroYAccesible: null }, despues(1))
    expect(puedeValidar(t).ok).toBe(true)
    expect(() => E.validar(t, [], despues(2), { ...DECLARACION, segura: false })).toThrow('R-17')
    expect(() => E.validar(t, [], despues(2), { ...DECLARACION, quien: ' ' })).toThrow('R-17')
    expect(E.validar(t, [], despues(2), DECLARACION)).toMatchObject({ estado: 'validado', pasoSeguroYAccesible: true })
  })

  it('A-37: sin ruta, dice hasta qué punto seguro se llega, a cuántos metros y con qué avisos', () => {
    const r = ruta(cambiar(base(), 'T-04', (t) => E.cerrar(t)), peligrosas)
    expect(r).toMatchObject({ tipo: 'sin_alternativa', hasta: { nodo: 'N-CHB', distanciaM: 75, permiteGirar: true } })
    if (r.tipo !== 'sin_alternativa') return
    expect(r.hasta!.pasos.map((p) => p.tramo)).toEqual(['T-01', 'T-03'])
    expect(r.hasta!.avisos.map((a) => a.texto)).toContain('Anchura de 100 cm; la norma pide 180 cm.')
  })

  it('A-37: no propone avanzar si ningún punto acerca al destino', () => {
    const e = base()
    e.tramos = e.tramos.map((t) => E.cerrar(t))
    expect(ruta(e)).toMatchObject({ tipo: 'sin_alternativa', hasta: null })
  })

  it('A-37: la excepción publicada lleva su alternativa y no quién la aprobó', () => {
    const pub = crearPublicacion(base(), ahora)
    expect(pub.tramos[0].excepciones[0].alternativa).toBe('Acera B, cruzando en Óscar Esplá.')
    expect(JSON.stringify(pub)).not.toContain('Responsable de la actuación')
  })
})

describe('IT-09', () => {
  const horas = (h: number) => despues(h * 60)

  it('A-39: la revisión lleva la fecha de la medición, y una medición antigua no se valida', () => {
    const t = remedir(tramo(base(), 'T-04'), {}, ahora)
    expect(() => E.validar(t, [], horas(E.VALIDEZ_HORAS), DECLARACION)).toThrow('vuelve a medir')
    expect(() => E.validar(t, [], horas(72), DECLARACION)).toThrow('vuelve a medir')
    expect(E.validar(t, [], horas(10), DECLARACION)).toMatchObject({
      revisadoEn: ahora.toISOString(),
      validoHasta: horas(E.VALIDEZ_HORAS).toISOString(),
    })
  })
})

describe('fusión IT-03: datos del paso', () => {
  it('R-00 pide pendiente transversal y firme', () => {
    const h = comprobarTramo({ ...tramo(base(), 'T-04'), pendienteTransversalPct: null, firme: null })
    expect(h.find((x) => x.regla === 'R-00')?.mensaje).toMatch(/pendiente transversal, firme/)
  })

  it('R-04 justifica más del 2 % de pendiente transversal y R-07 bloquea un firme no estable', () => {
    const t = tramo(base(), 'T-04')
    expect(comprobarTramo({ ...t, pendienteTransversalPct: 3 })).toEqual([
      expect.objectContaining({ regla: 'R-04', severidad: 'justifica' }),
    ])
    expect(comprobarTramo({ ...t, pendienteTransversalPct: 2 })).toEqual([])
    for (const firme of ['irregular', 'deslizante'] as const)
      expect(comprobarTramo({ ...t, firme })).toEqual([expect.objectContaining({ regla: 'R-07', severidad: 'bloquea' })])
  })

  it('el público ve altura, pendiente transversal y firme solo si están validados', () => {
    const validado = crearPublicacion(base(), ahora).tramos.find((t) => t.id === 'T-04')!
    expect(validado).toMatchObject({ alturaLibreCm: 250, pendienteTransversalPct: 1, firme: 'estable' })
    const e = cambiar(base(), 'T-04', (t) => remedir(t, { alturaLibreCm: 300 }, despues(1)))
    const pendiente = crearPublicacion(e, despues(2)).tramos.find((t) => t.id === 'T-04')!
    expect(pendiente).toMatchObject({ alturaLibreCm: null, pendienteTransversalPct: null, firme: null })
  })

  it('la altura y la pendiente transversal que se necesitan filtran la ruta', () => {
    expect(tramosDe(ruta(base(), { alturaMinCm: 220 }))).toEqual(['T-01', 'T-03', 'T-04'])
    const bajo = cambiar(base(), 'T-01', (t) => ({ ...t, alturaLibreCm: 200 }))
    expect(tramosDe(ruta(bajo, { alturaMinCm: 220 }))).toEqual(['T-02', 'T-04'])
    const inclinado = cambiar(base(), 'T-04', (t) => ({ ...t, pendienteTransversalPct: 3 }))
    const r = ruta(inclinado, { pendienteTransversalMaxPct: 2 })
    expect(r.tipo).toBe('sin_alternativa')
    expect(r.tipo === 'sin_alternativa' && r.motivos.join(' ')).toContain('Pendiente transversal del 3 %')
  })

  it('lo desconocido excluye a quien lo necesita', () => {
    const sinDato = cambiar(base(), 'T-04', (t) => ({ ...t, pendienteTransversalPct: null, alturaLibreCm: null }))
    expect(ruta(sinDato, { pendienteTransversalMaxPct: 2 }).tipo).toBe('sin_alternativa')
    expect(ruta(sinDato, { alturaMinCm: 210 }).tipo).toBe('sin_alternativa')
    expect(ruta(sinDato).tipo).toBe('ruta')
  })
})

describe('fusión IT-05: paneles NaviLens, QR y NFC', () => {
  const pub = () => crearPublicacion(base(), ahora)

  it('un enlace fijo por cara, con o sin carpeta y sin parámetros', async () => {
    const { enlaceDeCara } = await import('../src/dominio/paneles')
    expect(enlaceDeCara('https://obra.example/', 'C-0001')).toBe('https://obra.example/c/C-0001')
    expect(enlaceDeCara('https://obra.example/aquapath/?x=1#y', 'C-0004')).toBe('https://obra.example/aquapath/c/C-0004')
    for (const mala of ['ftp://obra.example', 'https://a:b@obra.example', 'obra.example', 'javascript:alert(1)'])
      expect(() => enlaceDeCara(mala, 'C-0001')).toThrow()
  })

  it('la locución identifica punto y sentido en los dos idiomas y no dice que el paso esté libre', async () => {
    const { locucion } = await import('../src/dominio/paneles')
    const p = pub()
    const l = locucion(p, p.codigos.find((c) => c.codigo === 'C-0004')!)
    expect(l.es).toContain('Estás en Edificio de la Seguridad Social, en dirección a Esquina con Óscar Esplá')
    expect(l.va).toContain('Estàs a Edifici de la Seguretat Social, en direcció a Cantonada amb Òscar Esplà')
    // Igual con todo cerrado: lo grabado no depende del estado.
    const e = base()
    e.tramos = e.tramos.map(E.cerrar)
    const cerrada = crearPublicacion(e, ahora)
    expect(locucion(cerrada, cerrada.codigos[3])).toEqual(l)
    for (const texto of [l.es, l.va]) expect(texto).not.toMatch(/libre|abierto|obert|accesible/)
  })

  it('la ficha CSV tiene una fila por cara, con comillas', async () => {
    const { fichaCsv } = await import('../src/dominio/paneles')
    const filas = fichaCsv(pub(), 'https://obra.example').trimEnd().split('\r\n')
    expect(filas).toHaveLength(11)
    expect(filas[0]).toBe('"cara","referencia","punto","hacia","enlace","locucion_es","locucion_va"')
    expect(filas[1]).toMatch(/^"C-0001","1-1","Esquina con Óscar Esplá","Edificio de la Seguridad Social","https:\/\/obra\.example\/c\/C-0001",/)
  })
})

describe('fusión IT-08: cambio de fase', () => {
  it('mientras la obra cambia de fase no se recomienda ningún recorrido', () => {
    const e = base()
    e.obra = { ...e.obra, cambioDeFaseDesde: ahora.toISOString() }
    expect(ruta(e)).toEqual({ tipo: 'solo_aviso' })
    expect(crearPublicacion(e, ahora).obra.cambioDeFaseDesde).toBe(ahora.toISOString())
  })
})

describe('IT-13: correcciones de prioridad media', async () => {
  const { mensajeDeCierre, MENSAJE_CORTADO } = await import('../src/dominio/publicacion')

  it('C-07: «solo firme estable» excluye lo irregular y lo desconocido', () => {
    const irregular = cambiar(base(), 'T-04', (t) => ({ ...t, firme: 'irregular' }))
    expect(ruta(irregular, { soloFirmeEstable: true }).tipo).toBe('sin_alternativa')
    expect(ruta(irregular).tipo).toBe('ruta')
    const sinDato = cambiar(base(), 'T-04', (t) => ({ ...t, firme: null }))
    const r = ruta(sinDato, { soloFirmeEstable: true })
    expect(r.tipo === 'sin_alternativa' && r.motivos.join(' ')).toContain('Falta el estado del firme')
  })

  it('C-23: en modo Aviso no se recomienda ningún recorrido', () => {
    const e = base()
    e.obra = { ...e.obra, modo: 'aviso' }
    expect(ruta(e)).toEqual({ tipo: 'solo_aviso' })
    e.obra = { ...e.obra, modo: 'guia' }
    expect(ruta(e).tipo).toBe('ruta')
  })

  it('C-08: el aviso de un extremo solo indica un recorrido validado y sin excepciones', () => {
    // Con las excepciones de la semilla, desde Churruca A solo se puede decir «Dé la vuelta».
    let e = cambiar(base(), 'T-03', (t) => E.cerrar(t))
    expect(mensajeDeCierre(crearPublicacion(e, ahora), 'T-03', 'N-CHA', ahora)).toBe(MENSAJE_CORTADO)
    // Sin excepciones en T-01 y T-02, sí hay recorrido comprobado.
    for (const id of ['T-01', 'T-02']) e = cambiar(e, id, (t) => ({ ...t, anchuraLibreMinCm: 200, justificaciones: [] }))
    const desdeA = mensajeDeCierre(crearPublicacion(e, ahora), 'T-03', 'N-CHA', ahora)
    expect(desdeA).toBe(`${MENSAJE_CORTADO} Para seguir hacia Churruca, acera B: Sigue por la acera A hasta Óscar Esplá.`)
    // Un punto que no es extremo del tramo no indica nada.
    expect(mensajeDeCierre(crearPublicacion(e, ahora), 'T-03', 'N-SS', ahora)).toBe(MENSAJE_CORTADO)
  })
})

describe('IT-18 (C3-05): cruces y vados', () => {
  const conCruce = (id: string, cambios: Partial<NonNullable<Tramo['cruce']>>) =>
    cambiar(base(), id, (t) => ({ ...t, cruce: { ...t.cruce!, ...cambios } }))
  const PREF = { necesitaRebaje: true, necesitaSemaforoSonoro: true }

  it('cruce accesible: la ruta de la semilla sigue igual con las nuevas preferencias', () => {
    expect(tramosDe(ruta(base(), PREF))).toEqual(['T-01', 'T-03', 'T-04'])
  })

  it('cruce no accesible: sin rebaje en la llegada no sirve en ese sentido, pero sí en el otro', () => {
    const e = conCruce('T-03', { rebajes: { 'N-CHA': true, 'N-CHB': false } })
    const p = crearPublicacion(e, ahora)
    const t = p.tramos.find((x) => x.id === 'T-03')!
    const [ida, vuelta] = t.sentidos
    // Bajar en N-CHB es lo mismo que subir: los dos sentidos tocan el extremo sin rebaje.
    expect(aptitud(t, ida, { necesitaRebaje: true }, ahora).motivos).toEqual(['Falta el rebaje del bordillo en un extremo del cruce.'])
    expect(aptitud(t, vuelta, { necesitaRebaje: true }, ahora).apto).toBe(false)
    expect(aptitud(t, ida, {}, ahora).apto).toBe(true)
    expect(tramosDe(ruta(e, { necesitaRebaje: true }))).toEqual(['T-02', 'T-04'])
  })

  it('semáforo sin sonido: excluye solo a quien lo necesita', () => {
    const e = conCruce('T-02', { semaforo: 'visual' })
    const r = ruta(e, { anchuraMinCm: 110, necesitaSemaforoSonoro: true })
    expect(r.tipo).toBe('sin_alternativa')
    expect(r.tipo === 'sin_alternativa' && r.motivos.join(' ')).toContain('El semáforo del cruce no tiene señal sonora')
    expect(tramosDe(ruta(e, { anchuraMinCm: 110 }))).toEqual(['T-02', 'T-04'])
  })

  it('datos incompletos: R-00 impide validar y lo desconocido excluye a quien lo necesita', () => {
    const t = { ...tramo(base(), 'T-03'), cruce: { ...tramo(base(), 'T-03').cruce!, rebajes: { 'N-CHA': true, 'N-CHB': null }, semaforo: null } }
    expect(comprobarTramo(t).find((h) => h.regla === 'R-00')?.mensaje).toMatch(/rebaje de cada extremo del cruce, semáforo del cruce/)
    const e = conCruce('T-03', { rebajes: { 'N-CHA': true, 'N-CHB': null } })
    const r = ruta(e, { necesitaRebaje: true, anchuraMinCm: 80 })
    expect(tramosDe(r)).toEqual(['T-02', 'T-04'])
  })

  it('R-18 bloquea un cruce provisional sin autorización y R-19 se justifica', () => {
    const t = tramo(base(), 'T-03')
    expect(comprobarTramo({ ...t, cruce: { ...t.cruce!, autorizacion: '  ' } })).toEqual([expect.objectContaining({ regla: 'R-18', severidad: 'bloquea' })])
    expect(comprobarTramo({ ...t, cruce: { ...t.cruce!, pavimentoTactil: false } })).toEqual([
      expect.objectContaining({ regla: 'R-19', severidad: 'justifica', mensaje: 'Cruce sin pavimento táctil.' }),
    ])
  })

  it('el público ve las condiciones del cruce, no la autorización, y solo si está validado', () => {
    const pub = crearPublicacion(base(), ahora).tramos.find((t) => t.id === 'T-03')!
    expect(pub.cruce).toEqual({ rebajes: { 'N-CHA': true, 'N-CHB': true }, pavimentoTactil: true, semaforo: 'ninguno', provisional: true })
    expect(JSON.stringify(pub)).not.toContain('Autorización')
    const e = cambiar(base(), 'T-03', (t) => remedir(t, {}, despues(1)))
    expect(crearPublicacion(e, despues(2)).tramos.find((t) => t.id === 'T-03')!.cruce).toBeNull()
  })
})

describe('IT-22 (C3-11): esfuerzo, descansos y alumbrado', async () => {
  const { esfuerzo } = await import('../src/dominio/rutas')
  const pasosDe = (e: Estado, p: Preferencias = {}, cuando = ahora) => {
    const r = ruta(e, p, cuando)
    if (r.tipo !== 'ruta') throw new Error('sin ruta')
    return { pub: crearPublicacion(e, cuando), pasos: r.pasos }
  }
  // 10:00 UTC son las 11:00 en Alicante; 21:00 UTC, las 22:00.
  const deNoche = new Date('2026-11-28T21:00:00Z')

  it('tiempo a paso lento y metros de más respecto al camino más corto sin cortes', () => {
    const { pub, pasos } = pasosDe(base())
    expect(esfuerzo(pub, pasos, ahora)).toMatchObject({ minutosLento: 3, extraM: 0 })
    const ancho = pasosDe(base(), { anchuraMinCm: 110 })
    expect(esfuerzo(ancho.pub, ancho.pasos, ahora)).toMatchObject({ minutosLento: 4, extraM: 45 })
  })

  it('el tramo más largo sin sitio para parar se cuenta desde el último descanso', () => {
    const { pub, pasos } = pasosDe(base(), {}, ahora)
    // T-01 (60 m) + T-03 (15 m) + T-04 (40 m, con bancos): 115 m seguidos.
    expect(esfuerzo(pub, pasos, ahora)?.maxSinDescansoM).toBe(115)
    const conBanco = cambiar(base(), 'T-01', (t) => ({ ...t, descanso: true }))
    const r = pasosDe(conBanco)
    expect(esfuerzo(r.pub, r.pasos, ahora)?.maxSinDescansoM).toBe(60)
  })

  it('de noche avisa de los pasos sin alumbrado comprobado; de día no', () => {
    const e = cambiar(base(), 'T-03', (t) => ({ ...t, alumbrado: false }))
    const dia = pasosDe(e)
    expect(esfuerzo(dia.pub, dia.pasos, ahora)?.sinAlumbradoDeNoche).toEqual([])
    const noche = pasosDe(e, {}, deNoche)
    expect(esfuerzo(noche.pub, noche.pasos, deNoche)?.sinAlumbradoDeNoche).toEqual(['Cruce provisional en Churruca'])
  })

  it('«evitar pasos sin alumbrado» excluye lo que no tiene luz y lo que no se sabe', () => {
    const sinLuz = cambiar(base(), 'T-03', (t) => ({ ...t, alumbrado: false }))
    expect(tramosDe(ruta(sinLuz, { evitarSinAlumbrado: true }))).toEqual(['T-02', 'T-04'])
    const sinDato = cambiar(base(), 'T-03', (t) => ({ ...t, alumbrado: null }))
    expect(tramosDe(ruta(sinDato, { evitarSinAlumbrado: true }))).toEqual(['T-02', 'T-04'])
    expect(tramosDe(ruta(sinDato))).toEqual(['T-01', 'T-03', 'T-04'])
  })
})

describe('IT-24 (C3-12): indicadores de la obra', async () => {
  const { indicadores } = await import('../src/dominio/indicadores')
  it('se calculan de los avisos y tramos registrados', () => {
    const e = base()
    const aviso = (id: string, extra: object) => ({
      id, nodo: 'N-SS', tramo: null, origen: 'peaton' as const, categoria: 'valla' as const, peligro: false, texto: '', contacto: null,
      creadaEn: '2026-11-28T10:00:00.000Z', venceEn: null, estado: 'abierta' as const, escalada: false, resolucion: null, ...extra,
    })
    e.incidencias = [
      aviso('a', { recibidaEn: '2026-11-28T10:10:00.000Z' }),
      aviso('b', { recibidaEn: '2026-11-28T10:20:00.000Z', peligro: true, estado: 'resuelta', resueltaEn: '2026-11-28T10:40:00.000Z' }),
      aviso('c', { escalada: true, peligro: true }),
      { ...aviso('d', {}), origen: 'personal' as const },
    ]
    e.tramos = e.tramos.map((t) => (t.id === 'T-04' ? E.cerrar(t) : t))
    expect(indicadores(e, ahora)).toMatchObject({
      avisos: 3, conAcuse: 2, minutosHastaAcuse: 15, escalados: 1, peligros: 2, peligrosResueltos: 1, minutosHastaResolverPeligro: 40,
      tramos: { validado: 5, cerrado: 1 }, cierresSinAsegurar: 1,
    })
  })
})
