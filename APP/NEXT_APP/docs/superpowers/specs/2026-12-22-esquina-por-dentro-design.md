# La esquina por dentro: se toca, se entra y se descarga

Fecha: 22-12-2026. Pedido del dueño (21-12): «cuando le hago clic, después hace un icono. No hay como interactividades dentro
del modelo 3D. Falta también mejoras. Quizás también encontrar como una ruta al modelado 3D y incorporarlo». Las decisiones
son mías, con su permiso; la forma de la maqueta la hizo GPT 6.3 Astra sobre la escena que ya existía.

## Qué cambia en la portada

- **Tocar ya no la deshace.** Once cosas responden a su manera (`COSAS` en `src/modules/esquina/equipo.ts`): flores, toldo,
  cortina, llave, grifo, colectivo, farol, árbol, ventanas (una por una, o todas desde la «n.»), chincoles y volantín.
- **Se entra a cada local.** Una fachada libre o la pestaña acercan la cámara (0,9 s). Se sale tocando la calle, la misma
  fachada, la misma pestaña, con «Ver toda la esquina», con Escape o bajando la página. Mientras la cámara está adentro el
  héroe no cambia de pestaña solo.
- **El farol cambia la hora** hasta que se recarga la página: manda quien lo tocó, no el reloj de Santiago.
- **La cuenta.** «3 de 11 cosas», un rato y en el rincón. Con las once, la esquina se deshace en la «n.» y vuelve a armarse:
  la figura de partículas queda como premio y no como respuesta a todo.
- Con el dedo, lo chico (grifo, aves, farol) tiene 15 px de tolerancia alrededor.
- Con menos movimiento, todo pasa a su posición final sin animarse.

## /3d, el taller

La misma escena con todo a la vista: deslizador de malla a luz, letrero con el nombre del visitante (18 caracteres), hora,
temporada, acercarse, y un botón por cada cosa (es la versión con teclado y lector de pantalla del lienzo de la portada).

- **Se descarga** en GLB (con el letrero puesto; comprobado en Blender 5.3 y con el validador de Khronos: sin errores) y en
  PNG de 2000 px sin fondo. `public/3d/esquina.glb` es la misma, 1 a 50, para ponerla sobre una mesa con `/ar`.
- **El enlace con letrero** lleva el nombre después del `#`: el navegador no lo manda al servidor.
- **La ruta para aprender**: seis pasos con una práctica sobre esta maqueta y una fuente oficial cada uno.
- Sin WebGL2 en un Worker queda la imagen y el modelo para descargar. En un reloj, la imagen y el texto.

## Rendimiento

- La escena pasó de 30,6 a 39,5 KB comprimidos, siempre después de la carga. El presupuesto de 25 KB de la fase 3 queda
  reemplazado: nada de esto se pide antes del primer pintado.
- El Worker no pide un cuadro si la gráfica no terminó el anterior (`fenceSync`). Medido: en una gráfica integrada un cuadro
  de cerca toma 3 ms; dibujando por software, 500 ms, y antes de este cambio los cuadros se acumulaban hasta pegar la página.
- Si cuatro cuadros seguidos salen tarde, se dibuja al 70 % y después al 50 % de los píxeles.

## Pruebas

`tests/e2e/portada-esquina.spec.ts` (tocar, farol, entrar y salir, once cosas, menos movimiento) y `tests/e2e/taller-3d.spec.ts`.
