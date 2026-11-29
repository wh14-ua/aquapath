// Reglas puras de la función «control» (sin Deno ni red): se prueban con vitest desde app/pruebas/servidor.test.ts.

const PARECE_IP = /^[0-9a-f.:]{3,45}$/i

/** IP de quien llama, para los límites de uso. Misma regla que supabase/functions/ia/reglas.ts (ver allí por qué). */
export function ipDe(cabeceras: { get(nombre: string): string | null }): string {
  const cf = cabeceras.get('cf-connecting-ip')?.trim() ?? ''
  if (PARECE_IP.test(cf)) return cf
  const primera = (cabeceras.get('x-forwarded-for') ?? '').split(',')[0].trim()
  return PARECE_IP.test(primera) ? primera : 'desconocida'
}

export const ESTADOS_OBRA = ['activa', 'planificada', 'finalizada'] as const

/**
 * Finalizar o reabrir una obra (D-17). Finalizar guarda el estado que tenía para que reabrir lo devuelva
 * (una obra planificada vuelve a planificada); sin ese dato, reabre como activa. Devuelve un error si no procede.
 */
export function cambioDeObra(
  accion: 'finalizar_obra' | 'reabrir_obra',
  estadoActual: string,
  estadoAntesDeFinalizar?: unknown,
): { estado: string; historial: string; detalle: Record<string, unknown> } | { error: string } {
  if (accion === 'finalizar_obra') {
    if (estadoActual === 'finalizada') return { error: 'Esa obra ya está finalizada.' }
    return { estado: 'finalizada', historial: 'obra_finalizada', detalle: { estadoAnterior: estadoActual } }
  }
  if (estadoActual !== 'finalizada') return { error: 'Esa obra no está finalizada.' }
  const vuelve = estadoAntesDeFinalizar === 'planificada' ? 'planificada' : 'activa'
  return { estado: vuelve, historial: 'obra_reabierta', detalle: { estado: vuelve } }
}
