# Especificaciones de lo que falta

Diseño listo para programar. Los arreglos pequeños están descritos en [fallos](fallos.md); aquí van los que cambian datos, API o pantallas. Todo es **propuesta nuestra**, pendiente de las [decisiones](decisiones.md) que se citan.

| Id | Especificación | Prioridad |
|---|---|---|
| S-01 | Códigos y paneles en los dos sentidos | Programada |
| S-02 | Aviso urgente por punto | Programada |
| S-03 | Declaración al validar | Programada |
| S-04 | Cierre por sentido | Piloto, o P1 si sobra tiempo |
| S-05 | Hasta dónde llegar y alternativa | Programada, salvo portales intermedios |
| S-06 | Valenciano, lectura fácil y pictogramas | P2 |
| S-07 | Nuevos datos del paso | P2 |
| S-08 | Cambio de fase | Piloto |

**Reglas que ningún cambio puede romper**

1. Ninguna acción automática deja un tramo en `validado`.
2. Un dato nulo es «no medido» y excluye cuando hace falta.
3. El público nunca recibe medidas sin validar, ni el texto o contacto de un aviso.
4. Ante la duda se retira el tramo, se dice que no está comprobado y se da contacto.
5. Lo impreso no afirma que un paso esté libre.

## S-01 Códigos y paneles en los dos sentidos

**Programada en [IT-04](iterations/it-04-pantallas-y-senal.md).** Faltan los valores de las flechas.

```ts
type Flecha = 'recto' | 'izquierda' | 'derecha'

interface Codigo {
  codigo: string
  nodo: string
  hacia: string
  referencia: string                  // pieza intercambiable: "1-3"
  flechas: Record<string, Flecha>     // por primer tramo; sin dato, sin flecha
}
```

- Cada flecha se decide **mirando el plano y la posición real del panel**: el programa no sabe hacia dónde mira quien lee.
- Va **ligada al primer tramo** que indica el panel. Si un corte cambia ese tramo, la flecha anterior deja de imprimirse.
- La acompaña la palabra («Recto», «Izquierda», «Derecha»). Cruzar o estar cortado lo dice el texto, sin flecha propia.
- Si no hay ruta al imprimir: «Paso sin comprobar», sin flecha.
- La condición fija del paso (`Tramo.condicion`) va en línea aparte.
- Hay diez caras: dos en cada punto intermedio.

**A-34:** solo se imprime la flecha comprobada para el primer tramo; sin dato, ninguna.

## S-02 Aviso urgente por punto

**Programada en [IT-06](iterations/it-06-gestion-y-vigencia.md).**

| Paso | Comportamiento |
|---|---|
| Gestión | «Obra urgente»: un botón «Aviso urgente en …» por punto, con confirmación |
| Servidor | `POST /api/gestion/puntos/:id/aviso-urgente` retira los pasos no cerrados del punto en **un solo cambio de versión** |
| Público | «Solo aviso» si alguna salida del punto tiene aviso urgente y ninguna está validada |
| Tarea | Aviso de categoría `urgente`, origen `personal`, con plazo. No sale en los avisos públicos |
| Recuperación | Medir y validar cada tramo |

**A-14 (manual, pendiente):** desde un móvil, menos de 5 minutos entre abrir gestión y verlo en público.

**Piloto:** añadir `modo: 'aviso' | 'guia' | 'rutas'` a la obra y crear obras urgentes desde la orden de trabajo ([06](../../docs/06-arquitectura-software.md) §7).

## S-03 Declaración al validar

**Programada en IT-06.**

- Medir ya no pregunta si el paso es seguro, y una medición nueva borra la declaración anterior.
- Validar exige la casilla «Declaro que el paso es seguro y accesible» y el nombre; sin ellos, 409 con R-17.
- El formulario ofrece cerrar el paso si no se puede declarar.
- El registro de cambios anota quién declara. El nombre lo escribe cualquiera con el PIN: no acredita identidad.

## S-04 Cierre por sentido

Un cierre tiene un lado por cada extremo desde el que se puede llegar.

```ts
interface LadoCierre extends Cierre { nodo: string }
// Tramo.cierre: LadoCierre[] | null
```

| Regla | Detalle |
|---|---|
| Un lado por extremo | Cada uno con sus cuatro comprobaciones, su cruce y su hora |
| Asegurado | Solo cuando todos los lados lo están |
| Cruce | Debe tocar el `nodo` de ese lado, estar validado y al día |
| Aviso sonoro | `/aviso/:tramo/:nodo` y `GET /api/aviso/:tramo/:nodo` |
| Sin conexión | Mensaje sin cruce |
| Escalado | Lado sin asegurar pasado el plazo: aviso de sistema, como hoy por tramo |
| Noche | Volumen reducido en una franja configurable; en la demo, solo se describe |

Pendiente: si el último punto donde se puede girar no coincide con un extremo, hay que partir el tramo ahí.

Hoy **no se anuncia ningún cruce** (DEC-11, A-44). El modelo conserva `cruceAlternativo`, pero no dice **en qué punto** está cada cruce (T-02 cruza en Óscar Esplá aunque llega a Churruca). Añadir ese dato antes de recuperar la indicación.

**Prueba pendiente al programarlo:** un cruce que no toca ese extremo nunca se anuncia.

## S-05 Hasta dónde llegar y alternativa

**Programada en IT-06**, salvo el punto 3.

1. Sin ruta, se ofrece el punto seguro alcanzable al que **menos le falta** para el destino, solo si acerca más que quedarse. Se muestran metros, avisos y pasos hasta él. Sin confirmar la vigencia, se dice como último dato.
2. Cada excepción publica su `alternativa`, nunca quién aprueba. Se muestra como «anotada por la obra, sin comprobar para tus necesidades».
3. **Pendiente:** portales intermedios (ejemplo del portal 24) como puntos de tipo `portal` que parten el tramo.

La alternativa es texto libre y puede quedar anticuada o no servir a quien la lee. Falta decidir si se mantiene en la ruta o solo en el aviso previo.

## S-06 Valenciano, lectura fácil y pictogramas

| Paso | Detalle |
|---|---|
| Textos | `interface Texto { es: string; ca?: string }` en instrucciones, nombres y aviso previo |
| Interfaz | Un diccionario por idioma; sin traducción automática en directo |
| Falta de traducción | Se muestra en castellano, nunca vacío |
| Voz | `lang` según el idioma; comprobar que el móvil tiene voz en valenciano |
| Lectura fácil | Extender a avisos, motivos y «sin alternativa»; un paso cada vez. Borrador hasta que lo validen personas con dificultades de comprensión |
| Pictogramas | Siempre con texto. Confirmar licencia antes de incluirlos |

Para la demo basta con paneles en valenciano revisados por alguien que lo domine. Con la letra exigida **no caben los dos idiomas en una hoja A3** ([F-14](fallos.md#f-14)): prever una hoja por idioma o textos más cortos.

## S-07 Nuevos datos del paso

| Dato | Regla | Preferencia |
|---|---|---|
| Altura libre (ya se mide) | R-02 | `alturaMinCm`; publicarla en `TramoPublico` |
| Pendiente transversal | R-04, 2 % | `pendienteTransversalMaxPct` |
| Resalte en mm | R-06, 4 mm | `resalteMaxMm` |
| Firme | R-07 | `soloFirmeEstable` |

Cada dato nuevo sigue la lista de [desarrollo](desarrollo.md) §4. Un tramo sin ese dato queda excluido para quien lo pida, y R-00 lo exige al validar. Al añadirlo, los tramos ya validados necesitan medirse de nuevo.

## S-08 Cambio de fase

Secuencia de [07](../../docs/07-integracion-fisico-digital.md) §5, que el sistema debe imponer:

| Paso | Sistema |
|---|---|
| 1. Preparar la fase nueva | Borrador invisible al público |
| 2. Publicar el cierre y «obra cambiando» | Antes de tocar vallas; retira los tramos afectados |
| 3. Sensores en mantenimiento | Bloquea la validación |
| 4. Mover vallas y paneles | Lista de tareas; personal en el paso |
| 5. Medir y rearmar sensores | - |
| 6. Validar y publicar | Solo con sensores armados y con señal |

Requiere `Fase`, versiones inmutables y persistencia: no abordarlo antes de la entrega.
