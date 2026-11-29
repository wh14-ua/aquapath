// Errores de una operación de la obra, con el código HTTP que les corresponde.
// No depende de Node: el núcleo también corre en el navegador (modo autónomo).

export class ErrorDeOperacion extends Error {
  constructor(public codigo: number, mensaje: string) {
    super(mensaje)
  }
}
