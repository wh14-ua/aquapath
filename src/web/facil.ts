// Lectura fácil más allá de las instrucciones (IT-16, C2-21, DF-110). Frases cortas, sin cifras ni normas.
// Borrador: debe validarlo una persona experta en lectura fácil con personas usuarias.

/** Excepciones aceptadas en un paso, por regla. */
export const REGLA_FACIL: Record<string, string> = {
  'R-01': 'El paso es estrecho.',
  'R-02': 'Hay algo bajo por encima. Cuidado con la cabeza.',
  'R-03': 'Hay escalones.',
  'R-04': 'El suelo está inclinado hacia un lado.',
  'R-05': 'Hay una cuesta.',
  'R-19': 'El cruce tiene bordillo o el semáforo no suena.',
}

/** Motivo por el que un paso no sirve, en lectura fácil. Acepta «Nombre del paso: motivo». */
export function motivoFacil(motivo: string): string {
  const corte = motivo.lastIndexOf(': ')
  const [paso, texto] = corte > 0 ? [motivo.slice(0, corte + 2), motivo.slice(corte + 2)] : ['', motivo]
  const reglas: [RegExp, string][] = [
    [/^No sabemos si (el cruce|el semáforo)/, 'No sabemos cómo es el cruce.'],
    [/rebaje/, 'Hay bordillo al cruzar.'],
    [/^No tiene alumbrado/, 'No tiene luz de noche.'],
    [/semáforo/, 'El semáforo no suena.'],
    [/^Anchura/, 'Es más estrecho de lo que necesitas.'],
    [/^Altura libre/, 'Está más bajo de lo que necesitas.'],
    [/^Pendiente transversal/, 'El suelo está inclinado hacia un lado.'],
    [/^Pendiente/, 'Tiene demasiada cuesta.'],
    [/^Hay escalones/, 'Tiene escalones.'],
    [/^El firme/, 'El suelo no es bueno.'],
    [/^(Falta|No sabemos)/, 'No sabemos cómo es.'],
    [/está cortado/, 'Está cortado.'],
    [/(no está comprobado|todavía no está validado|hace demasiado)/, 'No está comprobado.'],
    [/sitio para dar la vuelta/, 'Al final no hay sitio para dar la vuelta.'],
  ]
  const facil = reglas.find(([patron]) => patron.test(texto))?.[1] ?? texto
  return paso + facil
}

export const ESTADO_EN_PALABRAS: Record<string, string> = {
  validado: 'validado',
  pendiente: 'pendiente de validar',
  sin_verificar: 'sin comprobar',
  caducado: 'revisión caducada',
  cerrado: 'cortado',
}
