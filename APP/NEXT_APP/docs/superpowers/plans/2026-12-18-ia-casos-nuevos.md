# Casos de IA nuevos: Tararea y Relieve — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Pasos con casillas (`- [ ]`).

**Goal:** dos casos de IA poco comunes que corren en el navegador del visitante: «Tararea» (un tarareo pasa a notas,
partitura de piano y MIDI) y «Relieve» (una foto pasa a 3D con su mapa de profundidad).

**Architecture:** igual que Voz (docs/superpowers/specs/2026-12-17-casos-ia-design.md): modelos servidos desde
public/ia/<caso>/ (scripts/modelos-ia.mjs, SHA-256 fijados, fuera de git), Worker propio en public/ia/<caso>.worker.js con
la CSP de los Workers de IA (src/proxy.ts), lógica pura en src/modules/ia/<caso>/*.ts con pruebas de lógica, la página
/ia/<caso> desde CASOS_IA, y caché de un año (más la regla de caché de Cloudflare para las carpetas nuevas).

**Tech Stack:** Next 16 App Router, React 19, ONNX Runtime Web 1.31.0-dev.20260914 (Tararea), transformers.js 4.3.2
(Relieve, ya publicado para Voz), WebGL2, Web Audio, Playwright.

**Spec:** pedido del dueño del 18-12 («cosas no tan comunes … más allá de páginas web, análisis de datos e informes») y
el diseño de casos de IA del 17-12. Sin spec propia: las decisiones van como Ruling en el ledger.

## Global Constraints

- Nada sale del equipo en estos dos casos; ningún CDN de terceros; modelos con licencia permisiva (Apache-2.0 / MIT).
- Micrófono solo en /ia/tararea (Permissions-Policy); Relieve no pide permisos (elegir archivo).
- Rendimiento: nada del caso se baja hasta pulsar un botón; Lighthouse móvil de la página ≥ 95.
- Diseño con la marca «n.»: sin cajas de aviso, sin rótulos en mayúsculas, sin «·» entre datos, sin emojis.
- Movimiento reducido: Relieve queda quieto salvo que la persona arrastre.

## Review Focus

- Audio muy corto, en silencio o solo ruido: mensaje claro, sin notas inventadas.
- Una foto enorme (p. ej. 6000 × 4000) o vertical: se reduce antes del modelo; la vista no se deforma.
- Sin WebGL2: Relieve muestra el mapa de profundidad y lo deja bajar.
- Dos pedidos seguidos (otro archivo antes de terminar): solo vale la última respuesta.
- El MIDI que se baja abre en un editor (cabecera y pistas válidas).

---

### Task 1: Tararea

**Files:** scripts/modelos-ia.mjs (ORT wasm + basic-pitch nmp.onnx), public/ia/tararea.worker.js,
src/modules/ia/tararea/{notas.ts,Tararea.tsx}, src/lib/ia.ts, src/proxy.ts, tests/e2e/ia-tararea-logica.spec.ts,
tests/fixtures/tararea-*.wav.

- [ ] Pruebas de lógica: ventanas y desenvolver (43 844 muestras, 30 cuadros de traslape), notas desde activaciones
      (umbral de inicio 0,5, de cuadro 0,3, largo mínimo 11 cuadros), monofónica, nombres en solfeo, tonalidad, MIDI válido.
- [ ] Worker con ONNX Runtime (un hilo, sin proxy), entradas `serving_default_input_2:0`, salidas
      `StatefulPartitionedCall:{1,2}` (nota, inicio).
- [ ] UI: grabar (hasta 30 s) o elegir audio; rollo de piano; escuchar las notas; bajar .mid.

### Task 2: Relieve

**Files:** scripts/modelos-ia.mjs (Depth Anything V2 Small q8), public/ia/relieve.worker.js,
src/modules/ia/relieve/{profundidad.ts,Relieve.tsx}, src/lib/ia.ts, src/proxy.ts, tests.

- [ ] Pruebas de lógica: reducir tamaño (lado mayor ≤ 1024 para la vista, el modelo usa su propio 518), normalizar.
- [ ] Worker: pipeline `depth-estimation` local, q8, wasm.
- [ ] UI: elegir foto; vista 3D WebGL2 que sigue el puntero (y vaivén suave sin movimiento reducido); ver profundidad;
      bajar el mapa en PNG.

### Task 3: Integración

- [ ] /ia, portada (rincones), llms.txt, sitemap, capturas (scripts/capturas-ia.mjs), pruebas e2e de ambas páginas.
- [ ] Regla de caché de Cloudflare para /ia/tararea/* y /ia/relieve/*.
- [ ] Lighthouse de /ia/tararea y /ia/relieve.
