/** Teléfono que se marca con un toque (IT-14, C-26). En papel se imprime como texto. */
export function Telefono({ numero }: { numero: string }) {
  const href = enlaceTel(numero)
  return href ? <a href={href}>{numero}</a> : <>{numero}</>
}

/** «900 000 000 (ficticio)» → tel:900000000; sin cifras, cadena vacía. */
export function enlaceTel(numero: string): string {
  const cifras = numero.replace(/\(.*?\)/g, '').replace(/[^\d+]/g, '')
  return cifras ? `tel:${cifras}` : ''
}
