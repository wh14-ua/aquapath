// Contraste alto para todas las páginas (IT-15, C2-02, DF-94). Se guarda aparte de «Lo que necesito»;
// sin elección guardada, sigue la preferencia del sistema (prefers-contrast: more).
import { useEffect, useState } from 'react'
import { memoria } from './api'

const CLAVE = 'aquapath.contraste'

/** true o false si la persona eligió; null si no. Lee también la preferencia antigua de «Lo que necesito». */
export function contrasteElegido(): boolean | null {
  try {
    const v = localStorage.getItem(CLAVE)
    if (v === 'si') return true
    if (v === 'no') return false
  } catch {
    // sin almacenamiento
  }
  const antigua = memoria.leer<{ contraste?: boolean } | null>('aquapath.preferencias', null)?.contraste
  return typeof antigua === 'boolean' ? antigua : null
}

export const contrasteDelSistema = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-contrast: more)').matches

export function useContraste(): [boolean, (activo: boolean) => void] {
  const [activo, setActivo] = useState(() => contrasteElegido() ?? contrasteDelSistema())
  useEffect(() => {
    document.documentElement.classList.toggle('contraste', activo)
  }, [activo])
  const cambiar = (valor: boolean) => {
    try {
      localStorage.setItem(CLAVE, valor ? 'si' : 'no')
    } catch {
      // vale para esta visita
    }
    setActivo(valor)
  }
  return [activo, cambiar]
}
