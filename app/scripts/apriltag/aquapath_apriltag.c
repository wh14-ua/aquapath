// Puente WebAssembly de AquaPath para AprilTag 3 (AprilRobotics, BSD-2-Clause; ver LICENCIA-APRILTAG.txt).
// Detecta balizas tag36h11 en una imagen RGBA o en escala de grises y estima su pose con un tamaño de 1 m:
// la traslación escala con el tamaño real impreso, que la app multiplica después.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <emscripten/emscripten.h>
#include "apriltag.h"
#include "apriltag_pose.h"
#include "tag36h11.h"
#include "common/image_u8.h"
#include "common/matd.h"
#include "common/zarray.h"

#define MAX_DET 64
#define CAMPOS 20

static apriltag_detector_t *td = NULL;
static apriltag_family_t *familia = NULL;
static uint8_t *memoria = NULL;
static int capacidad = 0;
static double resultados[MAX_DET * CAMPOS];

/** Crea el detector. bits_corregidos: errores de bit que se corrigen (2 recomendado; más = más alcance y más falsos positivos). */
EMSCRIPTEN_KEEPALIVE int ap_iniciar(int bits_corregidos) {
  if (td) return 0;
  familia = tag36h11_create();
  td = apriltag_detector_create();
  apriltag_detector_add_family_bits(td, familia, bits_corregidos);
  td->nthreads = 1;
  td->quad_decimate = 2.0f;
  td->quad_sigma = 0.0f;
  td->refine_edges = true;
  td->decode_sharpening = 0.25;
  return 0;
}

/** Parámetros del detector: diezmado (1 = máximo alcance, 2 = el doble de rápido), desenfoque previo, etc. */
EMSCRIPTEN_KEEPALIVE void ap_ajustes(double diezmado, double sigma, int refinar, double nitidez, int min_contraste, int min_pixeles) {
  if (!td) return;
  td->quad_decimate = (float)diezmado;
  td->quad_sigma = (float)sigma;
  td->refine_edges = refinar != 0;
  td->decode_sharpening = nitidez;
  if (min_contraste > 0) td->qtp.min_white_black_diff = min_contraste;
  if (min_pixeles > 0) td->qtp.min_cluster_pixels = min_pixeles;
}

/** Búfer de entrada (se reutiliza entre fotogramas). */
EMSCRIPTEN_KEEPALIVE uint8_t *ap_memoria(int bytes) {
  if (bytes > capacidad) {
    free(memoria);
    memoria = (uint8_t *)malloc(bytes);
    capacidad = memoria ? bytes : 0;
  }
  return memoria;
}

/** Convierte en el sitio el RGBA del búfer a gris (luma BT.601); el gris ocupa los primeros ancho*alto bytes. */
EMSCRIPTEN_KEEPALIVE void ap_rgba_a_gris(int ancho, int alto) {
  int n = ancho * alto;
  for (int i = 0; i < n; i++) {
    const uint8_t *p = memoria + 4 * i;
    memoria[i] = (uint8_t)((p[0] * 77 + p[1] * 150 + p[2] * 29) >> 8);
  }
}

/**
 * Detecta en el gris del búfer. Con fx > 0 estima también la pose (tamaño 1 m).
 * Por detección: id, hamming, margen, 4 esquinas (x,y), centro (x,y), t (x,y,z), error de pose, eje z de la baliza (x,y,z).
 */
EMSCRIPTEN_KEEPALIVE int ap_detectar(int ancho, int alto, double fx, double fy, double cx, double cy) {
  if (!td || !memoria) return -1;
  image_u8_t im = {.width = ancho, .height = alto, .stride = ancho, .buf = memoria};
  zarray_t *dets = apriltag_detector_detect(td, &im);
  int n = zarray_size(dets);
  if (n > MAX_DET) n = MAX_DET;
  for (int i = 0; i < n; i++) {
    apriltag_detection_t *det;
    zarray_get(dets, i, &det);
    double *r = &resultados[i * CAMPOS];
    r[0] = det->id;
    r[1] = det->hamming;
    r[2] = det->decision_margin;
    for (int k = 0; k < 4; k++) {
      r[3 + 2 * k] = det->p[k][0];
      r[4 + 2 * k] = det->p[k][1];
    }
    r[11] = det->c[0];
    r[12] = det->c[1];
    for (int k = 13; k < CAMPOS; k++) r[k] = NAN;
    if (fx > 0) {
      apriltag_detection_info_t info = {.det = det, .tagsize = 1.0, .fx = fx, .fy = fy, .cx = cx, .cy = cy};
      apriltag_pose_t pose;
      double err = estimate_tag_pose(&info, &pose);
      if (pose.t && pose.R) {
        r[13] = MATD_EL(pose.t, 0, 0);
        r[14] = MATD_EL(pose.t, 1, 0);
        r[15] = MATD_EL(pose.t, 2, 0);
        r[16] = err;
        r[17] = MATD_EL(pose.R, 0, 2);
        r[18] = MATD_EL(pose.R, 1, 2);
        r[19] = MATD_EL(pose.R, 2, 2);
      }
      if (pose.t) matd_destroy(pose.t);
      if (pose.R) matd_destroy(pose.R);
    }
  }
  apriltag_detections_destroy(dets);
  return n;
}

EMSCRIPTEN_KEEPALIVE double *ap_resultados(void) { return resultados; }
EMSCRIPTEN_KEEPALIVE int ap_campos(void) { return CAMPOS; }
