# Fuentes del material usado (PoC AquaPath Scan 3D)

## Vídeo usado en la reconstrucción

- **Título:** `Baustelle an der Hofer Bismarckstraße 20240820 171704.webm`
- **Página:** https://commons.wikimedia.org/wiki/File:Baustelle_an_der_Hofer_Bismarckstra%C3%9Fe_20240820_171704.webm
- **Autor:** PantheraLeo1359531 (usuario de Wikimedia Commons)
- **Licencia:** CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — requiere atribución.
- **Descripción (Commons):** "View of the construction site on Hofer Bismarckstraße as the bus passes by.
  Filmed through the rear window of the bus." (Hof, Baviera, Alemania; 20-08-2024).
- **Original:** 3840x2160, 40 s, 1,24 GB. **Descargado:** derivado transcodificado de Commons a
  1080p VP9 (30 MB):
  https://upload.wikimedia.org/wikipedia/commons/transcoded/4/4c/Baustelle_an_der_Hofer_Bismarckstra%C3%9Fe_20240820_171704.webm/Baustelle_an_der_Hofer_Bismarckstra%C3%9Fe_20240820_171704.webm.1080p.vp9.webm
- **Fragmento usado:** segundos 20–40 (tramo de obra con balizas rojiblancas, vallas de obra blancas,
  excavadora y acera), extraído a 2 fps → 40 fotogramas de 1920x1080 (`trabajo/imagenes/`).
- **Por qué este vídeo:** es una escena urbana real de obra en calle con acera, vallado y balizas, y la
  cámara se desplaza (traslación), que es lo que necesita la fotogrametría (SfM). Limitaciones: grabado
  a través de la luna trasera de un autobús (movimiento hacia atrás, posible reflejo), no a pie con un
  móvil, y sin datos EXIF de focal (COLMAP la estima).

## Candidatos descartados (Wikimedia Commons)

- `High St Fremantle 051121 gnangarra.webm` (CC BY 2.5 AU): obras viales reales, pero es una cámara
  de salpicadero con el capó y peluches en primer plano; además el servidor devolvió HTTP 429 (límite
  de peticiones) al intentar extraer fotogramas en paralelo.
- `1050 Wien, U4 Station Pilgramgasse Baustelle ... Bagger 03` (CC0) y
  `Retrait d'une ancienne canalisation sur le chantier de tram` (CC BY-SA 4.0): descartados solo por su
  descripción (una máquina trabajando, previsiblemente con cámara casi fija y sin paralaje); no se descargaron.
- `Ongoing road construction in the 21st century (Duisburg, Germany)` (CC BY 3.0): descartado por su
  descripción (vídeo promocional de una empresa de alquiler de maquinaria); no se revisó.

## Software

- COLMAP 4.3.0.dev0 (imagen Docker oficial `colmap/colmap:20261109.9263`, licencia BSD-3) — https://colmap.github.io
- OpenMVS (imagen Docker `openmvs/openmvs-ubuntu:latest`, compilada en 2019; licencia **AGPL-3.0**, a tener en cuenta
  si se ofrece como servicio en red) — https://github.com/cdcseacave/openMVS
- pycolmap 4.2.1 (PyPI, CPU, BSD-3) para leer el modelo y exportar; numpy, scipy, matplotlib, trimesh (MIT), plyfile.
