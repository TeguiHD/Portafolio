# Temporadas, juegos nuevos y dos casos de IA poco comunes

Fecha: 18-12-2026. Pedido del dueño (en sus palabras): que el portafolio completo tenga temas de temporada
—Navidad, Año Nuevo, Pascua, Halloween, entre otras— «en un rango de fecha, no solamente un día», con
«personalización, detalles sutiles, no un rediseño completo»; optimizado, con animaciones creativas investigadas
para cada fecha (luces, confeti, murciélagos, huevitos de Pascua). Además: más juegos «entretenidos, profesionales,
con un diseño estético con respecto al proyecto»; un PWA «dinámico» cuyo ícono se adapte a la temporada; y casos de
IA «que normalmente la gente no tiende a pedir». Tomar ideas de repositorios con cuidado. Lo hago solo, con un ciclo
de análisis, crítica y mejora, y lo despliego al terminar: el dueño no está para responder preguntas.

El dueño aprobó la tabla de temporadas del 18-12 («Impleméntalo de forma profesional»). Lo demás son decisiones
mías, marcadas como tales.

## Objetivos, no objetivos y lo que lo haría fracasar

- Objetivo: quien entra en una fecha especial nota un detalle cuidado y propio de la marca «n.», y lo recuerda.
- Objetivo: más motivos para volver (juegos y casos de IA que no se ven en otros portafolios).
- No objetivo: rediseñar páginas, cambiar la paleta del sitio o tapar el camino al formulario de contacto.
- Fracaso aunque funcione: bajar la nota de Lighthouse (hoy 97–99 en rendimiento y 100 en lo demás), adornos que
  tapen texto, animaciones que no se puedan apagar, estética de kit genérico (cajas de aviso, rótulos en mayúsculas,
  emojis como iconos), o descargar código de temporada fuera de su fecha.

## 1. Temporadas

### Calendario (hora de Chile, America/Santiago)

| Clave | Días | Nombre |
|---|---|---|
| `navidad` | 1–26 dic | Navidad |
| `anio-nuevo` | 27 dic – 2 ene | Año Nuevo |
| `san-valentin` | 10–15 feb | San Valentín |
| `pascua` | Jueves Santo → Lunes de Pascua | Pascua |
| `fiestas-patrias` | 10–21 sep | Fiestas Patrias |
| `halloween` | 24 oct – 1 nov | Halloween |

La Pascua se calcula (algoritmo anónimo gregoriano). Los rangos no se tocan entre sí.

### Cómo se decide la temporada

- Un script en línea del `<head>` (el de `TemaInicial`, con el nonce de la petición) calcula la temporada con la
  fecha de Chile antes del primer pintado y pone `html[data-temporada="<clave>"]`. Las páginas son estáticas y
  Cloudflare guarda su HTML: por eso se decide en el navegador, no en el servidor.
- La función es una sola (`src/modules/temporadas/calendario.ts`), autocontenida, probada con pruebas de lógica e
  incrustada en el script con `toString()`.
- Vista previa: `?temporada=<clave>` o `?temporada=ninguna` se guarda en `sessionStorage` para la pestaña (sirve al
  dueño para mirar Halloween en diciembre y a las pruebas).
- Apagado: `localStorage["adornos-apagados"] = "<clave>-<año>"`; vale solo para esa temporada de ese año.
- Dentro de una ventana del modo escritorio (`data-ventana`) no hay adornos.

### Qué se carga y cuándo

- Siempre (≈2 KB de CSS en `esqueleto`): el punto de la marca de cada temporada (formas con `clip-path`, sin
  imágenes) y el tinte del acento de las partículas (`--particula-acento`). Así el punto cambia en el primer pintado,
  sin parpadeo.
- Solo en temporada: un componente `Adornos` (montado en `Esqueleto`) importa el módulo de esa temporada cuando la
  página ya cargó y el hilo está libre, igual que el motor de partículas. Cada módulo trae su propio CSS.
- Animaciones con `transform` y `opacity` (las hace el compositor, no el hilo principal). Un solo lienzo, y solo
  para fuegos artificiales y confeti (Año Nuevo y el final de la búsqueda de huevitos).
- Capas decorativas con `pointer-events: none`; solo los elementos con los que se juega reciben clics. La nieve y los
  fondos van detrás del contenido.
- `prefers-reduced-motion`: queda la versión quieta (el punto, la guirnalda encendida, los banderines); no cae nieve
  ni cruzan murciélagos.
- Sin código de temporada en la portada fuera de fecha: el JS inicial no crece.

### Cada temporada

- **Navidad.** Guirnalda de ampolletas bajo la barra (sigue su forma, abierta o cápsula), cables finos y ampolletas
  en rojo, oro, verde y el turquesa de la marca, que titilan en ola lenta. Cada ampolleta se apaga al tocarla; si
  apagas todas, se vuelven a encender en cascada y cae una ráfaga de nieve. Nieve lenta detrás del contenido
  (≈28 copos en PC, 14 en el celular). El punto de la marca es una esfera roja con su casquete dorado.
- **Año Nuevo.** El punto es una chispa dorada que titila. El 31 de diciembre aparece bajo la marca una cuenta
  regresiva discreta («Faltan 05:12:33 para 2027»). A medianoche de Chile, fuegos artificiales (~25 s) y confeti;
  el 1 y el 2 de enero la pieza dice «Feliz 2027» y al tocarla lanza unos fuegos.
- **San Valentín.** El punto es un corazón. Cada tanto suben desde abajo unos pocos corazones pequeños y tenues.
- **Pascua.** El punto es un huevito. Cinco huevitos escondidos en cinco páginas (portada, /juegos, /herramientas,
  /blog, /sobre-mi), cada uno asomado junto a un elemento de esa página. Al tocarlo avisa «Encontraste 2 de 5» con
  el aviso del sitio. Con los cinco: confeti y el punto de la marca (y el ícono de la pestaña) quedan dorados.
- **Fiestas Patrias.** Banderines rojo, blanco y azul bajo la barra, que se mecen apenas. Un volantín cruza el fondo
  de vez en cuando con su cola. El punto es una estrella blanca.
- **Halloween.** Una araña cuelga de la barra con su hilo y sube a medida que bajas por la página (animación ligada
  al scroll donde exista; quieta donde no). Cada 20–35 s cruzan dos o tres murciélagos. El punto es una calabaza.

### Apagar los adornos

En el pie, solo durante una temporada: «Adornos de Navidad · Apagar» (o «Encender»). Es un botón; recuerda la
elección para esa temporada.

### Ícono de la pestaña y de la app (PWA)

- El ícono vivo de la pestaña (`FaviconVivo`) dibuja el acento de la temporada (esfera, chispa, corazón, huevito,
  estrella, calabaza) en vez de la partícula turquesa.
- `/manifest.json` pasa a ser una ruta (`src/app/manifest.json/route.ts`) con la misma dirección (no se debe mover el
  manifiesto): en temporada, sus íconos apuntan a `/temporada/<clave>/icon-*.png`. Chrome en Android aplica solo los
  cambios de ícono de menos de 10 % de diferencia, una vez al día, y solo detecta el cambio si cambia la dirección
  del ícono (Chrome 144, `developer.chrome.com/blog/improvements-to-web-app-updates`): cambiar solo el acento cumple
  ambas cosas. En el computador Chrome todavía no actualiza íconos; ahí manda el de la pestaña.
- Íconos generados con `scripts/iconos-temporada.mjs` (sharp) desde el mismo dibujo de `AppIcon.tsx`.
- Atajos nuevos del manifiesto: Juegos e IA. El service worker deja de guardar el manifiesto en su caché (sube de
  versión) para que no quede uno viejo.
- `Cache-Control` del manifiesto: una hora.

### Lo que se toma de otros

- `fireworks-js` (MIT, sin dependencias, ~3 kB) para los fuegos de Año Nuevo, solo en ese módulo.
- `canvas-confetti` (ISC) para el confeti, sin su worker (la CSP no admite workers de `blob:`).
- Las formas CSS de guirnalda, banderines, araña y murciélagos son propias, inspiradas en las técnicas de CodePen y
  DEV vistas en la investigación (luces en CSS puro, murciélagos con fotogramas clave).
- Antes de incorporar un paquete: licencia, versión fija, tamaño, que no haga peticiones de red ni use `eval`.

## 2. Juegos nuevos (decisión mía)

Cuatro, todos hechos aquí, en español, con la estética de los actuales (tablero sobre la materia, Inter y JetBrains
Mono, acento turquesa, marcador sin fichas grandes) y la misma estructura (`src/modules/juegos/<juego>/`: motor puro
con pruebas de lógica, componente cargado con `next/dynamic`, bot en un worker cuando hay rival):

- **Buscaminas.** Tres niveles (9×9/10, 16×16/40, 30×16/99; en el celular el experto va en vertical). El primer toque
  nunca es mina y abre una zona. Tableros «sin adivinar»: se generan hasta que un resolvedor lógico (reglas de punto
  único y de subconjuntos) los resuelve desde el primer toque. Bandera con clic derecho, toque largo o modo bandera;
  acorde; teclado; mejores tiempos guardados en el equipo.
- **Sudoku.** Generador con solución única; dificultad medida con un resolvedor de técnicas humanas (fácil: únicos;
  medio: pares y apuntados; difícil: más). «Sudoku del día» igual para todos (semilla = fecha de Chile). Notas,
  deshacer, teclado, aviso de repetidos opcional, tiempo.
- **Damas.** Reglas habituales en Chile y Latinoamérica: 8×8, 12 piezas, el peón avanza y come solo hacia adelante,
  dama voladora, comer es obligatorio y se debe tomar la jugada que come más piezas. Bot con minimax alfa-beta, tres
  niveles. Se marcan las capturas obligatorias.
- **Reversi.** Reglas estándar, bot con pesos de posición y movilidad, tres niveles.

Cada uno: entrada en `JUEGOS`, página `/juegos/<slug>`, `VideoGame` en JSON-LD, sitemap, `llms.txt`, captura,
carpeta Juegos del escritorio. La portada mantiene su sección de rincones; las tarjetas de juegos muestran los
nuevos sin crecer en alto (se revisa con capturas).

## 3. Casos de IA nuevos (decisión mía, tras la investigación)

Criterio: que corra en el navegador, con lo que el visitante entrega, licencia apta para uso comercial y descarga
chica. Descartados: lengua de señas chilena (sin datos), pronunciación (355 MB), separación de pistas (166 MB),
colorear fotos (sin modelo con licencia), BirdNET (no comercial).

- **Tararea** (`/ia/tararea`). Tarareas, silbas o cantas (o subes un audio) y se convierte en notas: rollo de piano,
  reproducción con un sintetizador propio y descarga `.mid`. Modelo: Spotify basic-pitch `nmp.onnx` (Apache-2.0,
  <1 MB) en ONNX Runtime Web, el mismo que ya se sirve para Voz. El paso de salidas del modelo a notas se porta de
  `basic-pitch-ts` (Apache-2.0), con su aviso de licencia. Micrófono solo en esa página.
- **Foto 3D** (`/ia/foto-3d`). Subes una foto y se ve en 3D: la profundidad la estima Depth Anything V2 small
  (`onnx-community/depth-anything-v2-small`, Apache-2.0, ~27 MB cuantizado) con transformers.js en un worker, y un
  sombreador WebGL propio desplaza la imagen según el puntero o la inclinación del teléfono. Descarga del mapa de
  profundidad. Ninguna imagen sale del equipo.

Ambos siguen el patrón de Voz y Lápiz: tarjetas en /ia, JSON-LD, sitemap, `llms.txt`, capturas reales, modelos fuera
de git (`scripts/modelos-ia.mjs`, con sumas), caché inmutable y regla de caché de Cloudflare para sus carpetas.

## 4. Calidad y entrega

- Ciclo por parte: prueba que falla → código → prueba que pasa → tsc y eslint → compilación → pruebas de página →
  capturas (PC, celular, tema claro) → corrección.
- Lighthouse móvil en local antes de desplegar y en producción después; barrido de desbordes a 360 y 1280 px.
- Revisión final del conjunto con Codex (gpt-6.3-astra, xhigh, solo lectura) y una pasada de arreglos.
- Despliegue intermedio cuando Navidad y Año Nuevo estén listos (la fecha apremia); despliegue final con todo.
- Rama `temporadas`; al final se integra en `main` sin push (el dueño no lo pidió esta vez).

## Lo que queda al criterio del constructor

Tamaños exactos, curvas, colores dentro de la paleta, textos finos, dónde se esconde cada huevito, niveles de los
bots, y el orden de las tareas dentro de cada parte.
