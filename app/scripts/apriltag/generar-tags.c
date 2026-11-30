// Genera app/src/lib/balizas/tag36h11.ts: el dibujo exacto (10x10, '1' = negro) de cada baliza, con la propia biblioteca.
#include <stdio.h>
#include "apriltag.h"
#include "tag36h11.h"
#include "common/image_u8.h"
int main(void) {
  apriltag_family_t *f = tag36h11_create();
  printf("// Generado por app/scripts/apriltag/compilar.sh con AprilTag 3 (BSD-2-Clause). No editar a mano.\n");
  printf("// Cada baliza: %d filas de %d celdas, '1' = negro. Incluye el borde blanco exterior de 1 celda.\n", f->total_width, f->total_width);
  printf("export const LADO_TAG = %d\nexport const TAG36H11: string[] = [\n", f->total_width);
  for (uint32_t i = 0; i < f->ncodes; i++) {
    image_u8_t *im = apriltag_to_image(f, i);
    printf("  '");
    for (int y = 0; y < im->height; y++)
      for (int x = 0; x < im->width; x++) putchar(im->buf[y * im->stride + x] < 128 ? '1' : '0');
    printf("',\n");
    image_u8_destroy(im);
  }
  printf("]\n");
  return 0;
}
