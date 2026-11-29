# Estética

Basada en la identidad de Aguas de Alicante. Los estilos están en [`estilos.css`](../src/web/estilos.css) y la cabecera en [`Cabecera.tsx`](../src/web/Cabecera.tsx).

## 1. De dónde sale

Consultado el 28 de noviembre de 2026.

| Dato | Fuente |
|---|---|
| Azul `#002e67`, verde agua `#3da48a`, azul de enlace `#1c9ae0`, gris `#f1f1f1` | Medidos sobre una captura de [la web de la entidad](https://www.aguasdealicante.es/) |
| Tipografía PT Sans | Declarada en esa web |
| Tarjetas blancas redondeadas con sombra sobre fondo gris | Observado en esa web |
| El logotipo son tres olas blancas sobre azul, inspiradas en la Explanada | [Alicante Plaza, 24/01/2023](https://alicanteplaza.es/aguas-de-alicante-celebra-sus-125-anos-con-una-nueva-identidad-corporativa-alicantinizada) |

**No se ha encontrado un manual de marca público.** Los valores pueden no ser los oficiales: pedirlos a la entidad.

## 2. Colores

| Variable | Normal | Alto contraste | Uso |
|---|---|---|---|
| `--marca` | `#002e67` | `#000000` | Cabecera |
| `--titulo` | `#002e67` | `#ffffff` | Títulos |
| `--acento` | `#003f87` | `#ffe45c` | Botones y foco |
| `--enlace` | `#00619e` | `#ffe45c` | Enlaces |
| `--agua` | `#3da48a` | `#ffe45c` | **Solo adorno:** ola y raya bajo el título |
| `--texto` | `#14284a` | `#ffffff` | Texto |
| `--fondo` | `#f1f1f1` | `#000000` | Fondo de página |
| `--superficie` | `#ffffff` | `#101010` | Tarjetas y campos |
| `--borde` | `#5a6b85` | `#ffffff` | Contorno de controles |
| `--linea` | `#d9dee7` | `#ffffff` | Contorno decorativo |

El azul de enlace de la web (`#1c9ae0`) y el verde agua dan alrededor de 3:1 sobre blanco, insuficiente para texto. El primero se ha oscurecido y el segundo no se usa en texto.

Contraste calculado sobre las variables:

| Tema | Texto (mínimo 4,5) | Contornos y foco (mínimo 3) |
|---|---|---|
| Normal | Peor par 5,8 | Peor par 4,8 |
| Alto contraste | Peor par 12,0 | Peor par 11,3 |

## 3. Reglas

1. **El significado no se tiñe de marca.** Rojo, amarillo y verde siguen indicando parar, cuidado y seguir, siempre acompañados de texto.
2. **El verde agua no rodea tarjetas ni pasos:** se confundiría con «puedes seguir».
3. **Los paneles de obra son amarillos con texto negro** (regla R-20), también en pantalla y en alto contraste. No llevan colores de marca.
4. **No usar el logotipo** ni imitarlo sin permiso escrito. La ola de la cabecera es un adorno propio.
5. **La demostración se rotula** siempre, para que no parezca un servicio oficial.
6. Un color nuevo se define como variable en los dos temas y se comprueba su contraste.

## 4. Tipografía

**PT Sans**, la de la web de la entidad, con `'Segoe UI', system-ui, Arial` de reserva.

| Aspecto | Detalle |
|---|---|
| Origen | Paquete [`@fontsource/pt-sans`](https://www.npmjs.com/package/@fontsource/pt-sans) 5.3.0, versión fija |
| Qué se incluye | Pesos 400 y 700, sin cursiva, juego de caracteres latino. Se importa en [`main.tsx`](../src/web/main.tsx) |
| Entrega | La sirve la propia aplicación: la política de contenido no permite cargarla de fuera |
| Licencia | SIL Open Font License 1.1, © 2009 ParaType. La [copia](../public/licencias/pt-sans-OFL.txt) se publica con la web: no quitarla |
| Otros caracteres | Los símbolos que PT Sans no cubre (flecha y aviso de los carteles) y otros alfabetos usan la fuente del equipo |

Si se añade un peso o una cursiva, importar también su archivo: si no, el navegador los imita.

## 5. Comprobado y pendiente

| Comprobado | Pendiente |
|---|---|
| Capturas en Chrome de escritorio sin ventana, a 320, 390 y 1200 px, con PT Sans cargada | Móviles reales y otros navegadores |
| Contraste de las variables en los dos temas | Lector de pantalla y herramienta automática |
| Impresión a PDF de las tres primeras páginas de carteles | Impresión en papel |
| Pruebas automáticas y construcción de la web | Opinión de personas usuarias y de la entidad |
