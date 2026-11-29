// D-13: ante un escalón o un bordillo sin rebaje, a quien va en silla (o evita escaleras y bordillos) nunca se le dice «puedes pasar».
import { describe, expect, it } from 'vitest'
import { conNecesidades, PERFIL_INICIAL } from '../src/lib/perfil'
import type { AnalisisFoto, BarreraDetectada, Perfil } from '../src/lib/tipos'
import { veredicto } from '../src/lib/veredicto'

const perfil = (ns: Perfil['necesidades']): Perfil => conNecesidades({ ...PERFIL_INICIAL, configurado: true }, ns)
const barrera = (b: Partial<BarreraDetectada>): BarreraDetectada => ({
  categoria: 'bordillo_sin_rebaje',
  descripcion: '',
  caja: null,
  gravedad: 'dificulta',
  necesidades: ['silla_ruedas', 'sin_escaleras'],
  confianza: 0.85,
  evidencia: 'observado',
  anchuraLibreCm: null,
  metodoMedida: 'desconocida',
  recomendacion: '',
  ...b,
})
const analisis = (barreras: BarreraDetectada[], existe: boolean | null, comentario = ''): AnalisisFoto => ({
  modelo: 'x',
  escena: '',
  barreras,
  pasoLibre: { existe, comentario },
  desconocido: [],
  privacidad: [],
  duracionMs: 1,
})

describe('D-13 · escalones y bordillos sin rebaje', () => {
  it('bordillo sin rebaje que la IA llama «dificulta»: a quien va en silla, «No pases por aquí»', () => {
    // Salida real de gemini-3-flash-preview con evaluacion/ia/fotos/bordillo-sin-rebaje.jpg (sin la furgoneta).
    const v = veredicto(analisis([barrera({})], null), perfil(['silla_ruedas']))
    expect(v.clase).toBe('alerta')
    expect(v.titulo).toBe('No pases por aquí')
    expect(v.detalle).toMatch(/bordillo sin rebaje/)
  })
  it('un escalón corta el paso a quien evita escaleras aunque la IA no lo asigne a esa necesidad', () => {
    const v = veredicto(analisis([barrera({ categoria: 'escalon', necesidades: ['paso_lento'] })], null), perfil(['sin_escaleras']))
    expect(v.titulo).toBe('No pases por aquí')
  })
  it('con un paso alternativo visible es «duda», no «puedes pasar»', () => {
    const v = veredicto(analisis([barrera({})], true, 'Hay un vado a la derecha.'), perfil(['silla_ruedas']))
    expect(v.clase).toBe('duda')
    expect(v.titulo).toMatch(/paso alternativo/)
    expect(v.detalle).toMatch(/bordillo sin rebaje/)
  })
  it('si la IA solo lo deduce (no se ve), dice que no se puede saber', () => {
    const v = veredicto(analisis([barrera({ evidencia: 'inferido' })], null), perfil(['silla_ruedas']))
    expect(v.clase).toBe('duda')
    expect(v.titulo).toBe('No se puede saber si puedes pasar')
  })
  it('a quien no lo necesita, el bordillo no le corta el paso', () => {
    expect(veredicto(analisis([barrera({})], true), perfil(['vision'])).clase).toBe('bien')
  })
  it('si la IA no ve el bordillo (moto que «dificulta»), no dice «puedes pasar» y recuerda mirar el bordillo', () => {
    // Salida real de gemini-3.1-flash-lite con la misma foto: solo la moto, paso libre «sí».
    const moto = barrera({ categoria: 'obstaculo_en_itinerario', necesidades: ['silla_ruedas', 'paso_ancho'], confianza: 0.95 })
    const v = veredicto(analisis([moto], true, 'El paso de peatones es transitable.'), perfil(['silla_ruedas']))
    expect(v.clase).toBe('duda')
    expect(v.titulo).not.toMatch(/puedes pasar/i)
    expect(v.detalle).toMatch(/bordillo sin rebaje: la IA puede no verlo/)
  })
  it('«No vemos barreras» siempre advierte de que la IA puede equivocarse', () => {
    expect(veredicto(analisis([], true), perfil(['silla_ruedas'])).detalle).toMatch(/igualmente si hay escalón o bordillo/)
    expect(veredicto(analisis([], true), perfil(['audicion'])).detalle).toMatch(/la IA puede equivocarse/)
  })
  it('si la propia IA dice que no ve si hay rebaje, a quien va en silla le dice que no se puede saber', () => {
    // Salida real de gemini-3.8-flash con bordillo-sin-rebaje.jpg (29/11, 19:57).
    const moto = barrera({ categoria: 'obstaculo_en_itinerario', necesidades: ['silla_ruedas', 'paso_ancho', 'vision'] })
    const a = { ...analisis([moto], true, 'El vado peatonal está enrasado con la calzada.'), desconocido: ['No se aprecia con total claridad si la acera contraria cuenta con rebaje completamente a cota cero en todo el ancho del paso.'] }
    const v = veredicto(a, perfil(['silla_ruedas']))
    expect(v.clase).toBe('duda')
    expect(v.titulo).toBe('No se puede saber si puedes pasar')
    expect(v.detalle).toMatch(/acera contraria cuenta con rebaje.*Además, para ti puede ser difícil: obstáculo en el paso/)
    // A quien no necesita rebajes, esa duda no le cambia el veredicto.
    expect(veredicto(a, perfil(['vision'])).titulo).toBe('Puede ser difícil: ve con cuidado')
  })
  it('lo que queda fuera de la foto no cuenta (si no, nunca diría «no vemos barreras» a quien va en silla)', () => {
    // Salida real de gemini-3-flash-preview con normal-rambla-alicante.jpg (calle normal, apta para silla).
    const a = { ...analisis([], true, 'La acera derecha es ancha.'), desconocido: ['Pendiente longitudinal de la acera', 'Existencia de rebajes en los pasos de peatones próximos fuera de plano'] }
    expect(veredicto(a, perfil(['silla_ruedas'])).clase).toBe('bien')
  })
  it('lo que bloquea según la IA sigue bloqueando aunque sea deducido', () => {
    const v = veredicto(analisis([barrera({ gravedad: 'bloquea', evidencia: 'inferido' })], null), perfil(['silla_ruedas']))
    expect(v.titulo).toBe('No pases por aquí')
  })
})
