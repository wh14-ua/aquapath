// Datos de cada cara de panel para NaviLens, QR y NFC (idea de AquaPathAlex: enlace fijo y locución bilingüe).
// La locución identifica el punto y el sentido; nunca dice si el paso está libre (DF-22).
import type { Codigo, Publicacion } from './tipos'

export class DireccionNoValida extends Error {}

/** Enlace fijo de una cara: el mismo para el QR impreso, la etiqueta NFC y NaviLens (DF-21). */
export function enlaceDeCara(base: string, codigo: string): string {
  let url: URL
  try {
    url = new URL(base.trim())
  } catch {
    throw new DireccionNoValida('Escribe la dirección completa, empezando por http:// o https://.')
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new DireccionNoValida('La dirección debe ser http:// o https:// y no llevar usuario ni contraseña.')
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}/c/${encodeURIComponent(codigo)}`
}

export interface Locucion {
  es: string
  /** Borrador: pendiente de revisar por una persona hablante (DF-23). */
  va: string
}

export function locucion(pub: Publicacion, c: Codigo): Locucion {
  const nodo = pub.nodos.find((n) => n.id === c.nodo)
  const hacia = pub.nodos.find((n) => n.id === c.hacia)
  const es = (n: typeof nodo) => n?.nombre ?? '?'
  const va = (n: typeof nodo) => n?.nombreVa ?? n?.nombre ?? '?'
  const telefono = pub.obra.telefono
  return {
    es:
      `Obras en esta calle. Estás en ${es(nodo)}, en dirección a ${es(hacia)}. ` +
      `Abre AquaPath para consultar el estado del paso. Punto ${c.referencia}. Teléfono ${telefono}.`,
    va:
      `Obres en aquest carrer. Estàs a ${va(nodo)}, en direcció a ${va(hacia)}. ` +
      `Obri AquaPath per a consultar l’estat del pas. Punt ${c.referencia}. Telèfon ${telefono}.`,
  }
}

const celda = (v: string) => `"${v.replaceAll('"', '""')}"`

/** Ficha de todas las caras para preparar los códigos a mano o en el gestor de NaviLens. */
export function fichaCsv(pub: Publicacion, base: string): string {
  const nombre = (id: string) => pub.nodos.find((n) => n.id === id)?.nombre ?? id
  const filas = [
    ['cara', 'referencia', 'punto', 'hacia', 'enlace', 'locucion_es', 'locucion_va'],
    ...pub.codigos.map((c) => {
      const l = locucion(pub, c)
      return [c.codigo, c.referencia, nombre(c.nodo), nombre(c.hacia), enlaceDeCara(base, c.codigo), l.es, l.va]
    }),
  ]
  return filas.map((f) => f.map(celda).join(',')).join('\r\n') + '\r\n'
}
