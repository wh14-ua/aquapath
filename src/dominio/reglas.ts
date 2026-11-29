// Reglas que se programan en la demo. Ver docs/AquaPath_propuesta_final.md §6 y docs/arquitectura.md §4.
import type { Justificacion, Tramo } from './tipos'

export interface Hallazgo {
  regla: string
  severidad: 'bloquea' | 'justifica'
  mensaje: string
}

export function comprobarTramo(t: Tramo): Hallazgo[] {
  const h: Hallazgo[] = []
  const bloquea = (regla: string, mensaje: string) => h.push({ regla, severidad: 'bloquea', mensaje })
  const justifica = (regla: string, mensaje: string) => h.push({ regla, severidad: 'justifica', mensaje })

  const faltan: string[] = []
  if (t.anchuraLibreMinCm === null) faltan.push('anchura')
  if (t.alturaLibreCm === null) faltan.push('altura')
  if (t.pendienteTransversalPct === null) faltan.push('pendiente transversal')
  if (t.firme === null) faltan.push('firme')
  if (t.escalones === null) faltan.push('escalones')
  if (t.espacioGiro === null) faltan.push('espacio de giro')
  if (t.vallado === null) faltan.push('vallado')
  if (t.senalizacion === null) faltan.push('señalización')
  if (t.sentidos.some((s) => s.pendientePct === null)) faltan.push('pendiente de cada sentido')
  // IT-18 (C3-05): un cruce necesita sus condiciones medidas.
  const c = t.esCruce ? t.cruce : null
  if (t.esCruce) {
    if (!c || t.nodos.some((n) => c.rebajes[n] === null || c.rebajes[n] === undefined)) faltan.push('rebaje de cada extremo del cruce')
    if (!c || c.pavimentoTactil === null) faltan.push('pavimento táctil del cruce')
    if (!c || c.semaforo === null) faltan.push('semáforo del cruce')
    if (!c || c.provisional === null) faltan.push('si el cruce es provisional')
  }
  if (faltan.length) bloquea('R-00', `Faltan datos: ${faltan.join(', ')}.`)

  if (t.anchuraLibreMinCm !== null && t.anchuraLibreMinCm < 180)
    justifica('R-01', `Anchura de ${t.anchuraLibreMinCm} cm; la norma pide 180 cm.`)
  if (t.alturaLibreCm !== null && t.alturaLibreCm < 220)
    justifica('R-02', `Altura libre de ${t.alturaLibreCm} cm; la norma pide 220 cm.`)
  if (t.escalones !== null && t.escalones > 0)
    justifica('R-03', `Hay ${t.escalones} escalón o escalones; la norma no admite escalones aislados.`)

  if (t.pendienteTransversalPct !== null && t.pendienteTransversalPct > 2)
    justifica('R-04', `Pendiente transversal del ${t.pendienteTransversalPct} %; la norma admite hasta el 2 %.`)

  const pendiente = Math.max(0, ...t.sentidos.map((s) => Math.abs(s.pendientePct ?? 0)))
  if (pendiente > 6) justifica('R-05', `Pendiente del ${pendiente} %; la norma admite hasta el 6 %.`)

  if (c?.provisional && !c.autorizacion?.trim())
    bloquea('R-18', 'Cruce provisional o por la calzada sin autorización anotada: anótala o cierra el paso.')
  if (c) {
    const sinRebaje = t.nodos.filter((n) => c.rebajes[n] === false)
    const faltas = [
      sinRebaje.length > 0 && `sin rebaje en ${sinRebaje.length === 2 ? 'los dos extremos' : 'un extremo'}`,
      c.pavimentoTactil === false && 'sin pavimento táctil',
      c.semaforo === 'visual' && 'con semáforo sin señal sonora',
    ].filter(Boolean)
    if (faltas.length) justifica('R-19', `Cruce ${faltas.join(', ')}.`)
  }

  if (t.firme !== null && t.firme !== 'estable')
    bloquea('R-07', 'El firme debe ser estable, continuo y no deslizante: corrígelo o cierra el paso.')

  const v = t.vallado
  if (v && v !== 'no_aplica') {
    if (!v.estableYRigido || !v.sinAristas || !v.detectable)
      bloquea('R-09', 'La valla debe ser estable y rígida, sin aristas vivas y fácil de detectar.')
    if (!v.basesFuera) bloquea('R-11', 'Las bases de las vallas no pueden invadir el paso.')
    if (!v.contraste) bloquea('R-12', 'El color de las vallas debe contrastar con el entorno.')
    if (v.alturaCm < 90) bloquea('R-10', `Vallas de ${v.alturaCm} cm; deben medir 90 cm o más.`)
    if (!senalesCorrectas(v.longitudM, v.senalesEnM))
      bloquea('R-13', 'Falta señal luminosa o de advertencia al inicio, al final o cada 50 m.')
  }

  if (t.pasoSeguroYAccesible === false)
    bloquea('R-17', 'No se declara un paso seguro y accesible: solo puede cerrarse.')

  const s = t.senalizacion
  if (s && s !== 'no_aplica' && !(s.fondoObra && s.reflectante && s.luzNocturna))
    bloquea('R-20', 'La señalización debe ser de obra (fondo amarillo), reflectante y con luz de noche.')

  return h
}

function senalesCorrectas(longitudM: number, senales: number[]): boolean {
  const p = [...senales].sort((a, b) => a - b)
  if (!p.length || p[0] > 0 || p[p.length - 1] < longitudM) return false
  return p.every((x, i) => i === 0 || x - p[i - 1] <= 50)
}

const completa = (j: Justificacion) =>
  [j.motivo, j.alternativa, j.aprobadoPor].every((x) => x.trim().length > 0)

export function puedeValidar(t: Tramo, justificaciones: Justificacion[] = t.justificaciones) {
  const hallazgos = comprobarTramo(t)
  const faltanJustificar = hallazgos
    .filter((h) => h.severidad === 'justifica')
    .map((h) => h.regla)
    .filter((regla) => !justificaciones.some((j) => j.regla === regla && completa(j)))
  const ok = !hallazgos.some((h) => h.severidad === 'bloquea') && faltanJustificar.length === 0
  return { ok, hallazgos, faltanJustificar }
}
