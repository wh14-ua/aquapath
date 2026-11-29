// Veredicto de «¿Puedo pasar por aquí?» para una persona concreta: solo cuenta lo que le afecta a ella.
import { NOMBRE_CATEGORIA } from './obstaculos'
import type { AnalisisFoto, BarreraDetectada, CategoriaBarrera, Necesidad, Perfil } from './tipos'

export interface Veredicto {
  clase: 'alerta' | 'duda' | 'bien'
  titulo: string
  detalle: string
}

/**
 * Barreras que cortan el paso a ciertas necesidades aunque la IA diga «dificulta» o no las asigne a esa necesidad:
 * en silla de ruedas, o evitando escaleras y bordillos, un escalón o un bordillo sin rebaje no se salvan con cuidado.
 */
export const CORTAN_EL_PASO: Partial<Record<CategoriaBarrera, Necesidad[]>> = {
  escalon: ['silla_ruedas', 'sin_escaleras'],
  bordillo_sin_rebaje: ['silla_ruedas', 'sin_escaleras'],
}

export function veredicto(analisis: AnalisisFoto, perfil: Perfil): Veredicto {
  const necesita = (n: Necesidad) => perfil.necesidades.includes(n)
  const corta = (b: BarreraDetectada) => CORTAN_EL_PASO[b.categoria]?.some(necesita) ?? false
  const afecta = (b: BarreraDetectada) => corta(b) || !b.necesidades.length || b.necesidades.some(necesita)
  const mias = analisis.barreras.filter(afecta)
  // Lo que se ve y corta el paso cuenta como «bloquea»; si la IA solo lo deduce, no se sabe y se dice.
  const bloquea = mias.filter((b) => b.gravedad === 'bloquea' || (corta(b) && b.evidencia === 'observado'))
  const sospecha = mias.filter((b) => corta(b) && !bloquea.includes(b))
  const dificulta = mias.filter((b) => b.gravedad === 'dificulta' && !bloquea.includes(b) && !sospecha.includes(b))
  const nombres = (bs: BarreraDetectada[]) => [...new Set(bs.map((b) => NOMBRE_CATEGORIA[b.categoria].toLowerCase()))].join(', ')
  const paso = analisis.pasoLibre
  // A quien no puede salvar un escalón se le recuerda qué mirar: la IA puede no verlo en la foto.
  const escalones = necesita('silla_ruedas') || necesita('sin_escaleras')
  const mira = (igualmente = '') =>
    escalones ? `Mira${igualmente} si hay escalón o bordillo sin rebaje: la IA puede no verlo.` : `Mira${igualmente} antes de pasar: la IA puede equivocarse.`
  // Si la propia IA dice que no ve si hay rebaje o escalón en lo que tiene delante (no fuera de la foto),
  // a quien no puede salvarlos no se le dice que pase.
  const fueraDeLaFoto = /fuera (de|del) (plano|encuadre|cuadro|campo|la foto|la imagen)/i
  const noSeVe = escalones ? analisis.desconocido.find((d) => /rebaje|bordillo|escal[oó]n|desnivel|vado/i.test(d) && !fueraDeLaFoto.test(d)) : undefined
  // La IA ve barreras que cortan el paso original, pero también un paso alternativo: no se dice «no pases».
  if (bloquea.length && paso.existe === true)
    return { clase: 'duda', titulo: 'Hay un paso alternativo: síguelo con cuidado', detalle: `${paso.comentario} Para ti hay barreras cerca: ${nombres(bloquea)}.`.trim() }
  if (bloquea.length) return { clase: 'alerta', titulo: 'No pases por aquí', detalle: `Para ti hay algo que impide el paso: ${nombres(bloquea)}.` }
  if (paso.existe === false) return { clase: 'alerta', titulo: 'No parece haber paso', detalle: paso.comentario }
  if (sospecha.length) return { clase: 'duda', titulo: 'No se puede saber si puedes pasar', detalle: `Puede haber ${nombres(sospecha)} y la foto no lo deja ver bien. Acércate, haz otra foto o pide ayuda.` }
  if (noSeVe)
    return { clase: 'duda', titulo: 'No se puede saber si puedes pasar', detalle: `${noSeVe.replace(/\.?$/, '.')}${dificulta.length ? ` Además, para ti puede ser difícil: ${nombres(dificulta)}.` : ''} Acércate, haz otra foto o pide ayuda.` }
  if (dificulta.length) return { clase: 'duda', titulo: 'Puede ser difícil: ve con cuidado', detalle: `Para ti puede ser difícil: ${nombres(dificulta)}. ${mira()}` }
  if (paso.existe === null) return { clase: 'duda', titulo: 'No se puede saber con esta foto', detalle: paso.comentario || 'Haz otra foto más de cerca o pide ayuda.' }
  return { clase: 'bien', titulo: 'No vemos barreras para ti', detalle: mira(' igualmente') }
}
