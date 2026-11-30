// Configuración pública (acaba en el APK y en la web): nunca claves privadas.
// Fuera de Vite (scripts con tsx) no hay import.meta.env: se usa un objeto vacío.
const env = import.meta.env ?? {}

export const config = {
  supabaseUrl: (env.VITE_SUPABASE_URL as string | undefined) ?? '',
  supabaseClave: (env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '',
  valhalla: (env.VITE_VALHALLA_URL as string | undefined) || 'https://valhalla1.openstreetmap.de',
  photon: (env.VITE_PHOTON_URL as string | undefined) || 'https://photon.komoot.io',
  estiloMapa: (env.VITE_ESTILO_MAPA as string | undefined) || 'https://tiles.openfreemap.org/styles/positron',
  /** Zona piloto: centro de Alicante. La búsqueda se limita a la ciudad. */
  centro: [-0.4905, 38.3445] as [number, number],
  limites: [-0.56, 38.3, -0.4, 38.42] as [number, number, number, number],
}

export const hayNube = () => Boolean(config.supabaseUrl && config.supabaseClave)
