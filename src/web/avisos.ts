import { CATEGORIAS, type Publicacion } from '../dominio/tipos'

type AvisoPendiente = Publicacion['avisosSinRevisar'][number]

/** Qué se ha avisado y dónde. Si afecta a un paso del recorrido, dice a cuál. */
export function describirAviso(pub: Publicacion, a: AvisoPendiente, tramosDelRecorrido: string[] = []): string {
  const lugar =
    pub.tramos.find((t) => t.id === a.tramo)?.nombre ?? pub.nodos.find((n) => n.id === a.nodo)?.nombre ?? a.nodo
  const paso = a.tramo ? tramosDelRecorrido.indexOf(a.tramo) + 1 : 0
  const gravedad = a.peligro ? ' (indica peligro)' : ''
  return `${CATEGORIAS[a.categoria]}${gravedad}: ${lugar}${paso ? `, paso ${paso} de tu recorrido` : ''}`
}
