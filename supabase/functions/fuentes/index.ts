// Función «fuentes» de AquaPath: los cortes de agua programados del servicio público ArcGIS de Aguas de Alicante,
// servidos desde aquí cuando el navegador no puede leerlos directamente (CORS intermitente). Sin datos personales.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const CORTES =
  'https://serviciosexternos.aguasdealicante.es/arcgis/rest/services/publico/CortesProgramadosWeb/MapServer/2/query?where=' +
  encodeURIComponent("MUNICIPIO='Alicante'") +
  '&outFields=*&outSR=4326&f=json'

/** Diez minutos de caché: el visor de Aguas cambia pocas veces al día y no hay que cargarle con cada visita. */
let cache: { hora: number; cuerpo: string } | null = null

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    if (!cache || Date.now() - cache.hora > 600_000) {
      const r = await fetch(CORTES, { signal: AbortSignal.timeout(10_000) })
      if (!r.ok) throw new Error(`Aguas de Alicante responde ${r.status}`)
      const cuerpo = await r.text()
      JSON.parse(cuerpo)
      cache = { hora: Date.now(), cuerpo }
    }
    return new Response(cache.cuerpo, { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
  } catch (e) {
    return new Response(JSON.stringify({ error: `Cortes de agua no disponibles: ${(e as Error).message}` }), { status: 502, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } })
  }
})
