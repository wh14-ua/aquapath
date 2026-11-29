// Detección de cambios entre inspecciones de una misma obra: qué barreras aparecen, desaparecen o siguen.
// Compara por tipo de barrera (no por posición exacta): es una ayuda para revisar, no una prueba.
import type { CategoriaBarrera } from './tipos'

export interface InspeccionResumen {
  creado: string
  barreras: CategoriaBarrera[]
}

export interface Visita {
  desde: string
  hasta: string
  fotos: number
  barreras: Map<CategoriaBarrera, number>
}

/** Agrupa las fotos en visitas: fotos separadas por menos de 3 horas son la misma visita. */
export function visitas(inspecciones: InspeccionResumen[], huecoH = 3): Visita[] {
  const ordenadas = [...inspecciones].sort((a, b) => Date.parse(a.creado) - Date.parse(b.creado))
  const out: Visita[] = []
  for (const i of ordenadas) {
    const ultima = out[out.length - 1]
    if (ultima && Date.parse(i.creado) - Date.parse(ultima.hasta) < huecoH * 3600_000) {
      ultima.hasta = i.creado
      ultima.fotos++
      for (const b of i.barreras) ultima.barreras.set(b, (ultima.barreras.get(b) ?? 0) + 1)
    } else {
      const m = new Map<CategoriaBarrera, number>()
      for (const b of i.barreras) m.set(b, (m.get(b) ?? 0) + 1)
      out.push({ desde: i.creado, hasta: i.creado, fotos: 1, barreras: m })
    }
  }
  return out
}

export interface Cambios {
  aparecen: CategoriaBarrera[]
  desaparecen: CategoriaBarrera[]
  siguen: CategoriaBarrera[]
}

export function comparar(anterior: Visita, actual: Visita): Cambios {
  const a = new Set(anterior.barreras.keys())
  const b = new Set(actual.barreras.keys())
  return {
    aparecen: [...b].filter((x) => !a.has(x)),
    desaparecen: [...a].filter((x) => !b.has(x)),
    siguen: [...b].filter((x) => a.has(x)),
  }
}
