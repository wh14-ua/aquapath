// Claves de los sensores físicos de anchura (fusión IT-07, de AquaPathAlex).
// Se declaran en AQUAPATH_SENSORES: {"anchura-1":{"clave":"…","tramo":"T-04"}}. Solo se guarda su huella.
import { createHash, timingSafeEqual } from 'node:crypto'

export class ErrorDeConfiguracion extends Error {}

const huella = (texto: string) => createHash('sha256').update(texto).digest()

export interface Declaracion {
  clave: string
  tramo: string
}

export function crearRegistro(declarados: Record<string, Declaracion> = {}) {
  if (!declarados || typeof declarados !== 'object' || Array.isArray(declarados))
    throw new ErrorDeConfiguracion('AQUAPATH_SENSORES debe ser un objeto JSON.')
  const claves = new Map<string, Buffer>()
  const tramos: Record<string, string> = {}
  for (const [id, d] of Object.entries(declarados)) {
    if (!/^[a-z0-9-]{1,40}$/.test(id))
      throw new ErrorDeConfiguracion(`Identificador de sensor no válido: «${id}». Usa minúsculas, cifras y guiones.`)
    if (typeof d?.clave !== 'string' || d.clave.length < 12)
      throw new ErrorDeConfiguracion(`El sensor ${id} necesita una clave propia de 12 caracteres o más.`)
    if (typeof d.tramo !== 'string' || !d.tramo) throw new ErrorDeConfiguracion(`El sensor ${id} necesita un tramo.`)
    claves.set(id, huella(d.clave))
    tramos[id] = d.tramo
  }
  return {
    tramos,
    autorizado(id: string, clave: unknown) {
      const guardada = claves.get(id)
      return Boolean(guardada && typeof clave === 'string' && timingSafeEqual(guardada, huella(clave)))
    },
  }
}

export function leerDeclaracion(texto: string | undefined): Record<string, Declaracion> {
  if (!texto) return {}
  try {
    return JSON.parse(texto)
  } catch {
    throw new ErrorDeConfiguracion('AQUAPATH_SENSORES no es JSON válido.')
  }
}
