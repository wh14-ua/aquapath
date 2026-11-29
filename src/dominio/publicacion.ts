// Lo que ve el público a partir del estado interno.
import { estadoEfectivo } from './estados'
import { calcularRuta } from './rutas'
import { comprobarTramo } from './reglas'
import type { Estado, Publicacion, TramoPublico } from './tipos'

export function crearPublicacion(e: Estado, ahora: Date): Publicacion {
  const tramos: TramoPublico[] = e.tramos.map((t) => {
    const estado = estadoEfectivo(t, ahora)
    // Solo se publican medidas que alguien validó.
    const medido = estado === 'validado' || estado === 'caducado'
    return {
      id: t.id,
      nombre: t.nombre,
      nodos: t.nodos,
      ...(t.geo && { geo: t.geo }),
      procedencia: e.obra.datosFicticios ? 'ficticia' : 'medida',
      distanciaM: t.distanciaM,
      condicion: t.condicion,
      sentidos: medido ? t.sentidos : t.sentidos.map((s) => ({ ...s, pendientePct: null })),
      estado,
      motivoEstado: t.motivoEstado,
      revisadoEn: t.revisadoEn,
      validoHasta: t.validoHasta,
      anchuraLibreMinCm: medido ? t.anchuraLibreMinCm : null,
      alturaLibreCm: medido ? t.alturaLibreCm : null,
      pendienteTransversalPct: medido ? t.pendienteTransversalPct : null,
      firme: medido ? t.firme : null,
      esCruce: t.esCruce,
      alumbrado: medido ? (t.alumbrado ?? null) : null,
      descanso: medido ? (t.descanso ?? null) : null,
      cruce:
        medido && t.esCruce && t.cruce
          ? { rebajes: t.cruce.rebajes, pavimentoTactil: t.cruce.pavimentoTactil, semaforo: t.cruce.semaforo, provisional: t.cruce.provisional }
          : null,
      escalones: medido ? t.escalones : null,
      espacioGiro: medido ? t.espacioGiro : null,
      excepciones: medido
        ? comprobarTramo(t)
            .filter((h) => h.severidad === 'justifica')
            .map((h) => ({
              tramo: t.id,
              regla: h.regla,
              texto: h.mensaje,
              // Se publica la alternativa, nunca quién aprobó la excepción.
              alternativa: t.justificaciones.find((j) => j.regla === h.regla)?.alternativa ?? null,
            }))
        : [],
      cierreAsegurado: Boolean(t.cierre?.aseguradoEn),
    }
  })

  return {
    version: e.version,
    // Quién responde a los avisos es interno (IT-19): no se publica.
    obra: (({ responsables: _interno, ...publica }) => publica)(e.obra),
    nodos: e.nodos,
    codigos: e.codigos,
    tramos,
    // El público ve que hay un aviso, no el texto ni el contacto de quien avisó.
    // Las tareas del personal y del sistema se reflejan en el estado del paso, no aquí.
    avisosSinRevisar: e.incidencias
      .filter((i) => i.estado === 'abierta' && i.categoria !== 'ayuda' && (i.origen === 'peaton' || i.origen === 'sensor'))
      .map((i) => ({ nodo: i.nodo, tramo: i.tramo, categoria: i.categoria, peligro: i.peligro })),
  }
}

/**
 * Mensaje del aviso sonoro de un cierre. No indica por dónde cruzar: hay un solo aviso por tramo y el cierre
 * se oye desde los dos extremos, así que la indicación podría sonar en la esquina equivocada (DEC-11).
 * Volverá cuando haya un aviso por extremo (S-04).
 */
export const MENSAJE_CORTADO = 'Paso cortado por obras. Dé la vuelta.'

/**
 * Mensaje del aviso sonoro colocado en un extremo del tramo cortado (IT-13, DF-75, sustituye a DEC-11).
 * Solo dice por dónde seguir si desde ese extremo hay un recorrido validado y sin excepciones hasta el otro;
 * si no, solo «Dé la vuelta». Lo grabado nunca afirma más de lo comprobado.
 */
export function mensajeDeCierre(pub: Publicacion, tramo: string, extremo: string, ahora: Date): string {
  const t = pub.tramos.find((x) => x.id === tramo)
  const otro = t?.nodos.find((n) => n !== extremo)
  if (!t || !otro || !t.nodos.includes(extremo)) return MENSAJE_CORTADO
  const r = calcularRuta(pub, extremo, otro, {}, ahora)
  if (r.tipo !== 'ruta' || r.avisos.length || r.pasos.some((p) => p.tramo === tramo)) return MENSAJE_CORTADO
  const hacia = pub.nodos.find((n) => n.id === otro)?.nombre ?? otro
  return `${MENSAJE_CORTADO} Para seguir hacia ${hacia}: ${r.pasos[0].instruccion.corta}`
}
