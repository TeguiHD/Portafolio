# La esquina en la portada (fase 3)

Fecha: 19-12-2026. Aprobado por el dueño en la conversación: «Me gusta, sigue con la fase 3 como propones». La propuesta
aprobada: las partículas de la portada forman la silueta de la esquina y se funden en la maqueta; las pestañas
«Tiendas y sitios / Sistemas internos / Herramientas» iluminan su local; la maqueta carga después del texto; en el reloj
queda la versión de partículas. El orden aprobado antes (fases 1–4) incluye «sus temporadas y su versión en el pie».

## Intención

Que la portada tenga una imagen propia y recordable, hecha a mano, sin perder lo que el dueño ya valora (la materia de
partículas que dibuja íconos y logos) ni la nota de Google (Lighthouse móvil ≥ 97). La esquina cuenta en una mirada lo
que se vende: una florería (tiendas online), unas oficinas con la «n» (sistemas internos) y un taller (herramientas).

Fuente visual: la prueba aprobada en `~/Documentos/Paginas/esquina-prueba/` (2 vueltas con GPT 6.3 Astra). Astra sigue
siendo quien decide la apariencia 3D; la integración, las pruebas y el rendimiento son míos.

## Objetivos

1. **La maqueta en el héroe.** Ocupa el lugar del dibujo de partículas (`#ancla-marca`), con el mismo tamaño (sin salto
   de diseño). Se dibuja con WebGL2 dentro de un Worker (`OffscreenCanvas`): el hilo principal no hace el trabajo pesado
   (geometría, horneado de luz, sombreado).
2. **La entrada.** La materia arranca como hoy (dibuja el sitio, el panel o el QR). Cuando la maqueta tiene su primer
   cuadro, las partículas vuelan a su silueta (~1 s) y la maqueta aparece encima con un fundido de 0,6 s mientras las
   partículas se apagan. Con movimiento reducido o pausado, la maqueta aparece de una vez, sin vuelo.
3. **Las pestañas iluminan su local.** Al elegir (o al rotar cada 4,2 s) se ilumina la florería, las oficinas o el
   taller y los otros dos bajan un poco, con una transición de ~0,4 s. El tratamiento visual lo diseña Astra. Pasar el
   cursor (o tocar) un local elige su pestaña, igual que un clic en ella. Las pestañas siguen siendo el control
   accesible; el lienzo es decorativo (`aria-hidden`).
4. **Los logos siguen siendo materia.** Al señalar una tecnología, la maqueta se desvanece (0,25 s), las partículas
   reaparecen en su silueta y forman el logo; a los 5,2 s vuelven a la silueta y la maqueta reaparece. Así la esquina se
   lee como hecha de la misma materia.
5. **Día y noche de Santiago.** De noche (sol bajo el horizonte en Santiago, calculado con la fecha, no con la zona del
   equipo) las ventanas se encienden. Se revisa cada minuto con la página abierta. El reloj del pie usa el mismo cálculo
   (hoy dice «De noche» desde las 18:00 aunque en diciembre el sol se pone ~20:50).
6. **Temporadas.** La maqueta se viste con la temporada activa (`html[data-temporada]`): Navidad (guirnalda, estrella,
   regalo), Año Nuevo, San Valentín, Pascua, Fiestas Patrias y Halloween, con 1–3 piezas cada una. Si el visitante
   apaga los adornos, la maqueta vuelve a su versión de siempre sin recargar.
7. **Versión en el pie.** La esquina, chica, sobre la línea del horizonte del pie en todas las páginas, con la hora
   (día/noche) y la temporada. Es una imagen pregenerada (WebP, ancho y alto fijos, `loading="lazy"`), no WebGL: no suma
   JavaScript a cada página. Se oculta en el reloj.
8. **Tema claro y oscuro.** La maqueta va sobre fondo transparente y se ve bien en los dos. Cambiar el tema con la página
   abierta la repinta.

## Respaldo: cuándo NO hay maqueta (queda la materia de hoy)

- Pantallas de reloj (menos de 300 px de ancho).
- Sin `OffscreenCanvas` con WebGL2, si el Worker no arranca o si la tarjeta gráfica pierde el contexto (no se reintenta
  en esa visita).
- Con ahorro de datos (`navigator.connection.saveData`).
- Dentro de una ventana del modo escritorio.

En todos los casos el héroe funciona igual que hoy, con las tres figuras de partículas.

## Rendimiento

- Nada cambia antes del primer pintado: el título sigue siendo el LCP. El módulo se pide después de `load`, en tiempo
  ocioso, igual que el motor de partículas, y solo si el héroe está a la vista.
- Peso diferido objetivo: ≤ 25 KB comprimidos (escena + Worker). Sin three.js ni dependencias.
- Presupuesto de Astra: ≤ 18 000 triángulos, ≤ 4 llamadas de dibujo, horneado ≤ 150 ms (en el Worker).
- Quieta, la maqueta no dibuja cuadros. Lo que se mueve (una ventana, el volantín) va a ≤ 20 cuadros por segundo, solo
  con el héroe a la vista, la pestaña visible y sin pausa ni movimiento reducido.
- Con la maqueta visible, la materia del héroe queda apagada y el motor duerme: el héroe cuesta menos que hoy.
- Resolución: DPR máx. 1,25 en celular y 1,5 en PC, y nunca más de ~4,2 MP (pantallas de cine), como el motor.
- Equipos modestos (≤ 4 núcleos o ≤ 4 GB): calidad «modesta» (menos muestras de horneado, sin antialias).

## Multidispositivo

- Reloj: sin maqueta (ver respaldo). Pie sin la esquina.
- Celular: el escenario mide ~200 px de alto; el encuadre de Astra se adapta al aspecto. Tocar un local lo elige.
- Tablet, PC: como en la prueba (560 × 460 aprox.).
- TV, 4K y cine: el lienzo mide el ancla con `currentCSSZoom` (lección de la fase 1) y respeta el tope de píxeles.

## Enfoques considerados

- **A. WebGL2 propio en un Worker (elegido).** La escena de Astra ya existe sin dependencias; en el Worker no compite con
  el hilo principal ni con la nota de rendimiento. Costo: más código propio y depender de `OffscreenCanvas` (Chrome,
  Edge, Firefox 105+, Safari 17+); sin él, queda la materia.
- **B. WebGL2 en el hilo principal.** Más simple, pero el horneado y la compilación de sombreadores son tareas largas que
  Lighthouse cuenta como bloqueo. Descartado.
- **C. Imagen pregenerada en el héroe.** Liviana, pero no se ilumina por pestaña, no se funde con la materia y podría
  volverse el LCP. Se usa solo para el pie.
- **D. three.js.** ~150 KB para una cámara fija y una escena chica. Queda para el juego (fase 4).

## No objetivos

- Mover la cámara con el cursor (la cámara fija permite descartar caras ocultas y repintar por partes).
- Abrir los locales por dentro, escenas en las páginas de servicio, conectar con Proyectos: quedan para después.
- El juego «Puerto Lumbre» (fase 4).

## Antiobjetivos (fallaría aunque funcione)

- Que baje la nota de Lighthouse móvil de la portada de 97, o que aparezca salto de diseño.
- Que la maqueta tape o reemplace el texto que vende, o que el héroe quede sin sus tres opciones cuando no hay WebGL2.
- Que se vea como un paquete de modelos genéricos o como «kit de IA».
- Que algo se mueva con la pausa puesta o con movimiento reducido.

## Decisiones mías (para revisar)

- Worker con `OffscreenCanvas` en vez del hilo principal (rendimiento).
- Pasar el cursor por un local elige su pestaña; no navega (el enlace sigue en la frase de abajo).
- Logos: la maqueta se disuelve en partículas y vuelve (objetivo 4).
- El pie usa imágenes pregeneradas por un script (`scripts/esquina-pie.mjs`), no WebGL.
- Noche = sol bajo el horizonte en Santiago (cálculo astronómico simple); el reloj del pie pasa a usarlo.

## Lo que queda al constructor

Los nombres internos, el protocolo de mensajes con el Worker, el tamaño exacto de la esquina en el pie y su posición
sobre el horizonte (con capturas), y cómo se miden las pruebas visuales.

## La esquina se toca (20-12-2026)

El dueño la vio como «una imagen renderizada en 3D»: se miraba y no respondía. Ahora es la protagonista del héroe.

- **Se gira** arrastrándola, con inercia y vuelta a su pose. Con el dedo, hacia el lado la gira y hacia arriba o abajo baja la página (`touch-action: pan-y`).
- **Se deshace** al tocarla, desde el punto tocado, en partículas de su propio color que forman la figura del local (tienda, sistema o herramienta) y se vuelve a armar. Otro toque adelanta la vuelta.
- **Responde al cursor**: se inclina hacia él en todo el héroe y el local de abajo se levanta y elige su pestaña. Qué local es lo decide la profundidad, en el Worker.
- **Con teclado**, pulsar una pestaña hace lo mismo que tocar su local; las flechas solo eligen. El lienzo sigue siendo un adorno para los lectores de pantalla.
- **Con menos movimiento**, el toque elige y el arrastre la gira sin inercia; no hay partículas.
- Una pista dibujada a mano («Gírala o tócala») y un giro corto de saludo lo cuentan una vez; desaparecen con el primer toque.

El lienzo se sale del ancla hacia arriba (nunca sobre un botón) y, en pantallas anchas, hacia el margen derecho.
