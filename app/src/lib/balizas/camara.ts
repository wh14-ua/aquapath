// Modelo de cámara sin dependencias (no arrastra el WebAssembly al hilo principal).

/** Modelo de cámara estenopeica en píxeles de la imagen analizada. */
export interface Camara {
  fx: number
  fy: number
  cx: number
  cy: number
}

/** Cámara de móvil típica: unos 66° de campo en el lado largo de la imagen (sin calibrar: la distancia es aproximada). */
export function camaraTipica(ancho: number, alto: number, campoGrados = 66): Camara {
  const f = Math.max(ancho, alto) / 2 / Math.tan(((campoGrados / 2) * Math.PI) / 180)
  return { fx: f, fy: f, cx: ancho / 2, cy: alto / 2 }
}
