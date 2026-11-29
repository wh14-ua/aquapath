// Búsqueda de destinos reales con Photon (OpenStreetMap), limitada a Alicante y ordenada por cercanía.
import { config } from './config'
import type { LonLat, Lugar } from './tipos'

const TIPOS: Record<string, string> = {
  pharmacy: 'Farmacia',
  hospital: 'Hospital',
  clinic: 'Centro de salud',
  doctors: 'Consulta médica',
  school: 'Colegio',
  townhall: 'Ayuntamiento',
  bus_station: 'Estación de autobuses',
  station: 'Estación',
  supermarket: 'Supermercado',
  marketplace: 'Mercado',
  library: 'Biblioteca',
  post_office: 'Correos',
  bank: 'Banco',
  park: 'Parque',
}

export function describir(p: Record<string, any>): string {
  const tipo = TIPOS[p.osm_value] ?? ''
  const calle = [p.street, p.housenumber].filter(Boolean).join(' ')
  const zona = p.district || p.locality || p.city || ''
  return [tipo, calle, zona].filter(Boolean).join(' · ')
}

// En Alicante muchos nombres de OpenStreetMap están en valenciano («Mercat Central», «Plaça dels Estels»):
// se busca también la versión valenciana de lo que se escribe en castellano.
const AL_VALENCIANO: [RegExp, string][] = [
  [/\bmercado\b/gi, 'mercat'],
  [/\bplaza\b/gi, 'plaça'],
  [/\bcalle\b/gi, 'carrer'],
  [/\bavenida\b/gi, 'avinguda'],
  [/\bpaseo\b/gi, 'passeig'],
  [/\biglesia\b/gi, 'església'],
  [/\bayuntamiento\b/gi, 'ajuntament'],
  [/\bestaci[oó]n\b/gi, 'estació'],
  [/\bplaya\b/gi, 'platja'],
  [/\bcastillo\b/gi, 'castell'],
  [/\bparque\b/gi, 'parc'],
  [/\bcolegio\b/gi, 'col·legi'],
  [/\bcentro de salud\b/gi, 'centre de salut'],
  [/\bde los\b/gi, 'dels'],
  [/\bde las\b/gi, 'de les'],
  [/\bluceros\b/gi, 'estels'],
]

export function variantes(q: string): string[] {
  let v = q
  for (const [re, por] of AL_VALENCIANO) v = v.replace(re, por)
  return v.toLowerCase() === q.toLowerCase() ? [q] : [q, v]
}

async function consultar(q: string, lon: number, lat: number, senal?: AbortSignal) {
  const url = new URL('/api/', config.photon)
  url.searchParams.set('q', q)
  url.searchParams.set('lat', String(lat))
  url.searchParams.set('lon', String(lon))
  url.searchParams.set('limit', '8')
  url.searchParams.set('bbox', config.limites.join(','))
  const r = await fetch(url, { signal: senal })
  if (!r.ok) throw new Error(`Búsqueda no disponible (${r.status})`)
  return ((await r.json()).features ?? []) as any[]
}

export async function buscarLugares(texto: string, cerca?: LonLat, senal?: AbortSignal): Promise<Lugar[]> {
  const q = texto.trim()
  if (q.length < 2) return []
  const [lon, lat] = cerca ?? config.centro
  const listas = await Promise.all(variantes(q).map((v) => consultar(v, lon, lat, senal)))
  // Intercala: el mejor de cada variante primero.
  const features: any[] = []
  for (let i = 0; i < 8; i++) for (const l of listas) if (l[i]) features.push(l[i])
  const datos = { features }
  const vistos = new Set<string>()
  const lugares: Lugar[] = (datos.features ?? [])
    .map((f: any) => ({
      nombre: f.properties.name || [f.properties.street, f.properties.housenumber].filter(Boolean).join(' ') || 'Lugar sin nombre',
      detalle: describir(f.properties),
      posicion: f.geometry.coordinates as LonLat,
    }))
    .filter((l: Lugar) => {
      const clave = `${l.nombre}|${l.posicion.map((x) => x.toFixed(4)).join(',')}`
      if (vistos.has(clave)) return false
      vistos.add(clave)
      return true
    })
  return ordenar(lugares, variantes(q), cerca ?? null)
}

const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/**
 * Primero los que se llaman como lo buscado (en castellano o valenciano), del más cercano al más lejano:
 * «farmacia» da la de la esquina y «Mercado Central» da el mercado, no una academia «Central» más cerca.
 */
export function ordenar(lugares: Lugar[], buscados: string[], cerca: LonLat | null): Lugar[] {
  const palabras = buscados.map((b) => sinTildes(b).split(/\s+/).filter((w) => w.length > 2 && !['del', 'dels', 'las', 'los', 'les'].includes(w)))
  const coincide = (l: Lugar) => palabras.some((ws) => ws.length > 0 && ws.every((w) => sinTildes(l.nombre).includes(w)))
  const d = (l: Lugar) => (cerca ? Math.hypot((l.posicion[0] - cerca[0]) * Math.cos((cerca[1] * Math.PI) / 180), l.posicion[1] - cerca[1]) : 0)
  const buenos = lugares.filter(coincide).sort((a, b) => d(a) - d(b))
  return [...buenos, ...lugares.filter((l) => !coincide(l))]
}

/** Nombre de la calle en una posición (para «estás en…»). */
export async function calleEn(p: LonLat, senal?: AbortSignal): Promise<string | null> {
  const url = new URL('/reverse', config.photon)
  url.searchParams.set('lon', String(p[0]))
  url.searchParams.set('lat', String(p[1]))
  url.searchParams.set('limit', '1')
  const r = await fetch(url, { signal: senal }).catch(() => null)
  if (!r?.ok) return null
  const f = (await r.json()).features?.[0]?.properties
  if (!f) return null
  return [f.street ?? f.name, f.housenumber].filter(Boolean).join(' ') || null
}
