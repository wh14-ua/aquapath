// Sonidos de orientación (Web Audio): un aviso al encontrar una baliza y pitidos de guía que suenan del lado
// en el que está (mejor con auriculares) y más seguidos cuanto más cerca. No necesitan conexión.
let ctx: AudioContext | null = null

/** Hay que llamarlo desde un toque de la persona (los navegadores no dejan sonar antes). */
export function prepararSonido() {
  try {
    const Clase = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Clase) return
    ctx ??= new Clase()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

export function pitido({ pan = 0, frecuencia = 880, duracionMs = 90, volumen = 0.22 }: { pan?: number; frecuencia?: number; duracionMs?: number; volumen?: number } = {}) {
  if (!ctx) return
  try {
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.value = frecuencia
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(volumen, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracionMs / 1000)
    o.connect(g)
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner()
      p.pan.value = Math.max(-1, Math.min(1, pan))
      g.connect(p)
      p.connect(ctx.destination)
    } else g.connect(ctx.destination)
    o.start(t)
    o.stop(t + duracionMs / 1000 + 0.03)
  } catch {
    // sin audio en este aparato
  }
}

/** Dos notas ascendentes: «he encontrado una baliza». */
export function sonidoEncontrada(pan = 0) {
  pitido({ pan, frecuencia: 660, duracionMs: 110 })
  setTimeout(() => pitido({ pan, frecuencia: 990, duracionMs: 160 }), 120)
}

/** Nota grave: «la he perdido». */
export const sonidoPerdida = () => pitido({ frecuencia: 330, duracionMs: 220, volumen: 0.18 })

/** Pitidos de guía: lado = dirección, ritmo = distancia, nota aguda = de frente. */
export class PitidosGuia {
  private temporizador: ReturnType<typeof setTimeout> | null = null
  private objetivo: { anguloH: number; distanciaM: number | null; visible: boolean } | null = null

  actualizar(objetivo: { anguloH: number; distanciaM: number | null; visible: boolean } | null) {
    this.objetivo = objetivo
    if (objetivo && !this.temporizador) this.bucle()
    if (!objetivo) this.detener()
  }

  private bucle = () => {
    const o = this.objetivo
    if (!o) return
    if (o.visible) {
      const centrada = Math.abs(o.anguloH) <= 6
      pitido({ pan: o.anguloH / 20, frecuencia: centrada ? 1180 : 700, duracionMs: 70 })
    }
    const d = o.distanciaM ?? 6
    const intervalo = o.visible ? Math.max(150, Math.min(1200, d * 110)) : 900
    this.temporizador = setTimeout(this.bucle, intervalo)
  }

  detener() {
    if (this.temporizador) clearTimeout(this.temporizador)
    this.temporizador = null
    this.objetivo = null
  }
}
