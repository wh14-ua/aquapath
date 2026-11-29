// D-2: mientras la IA analiza, los textos de espera dicen la verdad y, si tarda, ofrecen salidas.
import { describe, expect, it } from 'vitest'
import { faseEspera } from '../src/lib/datos'

describe('D-2 · espera de la IA', () => {
  it('al principio da un plazo realista (ya no promete 4–15 s)', () => {
    const f = faseEspera(0)
    expect(f.lenta).toBe(false)
    expect(f.texto).toMatch(/entre 5 y 20 segundos/)
  })
  it('a los 15 s dice que va lenta y ofrece salidas', () => {
    expect(faseEspera(14).lenta).toBe(false)
    expect(faseEspera(15)).toEqual({ texto: 'La IA va lenta; seguimos intentándolo.', lenta: true })
  })
  it('si sigue sin responder, propone avisar sin foto', () => {
    expect(faseEspera(45).texto).toMatch(/avisa sin foto/)
  })
  it('el texto solo cambia de fase en fase (el lector no lo repite cada segundo)', () => {
    const textos = new Set(Array.from({ length: 90 }, (_, s) => faseEspera(s).texto))
    expect(textos.size).toBe(3)
  })
})
