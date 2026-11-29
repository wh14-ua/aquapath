// Copia el motor de MediaPipe (WebAssembly) junto a la web para que la visión local funcione sin internet ni CDN.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const app = join(dirname(fileURLToPath(import.meta.url)), '..')
const origen = join(app, 'node_modules/@mediapipe/tasks-vision/wasm')
const destino = join(app, 'public/mediapipe/wasm')
mkdirSync(destino, { recursive: true })
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) copyFileSync(join(origen, f), join(destino, f))
