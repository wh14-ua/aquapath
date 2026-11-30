// AquaPath Scan en directo: la cámara queda abierta a pantalla completa y la app va entendiendo la obra mientras la recorres.
// Visión local continua en el móvil (MediaPipe) + IA en la nube solo en los fotogramas que aportan algo + GPS, brújula y
// recorrido + hallazgos consolidados (sin duplicados) que se envían al panel en cuanto tienen base suficiente.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Cajas } from '../comun/FotoAnalizada'
import { IconoLogo } from '../comun/iconos'
import { analizarFotograma, control, pendientes, reintentable, reportarOGuardar, ultimoReenvio } from '../lib/datos'
import { decir, seguirBrujula, vibrar } from '../lib/dispositivo'
import { agruparParaEnviar, centroDe, consolidar, costeMinuto, decidirEnvio, faltan, listoParaEnviar, SECTORES, sectorDe, textoAfecta, type Hallazgo } from '../lib/escaneo'
import { useDatos, useGps } from '../lib/ganchos'
import { distanciaALineaM, distanciaM, NOMBRE_CATEGORIA, textoConfianza } from '../lib/obstaculos'
import type { AnalisisFoto, Gravedad, LonLat } from '../lib/tipos'
import { Analizador, calentarDetector, CLASES, cerrarDetector, detectar, iniciarDetector, seguir, type Metricas, type Pista } from '../lib/vision'
import { Vista25D } from './Scan'
import './escaner.css'

type Fase = 'inicio' | 'preparando' | 'activo' | 'error' | 'resumen'

interface ResultadoIA {
  url: string
  analisis: AnalisisFoto
  hora: number
  motivo: string
  latenciaMs: number
}

interface PuntoRecorrido {
  punto: LonLat
  precisionM: number
  rumbo: number | null
  hora: number
}

/** Lo que mide el escáner: se enseña en pantalla y la evaluación automática lo lee en `window.__escaner`. */
interface Estadisticas {
  inicio: number
  fotogramasLocales: number
  fpsLocal: number
  delegado: string
  detectando: number
  enviados: number
  respuestas: number
  errores: number
  latencias: number[]
  motivos: Record<string, number>
  hallazgos: number
  enPanel: number
  avistamientosAgrupados: number
  ultimoMotivo: string
  /** Ids de los obstáculos creados en el panel (para que las pruebas automáticas los descarten). */
  idsPanel: string[]
}

const COLOR: Record<Gravedad, string> = { bloquea: '#ff5a4e', dificulta: '#ffc20e', aviso: '#7cc4ff' }
const TEXTO_GRAVEDAD: Record<Gravedad, string> = { bloquea: 'Bloquea el paso', dificulta: 'Dificulta el paso', aviso: 'Aviso' }
const TEXTO_SYNC: Record<Hallazgo['sync'], string> = {
  local: 'Pendiente de una segunda vista',
  enviando: 'Enviando al panel…',
  enviado: 'En el panel',
  en_cola: 'Guardado en el móvil: se enviará al panel al volver la conexión',
  error: 'No se pudo enviar: se reintentará',
  sin_ubicacion: 'Sin ubicación: no se puede enviar al panel (activa el GPS o elige la obra al empezar)',
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
const segundos = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`
const reloj = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
const mediana = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : 0)

/** Fotograma actual en JPEG (lado largo `lado`), para la IA y como evidencia. */
async function capturar(video: HTMLVideoElement, lado = 768, calidad = 0.72): Promise<{ base64: string; url: string }> {
  const escala = Math.min(1, lado / Math.max(video.videoWidth, video.videoHeight))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(video.videoWidth * escala)
  lienzo.height = Math.round(video.videoHeight * escala)
  lienzo.getContext('2d')!.drawImage(video, 0, 0, lienzo.width, lienzo.height)
  const blob = await new Promise<Blob>((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo capturar el fotograma'))), 'image/jpeg', calidad))
  const base64 = await new Promise<string>((ok) => {
    const lector = new FileReader()
    lector.onload = () => ok(String(lector.result).split(',')[1] ?? '')
    lector.readAsDataURL(blob)
  })
  return { base64, url: URL.createObjectURL(blob) }
}

/** Plano 2D del recorrido: posiciones reales del móvil; cada hallazgo, donde estabas al verlo y hacia dónde mirabas. */
function Plano({ recorrido, hallazgos, rumbo }: { recorrido: PuntoRecorrido[]; hallazgos: Hallazgo[]; rumbo: number | null }) {
  const puntos = [...recorrido.map((r) => r.punto), ...hallazgos.flatMap((h) => (h.posicion ? [h.posicion] : []))]
  if (!puntos.length) return <p className="escaner-nota">Sin ubicación todavía: el plano aparecerá cuando haya GPS.</p>
  const [lon0, lat0] = puntos[0]
  const kx = Math.cos((lat0 * Math.PI) / 180) * 111320
  const xy = ([lon, lat]: LonLat): [number, number] => [(lon - lon0) * kx, -(lat - lat0) * 110540]
  const todos = puntos.map(xy)
  const xs = todos.map((p) => p[0])
  const ys = todos.map((p) => p[1])
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const lado = Math.max(24, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.3
  const vb = `${cx - lado / 2} ${cy - lado / 2} ${lado} ${lado}`
  const actual = recorrido.length ? xy(recorrido[recorrido.length - 1].punto) : null
  const rayo = (p: [number, number], g: number, largo: number): [number, number] => [p[0] + Math.sin((g * Math.PI) / 180) * largo, p[1] - Math.cos((g * Math.PI) / 180) * largo]
  const escala = lado > 120 ? 50 : lado > 50 ? 20 : 10
  const ancho = lado / 120
  return (
    <figure className="escaner-plano">
      <svg viewBox={vb} role="img" aria-label={`Plano del recorrido: ${recorrido.length} posiciones y ${hallazgos.length} hallazgos. El norte queda arriba.`}>
        <rect x={cx - lado / 2} y={cy - lado / 2} width={lado} height={lado} fill="#0f2236" />
        {recorrido.length > 1 && <polyline points={recorrido.map((r) => xy(r.punto).join(',')).join(' ')} fill="none" stroke="#9cc4ee" strokeWidth={ancho * 1.6} strokeLinejoin="round" strokeLinecap="round" />}
        {actual && (
          <g>
            {rumbo != null && <path d={`M${actual[0]},${actual[1]} L${rayo(actual, rumbo - 25, lado / 7).join(',')} L${rayo(actual, rumbo + 25, lado / 7).join(',')} Z`} fill="rgba(255,255,255,0.28)" />}
            <circle cx={actual[0]} cy={actual[1]} r={ancho * 3} fill="#fff" stroke="#0a4d8c" strokeWidth={ancho * 1.4} />
          </g>
        )}
        {hallazgos.map((h, i) => {
          if (!h.posicion) return null
          const p = xy(h.posicion)
          const mismos = hallazgos.filter((o) => o.posicion && distanciaM(o.posicion, h.posicion!) < 1.5)
          const k = mismos.indexOf(h)
          const abanico = mismos.length > 1 ? rayo(p, (360 / mismos.length) * k, ancho * 6) : p
          const fin = h.rumbo != null ? rayo(abanico, h.rumbo, lado / 10) : null
          return (
            <g key={h.id}>
              {fin && <line x1={abanico[0]} y1={abanico[1]} x2={fin[0]} y2={fin[1]} stroke={COLOR[h.gravedad]} strokeWidth={ancho * 1.4} strokeDasharray={`${ancho * 2} ${ancho * 1.5}`} />}
              <circle cx={fin?.[0] ?? abanico[0]} cy={fin?.[1] ?? abanico[1]} r={ancho * 3.2} fill={COLOR[h.gravedad]} stroke="#0f2236" strokeWidth={ancho} />
              <text x={fin?.[0] ?? abanico[0]} y={(fin?.[1] ?? abanico[1]) + ancho * 1.4} fontSize={ancho * 3.6} textAnchor="middle" fill="#0f2236" fontWeight="700">{i + 1}</text>
            </g>
          )
        })}
        <line x1={cx - lado / 2 + lado * 0.06} y1={cy + lado / 2 - lado * 0.06} x2={cx - lado / 2 + lado * 0.06 + escala} y2={cy + lado / 2 - lado * 0.06} stroke="#fff" strokeWidth={ancho * 1.5} />
        <text x={cx - lado / 2 + lado * 0.06} y={cy + lado / 2 - lado * 0.09} fill="#fff" fontSize={lado / 22}>{escala} m</text>
        <text x={cx} y={cy - lado / 2 + lado / 14} fill="#fff" fontSize={lado / 18} textAnchor="middle">N</text>
      </svg>
      <figcaption className="escaner-nota">Posiciones del móvil (GPS). Cada punto de color es un hallazgo en la dirección en la que mirabas al verlo: su situación exacta la confirma el personal.</figcaption>
    </figure>
  )
}

/** Rosa de cobertura: direcciones en las que la IA ya ha analizado algún fotograma. */
function Cobertura({ cubiertos, rumbo }: { cubiertos: Set<number>; rumbo: number | null }) {
  const sector = (i: number) => {
    const a0 = ((i * 45 - 22.5 - 90) * Math.PI) / 180
    const a1 = ((i * 45 + 22.5 - 90) * Math.PI) / 180
    const p = (a: number, r: number) => `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`
    return `M${p(a0, 24)} L${p(a0, 46)} A46,46 0 0,1 ${p(a1, 46)} L${p(a1, 24)} A24,24 0 0,0 ${p(a0, 24)} Z`
  }
  return (
    <svg viewBox="0 0 100 100" className="escaner-rosa" aria-hidden="true">
      {SECTORES.map((_, i) => (
        <path key={i} d={sector(i)} fill={cubiertos.has(i) ? '#18a865' : 'rgba(255,255,255,0.16)'} stroke="#081522" strokeWidth="2" />
      ))}
      {rumbo != null && <path d="M50,8 L44,26 L56,26 Z" fill="#fff" transform={`rotate(${rumbo} 50 50)`} />}
      <text x="50" y="56" textAnchor="middle" fontSize="15" fill="#fff" fontWeight="700">{rumbo != null ? 'N' : '?'}</text>
    </svg>
  )
}

export function EnDirecto() {
  const datos = useDatos()
  const [fase, setFase] = useState<Fase>('inicio')
  const [error, setError] = useState<string | null>(null)
  const [obraId, setObraId] = useState('')
  const [voz, setVoz] = useState(false)
  const [pausado, setPausado] = useState(false)
  const [hojaAbierta, setHojaAbierta] = useState(false)
  const [vista, setVista] = useState<'lista' | 'plano'>('lista')
  const [hallazgos, setHallazgos] = useState<Hallazgo[]>([])
  const [cubiertos, setCubiertos] = useState<Set<number>>(new Set())
  const [recorrido, setRecorrido] = useState<PuntoRecorrido[]>([])
  const [anuncio, setAnuncio] = useState('')
  const [hud, setHud] = useState({ fps: 0, delegado: '', ia: 'Esperando el primer fotograma', iaEstado: 'espera' as 'espera' | 'analizando' | 'lista' | 'error', latencia: 0, enviados: 0, duracion: 0, motivo: '' })
  const [ultimo, setUltimo] = useState<ResultadoIA | null>(null)
  const [confirmados, setConfirmados] = useState<Set<string>>(new Set())
  const codigo = sessionStorage.getItem('aquapath.codigo')

  const gps = useGps(fase !== 'inicio')
  const video = useRef<HTMLVideoElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const flujo = useRef<MediaStream | null>(null)
  const bloqueo = useRef<{ release: () => Promise<void> } | null>(null)
  const analizador = useRef<Analizador | null>(null)
  const pistas = useRef<Pista[]>([])
  const idPista = useRef(0)
  const visionLista = useRef(false)
  const metricas = useRef<Metricas | null>(null)
  const rumbo = useRef<number | null>(null)
  const giro = useRef(0)
  const posicion = useRef<{ punto: LonLat; precisionM: number } | null>(null)
  const lista = useRef<Hallazgo[]>([])
  const ultimoRef = useRef<ResultadoIA | null>(null)
  const pausadoRef = useRef(false)
  const vozRef = useRef(false)
  const obraRef = useRef('')
  const obrasRef = useRef(datos.obras)
  obrasRef.current = datos.obras
  const muestreo = useRef({ ultimoEnvio: 0, enVuelo: 0, envios: [] as number[], rumboUltimo: null as number | null, posicionUltima: null as LonLat | null, pausaHasta: 0, espera: 10000 })
  const est = useRef<Estadisticas>({ inicio: 0, fotogramasLocales: 0, fpsLocal: 0, delegado: '', detectando: 0, enviados: 0, respuestas: 0, errores: 0, latencias: [], motivos: {}, hallazgos: 0, enPanel: 0, avistamientosAgrupados: 0, ultimoMotivo: '', idsPanel: [] })
  const enviando = useRef(false)
  /** Momento en que se guardó algo en el móvil por última vez: solo cuenta un reenvío posterior. */
  const encoladoEn = useRef(0)

  useEffect(() => {
    pausadoRef.current = pausado
    vozRef.current = voz
    obraRef.current = obraId
  }, [pausado, voz, obraId])
  useEffect(() => {
    ;(window as unknown as { __escaner: Estadisticas }).__escaner = est.current
  }, [])

  // Obra más cercana a la posición, propuesta por defecto (como en la inspección por fotos).
  useEffect(() => {
    if (obraId || !gps.posicion || !datos.obras.length) return
    const cercana = [...datos.obras].sort((a, b) => distanciaALineaM(gps.posicion!.punto, a.zona) - distanciaALineaM(gps.posicion!.punto, b.zona))[0]
    if (cercana && distanciaALineaM(gps.posicion.punto, cercana.zona) < 300) setObraId(cercana.id)
  }, [gps.posicion, datos.obras, obraId])

  // Recorrido: un punto cada 2 m o cada 5 s.
  useEffect(() => {
    const p = gps.posicion
    if (!p) return
    posicion.current = { punto: p.punto, precisionM: p.precisionM }
    if (fase !== 'activo') return
    setRecorrido((r) => {
      const u = r[r.length - 1]
      if (u && distanciaM(u.punto, p.punto) < 2 && p.hora - u.hora < 5000) return r
      return [...r, { punto: p.punto, precisionM: p.precisionM, rumbo: rumbo.current, hora: p.hora }]
    })
  }, [gps.posicion, fase])

  const avisar = useCallback((texto: string, hablar = false) => {
    setAnuncio(texto)
    if (hablar && vozRef.current) void decir(texto, { rapido: true })
  }, [])

  /**
   * Envía al panel los hallazgos que ya tienen base suficiente: un aviso por fotograma (todas sus barreras juntas).
   * Sin GPS se sitúan en la obra elegida (aproximado, y se dice); sin obra, no se pueden enviar y se dice.
   * Sin conexión quedan guardados en el móvil: nunca se dice «en el panel» hasta que el servidor lo confirma.
   */
  const sincronizar = useCallback(async () => {
    if (enviando.current) return
    enviando.current = true
    try {
      for (;;) {
        lista.current = lista.current.map((x) => {
          if (x.posicion || !listoParaEnviar(x) || x.sync === 'sin_ubicacion' || x.sync === 'en_cola') return x
          const obra = obrasRef.current.find((o) => o.id === obraRef.current)
          const centro = obra ? centroDe(obra.zona) : null
          return centro ? { ...x, posicion: centro, ultimaPosicion: centro, aproximado: true } : { ...x, sync: 'sin_ubicacion' }
        })
        setHallazgos(lista.current)
        const grupo = agruparParaEnviar(lista.current)[0]
        if (!grupo) break
        const ids = grupo.map((h) => h.id)
        const marcar = (cambios: (h: Hallazgo, i: number) => Partial<Hallazgo>) => {
          lista.current = lista.current.map((x) => (ids.includes(x.id) ? { ...x, ...cambios(x, ids.indexOf(x.id)) } : x))
          setHallazgos(lista.current)
        }
        marcar(() => ({ sync: 'enviando' }))
        const h0 = grupo[0]
        const nombres = grupo.map((h) => NOMBRE_CATEGORIA[h.categoria]).join(', ')
        const idCola = crypto.randomUUID()
        try {
          const r = await reportarOGuardar({
            idCola,
            posicion: h0.posicion!,
            inspeccionId: h0.evidencia.inspeccionId,
            origen: 'inspeccion',
            radioM: h0.aproximado ? 30 : undefined,
            barreras: grupo.map((h) => ({
              categoria: h.categoria,
              descripcion: h.aproximado ? `${h.descripcion} (sin GPS: situado en la obra elegida, posición aproximada)` : h.descripcion,
              caja: h.evidencia.caja,
              gravedad: h.gravedad,
              necesidades: h.necesidades,
              confianza: h.confianza,
              evidencia: 'observado',
              recomendacion: h.recomendacion,
            })),
          })
          if (r === 'en_cola') {
            encoladoEn.current = Date.now()
            marcar(() => ({ sync: 'en_cola', backendId: 'en_cola', idCola }))
            avisar(`${nombres}: guardado en el móvil; se enviará al panel al volver la conexión.`)
          } else {
            const reutilizados = new Set(r.reutilizados ?? [])
            marcar((_, i) => ({ sync: 'enviado', backendId: r.ids[i] ?? 'enviado' }))
            est.current.enPanel += grupo.length
            // Solo los creados ahora: si el servidor lo juntó con uno que ya había, ese no es de esta sesión.
            est.current.idsPanel.push(...r.ids.filter((id) => !reutilizados.has(id)))
            avisar(
              reutilizados.size === r.ids.length
                ? `${nombres}: ya estaba en el panel; se ha anotado que se ha vuelto a ver.`
                : `${nombres}: enviado al panel${h0.aproximado ? ' (situado en la obra, sin GPS)' : ''}.`,
            )
          }
        } catch (e) {
          // Rechazado por el servidor por sus datos: no se reintenta y se dice. Sin conexión o saturado: más tarde.
          if (!reintentable(e)) {
            marcar(() => ({ sync: 'error', rechazado: true }))
            avisar(`${nombres}: el servidor lo ha rechazado y no se enviará.`)
            continue
          }
          marcar(() => ({ sync: 'error' }))
          window.setTimeout(() => {
            lista.current = lista.current.map((x) => (ids.includes(x.id) && x.sync === 'error' && !x.rechazado ? { ...x, sync: 'local' } : x))
          }, 20000)
        }
      }
    } finally {
      enviando.current = false
    }
  }, [avisar])

  // Lo guardado en el móvil pasa a «en el panel» solo cuando un reenvío posterior ha vaciado la cola sin rechazos;
  // si el servidor rechazó algo, se dice y se vuelve a intentar (el servidor junta los repetidos).
  useEffect(() => {
    const t = window.setInterval(() => {
      if (!lista.current.some((h) => h.sync === 'en_cola')) return
      const u = ultimoReenvio()
      if (!u || u.hora <= encoladoEn.current || pendientes() > 0) return
      encoladoEn.current = u.hora
      let rechazados = 0
      let llegados = 0
      lista.current = lista.current.map((h) => {
        if (h.sync !== 'en_cola' || !h.idCola) return h
        if (u.descartadosIds.includes(h.idCola)) {
          rechazados++
          return { ...h, sync: 'error', rechazado: true, backendId: null }
        }
        if (u.enviadosIds.includes(h.idCola)) {
          llegados++
          return { ...h, sync: 'enviado', backendId: 'enviado' }
        }
        return h
      })
      setHallazgos(lista.current)
      if (rechazados) avisar(`${plural(rechazados, 'hallazgo guardado', 'hallazgos guardados')} en el móvil ${rechazados === 1 ? 'ha sido rechazado' : 'han sido rechazados'} por el servidor y no se ${rechazados === 1 ? 'enviará' : 'enviarán'}.`)
      else if (llegados) avisar('Conexión recuperada: lo guardado en el móvil ya está en el panel.')
    }, 4000)
    return () => window.clearInterval(t)
  }, [avisar])

  /** Un fotograma a la IA en la nube: lo analiza, se consolida con lo ya visto y se envía lo que esté listo. */
  const enviar = useCallback(
    async (motivo: string) => {
      const v = video.current
      if (!v) return
      const m = muestreo.current
      const t0 = Date.now()
      m.enVuelo++
      m.ultimoEnvio = t0
      m.envios.push(t0)
      m.rumboUltimo = rumbo.current
      m.posicionUltima = posicion.current?.punto ?? null
      analizador.current?.marcarEnviado()
      est.current.enviados++
      est.current.motivos[motivo] = (est.current.motivos[motivo] ?? 0) + 1
      setHud((h) => ({ ...h, ia: `Analizando (${motivo})…`, iaEstado: 'analizando', enviados: est.current.enviados }))
      const pos = posicion.current?.punto ?? null
      const rum = rumbo.current
      try {
        const foto = await capturar(v)
        // 25 s como mucho: un fotograma colgado no puede bloquear los siguientes.
        const r = await analizarFotograma({ imagen: foto.base64, posicion: pos, rumbo: rum, obraId: obraRef.current || null }, AbortSignal.timeout(25_000))
        const latencia = Date.now() - t0
        est.current.respuestas++
        est.current.latencias.push(latencia)
        m.espera = 10000
        const resultado: ResultadoIA = { url: foto.url, analisis: r.analisis, hora: Date.now(), motivo, latenciaMs: latencia }
        if (ultimoRef.current) URL.revokeObjectURL(ultimoRef.current.url)
        ultimoRef.current = resultado
        setUltimo(resultado)
        if (rum != null) setCubiertos((c) => (c.has(sectorDe(rum)) ? c : new Set(c).add(sectorDe(rum))))
        const nuevos: Hallazgo[] = []
        for (const b of r.analisis.barreras) {
          if (b.confianza < 0.45) continue
          const c = consolidar(lista.current, { barrera: b, inspeccionId: r.inspeccionId, fotoUrl: r.fotoUrl, posicion: pos, rumbo: rum, hora: Date.now() }, () => crypto.randomUUID())
          lista.current = c.hallazgos
          if (c.nuevo) nuevos.push(c.hallazgo)
          else est.current.avistamientosAgrupados++
        }
        est.current.hallazgos = lista.current.length
        setHallazgos(lista.current)
        setHud((h) => ({ ...h, ia: r.analisis.barreras.length ? `${r.analisis.barreras.length} barrera(s) en ${segundos(latencia)}` : `Sin barreras claras (${segundos(latencia)})`, iaEstado: 'lista', latencia }))
        if (nuevos.length) {
          const peor = nuevos.find((n) => n.gravedad === 'bloquea') ?? nuevos[0]
          avisar(`Nuevo: ${nuevos.map((n) => `${NOMBRE_CATEGORIA[n.categoria]} (${TEXTO_GRAVEDAD[n.gravedad].toLowerCase()})`).join(', ')}.`, true)
          void vibrar(peor.gravedad === 'bloquea' ? 'peligro' : 'aviso')
        }
        void sincronizar()
      } catch (e) {
        est.current.errores++
        // Espera creciente si la IA falla o está saturada: el escáner local sigue funcionando.
        m.pausaHasta = Date.now() + m.espera
        m.espera = Math.min(m.espera * 2, 60000)
        const nombre = (e as Error).name
        const motivoFallo = nombre === 'TimeoutError' || nombre === 'AbortError' ? 'ha tardado más de 25 s' : (e as Error).message.slice(0, 80).replace(/[.\s]+$/, '')
        setHud((h) => ({ ...h, ia: `IA no disponible: ${motivoFallo}. Reintento en ${Math.round((m.pausaHasta - Date.now()) / 1000)} s`, iaEstado: 'error' }))
      } finally {
        m.enVuelo--
      }
    },
    [avisar, sincronizar],
  )

  /** Pide cámara, sensores y visión local. Va dentro del toque en «Empezar» (iOS lo exige para la brújula). */
  async function empezar() {
    setError(null)
    setFase('preparando')
    try {
      const pedir = (e: unknown) => (e as { requestPermission?: () => Promise<string> }).requestPermission?.()
      await Promise.allSettled([pedir(window.DeviceOrientationEvent), pedir(window.DeviceMotionEvent)])
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este navegador no deja usar la cámara en directo. Usa «Fotografiar un punto».')
      flujo.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      const v = video.current!
      v.srcObject = flujo.current
      await v.play()
      analizador.current = new Analizador()
      try {
        est.current.delegado = await iniciarDetector()
        visionLista.current = true
      } catch (e) {
        est.current.delegado = 'no disponible'
        avisar(`La visión local no funciona en este móvil (${(e as Error).message}). La IA en la nube sigue analizando.`)
      }
      try {
        bloqueo.current = (await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen')) ?? null
      } catch {
        bloqueo.current = null
      }
      est.current.inicio = Date.now()
      setFase('activo')
      avisar('Escaneo en marcha. Recorre la obra despacio, mirando a cada lado.', true)
    } catch (e) {
      const nombre = (e as Error).name
      setError(
        nombre === 'NotAllowedError'
          ? 'Sin permiso para la cámara. Actívalo en los ajustes del móvil (Aplicaciones → AquaPath → Permisos → Cámara) y vuelve a intentarlo.'
          : nombre === 'NotFoundError'
            ? 'Este dispositivo no tiene cámara disponible.'
            : `No se pudo abrir la cámara: ${(e as Error).message}`,
      )
      setFase('error')
    }
  }

  function parar() {
    flujo.current?.getTracks().forEach((t) => t.stop())
    flujo.current = null
    void bloqueo.current?.release().catch(() => {})
    bloqueo.current = null
  }

  function terminar() {
    parar()
    setFase('resumen')
    void sincronizar()
  }

  // Precarga de la visión local mientras se lee la pantalla de inicio: compilar el modelo no cae en mitad del escaneo.
  useEffect(() => {
    const t = window.setTimeout(() => void iniciarDetector().then(calentarDetector).catch(() => {}), 800)
    return () => window.clearTimeout(t)
  }, [])

  // Al salir de la pantalla: cámara y detector cerrados.
  useEffect(
    () => () => {
      parar()
      cerrarDetector()
      if (ultimoRef.current) URL.revokeObjectURL(ultimoRef.current.url)
    },
    [],
  )

  // Brújula y giroscopio sin repintar la pantalla en cada lectura.
  useEffect(() => {
    if (fase !== 'activo') return
    const dejarBrujula = seguirBrujula((g) => (rumbo.current = g))
    const alMoverse = (e: DeviceMotionEvent) => {
      const r = e.rotationRate
      if (r) giro.current = Math.hypot(r.alpha ?? 0, r.beta ?? 0, r.gamma ?? 0)
    }
    window.addEventListener('devicemotion', alMoverse)
    return () => {
      dejarBrujula()
      window.removeEventListener('devicemotion', alMoverse)
    }
  }, [fase])

  // Bucle de cada fotograma: detección local (~10 por segundo), métricas de imagen (4 por segundo), decisión de envío y dibujo.
  useEffect(() => {
    if (fase !== 'activo') return
    const v = video.current!
    const c = lienzo.current!
    const ctx = c.getContext('2d')!
    let vivo = true
    let ultimaDeteccion = 0
    let ultimaMedida = 0
    let inicioFps = performance.now()
    let cuentaFps = 0
    let intervalo = 95
    let costeMedio = 0
    let medidas = 0
    let cpuProbada = est.current.delegado === 'CPU'
    const nitideces: number[] = []
    const movimientos: number[] = []

    const dibujar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cw = c.clientWidth
      const ch = c.clientHeight
      if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) {
        c.width = Math.round(cw * dpr)
        c.height = Math.round(ch * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cw, ch)
      const vw = v.videoWidth
      const vh = v.videoHeight
      if (!vw || !vh) return
      const s = Math.max(cw / vw, ch / vh)
      const ox = (cw - vw * s) / 2
      const oy = (ch - vh * s) / 2
      const etiqueta = (x: number, y: number, texto: string, fondo: string, tinta: string) => {
        ctx.font = '700 15px system-ui, sans-serif'
        const w = ctx.measureText(texto).width + 12
        const yy = Math.max(y - 24, 2)
        ctx.fillStyle = fondo
        ctx.fillRect(x, yy, w, 22)
        ctx.fillStyle = tinta
        ctx.fillText(texto, x + 6, yy + 16)
      }
      // Lo que ve la visión local (personas, vehículos, mobiliario), con su seguimiento.
      for (const p of pistas.current) {
        if (p.vistas < 3 || p.perdidos > 2) continue
        const [x, y, w, h] = p.caja
        ctx.strokeStyle = 'rgba(255,255,255,0.92)'
        ctx.lineWidth = 2
        ctx.setLineDash([6, 4])
        ctx.strokeRect(x * s + ox, y * s + oy, w * s, h * s)
        ctx.setLineDash([])
        etiqueta(x * s + ox, y * s + oy, `${CLASES[p.clase]?.texto ?? p.clase} ${Math.round(p.confianza * 100)} %`, 'rgba(0,0,0,0.72)', '#fff')
      }
      // Barreras de la IA, mientras la vista siga siendo la del fotograma analizado.
      const r = ultimoRef.current
      const novedad = metricas.current?.novedad ?? 255
      if (r && Date.now() - r.hora < 5000 && novedad < 20) {
        for (const b of r.analisis.barreras) {
          if (!b.caja) continue
          const [ymin, xmin, ymax, xmax] = b.caja
          const x = (xmin / 1000) * vw * s + ox
          const y = (ymin / 1000) * vh * s + oy
          ctx.strokeStyle = COLOR[b.gravedad]
          ctx.lineWidth = 4
          ctx.strokeRect(x, y, ((xmax - xmin) / 1000) * vw * s, ((ymax - ymin) / 1000) * vh * s)
          etiqueta(x, y, `${NOMBRE_CATEGORIA[b.categoria]} · IA`, COLOR[b.gravedad], '#111')
        }
      }
    }

    const bucle = () => {
      if (!vivo) return
      const ahora = performance.now()
      if (v.readyState >= 2 && !document.hidden) {
        if (visionLista.current && ahora - ultimaDeteccion >= intervalo) {
          ultimaDeteccion = ahora
          try {
            const dets = detectar(v, ahora)
            pistas.current = seguir(pistas.current, dets, () => ++idPista.current)
            est.current.fotogramasLocales++
            est.current.detectando = pistas.current.filter((p) => p.vistas >= 3 && p.perdidos <= 2).length
            cuentaFps++
          } catch {
            // Un fotograma fallido no para el escáner.
          }
          // La detección no debe ocupar más de una cuarta parte del tiempo: la pantalla y los envíos van primero.
          const coste = performance.now() - ahora
          costeMedio = medidas ? costeMedio * 0.8 + coste * 0.2 : coste
          medidas++
          intervalo = Math.min(1500, Math.max(95, costeMedio * 4))
          if (medidas >= 8 && costeMedio > 150 && !cpuProbada) {
            cpuProbada = true
            visionLista.current = false
            void iniciarDetector(true)
              .then((d) => {
                est.current.delegado = d
                costeMedio = 0
                medidas = 0
                visionLista.current = true
              })
              .catch(() => (est.current.delegado = 'no disponible'))
          } else if (medidas >= 8 && costeMedio > 450) {
            visionLista.current = false
            est.current.delegado = 'en pausa (móvil lento)'
            avisar('La visión local va lenta en este móvil y se ha pausado. La IA en la nube sigue analizando.')
          }
        }
        if (ahora - inicioFps >= 1000) {
          est.current.fpsLocal = (cuentaFps * 1000) / (ahora - inicioFps)
          cuentaFps = 0
          inicioFps = ahora
          setHud((h) => ({ ...h, fps: est.current.fpsLocal, delegado: est.current.delegado, duracion: Date.now() - est.current.inicio, motivo: est.current.ultimoMotivo }))
        }
        if (analizador.current && ahora - ultimaMedida >= 250) {
          ultimaMedida = ahora
          const m = analizador.current.medir(v)
          metricas.current = m
          nitideces.push(m.nitidez)
          if (nitideces.length > 16) nitideces.shift()
          movimientos.push(m.movimiento)
          if (movimientos.length > 16) movimientos.shift()
          const mu = muestreo.current
          const t = Date.now()
          mu.envios = mu.envios.filter((x) => t - x < 60000)
          if (!pausadoRef.current && t >= mu.pausaHasta) {
            const d = decidirEnvio({
              ahora: t,
              ultimoEnvio: mu.ultimoEnvio,
              enVuelo: mu.enVuelo,
              enviosMinuto: mu.envios.length,
              nitidez: m.nitidez,
              nitidezMediana: mediana(nitideces),
              brillo: m.brillo,
              movimiento: m.movimiento,
              movimientoMediana: mediana(movimientos),
              novedad: m.novedad,
              colorObra: m.colorObra,
              rumbo: rumbo.current,
              rumboUltimo: mu.rumboUltimo,
              posicion: posicion.current?.punto ?? null,
              posicionUltima: mu.posicionUltima,
              giroGradosS: giro.current,
            })
            est.current.ultimoMotivo = d.motivo
            if (d.enviar) void enviar(d.motivo)
          }
        }
        dibujar()
      }
      requestAnimationFrame(bucle)
    }
    requestAnimationFrame(bucle)

    // Al volver a primer plano: la pantalla encendida otra vez (iOS y Android la sueltan al ocultarse).
    const visible = async () => {
      if (document.hidden) return
      try {
        bloqueo.current = (await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen')) ?? null
      } catch {
        // sin bloqueo de pantalla
      }
    }
    document.addEventListener('visibilitychange', visible)
    return () => {
      vivo = false
      document.removeEventListener('visibilitychange', visible)
    }
  }, [fase, enviar, avisar])

  const duracion = hud.duracion
  const pendientesDeMirar = faltan(cubiertos)
  const coste = costeMinuto(est.current.enviados, Math.max(duracion, 1))
  const enPanelAhora = hallazgos.filter((h) => h.sync === 'enviado').length
  const enMovil = hallazgos.filter((h) => h.sync === 'en_cola').length
  const sinUbicacion = hallazgos.filter((h) => h.sync === 'sin_ubicacion').length
  const gravedades = { bloquea: hallazgos.filter((h) => h.gravedad === 'bloquea').length, dificulta: hallazgos.filter((h) => h.gravedad === 'dificulta').length, aviso: hallazgos.filter((h) => h.gravedad === 'aviso').length }
  const textoGps = !gps.posicion ? (gps.estado === 'denegado' ? 'Sin permiso de ubicación' : 'Buscando GPS…') : `GPS ±${Math.round(gps.posicion.precisionM)} m`
  const rumboTexto = rumbo.current != null ? `${rumbo.current}° ${SECTORES[sectorDe(rumbo.current)]}` : 'Sin brújula'

  if (fase === 'inicio' || fase === 'error') {
    return (
      <main className="pantalla">
        <div className="pantalla-interior">
          <div className="marca">
            <IconoLogo /> AquaPath Scan
          </div>
          <h1>Escaneo en directo de la obra</h1>
          <p>La cámara se queda abierta. Mientras recorres la obra, la app detecta en el propio móvil personas y vehículos, manda a la IA solo los fotogramas que aportan algo nuevo y va reuniendo las barreras sin repetirlas. Las que se ven con claridad llegan al panel como «detectadas», para que el personal las confirme.</p>
          <label className="campo">
            Obra
            <select value={obraId} onChange={(e) => setObraId(e.target.value)}>
              <option value="">Sin obra (zona nueva)</option>
              {datos.obras.map((o) => (
                <option key={o.id} value={o.id}>{o.nombre}</option>
              ))}
            </select>
          </label>
          <label className="casilla">
            <input type="checkbox" checked={voz} onChange={(e) => setVoz(e.target.checked)} />
            Decir en voz alta cada barrera nueva
          </label>
          <ul className="nota">
            <li>Camina despacio y gira el móvil hacia cada lado: la app te dirá qué direcciones faltan.</li>
            <li>Coste de la IA: unos 3 céntimos de dólar por minuto como mucho (un fotograma cada 3,5 s como máximo).</li>
            <li>Las caras y matrículas se difuminan antes de guardar cualquier foto.</li>
          </ul>
          {error && <p className="alerta" role="alert">{error}</p>}
          <div className="columna">
            <button className="boton principal ancho centrado" onClick={() => void empezar()}>Empezar el escaneo</button>
            <a className="boton ancho centrado" href="#/scan">Volver a la inspección por fotos</a>
          </div>
        </div>
      </main>
    )
  }

  if (fase === 'resumen') {
    return (
      <main className="pantalla">
        <div className="pantalla-interior">
          <div className="marca">
            <IconoLogo /> AquaPath Scan
          </div>
          <h1>Resumen del escaneo</h1>
          <p className="bien" role="status">
            {hallazgos.length
              ? `${plural(hallazgos.length, 'barrera distinta', 'barreras distintas')} (${plural(gravedades.bloquea, 'bloquea', 'bloquean')}, ${plural(gravedades.dificulta, 'dificulta', 'dificultan')}, ${plural(gravedades.aviso, 'aviso', 'avisos')}); ${enPanelAhora} ${enPanelAhora === 1 ? 'ya está' : 'ya están'} en el panel${enMovil ? `, ${plural(enMovil, 'guardada', 'guardadas')} en el móvil hasta que vuelva la conexión` : ''}${sinUbicacion ? `, ${sinUbicacion} sin ubicación (no se pueden enviar)` : ''}.`
              : 'La IA no ha encontrado barreras claras en este recorrido.'}
          </p>
          <ul className="escaner-cifras">
            <li><strong>{reloj(duracion)}</strong> de escaneo</li>
            <li><strong>{est.current.fotogramasLocales}</strong> fotogramas analizados en el móvil ({est.current.delegado || 'sin visión local'})</li>
            <li><strong>{est.current.respuestas}</strong> de {est.current.enviados} fotogramas analizados por la IA · mediana {segundos(mediana(est.current.latencias))}</li>
            <li><strong>{est.current.avistamientosAgrupados}</strong> avistamientos repetidos agrupados (no se duplican)</li>
            <li>{cubiertos.size ? <>Direcciones analizadas: <strong>{cubiertos.size} de 8</strong>{pendientesDeMirar.length ? ` · faltan ${pendientesDeMirar.join(', ')}` : ' · todas'}</> : 'Cobertura por direcciones: sin brújula en este dispositivo, no se ha podido medir'}</li>
            <li>Coste estimado de la IA: <strong>{(est.current.enviados * 0.0034).toFixed(3).replace('.', ',')} $</strong></li>
          </ul>
          <h2>Plano del recorrido</h2>
          <Plano recorrido={recorrido} hallazgos={hallazgos} rumbo={null} />
          <h2>Barreras encontradas</h2>
          {hallazgos.map((h, i) => (
            <article key={h.id} className="tarjeta" style={{ marginTop: '0.8rem' }}>
              {h.evidencia.fotoUrl && <Cajas url={h.evidencia.fotoUrl} barreras={[{ caja: h.evidencia.caja, gravedad: h.gravedad, categoria: h.categoria }]} alt={`${NOMBRE_CATEGORIA[h.categoria]}: ${h.descripcion}`} />}
              <h3 style={{ marginTop: '0.6rem' }}>{i + 1}. {NOMBRE_CATEGORIA[h.categoria]} · {TEXTO_GRAVEDAD[h.gravedad]}</h3>
              <p>{h.descripcion}</p>
              <p><strong>Afecta a:</strong> {textoAfecta(h.necesidades)}</p>
              {h.recomendacion && <p className="nota">Qué hacer: {h.recomendacion}</p>}
              <p className="nota">Visto {h.vistas} {h.vistas === 1 ? 'vez' : 'veces'} · confianza de la IA {textoConfianza(h.confianza)} · {h.rechazado ? 'El servidor lo ha rechazado: no se enviará' : TEXTO_SYNC[h.sync]}</p>
              {h.evidencia.fotoUrl && <Vista25D url={h.evidencia.fotoUrl} barreras={[{ caja: h.evidencia.caja, categoria: h.categoria }]} />}
              {codigo && h.backendId && h.backendId !== 'en_cola' && h.backendId !== 'enviado' && !confirmados.has(h.id) && (
                <button
                  className="boton verde"
                  onClick={async () => {
                    try {
                      await control(codigo, 'confirmar', { id: h.backendId, autor: localStorage.getItem('aquapath.autor') || 'escaneo en directo AquaPath Scan', cambios: obraId ? { obraId } : {} })
                      setConfirmados((c) => new Set(c).add(h.id))
                    } catch (e) {
                      setAnuncio(`No se pudo confirmar: ${(e as Error).message}`)
                    }
                  }}
                >
                  Confirmar tras revisarlo
                </button>
              )}
              {confirmados.has(h.id) && <p className="bien">Confirmado: ya se aplica a las rutas.</p>}
            </article>
          ))}
          <p className="solo-lector" aria-live="polite">{anuncio}</p>
          <div className="columna" style={{ marginTop: '1.2rem' }}>
            <button className="boton principal ancho centrado" onClick={() => { setFase('inicio'); setUltimo(null) }}>Escanear otra zona</button>
            <a className="boton ancho centrado" href="#/control">Ir al panel de gestión</a>
            <a className="boton ancho centrado" href="#/scan">Volver a AquaPath Scan</a>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="escaner" aria-label="Escáner en directo">
      <video ref={video} className="escaner-video" playsInline muted autoPlay aria-hidden="true" />
      <canvas ref={lienzo} className="escaner-lienzo" aria-hidden="true" />
      {fase === 'preparando' && <p className="escaner-preparando" role="status">Abriendo la cámara y preparando la visión local…</p>}

      <div className="escaner-capa-arriba">
        <header className="escaner-arriba">
          <button className="escaner-boton" onClick={terminar}>Terminar</button>
          <p className="escaner-vivo">
            <span aria-hidden="true">●</span> <span className="solo-lector">En directo, </span>
            <span className="escaner-reloj">{reloj(duracion)}</span>
          </p>
          <button className="escaner-boton" aria-pressed={voz} onClick={() => setVoz((x) => !x)}>Voz {voz ? 'sí' : 'no'}</button>
        </header>
        <div className="escaner-fila">
          <ul className="escaner-chips" aria-label="Estado del escáner">
            <li>Visión local: {est.current.delegado && est.current.delegado !== 'no disponible' && !est.current.delegado.startsWith('en pausa') ? `${hud.fps.toFixed(0)} fps · ${est.current.delegado}` : est.current.delegado || 'preparando'}</li>
            <li className={`ia-${hud.iaEstado}`}>IA: {pausado ? 'en pausa' : hud.ia}</li>
            <li>{textoGps}</li>
            <li>{rumboTexto}</li>
          </ul>
          <div className="escaner-lateral">
            <aside className="escaner-cobertura" aria-label="Cobertura">
              <Cobertura cubiertos={cubiertos} rumbo={rumbo.current} />
              <p>{rumbo.current == null ? 'Sin brújula' : cubiertos.size === 8 ? 'Todo mirado' : cubiertos.size ? `Falta: ${pendientesDeMirar.slice(0, 3).join(', ')}${pendientesDeMirar.length > 3 ? '…' : ''}` : 'Gira despacio'}</p>
            </aside>
            {ultimo && (
              <figure className="escaner-ultimo">
                <Cajas url={ultimo.url} barreras={ultimo.analisis.barreras} alt={`Último fotograma analizado: ${ultimo.analisis.escena}`} />
                <figcaption>IA · {segundos(ultimo.latenciaMs)}</figcaption>
              </figure>
            )}
          </div>
        </div>
      </div>

      <section className={`escaner-hoja ${hojaAbierta ? 'abierta' : ''}`} aria-label="Hallazgos">
        <button className="escaner-resumen" aria-expanded={hojaAbierta} onClick={() => setHojaAbierta((x) => !x)}>
          <strong>{hallazgos.length} {hallazgos.length === 1 ? 'barrera' : 'barreras'}</strong>
          <span>{plural(gravedades.bloquea, 'bloquea', 'bloquean')} · {enPanelAhora} en el panel{enMovil ? ` · ${enMovil} en el móvil` : ''}{sinUbicacion ? ` · ${sinUbicacion} sin ubicación` : ''} · {hud.enviados} a la IA · ≈{coste.toFixed(3).replace('.', ',')} $/min</span>
        </button>
        {hojaAbierta && (
          <div className="escaner-hoja-cuerpo">
            <div className="escaner-pestanas" role="group" aria-label="Vista">
              <button aria-pressed={vista === 'lista'} onClick={() => setVista('lista')}>Lista</button>
              <button aria-pressed={vista === 'plano'} onClick={() => setVista('plano')}>Plano</button>
              <button aria-pressed={pausado} onClick={() => setPausado((x) => !x)}>{pausado ? 'Reanudar IA' : 'Pausar IA'}</button>
            </div>
            {vista === 'plano' ? (
              <Plano recorrido={recorrido} hallazgos={hallazgos} rumbo={rumbo.current} />
            ) : hallazgos.length ? (
              <ul className="escaner-lista">
                {hallazgos.map((h) => (
                  <li key={h.id} style={{ borderLeftColor: COLOR[h.gravedad] }}>
                    <strong>{NOMBRE_CATEGORIA[h.categoria]}</strong> · {TEXTO_GRAVEDAD[h.gravedad]}
                    <br />
                    <span>Afecta a: {textoAfecta(h.necesidades)}</span>
                    <br />
                    <span>{h.vistas}× · confianza {textoConfianza(h.confianza)} · {h.rechazado ? 'El servidor lo ha rechazado: no se enviará' : TEXTO_SYNC[h.sync]}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="escaner-nota">Aún nada. Apunta a vallas, zanjas, pasos y bordillos de la obra.</p>
            )}
          </div>
        )}
      </section>
      <p className="solo-lector" aria-live="polite">{anuncio}</p>
    </main>
  )
}
