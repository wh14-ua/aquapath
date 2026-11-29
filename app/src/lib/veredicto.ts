// Veredicto de «¿Puedo pasar por aquí?» para una persona concreta: solo cuenta lo que le afecta a ella.
import { NOMBRE_CATEGORIA } from './obstaculos'
import type { AnalisisFoto, BarreraDetectada, Perfil } from './tipos'

export interface Veredicto {
  clase: 'alerta' | 'duda' | 'bien'
  titulo: string
  detalle: string
}

export function veredicto(analisis: AnalisisFoto, perfil: Perfil): Veredicto {
  const afecta = (b: BarreraDetectada) => !b.necesidades.length || b.necesidades.some((n) => perfil.necesidades.includes(n))
  const mias = analisis.barreras.filter(afecta)
  const bloquea = mias.filter((b) => b.gravedad === 'bloquea')
  const dificulta = mias.filter((b) => b.gravedad === 'dificulta')
  const nombres = (bs: BarreraDetectada[]) => [...new Set(bs.map((b) => NOMBRE_CATEGORIA[b.categoria].toLowerCase()))].join(', ')
  const paso = analisis.pasoLibre
  // La IA ve barreras que cortan el paso original, pero también un paso alternativo: no se dice «no pases».
  if (bloquea.length && paso.existe === true)
    return { clase: 'duda', titulo: 'Hay un paso alternativo: síguelo con cuidado', detalle: `${paso.comentario} Para ti hay barreras cerca: ${nombres(bloquea)}.`.trim() }
  if (bloquea.length) return { clase: 'alerta', titulo: 'No pases por aquí', detalle: `Para ti hay algo que impide el paso: ${nombres(bloquea)}.` }
  if (paso.existe === false) return { clase: 'alerta', titulo: 'No parece haber paso', detalle: paso.comentario }
  if (dificulta.length) return { clase: 'duda', titulo: 'Puedes pasar, con cuidado', detalle: `Para ti puede ser difícil: ${nombres(dificulta)}.` }
  if (paso.existe === null) return { clase: 'duda', titulo: 'No se puede saber con esta foto', detalle: paso.comentario || 'Haz otra foto más de cerca o pide ayuda.' }
  return { clase: 'bien', titulo: 'No vemos barreras para ti', detalle: 'Mira igualmente antes de pasar: la IA puede equivocarse.' }
}
