// Comprobación de un estado guardado y relleno de los campos que se añadieron después.
import type { Estado } from '../dominio/tipos'

const ESTADOS = new Set(['pendiente', 'validado', 'sin_verificar', 'caducado', 'cerrado'])
const objeto = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v)
const texto = (v: unknown) => typeof v === 'string'
const fecha = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const fechaONula = (v: unknown) => v === null || v === undefined || fecha(v)
const siNoONulo = (v: unknown) => v === null || typeof v === 'boolean'
const numeroONulo = (v: unknown) => v === null || v === undefined || (typeof v === 'number' && Number.isFinite(v))

/** Forma mínima que tiene que tener un estado para poder cargarlo. No sustituye a las reglas. */
export function esEstadoValido(e: unknown): e is Estado {
  if (!objeto(e) || !Number.isSafeInteger(e.version) || e.version < 1) return false
  if (!objeto(e.obra) || !texto(e.obra.id) || !texto(e.obra.telefono)) return false
  if (![e.nodos, e.tramos, e.codigos, e.incidencias, e.auditoria].every(Array.isArray)) return false
  if (!objeto(e.sensores)) return false
  const nodos = new Set(e.nodos.map((n: any) => n?.id))
  if (nodos.size !== e.nodos.length || ![...nodos].every(texto)) return false
  const tramos = new Set(e.tramos.map((t: any) => t?.id))
  if (tramos.size !== e.tramos.length) return false
  // IT-13 (C-04): cada entidad completa, para que nada falle después en pantalla.
  const instruccionBien = (i: any) => objeto(i) && texto(i.corta) && texto(i.detallada) && texto(i.lecturaFacil)
  const sentidoBien = (t: any) => (s: any) =>
    objeto(s) && t.nodos.includes(s.desde) && t.nodos.includes(s.hasta) && s.desde !== s.hasta && numeroONulo(s.pendientePct) && instruccionBien(s.instruccion)
  const cierreBien = (c: any) =>
    c === null ||
    (objeto(c) &&
      ['puntoConGiro', 'pavimentoAdvertencia', 'accesoViviendas', 'avisoSonoro'].every((k) => typeof c[k] === 'boolean') &&
      fechaONula(c.aseguradoEn) &&
      fechaONula(c.cerradoEn))
  const tramoBien = (t: any) =>
    objeto(t) &&
    texto(t.id) &&
    texto(t.nombre) &&
    ESTADOS.has(t.estado) &&
    Array.isArray(t.nodos) &&
    t.nodos.length === 2 &&
    t.nodos.every((n: unknown) => nodos.has(n)) &&
    Array.isArray(t.sentidos) &&
    t.sentidos.length === 2 &&
    t.sentidos.every(sentidoBien(t)) &&
    typeof t.distanciaM === 'number' &&
    t.distanciaM > 0 &&
    ['anchuraLibreMinCm', 'alturaLibreCm', 'escalones'].every((k) => numeroONulo(t[k])) &&
    siNoONulo(t.espacioGiro) &&
    Array.isArray(t.justificaciones) &&
    ['medidoEn', 'revisadoEn', 'ultimoEventoEn', 'validoHasta'].every((k) => fechaONula(t[k])) &&
    cierreBien(t.cierre ?? null)
  const avisoBien = (i: any) =>
    objeto(i) &&
    texto(i.id) &&
    nodos.has(i.nodo) &&
    (i.tramo === null || tramos.has(i.tramo)) &&
    fecha(i.creadaEn) &&
    fechaONula(i.venceEn) &&
    ['abierta', 'resuelta'].includes(i.estado) &&
    typeof i.peligro === 'boolean' &&
    texto(i.categoria)
  const obraBien = (o: any) =>
    ['id', 'nombre', 'descripcion', 'telefono', 'horario', 'avisoPrevio', 'ordenTrabajo'].every((k) => texto(o[k])) &&
    fecha(o.inicio) &&
    fecha(o.fin)
  const nodoBien = (n: any) => objeto(n) && texto(n.nombre) && typeof n.espacioGiro === 'boolean'
  const caraBien = (c: any) => objeto(c) && texto(c.codigo) && nodos.has(c.nodo) && nodos.has(c.hacia)
  return (
    obraBien(e.obra) &&
    e.nodos.every(nodoBien) &&
    e.tramos.every(tramoBien) &&
    e.incidencias.every(avisoBien) &&
    e.codigos.every(caraBien) &&
    Object.entries(e.sensores).every(([clave, s]: [string, any]) => objeto(s) && tramos.has(s.tramo ?? clave))
  )
}

/** Añade con su valor neutro los campos que no existían cuando se guardó el estado. */
export function normalizar(e: Estado): Estado {
  // Fusión IT-03: pendiente transversal y firme. Sin dato, «no medido» (excluye a quien lo pida).
  for (const t of e.tramos) {
    t.pendienteTransversalPct ??= null
    t.firme ??= null
    // IT-22: alumbrado y descanso, sin medir en los estados anteriores.
    t.alumbrado ??= null
    t.descanso ??= null
    // IT-18: un cruce guardado antes no tiene sus condiciones: quedan sin medir.
    t.cruce ??= t.esCruce ? { rebajes: Object.fromEntries(t.nodos.map((n) => [n, null])), pavimentoTactil: null, semaforo: null, provisional: null, autorizacion: null } : null
  }
  // Fusión IT-06: fotos y guardia.
  for (const i of e.incidencias) i.foto ??= null
  e.obra.fueraDeHorario ??= false
  // IT-12 (DF-64): los sensores de anchura guardados con la clave del tramo pasan a la suya propia.
  for (const [clave, s] of Object.entries(e.sensores))
    if (s.fisico && !s.tramo) {
      delete e.sensores[clave]
      e.sensores[s.fisico] = { ...s, tramo: clave }
    }
  // Fusión IT-08: cambio de fase.
  e.obra.cambioDeFaseDesde ??= null
  // IT-13: modos de publicación.
  e.obra.modo ??= 'rutas'
  // IT-19 y IT-20: responsables y procedencia. Un estado anterior era siempre el de demostración.
  e.obra.responsables ??= { horario: 'Responsable de la actuación (demo)', guardia: 'Guardia de la entidad (demo)' }
  e.obra.datosFicticios ??= true
  return e
}
