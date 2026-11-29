// Importar y exportar una obra en GeoJSON (IT-20, C3-03 y C3-08). Coordenadas WGS84 [longitud, latitud].
// Importar crea todo pendiente y sin medir: nada importado se recomienda sin medirlo y validarlo (DF-129).
import { estadoEfectivo } from '../dominio/estados'
import type { Codigo, Estado, Instruccion, Nodo, Publicacion, Tramo } from '../dominio/tipos'
import { ErrorDeOperacion } from './errores'

type Punto = [number, number]
const objeto = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v)
const texto = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const coordenada = (c: unknown): c is Punto =>
  Array.isArray(c) && c.length >= 2 && typeof c[0] === 'number' && typeof c[1] === 'number' && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90
const ID = /^[A-Za-z0-9_-]{1,40}$/

/** Distancia en metros entre dos puntos (haversine). */
export function metrosEntre(a: Punto, b: Punto): number {
  const rad = (g: number) => (g * Math.PI) / 180
  const dLat = rad(b[1] - a[1])
  const dLon = rad(b[0] - a[0])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

const instruccionGenerica = (hacia: string): Instruccion => ({
  corta: `Sigue hasta ${hacia}.`,
  detallada: `Sigue el itinerario señalizado hasta ${hacia}.`,
  lecturaFacil: `Sigue recto. Llegas a ${hacia}.`,
})

function leerInstruccion(v: unknown, hacia: string): Instruccion {
  if (!objeto(v)) return instruccionGenerica(hacia)
  const g = instruccionGenerica(hacia)
  return { corta: texto(v.corta, 300) || g.corta, detallada: texto(v.detallada, 600) || g.detallada, lecturaFacil: texto(v.lecturaFacil, 300) || g.lecturaFacil }
}

/** Solo rutas de la propia web: la política de contenido no deja cargar vídeos de fuera. */
const rutaPropia = (v: unknown) => (typeof v === 'string' && /^\/(?!\/)[\w\-./]+$/.test(v) ? v : undefined)
function leerLSE(o: Record<string, any>) {
  const video = (v: unknown) =>
    objeto(v) && rutaPropia(v.video)
      ? { video: rutaPropia(v.video)!, ...(rutaPropia(v.subtitulos) && { subtitulos: rutaPropia(v.subtitulos) }), ...(texto(v.transcripcion, 600) && { transcripcion: texto(v.transcripcion, 600) }) }
      : undefined
  return { avisoPrevio: video(o.avisoPrevio), cortado: video(o.cortado), peligro: video(o.peligro) }
}

export function importarObra(fc: unknown, ahora: Date): Estado {
  const mal = (m: string): never => {
    throw new ErrorDeOperacion(400, `GeoJSON no válido: ${m}`)
  }
  if (!objeto(fc) || fc.type !== 'FeatureCollection' || !Array.isArray(fc.features))
    throw new ErrorDeOperacion(400, 'GeoJSON no válido: debe ser un FeatureCollection.')
  const o = objeto(fc.obra) ? fc.obra : {}
  const rasgos = (fc.features as unknown[]).filter(objeto)
  const puntos = rasgos.filter((f) => f.geometry?.type === 'Point')
  const lineas = rasgos.filter((f) => f.geometry?.type === 'LineString')
  if (puntos.length < 2 || lineas.length < 1) mal('hacen falta al menos dos puntos (Point) y un tramo (LineString).')
  if (puntos.length > 200 || lineas.length > 500) mal('demasiados puntos o tramos para un desvío (máximo 200 y 500).')

  const nodos: Nodo[] = puntos.map((f, i) => {
    const p = objeto(f.properties) ? f.properties : {}
    const id = texto(p.id, 40)
    if (!ID.test(id)) mal(`el punto ${i + 1} necesita un «id» de letras, cifras, guiones o guiones bajos.`)
    if (!coordenada(f.geometry.coordinates)) mal(`el punto ${id} no tiene coordenadas [longitud, latitud] válidas.`)
    const tipo = ['cruce', 'portal', 'decision'].includes(p.tipo) ? p.tipo : 'decision'
    return {
      id,
      nombre: texto(p.nombre) || id,
      ...(texto(p.nombreVa) && { nombreVa: texto(p.nombreVa) }),
      tipo,
      referencia: texto(p.referencia, 300) || 'Sin referencia física anotada',
      // Sin dato no se da por bueno (principio 3): sin sitio para girar.
      espacioGiro: p.espacioGiro === true,
      geo: { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] },
    }
  })
  const ids = new Set(nodos.map((n) => n.id))
  if (ids.size !== nodos.length) mal('hay puntos con el mismo «id».')
  const nombre = (id: string) => nodos.find((n) => n.id === id)!.nombre

  const tramos: Tramo[] = lineas.map((f, i) => {
    const p = objeto(f.properties) ? f.properties : {}
    const id = texto(p.id, 40)
    if (!ID.test(id)) mal(`el tramo ${i + 1} necesita un «id».`)
    const desde = texto(p.desde, 40)
    const hasta = texto(p.hasta, 40)
    if (!ids.has(desde) || !ids.has(hasta) || desde === hasta) mal(`el tramo ${id} necesita «desde» y «hasta» con dos puntos distintos que existan.`)
    const coords = f.geometry.coordinates
    if (!Array.isArray(coords) || coords.length < 2 || !coords.every(coordenada)) mal(`el tramo ${id} no tiene una línea válida.`)
    const longitud = (coords as Punto[]).slice(1).reduce((m, c, k) => m + metrosEntre(coords[k], c), 0)
    const distanciaM = typeof p.distanciaM === 'number' && p.distanciaM > 0 ? p.distanciaM : Math.max(1, Math.round(longitud))
    const esCruce = p.esCruce === true
    const ins = objeto(p.instrucciones) ? p.instrucciones : {}
    return {
      id,
      nombre: texto(p.nombre) || `${nombre(desde)} – ${nombre(hasta)}`,
      nodos: [desde, hasta],
      geo: (coords as Punto[]).map(([lon, lat]) => ({ lon, lat })),
      sentidos: [
        { desde, hasta, pendientePct: null, instruccion: leerInstruccion(ins.ida, nombre(hasta)) },
        { desde: hasta, hasta: desde, pendientePct: null, instruccion: leerInstruccion(ins.vuelta, nombre(desde)) },
      ],
      distanciaM,
      esCruce,
      condicion: texto(p.condicion, 300) || null,
      // Todo sin medir y pendiente (DF-129).
      anchuraLibreMinCm: null,
      alturaLibreCm: null,
      pendienteTransversalPct: null,
      firme: null,
      alumbrado: null,
      descanso: null,
      cruce: esCruce ? { rebajes: { [desde]: null, [hasta]: null }, pavimentoTactil: null, semaforo: null, provisional: null, autorizacion: null } : null,
      escalones: null,
      espacioGiro: null,
      pasoSeguroYAccesible: null,
      vallado: null,
      senalizacion: null,
      estado: 'pendiente',
      motivoEstado: null,
      justificaciones: [],
      medidoEn: null,
      medidoPor: null,
      revisadoEn: null,
      ultimoEventoEn: null,
      validoHasta: null,
      cierre: null,
    }
  })
  if (new Set(tramos.map((t) => t.id)).size !== tramos.length) mal('hay tramos con el mismo «id».')

  // Caras de panel: las indicadas en cada punto o, si no hay, una por punto y vecino.
  const codigos: Codigo[] = []
  for (const f of puntos) {
    const p = objeto(f.properties) ? f.properties : {}
    for (const c of Array.isArray(p.caras) ? p.caras : [])
      if (objeto(c) && ID.test(texto(c.codigo, 40)) && ids.has(texto(c.hacia, 40)))
        codigos.push({ codigo: texto(c.codigo, 40), nodo: texto(p.id, 40), hacia: texto(c.hacia, 40), referencia: texto(c.referencia, 40) || texto(c.codigo, 40), flechas: {} })
  }
  if (!codigos.length)
    for (const t of tramos)
      for (const [nodo, hacia] of [t.nodos, [t.nodos[1], t.nodos[0]]]) {
        const n = codigos.length + 1
        codigos.push({ codigo: `C-${String(n).padStart(4, '0')}`, nodo, hacia, referencia: `${n}`, flechas: {} })
      }

  return {
    version: 1,
    obra: {
      id: texto(o.id, 40) || 'OB-IMPORTADA',
      ordenTrabajo: texto(o.ordenTrabajo, 100) || 'Sin orden de trabajo anotada',
      nombre: texto(o.nombre) || 'Obra importada',
      descripcion: texto(o.descripcion, 600) || 'Obra importada desde GeoJSON.',
      inicio: texto(o.inicio, 40) && !Number.isNaN(Date.parse(o.inicio)) ? o.inicio : ahora.toISOString(),
      fin: texto(o.fin, 40) && !Number.isNaN(Date.parse(o.fin)) ? o.fin : new Date(ahora.getTime() + 30 * 86_400_000).toISOString(),
      telefono: texto(o.telefono, 60) || 'Sin teléfono anotado',
      horario: texto(o.horario, 200) || 'Sin horario anotado',
      avisoPrevio: texto(o.avisoPrevio, 600) || 'Hay obras en esta zona. Consulta el recorrido antes de salir.',
      fueraDeHorario: false,
      datosFicticios: o.datosFicticios === true,
      ...(objeto(o.lse) && { lse: leerLSE(o.lse) }),
      responsables: { horario: 'Sin asignar', guardia: 'Sin asignar' },
      modo: 'rutas',
      cambioDeFaseDesde: null,
    },
    nodos,
    tramos,
    codigos,
    incidencias: [],
    sensores: {},
    auditoria: [],
  }
}

/**
 * Estado público de los pasos en GeoJSON (C3-08). Sale de la publicación: nada sin validar, ni avisos con datos.
 * Se puede volver a importar (las medidas no: al importar todo queda pendiente).
 */
export function exportarObra(pub: Publicacion, ahora: Date) {
  const geoDe = (id: string) => pub.nodos.find((n) => n.id === id)?.geo
  return {
    type: 'FeatureCollection',
    obra: { ...pub.obra, exportadoEn: ahora.toISOString() },
    features: [
      ...pub.nodos.map((n) => ({
        type: 'Feature',
        geometry: n.geo ? { type: 'Point', coordinates: [n.geo.lon, n.geo.lat] } : null,
        properties: {
          id: n.id,
          nombre: n.nombre,
          nombreVa: n.nombreVa,
          tipo: n.tipo,
          referencia: n.referencia,
          espacioGiro: n.espacioGiro,
          caras: pub.codigos.filter((c) => c.nodo === n.id).map((c) => ({ codigo: c.codigo, hacia: c.hacia, referencia: c.referencia })),
        },
      })),
      ...pub.tramos.map((t) => {
        const linea = t.geo?.map((p) => [p.lon, p.lat]) ?? (geoDe(t.nodos[0]) && geoDe(t.nodos[1]) ? t.nodos.map((id) => [geoDe(id)!.lon, geoDe(id)!.lat]) : null)
        const [ida, vuelta] = t.sentidos
        return {
          type: 'Feature',
          geometry: linea ? { type: 'LineString', coordinates: linea } : null,
          properties: {
            id: t.id,
            nombre: t.nombre,
            desde: t.nodos[0],
            hasta: t.nodos[1],
            distanciaM: t.distanciaM,
            esCruce: t.esCruce,
            condicion: t.condicion,
            estado: estadoEfectivo(t, ahora),
            motivoEstado: t.motivoEstado,
            revisadoEn: t.revisadoEn,
            validoHasta: t.validoHasta,
            anchuraLibreMinCm: t.anchuraLibreMinCm,
            alturaLibreCm: t.alturaLibreCm,
            pendienteTransversalPct: t.pendienteTransversalPct,
            pendientePct: { ida: ida?.pendientePct ?? null, vuelta: vuelta?.pendientePct ?? null },
            firme: t.firme,
            alumbrado: t.alumbrado,
            descanso: t.descanso,
            escalones: t.escalones,
            cruce: t.cruce,
            excepciones: t.excepciones.map((x) => ({ regla: x.regla, texto: x.texto, alternativa: x.alternativa })),
            cierreAsegurado: t.cierreAsegurado,
            instrucciones: { ida: ida?.instruccion, vuelta: vuelta?.instruccion },
          },
        }
      }),
    ],
  }
}
