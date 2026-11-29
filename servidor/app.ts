// Servidor propio y pequeño: transporte HTTP alrededor del núcleo (src/nucleo).
// Con `archivo`, el estado se guarda en disco tras cada cambio; sin él vive en memoria.
import { timingSafeEqual } from 'node:crypto'
import { createReadStream, existsSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { crearApi } from '../src/nucleo/api'
import { ErrorDeOperacion } from '../src/nucleo/errores'
import { crearObra } from '../src/nucleo/obra'
import { guardarEstado, leerEstado } from './almacen'
import { crearRegistro, ErrorDeConfiguracion, type Declaracion } from './sensores'

export interface Opciones {
  /** PIN de gestión. Vacío o ausente: la gestión no pide PIN (DF-57). */
  pin?: string
  /** Periodo del latido del sensor, en segundos. Tres perdidos = sin conexión. */
  latidoS?: number
  /**
   * Minutos para atender un aviso. Vencido, escala; si indica peligro, además retira el tramo.
   * Es también el margen para asegurar un cierre.
   */
  plazoMin?: number
  ahora?: () => Date
  /** Carpeta con la web ya construida. */
  dist?: string
  /** Archivo JSON donde se guarda el estado. Sin él, el estado vive en memoria. */
  archivo?: string
  /** Sin PIN, abrir la gestión también a otros aparatos de la red (AQUAPATH_GESTION_ABIERTA=1, DF-63). */
  gestionAbierta?: boolean
  /** IP de los proxies de confianza (AQUAPATH_PROXIES). Tras ellos, la IP del cliente sale de X-Forwarded-For (DF-80). */
  proxies?: string[]
  /** Días que se conservan los datos personales de un aviso resuelto (AQUAPATH_CONSERVACION_DIAS, DF-81). */
  conservacionDias?: number
  /** Sensores físicos de anchura con su clave y su tramo (AQUAPATH_SENSORES). */
  sensores?: Record<string, Declaracion>
}

/** Cuerpo máximo, en caracteres. */
const MAX_CUERPO = 20_000
/** Un aviso puede llevar una foto de 200 KB en base64 (DF-28). */
const MAX_CUERPO_AVISO = 300_000
/** Una obra en GeoJSON (IT-20). */
const MAX_CUERPO_OBRA = 2_000_000

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json'
}

export function crearAplicacion(opciones: Opciones) {
  const guardado = opciones.archivo ? leerEstado(opciones.archivo) : null
  const registro = crearRegistro(opciones.sensores)
  let obra: ReturnType<typeof crearObra>
  try {
    obra = crearObra({
      latidoS: opciones.latidoS,
      plazoMin: opciones.plazoMin,
      ahora: opciones.ahora,
      conservacionDias: opciones.conservacionDias,
      estado: guardado ?? undefined,
      sensoresAnchura: registro.tramos,
    })
  } catch (e) {
    if (e instanceof ErrorDeOperacion) throw new ErrorDeConfiguracion(`AQUAPATH_SENSORES: ${e.message}`)
    throw e
  }
  const oyentes = new Set<ServerResponse>()
  const intentos = new Map<string, number[]>()

  obra.escuchar((estado) => {
    if (opciones.archivo) guardarEstado(opciones.archivo, estado)
    for (const r of oyentes) r.write(`data: ${JSON.stringify({ version: estado.version })}\n\n`)
  })
  if (guardado) obra.trasCargar()
  // La primera vez se guarda la semilla, para que un reinicio no la regenere con otras fechas.
  else if (opciones.archivo) guardarEstado(opciones.archivo, obra.estado)

  // ---------- límites ----------
  const recientes = (clave: string) => (intentos.get(clave) ?? []).filter((x) => Date.now() - x < 60_000)
  const anotar = (clave: string) => intentos.set(clave, [...recientes(clave), Date.now()])

  function comprobarLimite(clave: string, maximo: number) {
    if (recientes(clave).length >= maximo) throw new ErrorDeOperacion(429, 'Demasiados intentos. Espera un minuto.')
  }

  let pinGestion = opciones.pin ?? ''

  /** Sin PIN, la gestión solo se abre desde el propio ordenador, salvo que se pida abrirla (DF-63). */
  const esLocal = (ip: string) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)
  const SOLO_LOCAL =
    'Sin PIN, la gestión solo se abre en el ordenador del servidor. Para usarla desde otros aparatos, arranca el servidor con AQUAPATH_PIN=… (o con AQUAPATH_GESTION_ABIERTA=1 en una red de confianza).'

  function exigirPin(pin: unknown, ip: string) {
    if (!pinGestion) {
      if (opciones.gestionAbierta || esLocal(ip)) return
      throw new ErrorDeOperacion(403, SOLO_LOCAL)
    }
    // El límite se mira antes de comparar: pasado el tope, ni siquiera acertar sirve.
    comprobarLimite(`pin:${ip}`, 20)
    const a = Buffer.from(String(pin ?? ''))
    const b = Buffer.from(pinGestion)
    if (a.length === b.length && timingSafeEqual(a, b)) return
    anotar(`pin:${ip}`)
    throw new ErrorDeOperacion(401, 'PIN incorrecto.')
  }

  const atender = crearApi(obra, {
    exigirPin,
    acceso: (ip) =>
      pinGestion
        ? { conPin: true }
        : opciones.gestionAbierta || esLocal(ip)
          ? { conPin: false }
          : { conPin: false, bloqueada: SOLO_LOCAL },
    antesDeReportar: (ip) => {
      comprobarLimite(`reporte:${ip}`, 10)
      anotar(`reporte:${ip}`)
    },
  })

  // ---------- HTTP ----------
  /**
   * Tras un proxy de confianza, la IP del cliente es la última de X-Forwarded-For que no sea otro proxy.
   * Sin proxies declarados se ignora la cabecera: cualquiera podría inventarla (DF-80).
   */
  const proxies = new Set(opciones.proxies ?? [])
  function ipDelCliente(req: IncomingMessage) {
    const directa = req.socket.remoteAddress ?? '?'
    if (!proxies.has(directa)) return directa
    const cadena = String(req.headers['x-forwarded-for'] ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
    for (let i = cadena.length - 1; i >= 0; i--) if (!proxies.has(cadena[i])) return cadena[i]
    return directa
  }

  async function manejar(req: IncomingMessage, res: ServerResponse) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'")
    const ip = ipDelCliente(req)
    try {
      const ruta = new URL(req.url ?? '/', 'http://local').pathname
      if (!ruta.startsWith('/api/')) return servirWeb(ruta, res)

      if (req.method === 'GET' && ruta === '/api/eventos') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' })
        res.write(`data: ${JSON.stringify({ version: obra.version })}\n\n`)
        oyentes.add(res)
        req.on('close', () => oyentes.delete(res))
        return
      }

      // Lecturas de un sensor físico: su propia clave, cuerpo diminuto y fuera de la tabla común.
      const lectura = /^\/api\/sensores\/([a-z0-9-]{1,40})\/lectura$/.exec(ruta)
      if (lectura) {
        if (req.method !== 'POST') throw new ErrorDeOperacion(405, 'Usa POST.')
        if (!registro.autorizado(lectura[1], req.headers['x-sensor-clave']))
          throw new ErrorDeOperacion(403, 'Sensor sin autorización.')
        return json(res, 202, obra.lecturaAnchura(lectura[1], await cuerpo(req, 1024)))
      }

      const pin = req.headers['x-pin']
      // Antes de leer el cuerpo: sin PIN válido o pasado el límite no se lee nada.
      if (ruta.startsWith('/api/gestion/') && ruta !== '/api/gestion/acceso') exigirPin(pin, ip)
      if (req.method === 'POST' && ruta === '/api/reportes') comprobarLimite(`reporte:${ip}`, 10)

      const maximo = ruta === '/api/reportes' ? MAX_CUERPO_AVISO : ruta === '/api/gestion/obra/importar' ? MAX_CUERPO_OBRA : MAX_CUERPO
      const cuerpoLeido = req.method === 'POST' ? await cuerpo(req, maximo) : {}
      const r = atender({ metodo: req.method ?? 'GET', ruta, cuerpo: cuerpoLeido, pin: typeof pin === 'string' ? pin : undefined, origen: ip })
      return json(res, r.codigo, r.datos)
    } catch (e) {
      const codigo = e instanceof ErrorDeOperacion ? e.codigo : 500
      if (codigo === 500) console.error(e)
      if (!res.headersSent) json(res, codigo, { error: codigo === 500 ? 'Error del servidor.' : (e as Error).message })
    }
  }

  function servirWeb(ruta: string, res: ServerResponse) {
    const raiz = resolve(opciones.dist ?? 'dist')
    let fichero = resolve(join(raiz, ruta))
    const dentro = fichero === raiz || fichero.startsWith(raiz + sep)
    const existe = dentro && existsSync(fichero) && statSync(fichero).isFile()
    // Un archivo que no existe es un 404; cualquier otra dirección es una ruta de la aplicación (C-30).
    if (!existe && extname(ruta)) return json(res, 404, { error: 'Archivo no encontrado.' })
    if (!existe) fichero = join(raiz, 'index.html')
    if (!existsSync(fichero)) return json(res, 503, { error: 'Falta construir la web: npm run build' })
    res.writeHead(200, { 'Content-Type': TIPOS[extname(fichero)] ?? 'application/octet-stream' })
    createReadStream(fichero).pipe(res)
  }

  return {
    manejar,
    vigilar: obra.vigilar,
    obra,
    /** Cambia el PIN sin reiniciar; vacío lo quita. */
    fijarPin: (nuevo: string) => {
      pinGestion = nuevo
    },
    cerrar: () => oyentes.forEach((r) => r.end()),
  }
}

function json(res: ServerResponse, codigo: number, datos: unknown) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(datos))
}

async function cuerpo(req: IncomingMessage, maximo: number): Promise<Record<string, any>> {
  let texto = ''
  // Sin esto, una tilde partida entre dos trozos llegaría rota.
  req.setEncoding('utf8')
  for await (const trozo of req) {
    texto += trozo
    if (texto.length > maximo) throw new ErrorDeOperacion(413, 'Mensaje demasiado grande.')
  }
  try {
    const datos = JSON.parse(texto || '{}')
    if (datos && typeof datos === 'object' && !Array.isArray(datos)) return datos
  } catch {
    // se responde abajo
  }
  throw new ErrorDeOperacion(400, 'Mensaje no válido.')
}
