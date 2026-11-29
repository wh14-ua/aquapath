// Direcciones de la web. En modo autónomo (un solo HTML abierto con doble clic) no hay rutas de servidor:
// se usa la almohadilla, «AquaPath.html#/c/C-0001» (DF-40).

let autonomo: boolean = (import.meta as { env?: Record<string, string> }).env?.VITE_AUTONOMO === '1'

/** ¿Se ha construido la web para funcionar sin servidor? Se decide al construir, nunca al perder la red (DF-38). */
export const esAutonomo = () => autonomo

/** Solo para las pruebas. */
export function fijarModoAutonomo(valor: boolean) {
  autonomo = valor
}

/** Ruta actual, sin parámetros: «/c/C-0001». */
export function rutaActual(): string {
  if (!autonomo) return location.pathname
  return location.hash.replace(/^#/, '').split('?')[0] || '/'
}

/** Parámetros de la dirección (destino, anchura…), también detrás de la almohadilla. */
export function parametros(): URLSearchParams {
  if (!autonomo) return new URLSearchParams(location.search)
  const [, consulta = ''] = location.hash.split('?')
  return new URLSearchParams(consulta)
}

/** Lo que va en un href para llegar a una ruta. */
export const enlace = (ruta: string) => (autonomo ? `#${ruta}` : ruta)
