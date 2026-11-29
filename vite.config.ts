import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  // Modo autónomo (fusión IT-09): un solo HTML que se abre con doble clic, sin servidor.
  if (mode === 'autonomo')
    return {
      plugins: [react()],
      base: './',
      define: { 'import.meta.env.VITE_AUTONOMO': JSON.stringify('1') },
      publicDir: false,
      build: {
        outDir: 'dist-autonomo',
        emptyOutDir: true,
        // Fuentes e imágenes dentro del HTML: nada se pide fuera.
        assetsInlineLimit: () => true,
        cssCodeSplit: false,
        modulePreload: false,
      },
    }
  return {
    plugins: [react()],
    // En desarrollo, la web habla con el servidor de «npm start».
    server: { proxy: { '/api': 'http://localhost:3000' } },
  }
})
