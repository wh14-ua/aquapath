// Lectura y comprobación de lo que llega de fuera: pantallas, aparatos o API.
// Ausente es «no medido»; imposible o mal escrito se rechaza. Los límites no son mínimos de accesibilidad.
import { NOMBRE_FIRME, NOMBRE_SEMAFORO, type Cruce, type Firme } from '../dominio/tipos'
import { ErrorDeOperacion } from './errores'

export const recortar = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')

export const siNo = (v: unknown) => (typeof v === 'boolean' ? v : null)

export function leerNumero(v: unknown, nombre: string, min: number, max: number, entero = false): number | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (entero && !Number.isInteger(v)))
    throw new ErrorDeOperacion(400, `Valor no válido en ${nombre}.`)
  return v
}

export function leerMedidas(m: Record<string, any>, t: { distanciaM: number; nodos: [string, string]; esCruce: boolean }) {
  const distanciaM = t.distanciaM
  const v = m.vallado
  const s = m.senalizacion
  if (v === 'no_aplica' || s === 'no_aplica')
    throw new ErrorDeOperacion(400, 'En vallado y señalización no se admite «no aplica».')
  const alturaValla = leerNumero(v?.alturaCm, 'la altura de la valla', 1, 500)
  return {
    anchuraLibreMinCm: leerNumero(m.anchuraLibreMinCm, 'la anchura', 1, 2000),
    alturaLibreCm: leerNumero(m.alturaLibreCm, 'la altura libre', 1, 1000),
    pendienteTransversalPct: leerNumero(m.pendienteTransversalPct, 'la pendiente transversal', 0, 100),
    firme: leerFirme(m.firme),
    alumbrado: siNo(m.alumbrado),
    descanso: siNo(m.descanso),
    cruce: t.esCruce ? leerCruce(m.cruce, t.nodos) : null,
    escalones: leerNumero(m.escalones, 'los escalones', 0, 100, true),
    espacioGiro: siNo(m.espacioGiro),
    // La declaración se hace al validar: una medición nunca arrastra la anterior.
    pasoSeguroYAccesible: null,
    vallado:
      alturaValla !== null && Array.isArray(v.senalesEnM)
        ? {
            alturaCm: alturaValla,
            estableYRigido: v.estableYRigido === true,
            sinAristas: v.sinAristas === true,
            detectable: v.detectable === true,
            basesFuera: v.basesFuera === true,
            contraste: v.contraste === true,
            // El vallado cubre el tramo: su longitud no la decide quien envía la medición.
            longitudM: distanciaM,
            senalesEnM: v.senalesEnM
              .map((x: unknown) => leerNumero(x, 'las señales del vallado', 0, 10_000))
              .filter((x: number | null): x is number => x !== null),
          }
        : null,
    senalizacion:
      s && typeof s === 'object'
        ? { fondoObra: s.fondoObra === true, reflectante: s.reflectante === true, luzNocturna: s.luzNocturna === true }
        : null,
  }
}

/** IT-18: condiciones de un cruce. Sin objeto, todo «sin medir». */
function leerCruce(c: unknown, nodos: [string, string]): Cruce {
  const o = (c && typeof c === 'object' ? c : {}) as Record<string, any>
  const semaforo = o.semaforo ?? null
  if (semaforo !== null && !Object.hasOwn(NOMBRE_SEMAFORO, semaforo)) throw new ErrorDeOperacion(400, 'Valor no válido en el semáforo.')
  return {
    rebajes: Object.fromEntries(nodos.map((n) => [n, siNo(o.rebajes?.[n])])),
    pavimentoTactil: siNo(o.pavimentoTactil),
    semaforo,
    provisional: siNo(o.provisional),
    autorizacion: recortar(o.autorizacion, 300) || null,
  }
}

function leerFirme(v: unknown): Firme | null {
  if (v === null || v === undefined) return null
  if (typeof v === 'string' && Object.hasOwn(NOMBRE_FIRME, v)) return v as Firme
  throw new ErrorDeOperacion(400, 'Valor no válido en el firme.')
}

/** Nombre, cargo e identificador profesional (IT-19). */
export function leerIdentidad(v: unknown) {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return { quien: recortar(o.quien, 100), cargo: recortar(o.cargo, 100), identificador: recortar(o.identificador, 50) }
}

export function leerJustificaciones(lista: unknown) {
  if (!Array.isArray(lista)) return []
  return lista.slice(0, 20).map((j: Record<string, unknown>) => ({
    regla: recortar(j?.regla, 10),
    motivo: recortar(j?.motivo, 300),
    alternativa: recortar(j?.alternativa, 300),
    aprobadoPor: recortar(j?.aprobadoPor, 100),
  }))
}

/**
 * UUID v4 (IT-13, C-25: compatible con la columna `uuid` de Supabase). Con `getRandomValues`, que existe en Node
 * y en cualquier navegador, también en file://, a diferencia de `randomUUID`.
 */
export function nuevoId(): string {
  const b = new Uint8Array(16)
  globalThis.crypto.getRandomValues(b)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
