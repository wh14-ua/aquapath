// Fuentes externas reales. Cortes de agua programados: servicio público ArcGIS de Aguas de Alicante.
// No es una integración oficial ni una API documentada: se lee lo que publica su visor de cortes.
import { config } from './config'
import type { LonLat } from './tipos'

const CORTES = 'https://serviciosexternos.aguasdealicante.es/arcgis/rest/services/publico/CortesProgramadosWeb/MapServer/2/query'

export interface CorteAgua {
  id: number
  direccion: string
  inicio: string
  fin: string
  estado: string
  punto: LonLat
}

/** «30/11/2026 9:00» → «30/11 9:00». */
const corto = (s: string) => s.replace(/^(\d{1,2}\/\d{1,2})\/\d{4}/, '$1')

export async function cortesDeAgua(senal?: AbortSignal): Promise<CorteAgua[]> {
  const url = `${CORTES}?where=${encodeURIComponent("MUNICIPIO='Alicante'")}&outFields=*&outSR=4326&f=json`
  let d: any
  try {
    const r = await fetch(url, { signal: senal ? AbortSignal.any([senal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`Cortes de agua no disponibles (${r.status})`)
    d = JSON.parse(await r.text())
  } catch (e) {
    if (senal?.aborted) throw e
    // El servicio de Aguas a veces no deja leerlo desde el navegador (CORS): se pide a través del servidor de AquaPath.
    const r = await fetch(`${config.supabaseUrl}/functions/v1/fuentes`, { headers: { apikey: config.supabaseClave, Authorization: `Bearer ${config.supabaseClave}` }, signal: senal })
    if (!r.ok) throw new Error(`Cortes de agua no disponibles (${r.status})`)
    d = await r.json()
  }
  return (d.features ?? [])
    .filter((f: any) => f.geometry && Number.isFinite(f.geometry.x))
    .map((f: any) => ({
      id: f.attributes.OBJECTID,
      direccion: String(f.attributes.DIRECCION ?? '').replace(/\s*\((Alacant|Alicante)\)\s*$/, ''),
      inicio: corto(String(f.attributes.INICIO_PREVISTO ?? '')),
      fin: corto(String(f.attributes.FINALIZACION_PREVISTA ?? '')),
      estado: String(f.attributes.ESTADO ?? ''),
      punto: [f.geometry.x, f.geometry.y] as LonLat,
    }))
}

export const textoCorte = (c: CorteAgua) => `Corte de agua ${c.estado.toLowerCase()} · ${c.inicio}–${c.fin.split(' ').pop()} · puede haber obra en la acera`
