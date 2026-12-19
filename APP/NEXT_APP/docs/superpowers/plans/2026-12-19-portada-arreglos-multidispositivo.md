# Portada: arreglos y multidispositivo — plan

> Ejecución directa (sin agentes), en la rama `portada-arreglos`. Pasos con casillas.

**Goal:** aplicar los 9 objetivos del diseño sin bajar Lighthouse.
**Architecture:** cambios locales en `src/modules/landing/viva`, `src/modules/materia`, `src/modules/esqueleto`,
`src/modules/temporadas`; un módulo nuevo `src/lib/movimiento.ts` para la pausa.
**Tech Stack:** Next 16, React 19, CSS, Playwright 1.57.
**Spec:** `docs/superpowers/specs/2026-12-19-portada-arreglos-multidispositivo-design.md`

## Global Constraints

- Lighthouse móvil ≥ 97, CLS 0; texto de arriba sin opacidad 0.
- Marca: sin cajas de aviso, sin mayúsculas, sin «·».
- Movimiento reducido: todo lo nuevo queda quieto.
- Pruebas e2e escritas primero y vistas fallar contra la compilación actual (558f367).

## Review Focus

1. Pausa activada antes de cargar: el héroe y los títulos deben verse enteros (las entradas son finitas, no se pausan).
2. `zoom` en pantallas grandes: el motor debe seguir ubicando las figuras sobre sus anclas (coordenadas de
   `getBoundingClientRect`) y el puntero debe coincidir.
3. Herramientas con filtro y sin él: la elegida siempre está entre las visibles.
4. Reloj de 200 px: nada se corta por `overflow: hidden` (marca, «soluciones.», pie).
5. Proyectos: cambiar rápido de vista no deja la captura vieja con el botón nuevo.

---

### Task 1: Pruebas nuevas (fallan contra 558f367)

**Files:** Create `tests/e2e/portada-arreglos.spec.ts`, `tests/e2e/multidispositivo.spec.ts`.

- [ ] `portada-arreglos.spec.ts`:
  - «las pestañas inactivas de Proyectos tienen contraste de al menos 4,5:1» (color calculado vs fondo; opacidad 1).
  - «cambiar de vista muestra la captura nueva en menos de 900 ms» (clic en la segunda vista → `.pr-lista` con el src nuevo).
  - «la bajada del héroe dice lo que se construye y para quién» (texto exacto).
  - «las tecnologías no se mueven solas» (ninguna animación infinita en `.marcas button`).
  - «el botón del formulario tiene texto visible» (`#ct-abrir` con «Escríbeme un mensaje» visible).
  - «el blog de la portada no muestra cotizaciones» (sin «Bitcoin», «UF», «Dólar» en `#blog`).
  - «sin filtro la órbita muestra 12 herramientas; con filtro, solo las de la categoría».
  - «el pie permite pausar el movimiento y lo recuerda» (botón «Pausar» → `html[data-pausa]`, animaciones infinitas
    pausadas, recarga → sigue pausado y el título del héroe visible).
  - «Fiestas Patrias tiene una ramada en el horizonte del pie» (`?temporada=fiestas-patrias`, `.ramada` visible).
  - «el motor dormido no pide cuadros» (contar `requestAnimationFrame` envuelto en 2 s con la página quieta en una
    sección de reposo: ≤ 2).
  - «las luces del frente son 4».
- [ ] `multidispositivo.spec.ts` (por tamaño: 200×240, 272×340, 320×568, 768×1024, 1920×1080, 3840×2160, 5120×1440):
  - «sin desborde horizontal» en `/`, `/blog`, `/herramientas`, `/juegos`.
  - «en el reloj la marca y el título del héroe entran enteros» (scrollWidth ≤ clientWidth de cada `.linea-r` y de la marca).
  - «en el reloj el pie va en una columna».
  - «en 4K el título del héroe mide al menos 1,8 veces lo que mide en 1920» (zoom).
  - «en 4K el lienzo de partículas pinta a lo más 4,3 MP» (`canvas.width × canvas.height`).
  - «el foco se ve en cada control del héroe al recorrerlo con Tab en 1920×1080».
- [ ] Correr contra el servidor local con la compilación actual y anotar las que fallan (todas las de arriba salvo
  desborde y foco, que ya deberían pasar).

### Task 2: Movimiento pausable — `src/lib/movimiento.ts`, `TemaInicial.tsx`, `Pie.tsx`, `pie.css`

- [ ] `pausado(): boolean`, `sinMovimiento(): boolean`, `pausarMovimiento(v: boolean): void`, evento `"movimiento"`;
  `vigilarAnimaciones()` pausa con la Web Animations API las animaciones de iteraciones infinitas y las que empiecen
  después (`animationstart`).
- [ ] Script inicial: `localStorage["movimiento-pausado"] === "1"` → `data-pausa="1"` antes de pintar.
- [ ] Fila en el pie: «Movimiento» + botón «Pausar»/«Reanudar».

### Task 3: Motor — `motor.ts`, `Materia.tsx`

- [ ] Dormido: no reprograma `requestAnimationFrame`; `despertar()` lo reanuda.
- [ ] `quietud(v)`: modo quieto en caliente (un cuadro por cambio), usado por la pausa.
- [ ] Observador con `["data-tema", "data-temporada"]`.
- [ ] 4 luces del frente.
- [ ] Tope de píxeles: `dpr = min(dprMax, sqrt(4.2e6 / (W*H)))`.

### Task 4: Héroe, Proyectos, Contacto, Blog — archivos de `landing/viva`

- [ ] Héroe: bajada; sin `flota`; escenario móvil 210 px; rotación respeta `sinMovimiento()`.
- [ ] Proyectos: `--mut`; revelado rápido tras la primera vez y sin la espera de 320 ms.
- [ ] Contacto: texto visible; `motor.pausar` con el diálogo.
- [ ] Blog: sin cotizaciones en la portada; español primero; tambor más bajo; respeta la pausa.

### Task 5: Herramientas — `Herramientas.tsx`

- [ ] Visibles: sin filtro 12 (destacadas + catálogo), con filtro su categoría; posiciones recalculadas por conjunto;
  la elegida siempre visible; el giro respeta la pausa.

### Task 6: Fiestas Patrias — `fiestas-patrias/` 

- [ ] Escena SVG de ramada en el horizonte, con tema claro y movimiento reducido.

### Task 7: Multidispositivo — CSS de `esqueleto`, `viva`, `materia`

- [ ] Reglas ≤ 300 px (marca, título, herramientas, blog, pie).
- [ ] `zoom` por tramos en cabecera, `main` y pie.
- [ ] Costura del fondo en 4K.

### Task 8: Compilar, suite, revisión de Codex, despliegue

- [ ] Compilar; correr las dos specs nuevas y las de la portada (`viva-*`, `temporadas*`); suite completa.
- [ ] Capturas en los 9 tamaños + tema claro; Lighthouse móvil en producción tras desplegar.
- [ ] Revisión final con Codex (gpt-6.3-astra, xhigh, solo lectura); arreglos importantes con prueba primero.
- [ ] Fusionar en `main` local y desplegar.
