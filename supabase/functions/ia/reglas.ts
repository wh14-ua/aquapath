// Reglas puras de la función «ia» (sin Deno ni red): se prueban con vitest desde app/pruebas/servidor.test.ts.

// ---------- IP para los límites de uso ----------

const PARECE_IP = /^[0-9a-f.:]{3,45}$/i

/**
 * IP de quien llama, para los límites de uso.
 * Comprobado en este proyecto (29/11/2026, peticiones con cabeceras falsas): la pasarela de Supabase reescribe
 * x-forwarded-for y su primer valor es la IP real aunque el cliente mande la suya; Cloudflare rechaza con 403
 * un cf-connecting-ip puesto por el cliente. Por eso manda cf-connecting-ip si llega y, si no, el primer valor
 * de x-forwarded-for. Lo que no parezca una IP no se usa (todo eso cuenta como «desconocida»).
 */
export function ipDe(cabeceras: { get(nombre: string): string | null }): string {
  const cf = cabeceras.get('cf-connecting-ip')?.trim() ?? ''
  if (PARECE_IP.test(cf)) return cf
  const primera = (cabeceras.get('x-forwarded-for') ?? '').split(',')[0].trim()
  return PARECE_IP.test(primera) ? primera : 'desconocida'
}

/** Qué cabeceras de IP llegan a la función, sin ninguna IP: se anota una vez por arranque para vigilar la regla de ipDe. */
export function describirCabeceras(cabeceras: { get(nombre: string): string | null }): string {
  const cf = cabeceras.get('cf-connecting-ip')?.trim() ?? ''
  const xff = (cabeceras.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const real = cabeceras.get('x-real-ip')?.trim() ?? ''
  const si = (x: unknown) => (x ? 'sí' : 'no')
  return `IP para límites · cf-connecting-ip: ${si(cf)} · x-real-ip: ${si(real)} · x-forwarded-for: ${xff.length} valores · cf = primer x-forwarded-for: ${si(cf && cf === xff[0])} · x-real-ip = cf: ${si(real && real === cf)}`
}

// ---------- Cadena de modelos de visión ----------

/**
 * Reserva, en orden, si el principal falla (cuota, saturación o lentitud). La última es una versión estable y sin
 * «preview»: gemini-3.8-flash, la que recomienda la propia API. gemini-2.5-flash ya no sirve en este proyecto
 * (29/11: 404 «no longer available to new users»).
 */
export const RESERVA = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash']
/** La app espera 70 s: la cadena entera cabe en 50 s y quedan 20 s para subir la foto, difuminarla y guardarla. */
export const PLAZO_CADENA_MS = 50_000
/** Ningún modelo se espera más de 15 s (antes, 20 s): si tarda más, suele estar saturado y conviene pasar al siguiente. */
export const PLAZO_MODELO_MS = 15_000
/** Cada modelo de la cadena tiene al menos 8 s (un análisis bueno tarda 3–6 s); con menos, no se empieza. */
export const MINIMO_INTENTO_MS = 8_000

/** Modelos a probar, en orden y sin repetir: el preferido (ajuste «modelo_ia»), los principales y la reserva. */
export function cadenaModelos(preferido: string | null, principales: string[], reserva = RESERVA): string[] {
  return [...new Set([...(preferido ? [preferido] : []), ...principales, ...reserva])]
}

/**
 * Plazo del siguiente intento según lo ya gastado y cuántos modelos quedan detrás (a cada uno se le guardan
 * MINIMO_INTENTO_MS, para que el estable del final llegue a probarse). null si ya no da tiempo.
 */
export function plazoIntento(transcurridoMs: number, despues = 0): number | null {
  const queda = PLAZO_CADENA_MS - transcurridoMs
  if (queda < MINIMO_INTENTO_MS) return null
  return Math.max(MINIMO_INTENTO_MS, Math.min(PLAZO_MODELO_MS, queda - despues * MINIMO_INTENTO_MS))
}

// ---------- Avisos (acción «reportar») ----------

export const CATEGORIAS = [
  'acera_cortada', 'valla', 'zanja', 'escalon', 'bordillo_sin_rebaje', 'rampa_pronunciada', 'pavimento_irregular',
  'estrechamiento', 'obstaculo_en_itinerario', 'elemento_sobresaliente', 'senalizacion_insuficiente', 'maquinaria',
  'sin_paso_alternativo', 'otro',
] as const
export const NECESIDADES = ['silla_ruedas', 'sin_escaleras', 'paso_lento', 'paso_ancho', 'vision', 'audicion', 'lectura_facil', 'evitar_ruido'] as const
export const GRAVEDADES = ['bloquea', 'dificulta', 'aviso'] as const
type Gravedad = (typeof GRAVEDADES)[number]

const acotar = (x: unknown, min: number, max: number) => {
  const n = Number(x)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null
}

export interface Contexto {
  lon: number
  lat: number
  radioM: unknown
  /** Lleva un código de gestión válido: es el personal (inspección), no un aviso anónimo. */
  gestion: boolean
  /** Lo que pide el cliente; sin código siempre es «ciudadano». */
  origenPedido: unknown
  inspeccionId: string | null
  fotoPath: string | null
  /** Confianza de la IA por categoría, sacada del análisis guardado de esa inspección (no de lo que diga el cliente). */
  confianzaIa: Map<string, number> | null
}

export const origenDe = (c: Pick<Contexto, 'gestion' | 'origenPedido'>): 'ciudadano' | 'inspeccion' =>
  c.gestion && c.origenPedido === 'inspeccion' ? 'inspeccion' : 'ciudadano'

/** Fila de «obstaculos» para una barrera del aviso, o null si su categoría no es válida. Siempre queda «detectado». */
export function filaObstaculo(b: any, c: Contexto) {
  if (!CATEGORIAS.includes(b?.categoria)) return null
  const anchura = b.anchuraLibreCm == null ? null : acotar(b.anchuraLibreCm, 0, 2000)
  // «Medido con cinta» solo lo puede decir el personal; cualquier otra anchura es una estimación.
  const metodo = anchura == null ? 'desconocida' : c.gestion && b.metodoMedida === 'medida_manual' ? 'medida_manual' : 'estimacion_ia'
  // La confianza es de la IA: sin código se toma del análisis guardado; un aviso de una persona no lleva.
  const confianza = c.gestion ? (b.confianza == null ? null : acotar(b.confianza, 0, 1)) : (c.confianzaIa?.get(b.categoria) ?? null)
  return {
    categoria: b.categoria as string,
    descripcion: String(b.descripcion ?? '').slice(0, 600),
    posicion: `SRID=4326;POINT(${c.lon} ${c.lat})`,
    radio_m: acotar(c.radioM ?? b.radioM, 1, 80) ?? 6,
    gravedad: (GRAVEDADES.includes(b.gravedad) ? b.gravedad : 'aviso') as Gravedad,
    estado: 'detectado' as const,
    necesidades: (Array.isArray(b.necesidades) ? b.necesidades : []).filter((n: string) => NECESIDADES.includes(n as any)) as string[],
    confianza,
    origen: origenDe(c),
    foto_path: c.fotoPath,
    analisis: b.caja ? { caja: b.caja, evidencia: b.evidencia === 'inferido' ? 'inferido' : 'observado' } : null,
    anchura_libre_cm: anchura,
    metodo_medida: metodo,
    recomendacion: b.recomendacion ? String(b.recomendacion).slice(0, 600) : null,
    inspeccion_id: c.inspeccionId,
  }
}

/** Confianza máxima por categoría en un análisis guardado (inspecciones.resultado). */
export function confianzaPorCategoria(resultado: any): Map<string, number> {
  const m = new Map<string, number>()
  for (const b of Array.isArray(resultado?.barreras) ? resultado.barreras : []) {
    const c = acotar(b?.confianza, 0, 1)
    if (typeof b?.categoria === 'string' && c != null) m.set(b.categoria, Math.max(c, m.get(b.categoria) ?? 0))
  }
  return m
}

// ---------- Duplicados ----------

/** Un aviso de la misma categoría a 10 m o menos de otro activo es el mismo obstáculo (20 m si la barrera ocupa un tramo). */
export const RADIO_DUPLICADO_M = 10
/** Barreras que ocupan un tramo (zanja, valla, acera cortada, máquinas…): se avisan desde puntos distintos de la misma obra. */
const EXTENSAS = ['zanja', 'valla', 'acera_cortada', 'maquinaria', 'senalizacion_insuficiente', 'sin_paso_alternativo', 'estrechamiento']
export const radioDuplicado = (categoria: string) => (EXTENSAS.includes(categoria) ? 20 : RADIO_DUPLICADO_M)
export const MARCA_PRUEBA = '[PRUEBA AUTOMÁTICA]'
const RANGO: Record<string, number> = { aviso: 0, dificulta: 1, bloquea: 2 }

export interface Existente {
  id: string
  categoria: string
  gravedad: string
  necesidades: string[] | null
  estado: string
  descripcion: string | null
  lon: number
  lat: number
}

/** Distancia en metros entre dos puntos [lon, lat] (haversine; de sobra para 10 m). */
export function distanciaM(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180
  const dLat = (b[1] - a[1]) * rad
  const dLon = (b[0] - a[0]) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** ¿Las necesidades del existente incluyen a todas las del nuevo? Vacío significa «todo el mundo». */
const cubre = (existente: string[], nueva: string[]) => !existente.length || (nueva.length > 0 && nueva.every((n) => existente.includes(n)))

/**
 * Obstáculo activo (detectado o confirmado) que ya recoge este aviso, o null si hay que crear uno nuevo.
 * - Misma categoría y a RADIO_DUPLICADO_M o menos.
 * - Nunca se pierde información: el existente es igual o más grave y afecta al menos a las mismas personas;
 *   si el nuevo dice más (más grave, a más gente), se guarda aparte para que el personal lo vea.
 * - Los datos de prueba (MARCA_PRUEBA) solo se juntan con una copia idéntica de sí mismos: ni con avisos reales
 *   ni con otras pruebas, para que descartarlos al acabar no toque nada ajeno.
 */
export function duplicadoDe(
  nueva: { categoria: string; gravedad: string; necesidades: string[]; descripcion: string },
  posicion: [number, number],
  existentes: Existente[],
): Existente | null {
  const prueba = nueva.descripcion.includes(MARCA_PRUEBA)
  const candidatos = existentes
    .filter((e) => (e.estado === 'detectado' || e.estado === 'confirmado') && e.categoria === nueva.categoria)
    .filter((e) => (prueba ? e.descripcion === nueva.descripcion : !(e.descripcion ?? '').includes(MARCA_PRUEBA)))
    .filter((e) => RANGO[e.gravedad] >= RANGO[nueva.gravedad] && cubre(e.necesidades ?? [], nueva.necesidades))
    .map((e) => ({ e, d: distanciaM([e.lon, e.lat], posicion) }))
    .filter((x) => x.d <= radioDuplicado(nueva.categoria))
    .sort((a, b) => a.d - b.d)
  return candidatos[0]?.e ?? null
}

/** Caja de búsqueda (grados) que contiene el círculo de RADIO_DUPLICADO_M alrededor de un punto, con margen. */
export function cajaBusqueda(lon: number, lat: number, radioM = 40) {
  const dLat = radioM / 111_320
  const dLon = radioM / (111_320 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)))
  return { lonMin: lon - dLon, lonMax: lon + dLon, latMin: lat - dLat, latMax: lat + dLat }
}

// ---------- Evidencia de un análisis (foto e IA) en un aviso ----------

/** Punto [lon, lat] de un valor PostGIS en EWKB hexadecimal (como lo devuelve la API), o null. */
export function puntoDeEwkb(hex: unknown): [number, number] | null {
  if (typeof hex !== 'string' || !/^[0-9a-f]+$/i.test(hex) || hex.length < 42) return null
  const b = new Uint8Array(hex.match(/../g)!.map((x) => parseInt(x, 16)))
  const v = new DataView(b.buffer)
  const le = b[0] === 1
  const tipo = v.getUint32(1, le)
  if ((tipo & 0xff) !== 1) return null
  const o = tipo & 0x20000000 ? 9 : 5
  if (b.length < o + 16) return null
  const x = v.getFloat64(o, le)
  const y = v.getFloat64(o + 8, le)
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null
}

/**
 * ¿Sirve este análisis como evidencia de un aviso en (lon, lat)? Solo si es reciente (1 h) y se hizo cerca (≤150 m);
 * un análisis sin posición, solo si es muy reciente (15 min). Así nadie puede colgar la foto de otra inspección,
 * leída con su id público, en cualquier punto de la ciudad.
 */
export function evidenciaValida(insp: { creado: string; posicion: [number, number] | null }, lon: number, lat: number, ahora = Date.now()): boolean {
  const edad = ahora - new Date(insp.creado).getTime()
  if (!(edad >= 0)) return false
  if (insp.posicion) return edad < 3_600_000 && distanciaM(insp.posicion, [lon, lat]) <= 150
  return edad < 900_000
}
