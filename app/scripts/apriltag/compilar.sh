#!/usr/bin/env bash
# Compila AprilTag 3 a WebAssembly (un solo .mjs con el .wasm dentro) y genera los dibujos de las 587 balizas.
# Necesita git, docker (imagen emscripten/emsdk) y gcc. Uso: app/scripts/apriltag/compilar.sh
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
DESTINO="$AQUI/../../src/lib/balizas"
COMMIT=b7c0ebe9aa20f82ec7a828579004f9e706bfecd9
TMP="${TMPDIR:-/tmp}/aquapath-apriltag"
[ -d "$TMP/apriltag" ] || git clone https://github.com/AprilRobotics/apriltag.git "$TMP/apriltag"
git -C "$TMP/apriltag" checkout -q "$COMMIT"
cp "$AQUI/aquapath_apriltag.c" "$TMP/apriltag/"
FUENTES="aquapath_apriltag.c apriltag.c apriltag_quad_thresh.c apriltag_pose.c tag36h11.c common/g2d.c common/homography.c common/image_u8_parallel.c common/image_u8.c common/image_u8x3.c common/image_u8x4.c common/matd.c common/svd22.c common/time_util.c common/unionfind.c common/workerpool.c common/zarray.c common/zhash.c common/zmaxheap.c common/string_util.c common/pam.c common/pnm.c common/pjpeg.c common/pjpeg-idct.c"
docker run --rm -u "$(id -u):$(id -g)" -v "$TMP/apriltag:/src" -w /src emscripten/emsdk:latest \
  emcc -O3 -I. $FUENTES -o apriltag-wasm.mjs \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sSINGLE_FILE=1 -sENVIRONMENT=web,worker,node -sALLOW_MEMORY_GROWTH=1 \
  -sINITIAL_MEMORY=33554432 -sFILESYSTEM=0 -sEXPORT_NAME=crearAprilTag \
  -sEXPORTED_FUNCTIONS=_ap_iniciar,_ap_ajustes,_ap_memoria,_ap_rgba_a_gris,_ap_detectar,_ap_resultados,_ap_campos \
  -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAPF64
{ echo '// @ts-nocheck'; echo '/* eslint-disable */'; echo '// Generado por app/scripts/apriltag/compilar.sh: AprilTag 3 (BSD-2-Clause, (C) 2013-2016 The Regents of The University of Michigan) compilado a WebAssembly.'; cat "$TMP/apriltag/apriltag-wasm.mjs"; } > "$DESTINO/apriltag-wasm.mjs"
gcc -O2 -I"$TMP/apriltag" "$AQUI/generar-tags.c" "$TMP/apriltag"/apriltag.c "$TMP/apriltag"/apriltag_quad_thresh.c "$TMP/apriltag"/tag36h11.c "$TMP/apriltag"/common/*.c -o "$TMP/generar-tags" -lm -lpthread 2>/dev/null
"$TMP/generar-tags" > "$DESTINO/tag36h11.ts"
cp "$TMP/apriltag/LICENSE.md" "$AQUI/../../public/licencias/apriltag-BSD-2-Clause.txt"
echo "Listo: $(wc -c < "$DESTINO/apriltag-wasm.mjs") bytes de WebAssembly y $(grep -c "^  '" "$DESTINO/tag36h11.ts") balizas."
