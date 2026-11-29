// IT-21 (C3-01, DF-133): transcripción braille de la placa (borrador para revisar con la ONCE).
import { describe, it } from 'node:test'
import { expect } from 'expect'
import { aBraille, textoDePlaca } from '../src/dominio/braille'

describe('IT-21 (C3-01): braille', () => {
  it('letras, mayúsculas y vocales acentuadas de la signografía española', () => {
    expect(aBraille('Óscar').braille).toBe('⠨⠬⠎⠉⠁⠗')
    expect(aBraille('año pingüino').braille).toBe('⠁⠻⠕ ⠏⠊⠝⠛⠳⠊⠝⠕')
    expect(aBraille('acera B').braille).toBe('⠁⠉⠑⠗⠁ ⠨⠃')
    expect(aBraille('ONCE').braille).toBe('⠨⠨⠕⠝⠉⠑')
  })

  it('números con su signo, y puntuación', () => {
    expect(aBraille('Portal 24.').braille).toBe('⠨⠏⠕⠗⠞⠁⠇ ⠼⠃⠙⠄')
    expect(aBraille('C-0004').braille).toBe('⠨⠉⠤⠼⠚⠚⠚⠙')
    expect(aBraille('1,5').braille).toBe('⠼⠁⠂⠑')
  })

  it('avisa de lo que no sabe transcribir', () => {
    expect(aBraille('Paso → recto').sinTranscribir).toEqual(['→'])
  })

  it('la placa lleva punto, destino y teléfono, sin la nota de ficticio', () => {
    expect(textoDePlaca('Esquina con Óscar Esplá', 'Edificio de la Seguridad Social', '900 000 000 (ficticio)')).toBe(
      'Obras. Esquina con Óscar Esplá. Hacia Edificio de la Seguridad Social. Teléfono 900000000.',
    )
  })
})
