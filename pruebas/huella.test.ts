// IT-19 (DF-127): SHA-256 propio y cadena de huellas del registro.
import { createHash } from 'node:crypto'
import { describe, it } from 'node:test'
import { expect } from 'expect'
import { huellaDe, sha256, verificarCadena, type Entrada } from '../src/nucleo/huella'

describe('IT-19: huellas', () => {
  it('coincide con SHA-256 de Node en vectores conocidos y textos con tildes', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    for (const texto of ['Óscar Esplá · pasarela', 'emoji 🚧 y ñ', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(1000)])
      expect(sha256(texto)).toBe(createHash('sha256').update(texto).digest('hex'))
  })

  it('una entrada cambiada rompe la cadena', () => {
    const lista: Entrada[] = []
    for (const que of ['uno', 'dos', 'tres']) {
      const e: Entrada = { cuando: `2026-11-29T10:0${lista.length}:00Z`, quien: 'gestión', que }
      e.huella = huellaDe(lista[0]?.huella ?? 'inicio', e)
      lista.unshift(e)
    }
    expect(verificarCadena(lista)).toEqual({ integra: true, entradas: 3 })
    lista[1] = { ...lista[1], que: 'dos, cambiado' }
    expect(verificarCadena(lista)).toMatchObject({ integra: false, rotaEn: '2026-11-29T10:01:00Z' })
  })
})
