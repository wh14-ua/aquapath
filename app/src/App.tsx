// Rutas de la app (con almohadilla: funcionan igual en el APK, en GitHub Pages y en cualquier servidor).
import { App as AppNativa } from '@capacitor/app'
import { useEffect, useState } from 'react'
import { Ciudadano } from './ciudadano/Ciudadano'
import { Perfil } from './ciudadano/Perfil'
import { Control } from './control/Control'
import { usePerfil } from './lib/ganchos'
import { EnDirecto } from './scan/EnDirecto'
import { Scan } from './scan/Scan'

const rutaActual = () => location.hash.replace(/^#/, '') || '/'

export function App() {
  const [ruta, setRuta] = useState(rutaActual)
  const [perfil, guardarPerfil, listo] = usePerfil()
  const [editandoPerfil, setEditandoPerfil] = useState(false)

  useEffect(() => {
    const cambio = () => setRuta(rutaActual())
    addEventListener('hashchange', cambio)
    return () => removeEventListener('hashchange', cambio)
  }, [])
  // Enlaces «aquapath://scan/directo» o «aquapath://control» (un QR en la valla de la obra): abren esa pantalla de la app.
  useEffect(() => {
    const escucha = AppNativa.addListener('appUrlOpen', ({ url }) => {
      const destino = url.replace(/^aquapath:\/*/i, '/').replace(/[?#].*$/, '')
      location.hash = /^\/[a-z/]*$/i.test(destino) ? destino : '/'
    })
    return () => void escucha.then((e) => e.remove())
  }, [])
  useEffect(() => {
    document.title = ruta.startsWith('/control') ? 'AquaPath Control' : ruta.startsWith('/scan') ? 'AquaPath Scan' : 'AquaPath'
  }, [ruta])

  if (ruta.startsWith('/control')) return <Control />
  if (ruta.startsWith('/scan/directo')) return <EnDirecto />
  if (ruta.startsWith('/scan')) return <Scan />
  if (!listo) return null
  return (
    <>
      <Ciudadano perfil={perfil} abrirPerfil={() => setEditandoPerfil(true)} />
      {(!perfil.configurado || editandoPerfil) && (
        <Perfil perfil={perfil} guardar={guardarPerfil} cerrar={perfil.configurado ? () => setEditandoPerfil(false) : undefined} />
      )}
    </>
  )
}
