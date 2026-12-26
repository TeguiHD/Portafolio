@AGENTS.md

# devnico.cl

Portafolio y herramientas de Nicoholas Lopetegui. El repositorio es público: ninguna clave, correo personal ni dato de clientes en el código, las pruebas ni los mensajes de commit.

## Comprobar un cambio

Todo desde `APP/NEXT_APP`, con `corepack pnpm`. No uses `next dev`: agota la memoria del equipo.

- Tipos: `node_modules/.bin/tsc --noEmit`. Estilo: `node_modules/.bin/eslint <archivos>`.
- Lógica pura (sin servidor): `node_modules/.bin/playwright test tests/e2e/<algo>-logica.spec.ts --project=chromium`.
- Páginas: compila (`NEXT_BUILD_CPUS=3 corepack pnpm build`), levanta el servidor y corre el spec con `PLAYWRIGHT_BASE_URL=http://localhost:3000 PLAYWRIGHT_WEB_COMMAND=false`. No compiles con el servidor arriba.
- Interfaz: saca capturas y míralas en teléfono, escritorio, claro y oscuro antes de darla por lista.
- Maquetas 3D: `node scripts/barrio-vistas.mjs <carpeta> <nombre>` saca cada una de día y de noche.

Un cambio está listo cuando su prueba pasa, `tsc` no reclama y la captura se ve bien. Cita la salida, no la supongas.

## Convenciones que el código no explica

- Código, comentarios y textos en español de Chile, sin voseo. Los textos dicen qué hace algo, no lo venden.
- Interfaz: títulos en frase normal, líneas en vez de cajas, sin rótulos en mayúsculas ni «·» entre datos. «Wi‑Fi» lleva el guion que no corta (`src/lib/sin-cortes.ts`).
- Diseño, reglas del dueño: sin borde de color a un lado; nunca una ventana sobre otra (`confirmar()` pregunta dentro de la que está abierta) ni una caja dentro de otra; insignia de color solo para lo que pide atención (`Estado`); si una fila lleva a un solo lugar, se toca entera (`.ad-fila`); un solo esqueleto de carga (`EsqueletoSeccion`); nada se mueve al cargar (CLS bajo 0,1); ningún texto que explique la interfaz. Antes de cerrar, critica la pantalla y borra lo que sobre. Lo vigila `tests/e2e/diseno-logica.spec.ts`.
- Una herramienta nueva toca cinco lugares: `src/lib/tool-count.ts`, el registro, `tools-copy.ts`, `tools-content.ts` y una migración nueva. Un juego nuevo: `src/lib/juegos.ts`, su registro y sus íconos del escritorio.
- Una migración ya aplicada no se edita: se agrega otra.
- Nada de precios ni plazos en `/servicios`.
- Portada: Lighthouse móvil de 97 o más. El texto de arriba nunca parte con opacidad 0, y todo `fetch` de aviso lee su respuesta.
- Lo que se mueve respeta `sinMovimiento()` (`src/lib/movimiento.ts`); lo 3D es un adorno y lo que se toca en él también existe como enlace o botón.
