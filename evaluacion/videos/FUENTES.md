# Vídeos para evaluar el escáner de obras

Todos los clips están a 640x360, 10 fps y sin audio. Los `.y4m` sirven para la cámara simulada de Chrome y los `.mp4` (H.264) para reproducirlos o generar fotogramas.

| Archivo | Conjunto | Duración | Fotogramas |
|---|---|---|---|
| `desarrollo_hof_bismarckstrasse.mp4` | **desarrollo** | 20,0 s | 200 |
| `indep_chicago_acera_cerrada.y4m` y `.mp4` | **independiente** | 17,5 s | 175 |
| `indep_liubliana_zanja_excavadora.y4m` y `.mp4` | **independiente** | 20,0 s | 200 |
| `indep_saintetienne_zanja.mp4` (el `.y4m` se genera) | **independiente** (juez 4) | 20,0 s | 200 |

**Regla de uso:** los prompts, umbrales y filtros se ajustan solo con el vídeo de desarrollo. Los independientes sirven únicamente para medir. Si se ajusta algo mirando sus resultados, dejan de ser independientes y hay que buscar otros.

## Uso con Chrome (cámara simulada)
```bash
google-chrome --use-fake-ui-for-media-stream --use-fake-device-for-media-stream \
  --use-file-for-fake-video-capture="$PWD/evaluacion/videos/indep_chicago_acera_cerrada.y4m"
```
- Chrome repite el archivo en bucle. Con Puppeteer o Playwright se pasan los mismos argumentos.
- Comprobado el 29-11-2026 con Google Chrome 158 (headless, mediante Playwright): los dos `.y4m` llegan a `getUserMedia` a 640x360 y 10 fps, con imagen real y no con el patrón verde de prueba.
- El `.y4m` de desarrollo no se guarda, para no pasar de 150 MB (en `.y4m` cada segundo ocupa 3,5 MB). Se genera así:
  `ffmpeg -i evaluacion/videos/desarrollo_hof_bismarckstrasse.mp4 -pix_fmt yuv420p -f yuv4mpegpipe /tmp/desarrollo_hof.y4m`
- Ojo: los `.y4m` pesan 60–70 MB cada uno y conviene no subirlos a git. Se recomienda añadir `evaluacion/videos/*.y4m` a `.gitignore` (no lo he tocado) y regenerarlos con los comandos de abajo.

## 1. Desarrollo: Hof (Alemania), Bismarckstraße, 20-08-2024
- **Página:** https://commons.wikimedia.org/wiki/File:Baustelle_an_der_Hofer_Bismarckstra%C3%9Fe_20240820_171704.webm
- **Autor:** PantheraLeo1359531. **Licencia:** CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
- **Origen:** `experimentos/3d/datos/hof_bismarckstrasse_1080p.webm`, el derivado 1080p de Commons que ya usó la prueba 3D. El recorte va del segundo 20 al 40, el mismo tramo de la reconstrucción.
- **Qué se ve** (fotogramas a 0,5 / 6,6 / 13,3 / 19,5 s):
  - Calle de Hof grabada desde la luna trasera de un autobús que avanza; la cámara mira hacia atrás.
  - Fila de balizas rojiblancas sobre bases negras y una barrera blanca con luces amarillas.
  - Una franja de calzada levantada, de tierra, junto a la acera, y una pequeña máquina de obra amarilla.
  - Vallas blancas de obra en el lateral y una furgoneta blanca.
  - Aceras adoquinadas con bordillo y señales en pies móviles.
  - Al final, un muro de hormigón tipo New Jersey con valla de madera y un cierre rojiblanco al fondo.
- **Limitaciones:** no es una vista de peatón y puede haber reflejos del cristal.

## 2. Independiente: Chicago (EE. UU.), Lawrence Ave y Ravenswood, 2013
- **Página:** https://commons.wikimedia.org/wiki/File:Mariano%27s_contractor_closes_busy_sidewalk.webm
- **Autor:** Steven Vance. **Licencia:** CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/).
- **Descarga:** derivado 480p VP9 de Commons (el original es de 1280x720 y dura 97,7 s): https://upload.wikimedia.org/wikipedia/commons/transcoded/b/b3/Mariano%27s_contractor_closes_busy_sidewalk.webm/Mariano%27s_contractor_closes_busy_sidewalk.webm.480p.vp9.webm
- **Recorte:** segundos 9,9 a 27,4. Empieza cuando desaparece el rótulo «CONSTRUCTION AREA – BIKING THROUGH» y acaba antes del fundido a la escena nocturna.
- **Qué se ve** (fotogramas a 0,5 / 5,8 / 11,6 / 17,0 s):
  - Cámara en bicicleta avanzando por la calzada, junto a una acera cerrada por la obra.
  - Señal naranja «UTILITY WORK AHEAD» y bidones naranjas y blancos con luz.
  - Vallas metálicas de malla con lonas que ocupan toda la acera, con sacos de arena en las bases.
  - Barreras de plástico naranja tipo New Jersey, conos, un remolque con panel de flecha y operarios con chaleco al fondo.
  - Tráfico: furgoneta granate, coche blanco y camión aparcado.
  - Día nublado de otoño. A ratos se leen matrículas, lo que sirve para probar el difuminado.
- **Limitaciones:** se grabó desde la calzada, no desde la acera. No hay zanja ni maquinaria pesada.

## 3. Independiente: Liubliana (Eslovenia), Igriška ulica y Erjavčeva cesta, 18-07-2019
- **Página:** https://commons.wikimedia.org/wiki/File:Building_site_on_the_Igri%C5%A1ka_and_Erjav%C4%8Deva_street.webm
- **Autor:** Sounds of Changes, proyecto de paisajes sonoros. **Licencia:** CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/).
- **Descarga:** derivado 480p VP9 (el original es de 1920x1080 y dura 64 s): https://upload.wikimedia.org/wikipedia/commons/transcoded/6/6e/Building_site_on_the_Igri%C5%A1ka_and_Erjav%C4%8Deva_street.webm/Building_site_on_the_Igri%C5%A1ka_and_Erjav%C4%8Deva_street.webm.480p.vp9.webm
- **Recorte:** segundos 26 a 46, el plano general estable que sigue al zoom inicial.
- **Qué se ve** (fotogramas a 0,5 / 6,6 / 13,3 / 19,5 s):
  - Miniexcavadora roja Kubota abriendo una zanja en la calzada, con una excavadora de ruedas amarilla Volvo detrás.
  - Cinta de balizamiento rojiblanca sobre piquetas y bolardos de piedra en un pavimento adoquinado peatonal.
  - Operarios con chaleco y camiseta verde.
  - Al fondo, vallas de obra con paneles blancos y un rodillo verde; se leen los rótulos de las dos calles.
  - Hacia el segundo 15 pasa una peatona por delante, útil para probar la detección de personas y el difuminado.
- **Limitaciones:** la cámara está casi fija, así que no sirve para SfM ni SLAM. No hay conos.

## Cobertura de las clases del escáner
- valla de obra: D, C, L
- cono: C
- barrera o baliza: D, C
- zanja o excavación: L (y la tierra levantada de D)
- excavadora o maquinaria: L (y la máquina pequeña de D)
- bordillo: D, C, L
- persona: L (C y D solo de lejos)
- **Sin cubrir:** andamio y escalera.

## 4. Independiente (juez 4, 30-11-2026): Saint-Étienne (Francia), obra del tranvía, 03-08-2022
- **Página:** https://commons.wikimedia.org/wiki/File:Retrait_d%27une_ancienne_canalisation_sur_le_chantier_de_tram.webm
- **Autor:** Touam (Hervé Agnoux). **Licencia:** CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
- **Descarga:** derivado 480p VP9 de Commons (el original es de 1920x1080 y dura 171,8 s). **Recorte:** segundos 24 a 44.
- **Por qué:** lo eligió el juez 4 a las 00:10 del 30/11, después de la última compilación evaluada; quien construye no lo había visto. Es una obra de canalización, como las de Aguas de Alicante.
- **Qué se ve** (fotogramas cada 2 s, `salidas/2026-11-30_0010/juez4/etiquetas_saintetienne.jpg`): zanja abierta con tierra, excavadora amarilla con la cuchara sobre la zanja, tubos rosas apilados en el suelo, vallado azul con malla naranja al fondo, un panel rojiblanco a la derecha (de 4 a 14 s) y operarios con chaleco. Evidentes para el juez: la zanja, la máquina, los tubos en el suelo y el vallado.
- **Limitaciones:** la cámara está quieta y mira la obra desde fuera, no recorre una acera.
- **Cómo se generó:**
```bash
ffmpeg -ss 24 -t 20 -i stetienne_480.webm -vf "scale=640:360,fps=10" -an -c:v libx264 -pix_fmt yuv420p indep_saintetienne_zanja.mp4
ffmpeg -i indep_saintetienne_zanja.mp4 -pix_fmt yuv420p -f yuv4mpegpipe indep_saintetienne_zanja.y4m   # no se versiona
```
- **sha256 (primeros 16 caracteres):** mp4 `06f9fc6579a1691a`.

## Cómo se generaron (reproducible)
```bash
VF="fps=10,scale=640:360:flags=lanczos,setsar=1"
# MP4 (se repite con -ss 26 -t 20 para Liubliana, y con -ss 20 -t 20 sobre el webm de experimentos/3d/datos para desarrollo)
ffmpeg -ss 9.9 -t 17.5 -i chicago_480p.webm -an -vf "$VF" -c:v libx264 -profile:v high -pix_fmt yuv420p \
  -crf 20 -preset slow -g 20 -movflags +faststart indep_chicago_acera_cerrada.mp4
# Y4M (cabecera C420jpeg, la acepta la cámara simulada de Chrome)
ffmpeg -ss 9.9 -t 17.5 -i chicago_480p.webm -an -vf "$VF" -pix_fmt yuv420p -f yuv4mpegpipe indep_chicago_acera_cerrada.y4m
```
- **Búsqueda:** API de Commons (`list=search`, `srnamespace=6`, `filetype:video`) con un User-Agent descriptivo y peticiones de una en una, porque la API devuelve 429 si se encadenan.
- **sha256 (primeros 16 caracteres):** desarrollo mp4 `e1c289549d66b5a1` · chicago mp4 `53154f9eabeab5fd` · chicago y4m `0f80b036b83fd1c3` · liubliana mp4 `6c3d4a708a12faba` · liubliana y4m `7fabf31c49c4636c`.

## Candidatos revisados que no se incluyen
- **Tram Worksite in Hämeenkatu, Tampere** (CC BY 3.0, Laura Vaara y otros): barreras rojiamarillas, vallas de malla, peatones y nieve. Sería un buen tercer clip independiente con condiciones de invierno; se queda fuera por el límite de 150 MB. https://commons.wikimedia.org/wiki/File:Tram_Worksite_in_H%C3%A4meenkatu,_Tampere.webm
- **Hämeensilta Bridge Construction Site** (CC BY 3.0): obra de un puente, apenas hay acera.
- **Walking down the Trubarjeva street** (CC BY 3.0): solo dura 13 s.
- **Otros vídeos de Hof de PantheraLeo1359531:** son del mismo autor y la misma ciudad que el de desarrollo, así que no serían independientes.

## Atribución (CC BY)
Si se muestran o publican fotogramas, hay que indicar: «"<título>" de <autor>, Wikimedia Commons, CC BY <versión>; recortado, reescalado a 640x360, 10 fps y sin audio».
