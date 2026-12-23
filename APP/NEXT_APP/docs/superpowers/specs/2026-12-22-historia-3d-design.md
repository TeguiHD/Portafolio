# La historia 3D de la portada: «Un pedido a las 22:47»

Pedido del dueño (22-12-2026): elementos 3D que cuenten una historia al deslizar, con perspectivas que cambian, más pulidos e
interactivos; que vuelvan las partículas; arreglar el bot de cuatro en línea; más optimización y, de a poco, otro juego. Gustó: los
juegos chilenos (volantines, pichanga) y el pool por su perspectiva. Decide quien programa (instrucción vigente del dueño).

## Idea

El titular promete «Tu negocio, abierto también en internet». La historia lo muestra, entre el héroe y los proyectos: una noche en
el barrio, contada por una cámara que vuela. Todo avanza y retrocede con el scroll.

| Paso | Hora | Cámara | Qué pasa |
|---|---|---|---|
| 1 Tu local ya cerró | noche | aérea que baja al frente | la florería se arma de partículas; baja la cortina |
| 2 Alguien elige flores | noche | de costado, dentro de la casa | del teléfono sale el catálogo: **la persona elige el ramo** |
| 3 El pedido viaja solo | noche | a ras de calle, siguiendo la luz | un hilo de partículas va a la florería; imprime la etiqueta |
| 4 Abres con la venta hecha | amanece | interior del local | sube la cortina, se arma el ramo elegido |
| 5 Llega a la puerta | día | al lado de la bicicleta | el reparto cruza la calle; abren la puerta |
| 6 El barrio completo | la del tema | se eleva | aparecen los demás lugares con su nombre: es el mapa del sitio |

El ramo elegido (girasoles, rosas o lirios) sigue en los pasos 3 a 6, en el dibujo y en el texto.

## Decisiones

- **Mismo Worker y mismo contexto WebGL** que las maquetas: los lugares del paso 6 son los que ya existen, sin armarlos dos veces.
  Se agrega un sombreado en perspectiva (el actual es isométrico) con niebla, armado por partículas y calles entre los lugares.
- **La posición manda, no el reloj**: `src/modules/viaje/guion.ts` (puro, probado) dice para cada avance de 0 a 1 la cámara, la hora y
  la pose de cada pieza. Un resorte en el Worker suaviza los saltos de la rueda del mouse.
- **El texto es HTML normal** en una lista de seis pasos; el lienzo va fijo detrás (`position: sticky`) y es un adorno. Sin WebGL,
  con «menos movimiento» o con ahorro de datos, cada paso muestra su lámina en el mismo espacio: nada salta.
- No arranca al cargar: espera a que la persona empiece a bajar. Así no le cuesta nada al primer pintado.
- Un enlace «Saltar la historia» y los botones del héroe llevan directo a lo demás.
- Las maquetas de cada sección acompañan el texto (quedan fijas mientras se lee) y cambian de ángulo al bajar.
- Vuelven las partículas donde cuentan algo: arman el barrio, llevan el pedido y, en el héroe, un botón deshace la esquina.

## Límites

Lighthouse móvil ≥ 97. Cuadros medidos: si la gráfica se atrasa, baja la densidad. Teléfono: densidad ≤ 1,25 y encuadre propio
(el texto abajo, la escena arriba). Nada afirma algo que el dueño no haya dicho: es una historia, no un caso real.
