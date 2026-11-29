#!/usr/bin/env bash
# PoC AquaPath Scan 3D — reconstrucción 3D solo-CPU a partir de un vídeo o de una carpeta de fotos.
#
# Uso:
#   ./reconstruir.sh <video|carpeta_fotos> [dir_trabajo] [opciones]
# Opciones (variables de entorno):
#   INICIO=20 DURACION=20 FPS=2   tramo del vídeo y fotogramas por segundo (solo si la entrada es vídeo)
#   LADO_MAX=1920                 redimensiona las imágenes al lado mayor indicado
#   HILOS=6                       hilos de CPU para COLMAP (limitar si hay poca RAM)
#   DENSA=1                       además, nube densa en CPU con OpenMVS (DensifyPointCloud)
#   RES_DENSA=1                   --resolution-level de OpenMVS (1 = mitad de resolución)
#
# Requisitos: docker, ffmpeg, ImageMagick; venv con pycolmap numpy matplotlib trimesh (ver INFORME.md).
set -euo pipefail

ENTRADA=${1:?"uso: $0 <video|carpeta_fotos> [dir_trabajo]"}
TRABAJO=$(realpath -m "${2:-./trabajo}")
INICIO=${INICIO:-0}; DURACION=${DURACION:-}; FPS=${FPS:-2}; LADO_MAX=${LADO_MAX:-1920}
HILOS=${HILOS:-6}; DENSA=${DENSA:-0}; RES_DENSA=${RES_DENSA:-1}
COLMAP_IMG=${COLMAP_IMG:-colmap/colmap:20261109.9263}
OPENMVS_IMG=${OPENMVS_IMG:-openmvs/openmvs-ubuntu:latest}
AQUI=$(dirname "$(realpath "$0")")
PY=${PY:-$AQUI/.venv/bin/python}
mkdir -p "$TRABAJO/imagenes" "$TRABAJO/sparse" "$TRABAJO/salida"
TIEMPOS="$TRABAJO/salida/tiempos.txt"; : > "$TIEMPOS"

etapa() {  # etapa <nombre> <comando...>  -> mide el tiempo de pared de cada etapa; aborta si falla
  local n=$1; shift; local t0; t0=$(date +%s.%N)
  echo ">>> $n"; "$@" > "$TRABAJO/salida/log_$n.txt" 2>&1 || { echo "FALLO en $n (ver log_$n.txt)"; tail -20 "$TRABAJO/salida/log_$n.txt"; [ "${OPCIONAL:-0}" = 1 ] && return 1; exit 1; }
  printf "%-22s %8.1f s\n" "$n" "$(echo "$(date +%s.%N) - $t0" | bc)" | tee -a "$TIEMPOS"
}
colmap() {  # COLMAP en Docker, sin GPU, con los ficheros a nombre del usuario
  docker run --rm --memory=4g -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$TRABAJO":/w -w /w "$COLMAP_IMG" colmap "$@"
}
openmvs() {
  docker run --rm --memory=4g -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$TRABAJO":/w -w /w/mvs "$OPENMVS_IMG" "$@"
}

# 1) Imágenes
if [ -f "$ENTRADA" ]; then
  rm -f "$TRABAJO"/imagenes/*
  etapa extraer_fotogramas ffmpeg -v error -ss "$INICIO" -i "$ENTRADA" ${DURACION:+-t "$DURACION"} \
    -vf "fps=$FPS,scale='min($LADO_MAX,iw)':-2" -q:v 2 "$TRABAJO/imagenes/frame_%03d.jpg"
elif [ "$(realpath "$ENTRADA")" != "$TRABAJO/imagenes" ]; then
  rm -f "$TRABAJO"/imagenes/*
  etapa copiar_fotos bash -c "cp '$ENTRADA'/*.[jJ][pP]*[gG] '$TRABAJO/imagenes/' && mogrify -auto-orient -resize '${LADO_MAX}x${LADO_MAX}>' '$TRABAJO'/imagenes/*"
fi
echo "imagenes: $(ls "$TRABAJO/imagenes" | wc -l)"

# 2) COLMAP disperso (SfM) en CPU
rm -rf "$TRABAJO/database.db" "$TRABAJO"/sparse/*
etapa colmap_features colmap feature_extractor --database_path database.db --image_path imagenes \
  --ImageReader.single_camera 1 --ImageReader.camera_model SIMPLE_RADIAL \
  --FeatureExtraction.use_gpu 0 --FeatureExtraction.num_threads "$HILOS"
etapa colmap_matching colmap exhaustive_matcher --database_path database.db \
  --FeatureMatching.use_gpu 0 --FeatureMatching.num_threads "$HILOS"
etapa colmap_mapper colmap mapper --database_path database.db --image_path imagenes --output_path sparse \
  --Mapper.num_threads "$HILOS"
# se queda con el submodelo con más imágenes
MEJOR=$(for d in "$TRABAJO"/sparse/*/; do echo "$("$PY" -c "import pycolmap,sys;print(pycolmap.Reconstruction(sys.argv[1]).num_reg_images())" "$d") $d"; done | sort -nr | head -1 | awk '{print $2}')
echo "modelo elegido: $MEJOR"
etapa colmap_analyzer colmap model_analyzer --path "sparse/$(basename "$MEJOR")"
cat "$TRABAJO/salida/log_colmap_analyzer.txt" | grep -E "Cameras|Images|Registered|Points|Observations|Mean" || true

# 3) (opcional) Nube densa en CPU con OpenMVS (COLMAP patch_match_stereo exige CUDA)
DENSA_ARG=()
if [ "$DENSA" = "1" ]; then
  rm -rf "$TRABAJO/mvs"; mkdir -p "$TRABAJO/mvs"
  export OPCIONAL=1  # si la parte densa falla, se sigue solo con la nube dispersa
  if etapa colmap_undistort colmap image_undistorter --image_path imagenes --input_path "sparse/$(basename "$MEJOR")" \
       --output_path mvs --output_type COLMAP &&
     etapa colmap_a_txt colmap model_converter --input_path mvs/sparse --output_path mvs/sparse --output_type TXT &&
     etapa openmvs_interface openmvs InterfaceCOLMAP -i . -o escena.mvs --image-folder images &&
     etapa openmvs_densify openmvs DensifyPointCloud escena.mvs --resolution-level "$RES_DENSA" \
       --max-threads "$HILOS" -v 1; then
    DENSA_ARG=(--densa "$TRABAJO/mvs/escena_dense.ply")
  fi
  unset OPCIONAL
fi

# 4) Exportación (PLY/GLB <= 300k puntos), métricas y vistas previas
etapa postproceso "$PY" "$AQUI/postproceso.py" "$MEJOR" "$TRABAJO/salida" "${DENSA_ARG[@]}"
cat "$TRABAJO/salida/metricas.json"
echo "Tiempos:"; cat "$TIEMPOS"
