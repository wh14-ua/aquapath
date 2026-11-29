/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Rutas relativas: la misma compilación sirve para el APK (Capacitor), GitHub Pages y un servidor cualquiera.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  worker: { format: 'es' },
  test: { environment: 'node', include: ['pruebas/**/*.test.ts'] },
})
