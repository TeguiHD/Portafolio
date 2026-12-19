# Portada: arreglos de la revisión de Astra y multidispositivo (fase 1)

Fecha: 19-12-2026. Aprobado por el dueño en la conversación: «Sí, haz los arreglos y las direcciones que indicó Astra.
Me gusta el A, pero esto debe entender el multidispositivo: celulares, tablets, computadores, televisiones, pantallas de
cine, pantallas más grandes, pantallas más chicas de reloj».

## Intención

Antes de la maqueta 3D (dirección A, fases 2–4), corregir lo que la revisión de diseño de GPT 6.3 Astra encontró flojo
en la portada y hacer que el sitio se vea bien desde un reloj (200 px) hasta una pantalla 8K. Es la base sobre la que se
monta la esquina 3D: lo que se arregla aquí no se rehace después.

Fuente: `/tmp/…/astra/propuesta-astra.md` (crítica, sección 1). Las tres afirmaciones de código de Astra se comprobaron
en el repositorio: pestañas con `opacity: .32`, motor que pide cuadros dormido, observador sin `data-temporada`.

## Objetivos

1. **Proyectos.** Pestañas inactivas con `color: var(--mut)` y opacidad 1 (hoy 2,55:1; con `--mut` 7,59:1). Al cambiar
   de proyecto o de vista después de la primera aparición, la captura nueva se muestra ~250 ms después de cargar (hoy
   1 350 ms + 320 ms de espera previa). La primera aparición conserva su armado lento.
2. **Motor de partículas.** Dormido no pide cuadros (se reanuda al despertar). El observador de colores vigila también
   `data-temporada`. Luces difusas del frente de 9 a 4.
3. **Héroe.** Bajada nueva: «Creo tiendas online, sistemas internos y herramientas web a medida para empresas en Chile.»
   Las tecnologías dejan de flotar solas (siguen reaccionando al cursor, foco y toque). En celular el escenario baja de
   280 px a 210 px.
4. **Contacto.** El botón que abre el formulario lleva texto visible: «Escríbeme un mensaje». Con el diálogo abierto, el
   motor se pausa.
5. **Blog en la portada.** Sin la línea de cotizaciones (queda en /blog). Los titulares en español van primero. La
   sección es más baja.
6. **Herramientas.** Sin filtro, la órbita muestra 12 (las destacadas y luego el orden del catálogo); con filtro, solo
   las de esa categoría. «Ver las 34» se mantiene. La lista del celular no cambia.
7. **Pausar el movimiento (WCAG 2.2.2).** En el pie, siempre: «Movimiento» con «Pausar» / «Reanudar», recordado en
   `localStorage` (`movimiento-pausado`) y aplicado antes de pintar (`html[data-pausa]`). Pausa las animaciones CSS
   infinitas (Web Animations API, también las que empiezan después), deja el motor en modo quieto (un cuadro por
   cambio), detiene la rotación del héroe, el giro de la órbita y el tambor del blog.
8. **Fiestas Patrias.** El horizonte del pie deja de estar vacío: una ramada con banderitas y guirnaldas, en SVG, como
   las demás escenas.
9. **Multidispositivo.**
   - Reloj (≤ 300 px de ancho): la marca entra completa, el título del héroe no se corta, la lista de herramientas apila
     ícono y texto, el blog esconde las miniaturas, el pie va en una columna.
   - Pantallas grandes (≥ 2400 × 1350 px CSS): el contenido escala en proporción con `zoom` por tramos (1,25; 1,5; 2;
     3; 4) para conservar la composición de 1920 × 1080. El lienzo de partículas no se escala.
   - Motor: tope de píxeles del lienzo (≈ 4,2 MP) para que 4K/8K no pinten 8–33 MP por cuadro.
   - Televisor y control remoto: todo lo interactivo se recorre con el teclado y muestra el foco.
   - La costura vertical del fondo en 4K (x ≈ 1680 px) desaparece.

## No objetivos

- Nada de 3D ni de la maqueta: eso es la fase 2 (prueba visual) y siguientes.
- No se rediseñan secciones; se corrigen.

## Anti-objetivos

- Que algo de esto baje la nota de Lighthouse móvil (hoy 97–99, CLS 0) o deje texto de arriba con opacidad 0.
- Que la pausa deje elementos a medio entrar (las animaciones de entrada son finitas y no se pausan).

## Restricciones

Reglas de marca (sin cajas de aviso, sin mayúsculas, sin «·»), CSP con nonce, movimiento reducido respetado, pruebas
Playwright antes del código, una compilación por tanda.

## Enfoques

- **Elegido: corregir en su lugar**, archivo por archivo, con pruebas e2e nuevas (`portada-arreglos.spec.ts`,
  `multidispositivo.spec.ts`).
- Descartado: rehacer la portada junto con la maqueta. Mezcla riesgos y retrasa arreglos baratos y medibles.
- Para las pantallas grandes se descartó convertir todos los `px` a unidades fluidas (cientos de reglas) en favor de
  `zoom` por tramos sobre la cabecera, el contenido y el pie (Baseline 2024).

## Decisiones mías

- 12 herramientas en la órbita (Astra: 8–12) porque la órbita interior admite 8 y la exterior luce mejor con más.
- La pausa vive en el pie junto a «Adornos», con el mismo estilo de fila.
- Escalones de `zoom` por el menor de ancho/1920 y alto/1080, para que una ultraancha (5120 × 1440) no se agrande de más.
