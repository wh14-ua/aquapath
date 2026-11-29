// Capacidades del móvil con alternativa: en el APK usa los plugins nativos; en la web, las API del navegador.
import { Capacitor } from '@capacitor/core'
import { Geolocation } from '@capacitor/geolocation'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { Preferences } from '@capacitor/preferences'
import { SpeechRecognition } from '@capacitor-community/speech-recognition'
import { TextToSpeech } from '@capacitor-community/text-to-speech'
import type { LonLat } from './tipos'

export const esNativo = () => Capacitor.isNativePlatform()

// ---------- Ubicación ----------

export interface Posicion {
  punto: LonLat
  precisionM: number
  rumbo: number | null
  hora: number
}

export type EstadoGps = 'buscando' | 'ok' | 'denegado' | 'no_disponible' | 'impreciso'

/** GPS del WebView: usa LocationManager de Android (o CoreLocation en iOS), sin servicios de Google. */
function seguirConNavegador(alCambiar: (p: Posicion) => void, alFallar: (e: EstadoGps) => void): () => void {
  if (!('geolocation' in navigator)) {
    alFallar('no_disponible')
    return () => {}
  }
  const id = navigator.geolocation.watchPosition(
    (pos) => alCambiar({ punto: [pos.coords.longitude, pos.coords.latitude], precisionM: pos.coords.accuracy, rumbo: pos.coords.heading ?? null, hora: pos.timestamp }),
    (e) => alFallar(e.code === e.PERMISSION_DENIED ? 'denegado' : 'no_disponible'),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 3000 },
  )
  return () => navigator.geolocation.clearWatch(id)
}

/**
 * Sigue la posición real. En el APK prueba el plugin nativo, que en Android usa Google Play Services;
 * en móviles sin ellos (ROM china, Huawei) pasa al GPS del WebView. Devuelve una función para dejar de seguirla.
 */
export async function seguirPosicion(alCambiar: (p: Posicion) => void, alFallar: (e: EstadoGps) => void): Promise<() => void> {
  if (!esNativo()) return seguirConNavegador(alCambiar, alFallar)
  try {
    const permiso = await Geolocation.requestPermissions({ permissions: ['location'] })
    if (permiso.location === 'denied') {
      alFallar('denegado')
      return () => {}
    }
  } catch {
    // Sin el plugin (sin Google Play Services): el permiso lo pide el propio WebView.
    return seguirConNavegador(alCambiar, alFallar)
  }
  let alternativa: (() => void) | null = null
  let recibido = false
  const pasarANavegador = () => {
    if (alternativa) return
    alternativa = seguirConNavegador(alCambiar, alFallar)
  }
  let id: string | null = null
  try {
    id = await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 3000 }, (pos, err) => {
      if (err || !pos) {
        if (String(err?.message ?? '').toLowerCase().includes('denied')) return alFallar('denegado')
        // Error del proveedor nativo (p. ej., sin Google Play Services): GPS del WebView.
        return pasarANavegador()
      }
      recibido = true
      alCambiar({ punto: [pos.coords.longitude, pos.coords.latitude], precisionM: pos.coords.accuracy, rumbo: pos.coords.heading ?? null, hora: pos.timestamp })
    })
  } catch {
    pasarANavegador()
  }
  // Si en 12 s el plugin no ha dado ninguna posición, también se prueba el GPS del WebView.
  const espera = window.setTimeout(() => !recibido && pasarANavegador(), 12000)
  return () => {
    window.clearTimeout(espera)
    if (id) void Geolocation.clearWatch({ id })
    alternativa?.()
  }
}

/** Brújula: hacia dónde mira el móvil (0 = norte). Útil para la foto de un obstáculo. */
export function seguirBrujula(alCambiar: (grados: number) => void): () => void {
  const manejar = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
    const g = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null)
    if (g != null && Number.isFinite(g)) alCambiar(Math.round(g) % 360)
  }
  const evento = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
  window.addEventListener(evento, manejar as EventListener)
  return () => window.removeEventListener(evento, manejar as EventListener)
}

// ---------- Voz ----------

let hablando = false
export async function decir(texto: string, opciones: { rapido?: boolean } = {}) {
  if (!texto) return
  try {
    if (esNativo()) {
      await TextToSpeech.stop().catch(() => {})
      hablando = true
      await TextToSpeech.speak({ text: texto, lang: 'es-ES', rate: opciones.rapido ? 1.1 : 0.95, pitch: 1, volume: 1, category: 'playback' })
      hablando = false
      return
    }
    if (!('speechSynthesis' in window)) return
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(texto)
    u.lang = 'es-ES'
    u.rate = opciones.rapido ? 1.1 : 0.95
    const voz = speechSynthesis.getVoices().find((v) => v.lang.startsWith('es'))
    if (voz) u.voice = voz
    speechSynthesis.speak(u)
  } catch {
    hablando = false
  }
}

export async function callar() {
  hablando = false
  if (esNativo()) await TextToSpeech.stop().catch(() => {})
  else if ('speechSynthesis' in window) speechSynthesis.cancel()
}

export const estaHablando = () => hablando

/** Escucha una frase y devuelve el texto. null si no hay reconocimiento de voz o no se entendió. */
export async function escuchar(): Promise<string | null> {
  if (esNativo()) {
    try {
      const { available } = await SpeechRecognition.available()
      if (!available) return null
      const p = await SpeechRecognition.requestPermissions()
      if (p.speechRecognition !== 'granted') return null
      const r = await SpeechRecognition.start({ language: 'es-ES', maxResults: 1, prompt: '¿A dónde quieres ir?', partialResults: false, popup: true })
      return r.matches?.[0] ?? null
    } catch {
      return null
    }
  }
  const Rec = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
  if (!Rec) return null
  return new Promise((ok) => {
    const rec = new Rec()
    rec.lang = 'es-ES'
    rec.interimResults = false
    rec.maxAlternatives = 1
    let texto: string | null = null
    rec.onresult = (e: any) => (texto = e.results?.[0]?.[0]?.transcript ?? null)
    rec.onerror = () => ok(null)
    rec.onend = () => ok(texto)
    rec.start()
  })
}

export const hayEscucha = () => esNativo() || Boolean((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition)

// ---------- Vibración ----------

export async function vibrar(tipo: 'toque' | 'aviso' | 'peligro' = 'toque') {
  try {
    if (esNativo()) {
      if (tipo === 'toque') await Haptics.impact({ style: ImpactStyle.Medium })
      else await Haptics.notification({ type: tipo === 'peligro' ? NotificationType.Error : NotificationType.Warning })
      return
    }
    navigator.vibrate?.(tipo === 'toque' ? 30 : tipo === 'aviso' ? [120, 80, 120] : [300, 100, 300, 100, 300])
  } catch {
    // sin vibración en este aparato
  }
}

// ---------- Preferencias guardadas en el móvil ----------

export async function leerPreferencia<T>(clave: string, porDefecto: T): Promise<T> {
  try {
    const v = esNativo() ? (await Preferences.get({ key: clave })).value : localStorage.getItem(clave)
    return v ? { ...porDefecto, ...JSON.parse(v) } : porDefecto
  } catch {
    return porDefecto
  }
}

export async function guardarPreferencia(clave: string, valor: unknown) {
  try {
    const texto = JSON.stringify(valor)
    if (esNativo()) await Preferences.set({ key: clave, value: texto })
    else localStorage.setItem(clave, texto)
  } catch {
    // sin almacenamiento: se usa en memoria durante la sesión
  }
}

// ---------- Foto ----------

/** Reduce la foto a 1280 px de lado mayor en JPEG: lo bastante para la IA, ligera para los datos móviles. */
export async function prepararFoto(archivo: Blob, ladoMax = 1280, calidad = 0.82): Promise<{ base64: string; url: string; ancho: number; alto: number }> {
  const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => createImageBitmap(archivo))
  const escala = Math.min(1, ladoMax / Math.max(bitmap.width, bitmap.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(bitmap.width * escala)
  lienzo.height = Math.round(bitmap.height * escala)
  lienzo.getContext('2d')!.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height)
  const url = lienzo.toDataURL('image/jpeg', calidad)
  return { base64: url.split(',')[1], url, ancho: lienzo.width, alto: lienzo.height }
}

/**
 * Extrae fotogramas de un vídeo en el propio móvil: uno cada `cadaS` segundos, como mucho `maximo`.
 * Sirve para inspeccionar una obra grabándola mientras se camina.
 */
export async function fotogramas(video: Blob, cadaS = 3, maximo = 8, ladoMax = 1280): Promise<{ base64: string; url: string; segundo: number }[]> {
  const url = URL.createObjectURL(video)
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  v.src = url
  await new Promise<void>((ok, mal) => {
    v.onloadedmetadata = () => ok()
    v.onerror = () => mal(new Error('No se puede leer este vídeo en el móvil.'))
  })
  const duracion = Number.isFinite(v.duration) ? v.duration : 0
  const instantes: number[] = []
  for (let t = Math.min(1, duracion / 2); t < duracion && instantes.length < maximo; t += cadaS) instantes.push(t)
  if (!instantes.length) instantes.push(0)
  const escala = Math.min(1, ladoMax / Math.max(v.videoWidth || 1, v.videoHeight || 1))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round((v.videoWidth || 1280) * escala)
  lienzo.height = Math.round((v.videoHeight || 720) * escala)
  const ctx = lienzo.getContext('2d')!
  const out: { base64: string; url: string; segundo: number }[] = []
  for (const t of instantes) {
    await new Promise<void>((ok) => {
      v.onseeked = () => ok()
      v.currentTime = t
    })
    ctx.drawImage(v, 0, 0, lienzo.width, lienzo.height)
    const dataUrl = lienzo.toDataURL('image/jpeg', 0.82)
    out.push({ base64: dataUrl.split(',')[1], url: dataUrl, segundo: Math.round(t) })
  }
  URL.revokeObjectURL(url)
  return out
}
