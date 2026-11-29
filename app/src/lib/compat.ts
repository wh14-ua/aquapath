// Compatibilidad con iPhone de iOS 15 a 17.3 (WKWebView): funciones recientes de la web que la app usa.
// Se carga antes que nada; en navegadores actuales no cambia nada.

if (typeof AbortSignal.timeout !== 'function') {
  AbortSignal.timeout = (ms: number) => {
    const c = new AbortController()
    setTimeout(() => c.abort(new DOMException('Tiempo agotado', 'TimeoutError')), ms)
    return c.signal
  }
}

if (typeof AbortSignal.any !== 'function') {
  AbortSignal.any = (senales: AbortSignal[]) => {
    const c = new AbortController()
    for (const s of senales) {
      if (s.aborted) {
        c.abort(s.reason)
        break
      }
      s.addEventListener('abort', () => c.abort(s.reason), { once: true })
    }
    return c.signal
  }
}

if (typeof crypto.randomUUID !== 'function') {
  crypto.randomUUID = () => {
    const b = crypto.getRandomValues(new Uint8Array(16))
    b[6] = (b[6] & 0x0f) | 0x40
    b[8] = (b[8] & 0x3f) | 0x80
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` as `${string}-${string}-${string}-${string}-${string}`
  }
}

export {}
