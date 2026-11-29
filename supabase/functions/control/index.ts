// Función «control» de AquaPath: acciones del personal (validar, rechazar, resolver, registrar obras, inspecciones).
// Cada petición lleva el código de gestión; solo se guarda su huella en la base de datos.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
import { cambioDeObra, ESTADOS_OBRA, ipDe as ipDeCabeceras } from './reglas.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const CATEGORIAS = ['acera_cortada', 'valla', 'zanja', 'escalon', 'bordillo_sin_rebaje', 'rampa_pronunciada', 'pavimento_irregular', 'estrechamiento', 'obstaculo_en_itinerario', 'elemento_sobresaliente', 'senalizacion_insuficiente', 'maquinaria', 'sin_paso_alternativo', 'otro']
const NECESIDADES = ['silla_ruedas', 'sin_escaleras', 'paso_lento', 'paso_ancho', 'vision', 'audicion', 'lectura_facil', 'evitar_ruido']
const GRAVEDADES = ['bloquea', 'dificulta', 'aviso']

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

class Fallo extends Error {
  constructor(public codigo: number, mensaje: string) {
    super(mensaje)
  }
}
const json = (d: unknown, c = 200) => new Response(JSON.stringify(d), { status: c, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } })
/** IP de quien llama (ver ia/reglas.ts): la misma en «ia» y aquí, para contar juntos los códigos fallidos. */
const ipDe = (req: Request) => ipDeCabeceras(req.headers)
const num = (x: unknown, min: number, max: number) => {
  const n = Number(x)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null
}
const texto = (x: unknown, n: number) => (x == null ? null : String(x).trim().slice(0, n))

/** Coordenada dentro de la provincia de Alicante (evita datos absurdos). */
function coord(p: unknown): [number, number] {
  if (!Array.isArray(p) || p.length !== 2) throw new Fallo(400, 'Coordenada no válida.')
  const [lon, lat] = p.map(Number)
  if (!(lon > -1.2 && lon < 0.3 && lat > 37.8 && lat < 38.95)) throw new Fallo(400, 'La coordenada está fuera de la zona de Alicante.')
  return [lon, lat]
}
const punto = (p: unknown) => {
  const [lon, lat] = coord(p)
  return `SRID=4326;POINT(${lon} ${lat})`
}
function poligono(anillo: unknown) {
  if (!Array.isArray(anillo) || anillo.length < 3 || anillo.length > 200) throw new Fallo(400, 'La zona necesita entre 3 y 200 puntos.')
  const pts = anillo.map(coord)
  const [a, z] = [pts[0], pts[pts.length - 1]]
  if (a[0] !== z[0] || a[1] !== z[1]) pts.push(a)
  if (pts.length < 4) throw new Fallo(400, 'La zona necesita al menos 3 puntos distintos.')
  return `SRID=4326;POLYGON((${pts.map(([x, y]) => `${x} ${y}`).join(',')}))`
}
function multilinea(lineas: unknown) {
  if (!Array.isArray(lineas) || !lineas.length) return null
  const partes = lineas.slice(0, 20).map((l) => {
    if (!Array.isArray(l) || l.length < 2) throw new Fallo(400, 'Cada itinerario necesita al menos 2 puntos.')
    return `(${l.slice(0, 200).map(coord).map(([x, y]) => `${x} ${y}`).join(',')})`
  })
  return `SRID=4326;MULTILINESTRING(${partes.join(',')})`
}

async function comprobarCodigo(req: Request, codigo: unknown) {
  const ip = ipDe(req)
  const { data: libre } = await db.rpc('anotar_uso', { quien: ip, que: 'control', maximo: 300, ventana: '15 minutes' })
  if (libre === false) throw new Fallo(429, 'Demasiadas acciones seguidas. Espera unos minutos.')
  const { data: fallos } = await db.rpc('contar_uso', { quien: ip, que: 'codigo_fallido', ventana: '15 minutes' })
  if (Number(fallos ?? 0) >= 8) throw new Fallo(429, 'Demasiados códigos incorrectos. Espera 15 minutos.')
  const { data: ok } = await db.rpc('comprobar_pin', { pin: String(codigo ?? '').trim().toUpperCase() })
  if (ok !== true) {
    await db.rpc('anotar_uso', { quien: ip, que: 'codigo_fallido', maximo: 1000, ventana: '15 minutes' })
    throw new Fallo(401, 'Código de gestión incorrecto.')
  }
}

async function anotar(accion: string, ids: { obstaculo_id?: string; obra_id?: string }, detalle: unknown, autor: string) {
  await db.from('historial').insert({ ...ids, accion, detalle, autor })
}

function cambiosObstaculo(c: any) {
  const f: Record<string, unknown> = {}
  if (c?.gravedad && GRAVEDADES.includes(c.gravedad)) f.gravedad = c.gravedad
  if (c?.categoria && CATEGORIAS.includes(c.categoria)) f.categoria = c.categoria
  if (Array.isArray(c?.necesidades)) f.necesidades = c.necesidades.filter((n: string) => NECESIDADES.includes(n))
  if (c?.radioM != null) f.radio_m = num(c.radioM, 1, 80)
  if (c?.descripcion != null) f.descripcion = texto(c.descripcion, 600)
  if (c?.recomendacion != null) f.recomendacion = texto(c.recomendacion, 600)
  if (c?.posicion) f.posicion = punto(c.posicion)
  if (c?.anchuraLibreCm != null) {
    f.anchura_libre_cm = num(c.anchuraLibreCm, 0, 2000)
    f.metodo_medida = 'medida_manual'
  }
  if (c?.obraId !== undefined) f.obra_id = c.obraId || null
  return f
}

async function actuar(req: Request, c: any) {
  await comprobarCodigo(req, c?.codigo)
  const autor = texto(c?.autor, 80) || 'personal de la obra'
  const id = typeof c?.id === 'string' ? c.id : ''
  switch (c?.accion) {
    case 'comprobar':
      return { ok: true }
    case 'confirmar':
    case 'rechazar':
    case 'resolver':
    case 'reabrir': {
      if (!id) throw new Fallo(400, 'Falta el obstáculo.')
      const estado = { confirmar: 'confirmado', rechazar: 'rechazado', resolver: 'resuelto', reabrir: 'detectado' }[c.accion as string]
      const fila: Record<string, unknown> = { ...cambiosObstaculo(c.cambios), estado }
      if (c.accion === 'confirmar') Object.assign(fila, { validado_por: autor, validado_en: new Date().toISOString() })
      if (c.accion === 'resolver') fila.resuelto_en = new Date().toISOString()
      const { data, error } = await db.from('obstaculos').update(fila).eq('id', id).select('id').maybeSingle()
      if (error) throw new Fallo(400, 'No se pudo guardar el cambio.')
      if (!data) throw new Fallo(404, 'Ese obstáculo no existe.')
      await anotar(estado!, { obstaculo_id: id }, { cambios: c.cambios ?? null, nota: texto(c.nota, 300) }, autor)
      return { ok: true }
    }
    case 'editar_obstaculo': {
      if (!id) throw new Fallo(400, 'Falta el obstáculo.')
      const { error } = await db.from('obstaculos').update(cambiosObstaculo(c.cambios)).eq('id', id)
      if (error) throw new Fallo(400, 'No se pudo guardar el cambio.')
      await anotar('editado', { obstaculo_id: id }, c.cambios ?? null, autor)
      return { ok: true }
    }
    case 'crear_obstaculo': {
      const o = c.obstaculo ?? {}
      if (!CATEGORIAS.includes(o.categoria)) throw new Fallo(400, 'Categoría no válida.')
      const { data, error } = await db
        .from('obstaculos')
        .insert({
          ...cambiosObstaculo(o),
          categoria: o.categoria,
          gravedad: GRAVEDADES.includes(o.gravedad) ? o.gravedad : 'bloquea',
          posicion: punto(o.posicion),
          estado: 'confirmado',
          origen: 'gestion',
          validado_por: autor,
          validado_en: new Date().toISOString(),
        })
        .select('id')
        .single()
      if (error) throw new Fallo(400, 'No se pudo crear el obstáculo.')
      await anotar('confirmado', { obstaculo_id: data.id }, { creadoPorGestion: true }, autor)
      return { id: data.id }
    }
    case 'crear_obra': {
      const o = c.obra ?? {}
      const nombre = texto(o.nombre, 140)
      if (!nombre || nombre.length < 3) throw new Fallo(400, 'La obra necesita un nombre.')
      const { data, error } = await db
        .from('obras')
        .insert({
          nombre,
          descripcion: texto(o.descripcion, 1000) ?? '',
          entidad: texto(o.entidad, 120) ?? 'Aguas de Alicante',
          estado: ESTADOS_OBRA.includes(o.estado) ? o.estado : 'activa',
          zona: poligono(o.zona),
          inicio: o.inicio || null,
          fin: o.fin || null,
          fuente: texto(o.fuente, 400) ?? 'registro en la obra',
        })
        .select('id')
        .single()
      if (error) throw new Fallo(400, `No se pudo crear la obra: ${error.message}`)
      await anotar('obra_creada', { obra_id: data.id }, { nombre }, autor)
      return { id: data.id }
    }
    case 'editar_obra': {
      if (!id) throw new Fallo(400, 'Falta la obra.')
      const o = c.cambios ?? {}
      const f: Record<string, unknown> = {}
      if (o.nombre) f.nombre = texto(o.nombre, 140)
      if (o.descripcion != null) f.descripcion = texto(o.descripcion, 1000)
      if (ESTADOS_OBRA.includes(o.estado)) f.estado = o.estado
      if (o.zona) f.zona = poligono(o.zona)
      if (o.fin !== undefined) f.fin = o.fin || null
      const { error } = await db.from('obras').update(f).eq('id', id)
      if (error) throw new Fallo(400, 'No se pudo guardar la obra.')
      await anotar('obra_editada', { obra_id: id }, o, autor)
      return { ok: true }
    }
    case 'finalizar_obra':
    case 'reabrir_obra': {
      // Finalizar saca la obra de las rutas de todo el mundo; el panel lo confirma antes y deja reabrirla (D-17).
      if (!id) throw new Fallo(400, 'Falta la obra.')
      const { data: obra } = await db.from('obras').select('id, estado').eq('id', id).maybeSingle()
      if (!obra) throw new Fallo(404, 'Esa obra no existe.')
      let antes: unknown = null
      if (c.accion === 'reabrir_obra') {
        const { data: ultima } = await db.from('historial').select('detalle').eq('obra_id', id).eq('accion', 'obra_finalizada').order('creado', { ascending: false }).limit(1).maybeSingle()
        antes = (ultima?.detalle as any)?.estadoAnterior
      }
      const cambio = cambioDeObra(c.accion, obra.estado, antes)
      if ('error' in cambio) throw new Fallo(409, cambio.error)
      const { error } = await db.from('obras').update({ estado: cambio.estado }).eq('id', id)
      if (error) throw new Fallo(400, 'No se pudo guardar la obra.')
      await anotar(cambio.historial, { obra_id: id }, { ...cambio.detalle, nota: texto(c.nota, 300) }, autor)
      return { ok: true, estado: cambio.estado }
    }
    case 'inspeccionar_obra': {
      if (!id) throw new Fallo(400, 'Falta la obra.')
      const { error } = await db.from('obras').update({ inspeccionada_en: new Date().toISOString(), pasos_verificados: multilinea(c.pasosVerificados) }).eq('id', id)
      if (error) throw new Fallo(400, 'No se pudo registrar la inspección.')
      await anotar('obra_inspeccionada', { obra_id: id }, { itinerarios: Array.isArray(c.pasosVerificados) ? c.pasosVerificados.length : 0 }, autor)
      return { ok: true }
    }
    default:
      throw new Fallo(400, 'Acción desconocida.')
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Usa POST.' }, 405)
  try {
    const c = await req.json().catch(() => {
      throw new Fallo(400, 'Mensaje no válido.')
    })
    return json(await actuar(req, c))
  } catch (e) {
    const codigo = e instanceof Fallo ? e.codigo : 500
    if (codigo === 500) console.error(e)
    return json({ error: codigo === 500 ? 'Error del servidor.' : (e as Error).message }, codigo)
  }
})
