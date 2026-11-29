# IT-05 · Móviles reales y maqueta

| Estado | Ventana | Roles | Depende de |
|---|---|---|---|
| **Preparada.** Pruebas físicas aplazadas a la fase de pruebas (decisión del 28/11); la regla del cortafuegos se creará entonces | Fase de pruebas, antes del domingo a las 20:00 (preparación el sábado desde las 14:47) | D, E y equipo | [IT-03](it-03-rutas-y-avisos.md), [IT-04](it-04-pantallas-y-senal.md), [IT-06](it-06-gestion-y-vigencia.md), [IT-09](it-09-vigencia-y-sensor.md) e [IT-10](it-10-pantallas-y-carteles.md) |

## Objetivo

Ensayar la demo completa con aparatos, papel y espacio reales antes de enseñarla a nadie.

## Tareas

| Tarea | Rol | Qué | Tam. | Estado |
|---|---|---|---|---|
| TA-09 | D | Red, certificado, QR, voz y sensores en móviles | M | Servidor y certificado comprobados en el ordenador. **Ningún móvil probado** |
| TA-10 | E y equipo | Paneles a tamaño real y maqueta | G | Impresión ajustada a A3. **Sin imprimir ni montar** |
| TA-11 | E | Confirmar quién prueba el domingo y a qué hora | P | Pendiente. Hacerla ya |

## Preparado el 28/11

| Comprobación en el ordenador de la demo | Resultado |
|---|---|
| Certificado propio | Creado con la dirección de la Wi-Fi de ese momento; caduca el 5/12 |
| HTTP (3000) y HTTPS (3443) desde Linux, también por la dirección de red | Responden |
| Desde Windows por `localhost` | Responden |
| Desde Windows por la dirección de red | No responden. No demuestra nada sobre los móviles: el equipo puede no alcanzarse a sí mismo así |
| Cortafuegos de Hyper-V para WSL (modo espejo) | **Entrada bloqueada y sin regla para AquaPath: es de esperar que los móviles no conecten hasta crearla** |
| Perfil de la Wi-Fi | Público |
| Letra impresa antes | 0,8 cm en la indicación: [F-14](../fallos.md#f-14), corregido |
| Letra impresa ahora, medida en el PDF | 2,9 cm en la indicación, en A3 |
| Once carteles en A3, también en los recorridos con el texto más largo | Una hoja cada uno |

## Hoja de campo

### 1. Red

1. Usar el punto de acceso de un móvil: la Wi-Fi de una sala puede aislar los aparatos entre sí.
2. En **PowerShell como administrador**, abrir los dos puertos (regla **no probada**):

```powershell
New-NetFirewallHyperVRule -Name AquaPath -DisplayName "AquaPath demo" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 3000,3443
```

La regla permite entrar a cualquiera que esté en esa red. Usar una red propia y quitarla al terminar (paso 6).

### 2. Arrancar

En la carpeta del proyecto. **Repetir el certificado si se cambia de red.**

```bash
npm run certificado
```

```bash
AQUAPATH_PIN=<seis cifras> npm run demo
```

La terminal muestra las direcciones «En la red».

| Aparato | Abre |
|---|---|
| Móviles del público y códigos impresos | `http://<dirección>:3000` (sin aviso de certificado) |
| Móvil sensor | `https://<dirección>:3443/gestion/baliza` (aceptar el certificado) |
| Móvil del aviso sonoro | `http://<dirección>:3000/aviso/T-04` |
| Gestión | `http://localhost:3000/gestion` en el ordenador |

Por HTTP el PIN viaja sin cifrar: en otros aparatos, entrar en gestión por HTTPS.

### 3. Imprimir

1. Rellenar antes las flechas con la [tabla de IT-04](it-04-pantallas-y-senal.md) y reiniciar el servidor.
2. Abrir **Carteles** y poner en «Dirección que abrirán los móviles» `http://<dirección>:3000`. El aviso sobre la dirección debe desaparecer. Los paneles solo salen con el servidor respondiendo.
3. Imprimir en **A3, escala 100 %**, con gráficos de fondo si el diálogo lo pregunta.
4. Medir con regla: mayúscula de la indicación **2,8 cm o más**; código de unos **8 cm**.

Si la dirección cambia después, los códigos impresos dejan de funcionar: fijar la red antes de imprimir. Sin impresora A3, «ajustar a la página» en A4 deja las letras al 70 % (la indicación se leería a unos 1,4 m): decirlo.

### 4. Móviles

Anotar modelo, sistema y navegador. M-01 a M-10 son las de [pruebas](../pruebas-y-demo.md) §3.

| Id | Prueba | Pasa si | Android | iPhone |
|---|---|---|---|---|
| M-01 | Abrir la web por la red | Carga el punto | | |
| M-02 | Leer cada QR impreso a 0,5 y 1 m | Abre el punto correcto | | |
| M-03 | Aceptar el certificado | Se llega al sensor por HTTPS | | |
| M-04 | «Escuchar» | Voz en castellano | | |
| M-05 | Armar y volcar el móvil, 5 veces | 5 retiradas; anotar segundos | | |
| M-06 | 10 min quieto con ruido y pasos | Anotar falsas alarmas y si aparece «sin datos de movimiento» | | |
| M-07 | Pantalla 10 min con el sensor armado | No se apaga ni pierde señal | | |
| M-08 | Cerrar la pestaña del sensor | «Sin comprobar» en unos 30 a 40 s | | |
| M-09 | Aviso sonoro con ruido de calle | Se entiende a 2 m | | |
| M-10 | Modo avión con un punto abierto | Dice «sin confirmar» y no invita a seguir | | |
| M-11 | Cabecera, tipografía y botones en pantalla pequeña | Nada se corta ni obliga a desplazarse de lado | | |
| M-12 | Leer un punto al sol, en tema normal y alto contraste | Se lee la instrucción | | |
| M-13 | Primera carga por la red | El texto se lee desde el principio | | |
| M-14 | «Reiniciar demo» con el sensor armado | El móvil avisa y pide armarlo | | |
| M-15 | Cortar la red del sensor y pulsar desarmar | Dice que sigue armado | | |
| M-16 | Aviso urgente desde un móvil, cronometrado (A-14) | Visible en público en menos de 5 min | | |
| M-17 | Medir y validar un tramo en el móvil, con coma decimal | Se publica y queda el nombre de quien declara | | |
| M-18 | Cortar la red del sensor, golpearlo y recuperar la red | «Aviso sin enviar» y, al volver, el tramo se retira | | |
| M-19 | Denegar el permiso de movimiento, o abrir el sensor por HTTP, y armar | No queda armado y lo explica | | |
| M-20 | Bloquear el móvil 5 minutos con un punto abierto, quitar la red y desbloquear | «Comprobando» o «sin confirmar» antes de dar nada por vigente | | |

### 5. Maqueta y ensayo

1. Reunir: vallas simuladas (sillas o caballetes con cartón), paneles de ambos sentidos, franja de 40 cm, flecha en relieve, esterilla de botones, móvil sensor y móvil de aviso sonoro.
2. Montar el recorrido con sitio para girar donde los datos dicen que lo hay.
3. Hacer el guion de [la demo](../pruebas-y-demo.md) §6 dos veces seguidas, cronometrado, y anotar cada tropiezo.
4. Fotografiar, sin caras.

### 6. Al terminar

Quitar la regla, en PowerShell como administrador:

```powershell
Remove-NetFirewallHyperVRule -Name AquaPath
```

## Terminada cuando

- [ ] Tabla M rellena, con modelo y sistema de cada móvil.
- [ ] Un cartel impreso y medido.
- [ ] Cada QR impreso abre su punto, comprobado por una segunda persona.
- [ ] Guion completo sin intervención en el código.
- [ ] Fallos nuevos anotados en [fallos](../fallos.md) con su gravedad.
- [ ] Personas para probar confirmadas, o dicho que no las hay.

## Si algo no funciona

| Problema | Salida |
|---|---|
| El móvil no conecta | Comprobar la regla, que ambos están en la misma red y la dirección; probar otro punto de acceso |
| Sin datos de movimiento | «Armar solo para simular» y botones, dicho en voz alta |
| No hay impresora A3 | A4 al 70 %, declarado |

## Registro

| Fecha y hora | Móvil | Prueba | Resultado | Qué se hizo |
|---|---|---|---|---|
| | | | | |
