# Temporadas v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Darle más personalidad a las seis temporadas con cuatro capas (ambiente con profundidad, horizonte del pie, marca que reacciona, sorpresa con fecha) y una cuenta de días en el pie.

**Architecture:** Todo vive en `src/modules/temporadas/<temporada>/` (se descarga solo en sus días). Lo común (cuenta del pie, adviento, hora de Chile) va en `calendario.ts` como funciones puras; el escenario del pie es un componente `Horizonte` que se cuelga con un portal de `.suelo` y anima solo mientras se ve. El motor de partículas no se toca.

**Tech Stack:** Next 16.4.6, React 19, CSS (compositor: opacity/translate/rotate/scale), Playwright 1.57.

**Spec:** `docs/superpowers/specs/2026-12-18-temporadas-v2-design.md` (y la v1 `2026-12-18-temporadas-juegos-ia-design.md`).

## Global Constraints

- Fechas y horas de Chile (`America/Santiago`), nunca las del equipo.
- Solo `opacity`, `translate`, `rotate`, `scale` en animaciones; sin `filter` animado.
- Movimiento solo dentro de `@media (prefers-reduced-motion: no-preference)` o tras `quieto()`; el estado final queda visible.
- Sin sonidos. Nada se superpone a texto, botones ni al formulario; nada desborda a 360 px.
- Textos en español de Chile, sin rótulos en mayúsculas ni «·» entre datos; sin cajas de aviso.
- Fuera de temporada no baja nada nuevo (prueba existente «fuera de temporada»).
- Lighthouse móvil ≥ 97 en rendimiento y 100 en lo demás; CLS 0.

## Review Focus

- A 360 px y en tema claro: horizonte, ampolletas, ojos y siluetas se leen y no tapan ni desbordan.
- Un visitante en otra zona horaria ve el día de adviento, la cuenta y la noche de Chile.
- Una pestaña abierta al pasar la medianoche cambia el regalo del día y la cuenta sin recargar.
- Apagar los adornos a medio trineo, comisión u oscurecimiento quita todo y cierra el regalo abierto.
- Con «reducir movimiento» nada cruza ni cae, pero el regalo del día sigue funcionando.

---

### Task 1: Cuenta del pie, adviento y hora de Chile

**Files:** Modify `src/modules/temporadas/calendario.ts`, `src/modules/temporadas/ApagarAdornos.tsx`, `src/modules/esqueleto/pie.css`. Test: `tests/e2e/temporadas-logica.spec.ts`, `tests/e2e/temporadas.spec.ts`.

**Interfaces — Produces:**
- `cuentaDelPie(t: Temporada, ms: number): string | null`
- `diaDeAdviento(ms: number): number | null` (1–26 en diciembre de Chile; si no, null)
- `horaChile(ms: number): number` (hora decimal 0–24)

- [ ] Tests de lógica (fallan primero): Navidad 18-12 → «Faltan 7 días para Navidad.», 24-12 → «Hoy es Nochebuena.», 25-12 → «Feliz Navidad.», 26-12 → null; Año Nuevo 27-12-2026 → «Faltan 5 días para 2027.», 31-12 → «Hoy se despide 2026.», 1-1-2027 → «Feliz 2027.»; San Valentín 13-2 → «Falta 1 día para San Valentín.», 14-2 → «Hoy es San Valentín.», 15-2 → null; Pascua 2027 (domingo 28-3) 26-3 → «Faltan 2 días para el Domingo de Pascua.», 28-3 → «Hoy es Domingo de Pascua.»; Fiestas Patrias 15-9 → «Faltan 3 días para el 18.», 18-9 → «¡Viva Chile!», 19-9 → «Hoy es el día de las Glorias del Ejército.», 20-9 → null; Halloween 30-10 → «Falta 1 día para Halloween.», 31-10 → «Hoy es Halloween.», 1-11 → null. Cada caso a las 23:30 de Chile pedido como instante UTC (prueba la zona). `diaDeAdviento`: 1-12 → 1, 26-12 → 26, 27-12 → null, 30-11 → null. `horaChile(Date.UTC(2026,11,18,3,30))` → 0.5.
- [ ] Implementar. `ApagarAdornos` muestra la cuenta antes de «Adornos de …» y se refresca cada minuto (y al volver a la pestaña).
- [ ] e2e: el 18-12 (reloj fijo) el pie dice «Faltan 7 días para Navidad.»; con la zona Europe/Madrid igual.
- [ ] Commit.

### Task 2: Escenario común (horizonte, marca, selección)

**Files:** Create `src/modules/temporadas/Horizonte.tsx`, `src/modules/temporadas/horizonte.css`. Modify each `<temporada>.css` (marca al pasar, `::selection`).

**Interfaces — Produces:** `Horizonte({ clase, children }: { clase: string; children: ReactNode })`: portal a `.suelo`, `aria-hidden`, `data-visible` según IntersectionObserver (rootMargin 200px); CSS pausa animaciones sin `data-visible`.

- [ ] e2e (falla primero): en Navidad hay `.suelo .horizonte.pueblito`; al pasar el mouse por `.nb-marca` el `::after` del punto tiene una animación (`getAnimations` del pseudo o `animation-name` distinto de `none`); el color de `::selection` no es el por defecto.
- [ ] Implementar y commit.

### Task 3: Navidad

**Files:** Modify `navidad/Navidad.tsx`, `navidad/navidad.css`. Create `navidad/regalos.ts`, `navidad/Pueblito.tsx`, `navidad/Trineo.tsx`.

**Interfaces — Produces:** `REGALOS: readonly { texto: string; href: string; enlace: string }[]` (26, índice = día − 1).

- [ ] e2e (fallan primero):
  - nieve con tres planos (`.nieve i[data-plano="lejos|medio|cerca"]`), menos copos en celular;
  - la guirnalda tiene `data-modo` y cambia tras 20 s (reloj);
  - el 18-12 hay un botón «Regalo del día 18» en la guirnalda; abre un popover con el texto del 18 y un enlace que responde 200; Escape lo cierra; con movimiento reducido sigue;
  - todos los `href` de `REGALOS` responden 200;
  - el trineo cruza una vez por visita (no vuelve tras recargar la misma pestaña) y no sale con movimiento reducido;
  - el pueblito tiene más ventanas encendidas a las 23:00 de Chile que a las 13:00;
  - a 360 px nada desborda.
- [ ] Implementar y commit.

### Task 4: Año Nuevo

**Files:** Modify `anio-nuevo/AnioNuevo.tsx`, `anio-nuevo/anio-nuevo.css`, `fuegos.ts` (`lanzarConfeti(colores?, desde?: { x: number; y: number })`). Create `anio-nuevo/Valparaiso.tsx`.

- [ ] e2e (fallan primero): chispas que suben (`.chispas i`) y no con movimiento reducido; cerros de Valparaíso en el pie; en el pie el botón «Lanzar confeti» crea `canvas.confeti` y se quita solo.
- [ ] Implementar y commit.

### Task 5: San Valentín y Pascua

**Files:** Modify `san-valentin/*`, `pascua/*`. Create `pascua/Conejo.tsx`.

- [ ] e2e (fallan primero): corazones con `data-plano` de dos o más tipos; en Pascua caen hojas (`.hojas i`) y el conejo asoma en el pie (`.horizonte.conejo`), tocarlo agrega `data-escondido`; nada con movimiento reducido salvo el conejo quieto.
- [ ] Implementar y commit.

### Task 6: Fiestas Patrias y Halloween

**Files:** Modify `fiestas-patrias/*`, `halloween/*`.

- [ ] e2e (fallan primero): un volantín lejano (`.volantin-lejano`) siempre; el 18-9 sale la comisión (`.comision`) una vez por visita y el 17-9 no; en Halloween hay niebla (`.niebla`) y ojos en el pie (`.horizonte.ojos`); el 31-10 a las 21:00 de Chile la página se oscurece una vez (`.apagon`) y el 30-10 no; apagar los adornos quita el apagón.
- [ ] Implementar y commit.

### Task 7: Verificación y despliegue

- [ ] tsc y eslint limpios; suites de lógica y `temporadas.spec.ts` completas; suite entera.
- [ ] Capturas de las seis temporadas (escritorio, celular, tema claro) revisadas.
- [ ] Revisión final con Codex (gpt-6.3-astra xhigh, solo lectura) sobre el diff; arreglos con prueba.
- [ ] Merge a main local, desplegar, pruebas contra producción y Lighthouse.
