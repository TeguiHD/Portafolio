# Seis casos de IA y cuatro estudios nuevos (24-12-2026)

## Pedido

«Cosas más wow» en /ia, con modelos que se bajan al navegador y sirvan a diario, y algunas de nicho; más estudios en
/investigacion que usen, complementen o refuten ideas de Anthropic, OpenAI u otras empresas, y que se lean con interés.
El dueño delegó las decisiones.

## Casos de IA (8 → 14)

Todos corren en el navegador con ONNX Runtime Web o MediaPipe; ningún dato sale del equipo. Licencias libres
(BirdNET y MobileCLIP quedaron fuera por sus licencias).

| Caso | Para qué | Modelo |
|---|---|---|
| Trino | Reconocer qué ave canta, entre aves de Chile | Perch v2 (Google DeepMind), podado a las especies de Chile |
| Colorea | Dar color a una foto antigua, con trazos para corregir | Zhang y otros, SIGGRAPH 2017 (BSD 2) |
| Sin manos | Escribir y hablar moviendo la cabeza | MediaPipe Face Landmarker |
| Oído | Avisos en pantalla del timbre, un llanto o una alarma, para quien no oye | YAMNet (Apache 2.0), en fp16 |
| Limpia | Quitar el ruido de fondo de una nota de voz o una clase | DPDFNet (Ceva) |
| Encuentra | Buscar en tus fotos escribiendo | SigLIP 2 (Google DeepMind), vocabulario podado a 45.020 piezas |

Los modelos nuevos van dentro de carpetas que ya cubre la regla de caché de Cloudflare (`/ia/tararea/`, `/ia/relieve/`,
`/ia/voz/`), porque el token para crear reglas nuevas venció. Los que se generan aquí (podados o convertidos) se rehacen
con los scripts de `scripts/modelos/` y se instalan con `scripts/modelos-ia.mjs`, que fija su SHA-256.

## Estudios (10 → 14)

| Estudio | Idea de origen | Qué agrega |
|---|---|---|
| El río de Apple (`acertijo`) | Apple, «The Illusion of Thinking», y la réplica de Lawsen | Búsqueda exhaustiva: qué versiones del acertijo no tienen salida |
| Aprendizaje subliminal (`subliminal`) | Cloud y otros (Anthropic Fellows), 2025; Brockers y otros (Max Planck), 2026 | Separa qué parte del origen común lleva el efecto: todo, solo la salida, solo el cuerpo o nada; 20 semillas; alumnas que entrenan en vivo |
| Adivinar o callar (`adivinar`) | Kalai y otros (OpenAI), 2025 | La PSU usaba la regla que propone OpenAI (t = 0,2) y Chile la sacó; el ranking de SimpleQA cambia de ganador con un descuento de 2/49 |
| Veneno en los datos (`veneno`) | Souly y otros (Anthropic, UK AISI, Instituto Alan Turing), 2025 | Lo repite con tres tamaños de modelo y prueba una palabra clave común («señor») frente a una que no aparece en los libros |

Cada estudio trae su CSV y el script que lo arma, y cita solo lo que se leyó en la fuente.

## Decisiones

- Los entrenamientos pesados corren en un contenedor aislado (`taller-ia`), nunca en el equipo directamente.
- «Veneno» usa la misma red que /investigacion/aprende: los pesos de PyTorch corren tal cual en `red.ts`, y una prueba
  compara las probabilidades de los dos.
- Las curvas de veneno se cortaron en las dosis necesarias para el modelo grande (0, 50, 100, 150 y 200) para no gastar
  dos horas más de cálculo.
- Nada de lo nuevo lee lo que otra persona escribe o dice sin saberlo.
