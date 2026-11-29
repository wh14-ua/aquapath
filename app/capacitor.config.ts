import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'es.aquapath.app',
  appName: 'AquaPath',
  webDir: 'dist',
  android: { allowMixedContent: false },
  plugins: {
    StatusBar: { overlaysWebView: false, style: 'LIGHT', backgroundColor: '#0A3D6B' },
  },
}

export default config
