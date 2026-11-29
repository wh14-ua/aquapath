// Modo autónomo (fusión IT-09, idea de AquaPathAlex): la API se atiende en el propio navegador con el
// mismo núcleo que usa el servidor, y el estado se guarda en localStorage. Solo para demostraciones.
import { crearApi } from '../nucleo/api'
import { esEstadoValido, normalizar } from '../nucleo/normalizar'
import { crearObra } from '../nucleo/obra'
import type { Estado } from '../dominio/tipos'

export const CLAVE_ESTADO = 'aquapath.local.estado'

export const SENSOR_SIMULADO = 'anchura-sim'

/** Copia profunda. JSON y no structuredClone: el estado es JSON puro y así vale en cualquier navegador. */
const copia = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** Si el navegador no deja guardar (ventana privada), el estado vive mientras la página esté abierta. */
let enMemoria: Estado | null = null

function leer(): Estado | undefined {
  try {
    const texto = localStorage.getItem(CLAVE_ESTADO)
    if (texto) {
      const datos = JSON.parse(texto)
      if (esEstadoValido(datos)) return normalizar(datos)
    }
  } catch {
    // se usa la copia en memoria
  }
  return enMemoria ? copia(enMemoria) : undefined
}

function guardar(e: Estado) {
  enMemoria = copia(e)
  try {
    localStorage.setItem(CLAVE_ESTADO, JSON.stringify(e))
  } catch {
    // sin almacenamiento, sigue en memoria
  }
}

/**
 * Atiende una petición como lo haría el servidor. Se reconstruye la obra desde lo guardado en cada
 * petición: así varias pestañas del mismo navegador ven y escriben el mismo estado.
 */
export function atenderLocal(metodo: string, ruta: string, cuerpo: unknown, pin?: string) {
  const guardado = leer()
  // Sensor de anchura simulado para poder enseñarlo sin aparato (DF-66).
  const obra = crearObra({ estado: guardado, alCambiar: guardar, sensoresAnchura: { [SENSOR_SIMULADO]: 'T-04' } })
  if (!guardado) guardar(obra.estado)
  const atender = crearApi(obra, {
    // En una demo de un solo navegador no hay nada que proteger: sin PIN (DF-59).
    exigirPin: () => {},
    acceso: () => ({ conPin: false }),
    simulacion: true,
  })
  // Copias: la página nunca comparte objetos con el núcleo, igual que con la red.
  const r = atender({ metodo, ruta, cuerpo: copia((cuerpo ?? {}) as Record<string, unknown>), pin })
  return { codigo: r.codigo, datos: copia(r.datos) }
}

/** Borra la demo local de este navegador. */
export function olvidarLocal() {
  enMemoria = null
  try {
    localStorage.removeItem(CLAVE_ESTADO)
  } catch {
    // nada que borrar
  }
}
