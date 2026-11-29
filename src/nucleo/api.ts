// Tabla de rutas de la API, común al servidor y al modo autónomo para que no diverjan.
// Lo propio del transporte (cuerpo, tamaño, SSE, archivos) queda fuera.
import { ErrorDeEstado } from '../dominio/estados'
import { ErrorDeOperacion } from './errores'
import type { Obra } from './obra'

export interface Peticion {
  metodo: string
  /** Empieza por /api/. */
  ruta: string
  cuerpo: Record<string, any>
  pin?: string
  /** Quién pide (dirección de red), para los límites de intentos. */
  origen?: string
}

export interface Respuesta {
  codigo: number
  datos: unknown
}

export interface Guardas {
  /** Lanza ErrorDeOperacion(401 o 429) si el PIN no vale. */
  exigirPin: (pin: unknown, origen: string) => void
  /** ¿Pide PIN la gestión, o está cerrada para quien pregunta? (DF-58, DF-63) */
  acceso?: (origen: string) => { conPin: boolean; bloqueada?: string }
  /** Solo en modo autónomo: permite simular el sensor de anchura (DF-66). */
  simulacion?: boolean
  /** Límite de avisos de peatones; lanza ErrorDeOperacion(429). */
  antesDeReportar?: (origen: string) => void
}

export function crearApi(obra: Obra, guardas: Guardas) {
  function encaminar({ metodo, ruta, cuerpo, pin, origen = '?' }: Peticion): Respuesta {
    const partes = ruta.slice(5).split('/')
    const get = metodo === 'GET'
    const post = metodo === 'POST'
    const ok = (datos: unknown, codigo = 200): Respuesta => ({ codigo, datos })

    if (get && ruta === '/api/publicacion') return ok(obra.publicacion())
    // IT-20 (C3-08): estado público de los pasos en GeoJSON.
    if (get && ruta === '/api/obra.geojson') return ok(obra.exportar())
    if (get && ruta === '/api/acceso') return ok(guardas.acceso?.(origen) ?? { conPin: true })
    if (get && partes[0] === 'aviso' && partes.length === 2) return ok(obra.avisoSonoro(partes[1]))
    if (get && partes[0] === 'aviso' && partes.length === 3) return ok(obra.avisoSonoro(partes[1], partes[2]))
    if (post && ruta === '/api/reportes') {
      guardas.antesDeReportar?.(origen)
      return ok(obra.reportar(cuerpo), 201)
    }
    if (post && ruta === '/api/gestion/acceso') {
      guardas.exigirPin(cuerpo.pin, origen)
      return ok({ ok: true })
    }
    if (partes[0] === 'gestion') {
      guardas.exigirPin(pin, origen)
      if (get && ruta === '/api/gestion/estado') return ok(obra.estadoGestion())
      if (post && partes[1] === 'tramos' && partes.length === 4) return ok(obra.accionTramo(partes[2], partes[3], cuerpo))
      if (post && partes[1] === 'puntos' && partes.length === 4 && partes[3] === 'aviso-urgente')
        return ok(obra.avisoUrgente(partes[2]))
      if (post && partes[1] === 'incidencias' && partes[3] === 'resolver') return ok(obra.resolver(partes[2], cuerpo))
      if (post && partes[1] === 'incidencias' && partes[3] === 'recibir') return ok(obra.recibir(partes[2], cuerpo))
      if (get && partes[1] === 'tramos' && partes[3] === 'acta') return ok({ html: obra.acta(partes[2]) })
      if (get && ruta === '/api/gestion/registro/verificar') return ok(obra.verificarRegistro())
      if (post && ruta === '/api/gestion/sensor') return ok(obra.sensor(cuerpo))
      if (post && ruta === '/api/gestion/reiniciar') return ok(obra.reiniciar())
      if (post && ruta === '/api/gestion/guardia') return ok(obra.guardia(cuerpo))
      if (post && ruta === '/api/gestion/modo') return ok(obra.modo(cuerpo))
      if (post && ruta === '/api/gestion/obra/importar') return ok(obra.importar(cuerpo))
      if (post && partes[1] === 'puntos' && partes.length === 4 && partes[3] === 'giro') return ok(obra.giro(partes[2], cuerpo))
      if (post && ruta === '/api/gestion/fase/empezar') return ok(obra.empezarFase())
      if (post && ruta === '/api/gestion/fase/terminar') return ok(obra.terminarFase())
      if (post && partes[1] === 'sensores-anchura' && partes.length === 4) {
        if (partes[3] === 'armar') return ok(obra.armarAnchura(partes[2]))
        if (partes[3] === 'desarmar') return ok(obra.desarmarAnchura(partes[2]))
        if (partes[3] === 'simular' && guardas.simulacion) return ok(obra.simularAnchura(partes[2], cuerpo))
      }
    }
    throw new ErrorDeOperacion(404, 'No encontrado.')
  }

  /** Nunca lanza: convierte los errores en respuestas. */
  return function atender(p: Peticion): Respuesta {
    try {
      return encaminar(p)
    } catch (e) {
      const codigo = e instanceof ErrorDeOperacion ? e.codigo : e instanceof ErrorDeEstado ? 409 : 500
      if (codigo === 500) console.error(e)
      return { codigo, datos: { error: codigo === 500 ? 'Error del servidor.' : (e as Error).message } }
    }
  }
}
