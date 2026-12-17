# Casos de IA en el portafolio — diseño

Fecha: 17-12-2026. Decidido por Claude con autorización del dueño («tomas las decisiones tú»), sobre el triage del 16-12
(memoria `casos_ia_portafolio`).

## 1. Qué se hace y qué no

| Pedido | Decisión | Por qué |
| --- | --- | --- |
| Lo que dice una persona (voz, también desde un video) | **Se hace: «Voz»** | Whisper corre en el navegador; el audio no sale del equipo. |
| Lo que escribe una persona con el lápiz | **Se hace: «Lápiz en el aire»** | La mano se sigue en el navegador; solo el dibujo de los trazos sale para leerse. |
| Lectura de labios sin sonido | No | No hay modelo público en español; los que existen son en inglés, ~25-30 % de error y licencia de investigación no comercial. |
| Si una persona miente, desde su cara | No | No hay método confiable: un veredicto «miente» sería falso con frecuencia y dañaría a alguien. |
| Lo que alguien teclea en el celular / reflejo del ojo | No | Sirve sobre todo para espiar; alternativa ofrecida: «teclado de papel». |

Regla común: todo funciona con los datos de quien usa la página (su micrófono, su archivo, su cámara), con permiso
explícito del navegador, y nada se guarda.

## 2. Dónde viven

- `/ia`: índice con una tarjeta por caso (como `/juegos`).
- `/ia/voz` y `/ia/lapiz`: el caso arriba, luego «Cómo funciona», «Privacidad» y «Créditos y licencias».
- Catálogo en `src/lib/ia.ts` (como `src/lib/juegos.ts`): de ahí salen el sitemap, `llms.txt` y los datos estructurados.
- La portada enlaza `/ia` desde «Rincones», junto a los juegos.

## 3. Permisos y seguridad

- `camera=(self)` solo en `/ia/lapiz`; `microphone=(self)` solo en `/ia/voz`. El resto del sitio sigue con `()`.
- Modelos y WebAssembly servidos desde el propio sitio (sin CDN de terceros en tiempo de ejecución), con versión en la
  ruta y caché inmutable, como Stockfish.
- `'wasm-unsafe-eval'` solo donde haga falta y solo en esas rutas:
  - `/ia/voz.worker.js` lleva su propia CSP: `default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:;
    connect-src 'self'`. El `blob:` es porque transformers.js, dentro de un Worker, lee la fábrica de ONNX Runtime (el
    `.mjs` de este sitio), le quita una comprobación de Node y la importa como blob. Un blob solo lo crea código de este
    origen, y la CSP de las páginas ya lo admite.
  - `/ia/lapiz` (la página) suma `'wasm-unsafe-eval'`: MediaPipe corre en el hilo principal.
- La trampa del sitio para `…/config.json` (src/proxy.ts) deja pasar solo `/ia/voz/whisper-…/config.json`, que es un
  archivo real del modelo; si no, a quien usa la voz se le registraría un ataque.
- Las páginas de los casos se enlazan con `<a>`, no con `next/link`: la CSP y la Permissions-Policy son las del primer
  documento, y cada caso necesita las suyas (además `useDocumentoPropio` recarga si se llegó sin carga completa).
- La lectura del dibujo (lápiz) pasa por un Worker de Cloudflare con el binding de Workers AI (`infra/ia-lapiz`):
  ningún token en el servidor del sitio; solo desde devnico.cl; 8 lecturas por minuto por IP y 60 en total; solo acepta
  un PNG de hasta 300 KB y 1024 px por lado.

## 4. Lo que no se hizo, y por qué

- Leer los labios sin sonido: los modelos públicos son en inglés, con una de cada cuatro palabras mal, y con licencias
  de investigación que no permiten este uso.
- Detectar mentiras por la cara: no hay método confiable; un veredicto falso le cae a una persona real.
- Adivinar lo que otro teclea (por el sonido o por el reflejo): sirve sobre todo para espiar. Cada caso usa solo lo que
  la propia persona le da.

## 5. Pruebas

- `tests/e2e/ia.spec.ts`: páginas, permisos por ruta, CSP, caché, que nada se baje antes de pulsar, el lápiz con la
  lectura simulada, y la voz de punta a punta con una fábula leída para LibriVox (dominio público,
  `tests/fixtures/LEEME.md`).
- `ia-voz-logica`, `ia-lapiz-logica`, `ia-lapiz-worker-logica`: el análisis de la voz, el gesto, el filtro, el encuadre
  (con la proporción del lienzo) y el Worker lector.
