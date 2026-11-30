// Rutas de la app (con almohadilla: funcionan igual en el APK, en GitHub Pages y en cualquier servidor).
import { App as AppNativa } from '@capacitor/app'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Ciudadano } from './ciudadano/Ciudadano'
import { FichaBaliza } from './ciudadano/FichaBaliza'
import { Perfil } from './ciudadano/Perfil'
import { Control } from './control/Control'
import { usePerfil } from './lib/ganchos'
import { EnDirecto } from './scan/EnDirecto'
import { Scan } from './scan/Scan'

const rutaActual = () => location.hash.replace(/^#/, '') || '/'
// El escáner de balizas trae el lector AprilTag (WebAssembly): se carga solo al abrirlo.
const Balizas = lazy(() => import('./ciudadano/Balizas').then((m) => ({ default: m.Balizas })))

export function App() {
  const [ruta, setRuta] = useState(rutaActual)
  const [perfil, guardarPerfil, listo] = usePerfil()
  const [editandoPerfil, setEditandoPerfil] = useState(false)

  useEffect(() => {
    const cambio = () => setRuta(rutaActual())
    addEventListener('hashchange', cambio)
    return () => removeEventListener('hashchange', cambio)
  }, [])
  // Enlaces «aquapath://scan/directo», «aquapath://control» o «aquapath://b/12» (un QR en la valla o en una baliza):
  // abren esa pantalla de la app. Solo letras, números y barras: nada más se pasa a la ruta.
  useEffect(() => {
    const escucha = AppNativa.addListener('appUrlOpen', ({ url }) => {
      const destino = url.replace(/^aquapath:\/*/i, '/').replace(/[?#].*$/, '')
      location.hash = /^\/[a-z0-9/]*$/i.test(destino) ? destino : '/'
    })
    return () => void escucha.then((e) => e.remove())
  }, [])
  useEffect(() => {
    document.title = ruta.startsWith('/control')
      ? 'AquaPath Control'
      : ruta.startsWith('/scan')
        ? 'AquaPath Scan'
        : ruta.startsWith('/balizas') || /^\/b\/\d/.test(ruta)
          ? 'AquaPath Balizas'
          : 'AquaPath'
  }, [ruta])

  if (ruta.startsWith('/control')) return <Control />
  if (ruta.startsWith('/scan/directo')) return <EnDirecto />
  if (ruta.startsWith('/scan')) return <Scan />
  if (!listo) return null
  if (ruta.startsWith('/balizas'))
    return (
      <Suspense fallback={<p className="pantalla" role="status">Preparando el lector de balizas…</p>}>
        <Balizas perfil={perfil} />
      </Suspense>
    )
  // Ficha de una baliza (el QR de respaldo del cartel): se ve sin configurar el perfil, en cualquier móvil.
  const ficha = /^\/b\/(\d{1,4})\/?(?:[?#].*)?$/.exec(ruta)
  if (ficha) return <FichaBaliza key={ficha[1]} numero={Number(ficha[1])} perfil={perfil} />
  return (
    <>
      <Ciudadano perfil={perfil} abrirPerfil={() => setEditandoPerfil(true)} />
      {(!perfil.configurado || editandoPerfil) && (
        <Perfil perfil={perfil} guardar={guardarPerfil} cerrar={perfil.configurado ? () => setEditandoPerfil(false) : undefined} />
      )}
    </>
  )
}
