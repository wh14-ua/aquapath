// Tipos del módulo WebAssembly generado por app/scripts/apriltag/compilar.sh.
export interface ModuloAprilTag {
  HEAPU8: Uint8Array
  HEAPF64: Float64Array
  _ap_iniciar(bitsCorregidos: number): number
  _ap_ajustes(diezmado: number, sigma: number, refinar: number, nitidez: number, minContraste: number, minPixeles: number): void
  _ap_memoria(bytes: number): number
  _ap_rgba_a_gris(ancho: number, alto: number): void
  _ap_detectar(ancho: number, alto: number, fx: number, fy: number, cx: number, cy: number): number
  _ap_resultados(): number
  _ap_campos(): number
}
declare function crearAprilTag(opciones?: Record<string, unknown>): Promise<ModuloAprilTag>
export default crearAprilTag
