// Iconos en línea (sin dependencias). Todos decorativos: el texto del botón dice qué hacen.
import type { ReactNode } from 'react'

const Svg = ({ children, relleno = false }: { children: ReactNode; relleno?: boolean }) => (
  <svg viewBox="0 0 24 24" fill={relleno ? 'currentColor' : 'none'} stroke={relleno ? 'none' : 'currentColor'} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

export const IconoLogo = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <rect width="40" height="40" rx="11" fill="#0a4d8c" />
    <path d="M9 27c4-1 6-6 11-6s7 5 11 6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    <path d="M20 8c4 5 6 8 6 10.5a6 6 0 0 1-12 0C14 16 16 13 20 8z" fill="#ffc20e" />
  </svg>
)
export const IconoBuscar = () => <Svg><circle cx="10.5" cy="10.5" r="6.5" /><path d="M20 20l-4.8-4.8" /></Svg>
export const IconoMicro = () => <Svg><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></Svg>
export const IconoCamara = () => <Svg><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Svg>
export const IconoAviso = () => <Svg><path d="M12 3l9.5 17h-19z" /><path d="M12 10v4M12 17.2v.3" /></Svg>
export const IconoPerfil = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></Svg>
export const IconoUbicacion = () => <Svg><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></Svg>
export const IconoCerrar = () => <Svg><path d="M6 6l12 12M18 6L6 18" /></Svg>
export const IconoAtras = () => <Svg><path d="M15 5l-7 7 7 7" /></Svg>
export const IconoAltavoz = () => <Svg><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></Svg>
export const IconoCheck = () => <Svg><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
export const IconoRuta = () => <Svg><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5" /></Svg>
export const IconoObra = () => <Svg><path d="M3 19h18M6 19l4-14h4l4 14" /><path d="M8 13h8M7 16h10M9 9h6" /></Svg>
export const IconoOjo = () => <Svg><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>
export const IconoCapas = () => <Svg><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></Svg>

/** Flecha según el tipo de maniobra de Valhalla. */
export function IconoManiobra({ tipo }: { tipo: number }) {
  if ([4, 5, 6].includes(tipo)) return <Svg><path d="M12 21s-7-6.3-7-11.5a7 7 0 0 1 14 0C19 14.7 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>
  if ([9, 10, 11, 18, 20, 23].includes(tipo)) return <Svg><path d="M6 20v-7a4 4 0 0 1 4-4h9" /><path d="M15 5l4 4-4 4" /></Svg>
  if ([14, 15, 16, 19, 21, 24].includes(tipo)) return <Svg><path d="M18 20v-7a4 4 0 0 0-4-4H5" /><path d="M9 5L5 9l4 4" /></Svg>
  if ([12, 13].includes(tipo)) return <Svg><path d="M8 20V9a4 4 0 0 1 8 0v3" /><path d="M12 9l4 4 4-4" /></Svg>
  return <Svg><path d="M12 20V5" /><path d="M6 11l6-6 6 6" /></Svg>
}
