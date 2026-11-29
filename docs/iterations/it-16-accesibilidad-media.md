# IT-16 · Accesibilidad: prioridad media de `correcciones2.md`

| Estado | Depende de |
|---|---|
| Hecha | IT-15 |

## Objetivo

Aplicar los hallazgos de prioridad media de [correcciones2](../correcciones2.md) y **C2-28** (paso a paso), que se sube de prioridad porque la propuesta lo promete (§7, «un paso cada vez»).

## Qué se aplica y qué no

| Hallazgo | Decisión | Cambio |
|---|---|---|
| C2-05 | DF-100 | Textos largos que se parten, rejillas que no imponen anchos mínimos mayores que la pantalla; la prueba a 320 px y al 200 % queda en la matriz manual |
| C2-06 | **Aplazar** (DF-101) | Igual que C-24: la propuesta pide paneles bilingües, no la web |
| C2-07 | DF-102 | «Qué escuchar»: siguiente paso, recorrido completo o peligros y vigencia |
| C2-08, C2-23 | DF-103 | Una sola región que anuncia **resúmenes** cuando cambian; con datos ya confirmados, «sin conexión» solo tras dos fallos seguidos; anuncio de «Conexión restablecida» |
| C2-09 | DF-104 | Teléfono (`type="tel"`) y correo (`type="email"`) en campos separados |
| C2-10 | DF-105 | Aviso fijo en el formulario: no es urgente, plazo de revisión, 112 y llamada a la obra |
| C2-11 | DF-106 | `prefers-reduced-motion`; el pitido de gestión sigue apagado por defecto y se rotula como elección |
| C2-12 | DF-107 | Cada paso de «Desde aquí» dice su estado con palabras |
| C2-13 | DF-108 | El plano lista cada punto con su referencia física y explica cómo leerlo |
| C2-20 | DF-109 | Aviso sonoro: indicador visual **fijo** y vibración; junto al teléfono, cómo pedir ayuda por escrito |
| C2-21 | DF-110 | Lectura fácil también en «Antes de empezar», en los motivos y en el aviso previo; los pictogramas siguen pendientes (S-06) |
| C2-22 | DF-111 | Área mínima de 44 px en controles y 8 px entre ellos, también en casillas y enlaces de botón |
| C2-24 | DF-112 | Tres tarjetas: emergencia (112), personal de obra y aviso no urgente |
| C2-25 | DF-113 | Los carteles reservan el espacio del código NaviLens y marcan la zona NFC |
| C2-28 | DF-114 | Preferencia «Paso a paso»: un paso cada vez, con «Paso anterior» y «Paso siguiente» |

## Terminada cuando

- [x] Pruebas en verde en tres ejecuciones completas seguidas (DF-99), `npm run build` y `npm run build:autonomo` correctos.
- [x] `correcciones2.md` actualizado.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C2-24, C2-20, C2-09, C2-10 | Tarjetas de contacto, `enlaceTel`, campos de teléfono y correo, recuadro de límites | La prueba heredada C-28 busca los campos nuevos |
| C2-07, C2-28 | `resumirParaVoz` con nivel y paso actual; preferencia `pasoAPaso` con navegación | «Solo el siguiente paso» lee el que se ve en «Paso a paso» |
| C2-21, C2-12, C2-13 | `src/web/facil.ts` (`REGLA_FACIL`, `motivoFacil`, `ESTADO_EN_PALABRAS`); casilla en la portada; «Estado: …»; referencias bajo el plano | Pictogramas pendientes (S-06) |
| C2-08, C2-23 | Regiones `.solo-lector` con resúmenes; `usePublicacion` con dos fallos seguidos, reintento a los 0,8 s y `restablecidaEn` | Sin datos confirmados se sigue avisando al primer fallo, como pedían las pruebas heredadas de carteles |
| C2-20, C2-25, C2-11, C2-22, C2-05 | Vibración y recuadro fijo; reserva NaviLens y zona NFC; `prefers-reduced-motion`; 44 px; reflujo | La reserva y la zona NFC se imprimían con el tamaño genérico de `.panel p`: selector corregido. Reflujo a 320 px y 200 % sin probar en navegador |
| C2-06 | Aplazado | DF-101 |
| Pruebas | 8 nuevas; **203/203 en tres ejecuciones completas seguidas**. `npm run build` y `npm run build:autonomo` correctos | - |
