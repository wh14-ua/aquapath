// Mapa real (MapLibre + OpenFreeMap/OpenStreetMap). Es un apoyo: todo lo que muestra está también en texto.
import * as maplibregl from 'maplibre-gl'
import type { GeoJSONSource, LngLatBoundsLike, Map as MapaML, MapMouseEvent } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// MapLibre 6 carga su worker desde un archivo aparte: Vite lo empaqueta y se le indica la dirección.
import urlTrabajador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { circle } from '@turf/turf'
import { useEffect, useRef, useState } from 'react'
import { config } from '../lib/config'
import type { Posicion } from '../lib/dispositivo'
import type { CorteAgua } from '../lib/fuentes'
import type { LonLat, Obra, Obstaculo, Ruta } from '../lib/tipos'

export interface PropsMapa {
  obras: Obra[]
  obstaculos: Obstaculo[]
  /** Cortes de agua programados (Aguas de Alicante): aviso de posible obra. */
  cortes?: CorteAgua[]
  rutas?: Ruta[]
  rutaElegida?: number
  posicion?: Posicion | null
  destino?: LonLat | null
  /** Puntos de una zona que se está dibujando (panel de gestión). */
  dibujo?: LonLat[]
  seguir?: boolean
  /** Parte de la pantalla tapada por la hoja inferior (0–1), para centrar por encima de ella en móvil. */
  margenInferior?: number
  seleccionado?: string | null
  /** Resumen en texto de lo que se ve, para lectores de pantalla. */
  resumen: string
  alTocar?: (p: LonLat) => void
  alElegirObstaculo?: (id: string) => void
  alElegirObra?: (id: string) => void
  /** Balizas con posición (panel de gestión): punto negro con borde amarillo; gris si está desactivada. */
  balizas?: { id: string; numero: number; activa: boolean; punto: LonLat; seleccionada?: boolean }[]
  alElegirBaliza?: (id: string, punto: LonLat) => void
  centrarEn?: { punto: LonLat; zoom?: number; clave: number } | null
}

maplibregl.setWorkerUrl(urlTrabajador)

/** En móvil la hoja tapa la parte de abajo: el centro del mapa se sube para que lo importante quede a la vista. */
const relleno = (margen = 0) => ({ top: 70, left: 0, right: 0, bottom: window.innerWidth < 900 ? Math.round(window.innerHeight * margen) : 0 })

const vacio = { type: 'FeatureCollection' as const, features: [] as GeoJSON.Feature[] }

/** Patrón de rayas de obra (amarillo y negro), como el balizamiento real. */
function rayas(): ImageData {
  const n = 16
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')!
  g.fillStyle = '#ffc20e'
  g.fillRect(0, 0, n, n)
  g.strokeStyle = '#1a1a1a'
  g.lineWidth = 4
  for (const d of [-n, 0, n]) {
    g.beginPath()
    g.moveTo(d, n)
    g.lineTo(d + n, 0)
    g.stroke()
  }
  return g.getImageData(0, 0, n, n)
}

function datosRuta(rutas: Ruta[], elegida: number) {
  const r = rutas[elegida]
  const tramos = r
    ? r.tramos.map((t) => ({
        type: 'Feature' as const,
        properties: { evidencia: t.evidencia },
        geometry: { type: 'LineString' as const, coordinates: r.geometria.slice(t.desde, t.hasta + 1) },
      }))
    : []
  const otras = rutas
    .filter((_, i) => i !== elegida)
    .map((x) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: x.geometria } }))
  return { tramos: { type: 'FeatureCollection' as const, features: tramos }, otras: { type: 'FeatureCollection' as const, features: otras } }
}

export function Mapa(p: PropsMapa) {
  const caja = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapaML | null>(null)
  const listo = useRef(false)
  const ultimaRuta = useRef<string>('')
  const props = useRef(p)
  props.current = p
  /** Si el móvil no puede dibujar el mapa (sin WebGL, proceso gráfico caído), se dice: lo demás funciona igual. */
  const [sinMapa, setSinMapa] = useState(false)

  useEffect(() => {
    if (!caja.current) return
    let m: MapaML
    try {
      m = new maplibregl.Map({
      container: caja.current,
      style: config.estiloMapa,
      center: config.centro,
      zoom: 16,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      locale: { 'Map.Title': 'Mapa', 'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar' },
    })
    } catch {
      setSinMapa(true)
      return
    }
    // Sin WebGL o con el proceso gráfico caído el mapa no llega a cargar: a los 15 s se avisa.
    const vigia = window.setTimeout(() => !listo.current && setSinMapa(true), 15000)
    let perdidas = 0
    let quitado = false
    const quitar = () => {
      if (quitado) return
      quitado = true
      window.clearTimeout(vigia)
      listo.current = false
      m.remove()
      mapa.current = null
    }
    const perdido = () => {
      perdidas++
      setSinMapa(true)
      // Una pérdida suelta se recupera (al volver de segundo plano). Si el proceso gráfico se cae una y otra vez, iOS
      // acaba cerrando la página entera y la deja en blanco: antes de eso se quita el mapa y la app sigue sin él.
      if (perdidas >= 2) quitar()
    }
    const recuperado = () => !quitado && setSinMapa(false)
    m.getCanvas().addEventListener('webglcontextlost', perdido)
    m.getCanvas().addEventListener('webglcontextrestored', recuperado)
    m.on('load', () => {
      window.clearTimeout(vigia)
      setSinMapa(false)
    })
    m.touchZoomRotate.disableRotation()
    mapa.current = m
    m.on('load', () => {
      m.addImage('rayas-obra', rayas())
      m.addSource('obras', { type: 'geojson', data: vacio })
      m.addSource('obstaculos', { type: 'geojson', data: vacio })
      m.addSource('ruta', { type: 'geojson', data: vacio })
      m.addSource('alternativas', { type: 'geojson', data: vacio })
      m.addSource('yo', { type: 'geojson', data: vacio })
      m.addSource('destino', { type: 'geojson', data: vacio })
      m.addSource('dibujo', { type: 'geojson', data: vacio })
      m.addSource('cortes', { type: 'geojson', data: vacio })
      m.addSource('balizas', { type: 'geojson', data: vacio })
      m.addLayer({ id: 'obras-relleno', type: 'fill', source: 'obras', paint: { 'fill-pattern': 'rayas-obra', 'fill-opacity': 0.9 } })
      m.addLayer({ id: 'obras-borde', type: 'line', source: 'obras', paint: { 'line-color': '#1a1a1a', 'line-width': 2 } })
      m.addLayer({ id: 'alternativas', type: 'line', source: 'alternativas', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#7b8a99', 'line-width': 5, 'line-opacity': 0.7 } })
      m.addLayer({ id: 'ruta-borde', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 11 } })
      // Evidencia en la propia línea: continua = comprobada en persona · discontinua = solo cartografía · punteada = avisos sin confirmar.
      m.addLayer({ id: 'ruta-inspeccionada', type: 'line', source: 'ruta', filter: ['==', ['get', 'evidencia'], 'inspeccionada'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0e7c4a', 'line-width': 7 } })
      m.addLayer({ id: 'ruta-cartografia', type: 'line', source: 'ruta', filter: ['==', ['get', 'evidencia'], 'cartografia'], layout: { 'line-join': 'round' }, paint: { 'line-color': '#0a4d8c', 'line-width': 7, 'line-dasharray': [2, 0.8] } })
      m.addLayer({ id: 'ruta-incierta', type: 'line', source: 'ruta', filter: ['==', ['get', 'evidencia'], 'incierta'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#8a5300', 'line-width': 7, 'line-dasharray': [0.2, 1.6] } })
      m.addLayer({ id: 'obstaculos-zona', type: 'fill', source: 'obstaculos', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['match', ['get', 'estado'], 'confirmado', '#b3261e', '#8a5300'], 'fill-opacity': 0.18 } })
      m.addLayer({
        id: 'obstaculos-punto',
        type: 'circle',
        source: 'obstaculos',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 6, 18, 13],
          'circle-color': ['case', ['==', ['get', 'estado'], 'confirmado'], ['match', ['get', 'gravedad'], 'bloquea', '#b3261e', 'dificulta', '#c96a00', '#486581'], '#ffc20e'],
          'circle-stroke-color': ['case', ['get', 'seleccionado'], '#0a4d8c', '#1a1a1a'],
          'circle-stroke-width': ['case', ['get', 'seleccionado'], 5, 2.5],
        },
      })
      m.addLayer({ id: 'cortes', type: 'circle', source: 'cortes', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 5, 18, 10], 'circle-color': '#1f7ae0', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 } })
      m.addLayer({
        id: 'balizas',
        type: 'circle',
        source: 'balizas',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 5, 18, 10],
          'circle-color': ['case', ['get', 'activa'], '#000000', '#7b8a99'],
          'circle-stroke-color': ['case', ['get', 'seleccionada'], '#0a4d8c', '#ffc20e'],
          'circle-stroke-width': ['case', ['get', 'seleccionada'], 5, 3],
        },
      })
      m.addLayer({ id: 'destino', type: 'circle', source: 'destino', paint: { 'circle-radius': 11, 'circle-color': '#102a43', 'circle-stroke-color': '#fff', 'circle-stroke-width': 4 } })
      m.addLayer({ id: 'yo-precision', type: 'fill', source: 'yo', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#0a4d8c', 'fill-opacity': 0.12 } })
      m.addLayer({ id: 'yo', type: 'circle', source: 'yo', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 9, 'circle-color': '#0a4d8c', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3.5 } })
      m.addLayer({ id: 'dibujo-linea', type: 'line', source: 'dibujo', paint: { 'line-color': '#1a1a1a', 'line-width': 3, 'line-dasharray': [1, 1] } })
      m.addLayer({ id: 'dibujo-puntos', type: 'circle', source: 'dibujo', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 7, 'circle-color': '#ffc20e', 'circle-stroke-color': '#1a1a1a', 'circle-stroke-width': 2 } })
      listo.current = true
      pintar()
    })
    m.on('click', (e: MapMouseEvent) => {
      const [bz] = props.current.alElegirBaliza ? m.queryRenderedFeatures(e.point, { layers: ['balizas'] }) : []
      if (bz?.properties?.id) return props.current.alElegirBaliza?.(String(bz.properties.id), [e.lngLat.lng, e.lngLat.lat])
      const [o] = m.queryRenderedFeatures(e.point, { layers: ['obstaculos-punto'] })
      if (o?.properties?.id && props.current.alElegirObstaculo) return props.current.alElegirObstaculo(String(o.properties.id))
      const [b] = m.queryRenderedFeatures(e.point, { layers: ['obras-relleno'] })
      if (b?.properties?.id && props.current.alElegirObra && !props.current.dibujo) return props.current.alElegirObra(String(b.properties.id))
      props.current.alTocar?.([e.lngLat.lng, e.lngLat.lat])
    })
    for (const capa of ['obstaculos-punto', 'obras-relleno', 'balizas']) {
      m.on('mouseenter', capa, () => (m.getCanvas().style.cursor = 'pointer'))
      m.on('mouseleave', capa, () => (m.getCanvas().style.cursor = ''))
    }
    return () => {
      m.getCanvas().removeEventListener('webglcontextlost', perdido)
      m.getCanvas().removeEventListener('webglcontextrestored', recuperado)
      quitar()
    }
  }, [])

  function pintar() {
    const m = mapa.current
    if (!m || !listo.current) return
    const q = props.current
    const fuente = (id: string) => m.getSource(id) as GeoJSONSource | undefined
    fuente('obras')?.setData({
      type: 'FeatureCollection',
      features: q.obras.filter((o) => o.zona.length > 3).map((o) => ({ type: 'Feature', properties: { id: o.id, nombre: o.nombre }, geometry: { type: 'Polygon', coordinates: [o.zona] } })),
    })
    fuente('obstaculos')?.setData({
      type: 'FeatureCollection',
      features: q.obstaculos.flatMap((o) => [
        { type: 'Feature' as const, properties: { id: o.id, estado: o.estado, gravedad: o.gravedad, seleccionado: o.id === q.seleccionado }, geometry: { type: 'Point' as const, coordinates: o.posicion } },
        { ...circle(o.posicion, o.radioM / 1000, { steps: 24, units: 'kilometers' }), properties: { id: o.id, estado: o.estado } },
      ]),
    })
    fuente('balizas')?.setData({
      type: 'FeatureCollection',
      features: (q.balizas ?? []).map((b) => ({ type: 'Feature', properties: { id: b.id, numero: b.numero, activa: b.activa, seleccionada: Boolean(b.seleccionada) }, geometry: { type: 'Point', coordinates: b.punto } })),
    })
    fuente('cortes')?.setData({ type: 'FeatureCollection', features: (q.cortes ?? []).map((c) => ({ type: 'Feature', properties: { id: c.id }, geometry: { type: 'Point', coordinates: c.punto } })) })
    const { tramos, otras } = datosRuta(q.rutas ?? [], q.rutaElegida ?? 0)
    fuente('ruta')?.setData(tramos)
    fuente('alternativas')?.setData(otras)
    fuente('destino')?.setData(q.destino ? { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: q.destino } } : vacio)
    const yo = q.posicion
    fuente('yo')?.setData(
      yo
        ? {
            type: 'FeatureCollection',
            features: [
              circle(yo.punto, Math.min(yo.precisionM, 200) / 1000, { steps: 32, units: 'kilometers' }),
              { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: yo.punto } },
            ],
          }
        : vacio,
    )
    const d = q.dibujo ?? []
    fuente('dibujo')?.setData({
      type: 'FeatureCollection',
      features: [
        ...d.map((pt) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: pt } })),
        ...(d.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: d.length > 2 ? [...d, d[0]] : d } }] : []),
      ],
    })
    // Encuadra la ruta nueva una sola vez.
    const r = q.rutas?.[q.rutaElegida ?? 0]
    const clave = r ? `${r.id}:${r.distanciaM}:${r.geometria.length}` : ''
    if (r && clave !== ultimaRuta.current && !q.seguir) {
      ultimaRuta.current = clave
      const lon = r.geometria.map((x) => x[0])
      const lat = r.geometria.map((x) => x[1])
      const ancho = window.innerWidth >= 900
      // absolutePadding: este margen sustituye al del mapa. Sin él, MapLibre lo suma al que dejan centrar y seguir
      // (relleno), en móvil no cabe (p. ej. 70 + 253 + 100 + 422 > 844 px) y el encuadre no se hace: la ruta no se veía.
      m.fitBounds([[Math.min(...lon), Math.min(...lat)], [Math.max(...lon), Math.max(...lat)]] as LngLatBoundsLike, {
        padding: ancho ? { top: 110, bottom: 60, left: 470, right: 60 } : { top: 100, bottom: Math.round(window.innerHeight * 0.5), left: 40, right: 40 },
        absolutePadding: true,
        maxZoom: 18,
        duration: document.documentElement.dataset.movimiento === 'reducido' ? 0 : 700,
      })
    }
    if (!r) ultimaRuta.current = ''
  }

  useEffect(pintar, [p.cortes, p.obras, p.obstaculos, p.rutas, p.rutaElegida, p.posicion, p.destino, p.dibujo, p.seleccionado, p.seguir, p.balizas])

  // Seguir a la persona durante la navegación.
  useEffect(() => {
    if (!p.seguir || !p.posicion || !mapa.current) return
    mapa.current.easeTo({ center: p.posicion.punto, zoom: Math.max(mapa.current.getZoom(), 17.5), padding: relleno(p.margenInferior), duration: document.documentElement.dataset.movimiento === 'reducido' ? 0 : 500 })
  }, [p.seguir, p.posicion])

  useEffect(() => {
    if (!p.centrarEn || !mapa.current) return
    mapa.current.easeTo({ center: p.centrarEn.punto, zoom: p.centrarEn.zoom ?? 17, padding: relleno(p.margenInferior), duration: document.documentElement.dataset.movimiento === 'reducido' ? 0 : 600 })
  }, [p.centrarEn?.clave])

  return (
    <div className="mapa" role="region" aria-label="Mapa">
      <div ref={caja} style={{ position: 'absolute', inset: 0 }} />
      {sinMapa && !p.seguir && (
        <p className="mapa-aviso" role="status">
          Este móvil no puede dibujar el mapa ahora mismo. La búsqueda, las rutas con sus indicaciones paso a paso, la voz y los avisos funcionan igual.
        </p>
      )}
      <p className="solo-lector" aria-live="polite">
        {p.resumen}
      </p>
    </div>
  )
}
