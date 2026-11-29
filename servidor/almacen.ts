// Estado guardado en un archivo JSON. Escritura atómica: se escribe un temporal y se renombra,
// así un corte a mitad nunca deja el archivo a medias (técnica de AquaPathAlex).
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { esEstadoValido, normalizar } from '../src/nucleo/normalizar'
import type { Estado } from '../src/dominio/tipos'

export class ErrorDeAlmacen extends Error {}

/** null si el archivo no existe. Si existe y no vale, falla: arrancar con la semilla reabriría pasos (DF-13). */
export function leerEstado(ruta: string): Estado | null {
  let texto: string
  try {
    texto = readFileSync(ruta, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw new ErrorDeAlmacen(`No se puede leer el estado guardado en ${ruta}.`)
  }
  let datos: unknown
  try {
    datos = JSON.parse(texto)
  } catch {
    throw new ErrorDeAlmacen(`El estado guardado en ${ruta} no es JSON válido. Revísalo o bórralo para empezar de cero.`)
  }
  if (!esEstadoValido(datos))
    throw new ErrorDeAlmacen(`El estado guardado en ${ruta} no tiene la forma esperada. Revísalo o bórralo para empezar de cero.`)
  return normalizar(datos)
}

export function guardarEstado(ruta: string, estado: Estado) {
  const carpeta = dirname(ruta)
  mkdirSync(carpeta, { recursive: true, mode: 0o700 })
  const temporal = join(carpeta, `.${randomUUID()}.tmp`)
  try {
    writeFileSync(temporal, JSON.stringify(estado) + '\n', { encoding: 'utf8', mode: 0o600, flag: 'wx' })
    renameSync(temporal, ruta)
  } finally {
    rmSync(temporal, { force: true })
  }
}
