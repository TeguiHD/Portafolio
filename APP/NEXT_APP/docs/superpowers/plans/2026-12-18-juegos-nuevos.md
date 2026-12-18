# Juegos nuevos (parte B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sumar Buscaminas, Sudoku, Damas y Reversi a /juegos, hechos aquí y con la estética y estructura de los actuales.

**Architecture:** Cada juego en `src/modules/juegos/<juego>/`: un motor puro (sin DOM) con pruebas de lógica, un
componente cargado con `next/dynamic` desde `registro.ts`, y un Worker para el bot cuando hay rival. Damas y Reversi
usan el armazón `Partida`; Buscaminas y Sudoku, un armazón nuevo `Solitario` (sin bot: tiempo, mejores tiempos).

**Tech Stack:** Next 16 App Router, React 19, TypeScript, Playwright (pruebas de lógica en Node y de página).

**Spec:** `docs/superpowers/specs/2026-12-18-temporadas-juegos-ia-design.md`, sección 2.

## Global Constraints

- Español en toda la interfaz; sin emojis como íconos, sin rótulos en mayúsculas, sin «·» entre datos.
- Colores por variables del sitio (`--txt`, `--mut`, `--acento`, `--linea`, `--sup`); `--bot` para el rival.
- Tableros: roving tabindex con `moverEnRejilla`, nombre accesible por casilla, anuncios en `.pt-anuncio`.
- Movimiento solo con transform/opacity; con `prefers-reduced-motion`, sin animaciones de piezas.
- Guardado con `almacenSeguro`/`guardarEstado`/`leerEstado` (validadores estrictos); marcador por nivel.
- Nada de dependencias nuevas: motores propios.
- A 360 px y a 1280 px nada desborda; el tablero nunca baja de 280 px.

## Review Focus

1. Partida guardada corrupta o de una versión vieja → se descarta y empieza una nueva, sin romper la página.
2. Buscaminas experto «sin adivinar» que tarda demasiado en generarse → tope de intentos y respaldo, sin congelar.
3. Damas: captura múltiple con dama voladora que no puede saltar dos veces la misma pieza ni pasar por encima de una ya comida.
4. Reversi: turno sin jugadas (pasa) y fin cuando nadie puede jugar.
5. Sudoku del día: el mismo para todos el mismo día de Chile, aunque el equipo esté en otra zona horaria.

---

### Task 1: Armazón `Solitario` y tiempos

**Files:** Create `src/modules/juegos/comun/Solitario.tsx`, `solitario.css`; Modify `src/modules/juegos/comun/marcador.ts`;
Test `tests/e2e/juegos-comun-logica.spec.ts`.

- Produces: `anotarTiempo(a, juego, clave, segundos): { mejor: number; nuevo: boolean }`, `mejorTiempo(a, juego, clave): number | null`
  (clave `juegos:<slug>:tiempos`, `{ v: 1, mejores: { [clave]: segundos } }`); `formatoTiempo(s): "m:ss"`.
- `Solitario` recibe: juego, enVentana, tablero, refTablero, niveles, nivel, alNivel, estado, anuncio, marcador
  (`{ nombre, valor }[]`), acciones, ajustes, pie, fin, alNueva, alJugarOtra, avisoAjustes. Reusa las clases `pt-*`.
- [ ] Pruebas de lógica (mejor tiempo baja, no sube; corrupto → null; formato) → FAIL → implementar → PASS → commit.

### Task 2: Buscaminas

**Files:** `src/modules/juegos/buscaminas/{motor.ts,Buscaminas.tsx,buscaminas.css}`; tests `buscaminas-logica.spec.ts`, `buscaminas.spec.ts`.

- Motor: niveles principiante 9×9/10, intermedio 16×16/40, experto 16×30/99 (30×16 en contenedores angostos).
  `generar(filas, columnas, minas, primera, azar)` → minas fuera del 3×3 del primer toque y resoluble por el
  resolvedor lógico (punto único + subconjuntos + cuenta global) desde ese toque; tope de intentos con respaldo.
  `abrir`, `alternarBandera`, `acorde`, `resolver`.
- Pruebas: primer toque nunca es mina y abre zona; tablero generado resoluble sin adivinar (semillas fijas, los tres
  niveles, < 1,5 s el experto); acorde abre vecinas si las banderas coinciden; perder muestra minas; ganar al abrir
  todo lo seguro.
- Página: bandera con clic derecho, toque largo (450 ms) o modo bandera; teclado (flechas, Enter abre, F bandera);
  tiempo; mejores tiempos por nivel; partida guardada.

### Task 3: Sudoku

**Files:** `src/modules/juegos/sudoku/{motor.ts,generador.worker.ts,Sudoku.tsx,sudoku.css}`; tests `sudoku-logica.spec.ts`, `sudoku.spec.ts`.

- Motor: `contarSoluciones(grilla, tope)`, `generar(nivel, azar)` con solución única y dificultad medida por técnicas
  (fácil: únicos; medio: + pares desnudos y apuntados; difícil: + tríos, pares ocultos y X-wing, sin backtracking);
  `delDia(fechaChile)` con semilla de la fecha.
- Pruebas: solución única, nivel medido igual al pedido, del día determinista, repetidos detectados.
- Página: notas, deshacer, teclado (1–9, 0/Supr borra, N notas), aviso de repetidos opcional, tiempo, del día.

### Task 4: Damas

**Files:** `src/modules/juegos/damas/{motor.ts,bot.worker.ts,Damas.tsx,damas.css}`; tests `damas-logica.spec.ts`, `damas.spec.ts`.

- Motor: 8×8 en casillas oscuras, 12 por lado; peón avanza y come solo hacia adelante; dama voladora; comer
  obligatorio con la secuencia que más come; las piezas comidas se retiran al final y no se saltan dos veces;
  corona al terminar en la última fila; empate tras 50 jugadas sin captura ni movimiento de peón.
  `buscar(estado, { profundidad, limiteMs, azar })` alfa-beta con profundización iterativa.
- Pruebas: aperturas legales (7 jugadas), captura obligatoria, máxima captura, dama voladora, sin doble salto,
  coronación, bot devuelve jugada legal, empate por 50 jugadas.

### Task 5: Reversi

**Files:** `src/modules/juegos/reversi/{motor.ts,bot.worker.ts,Reversi.tsx,reversi.css}`; tests `reversi-logica.spec.ts`, `reversi.spec.ts`.

- Motor estándar (negras empiezan; quien empieza lleva negras), pasar sin jugadas, fin cuando nadie puede.
  Bot: pesos de posición + movilidad; fácil codicioso con azar, medio profundidad 4, difícil 1,5 s y final exacto con ≤ 10 vacías.
- Pruebas: 4 jugadas iniciales, volteos en 8 direcciones, pasar, fin, bot legal.

### Task 6: Integración

**Files:** `src/lib/juegos.ts`, `src/modules/juegos/{registro.ts,datos.ts}`, `src/modules/escritorio/iconos/dibujos.ts`,
`scripts/capturas-juegos.mjs`, `public/juegos/*`, rincones de la portada.

- [ ] Entradas en `JUEGOS` (texto, controles), escenas, íconos del escritorio, capturas (1280/960/640, AVIF).
- [ ] /juegos, sitemap, llms.txt y escritorio los listan (pruebas existentes de juegos.spec.ts en verde).
- [ ] Rincones de la portada: las tarjetas no crecen en alto (capturas 1280 y 390).
- [ ] Lighthouse móvil de /juegos y una página de juego nuevo ≥ 95.
