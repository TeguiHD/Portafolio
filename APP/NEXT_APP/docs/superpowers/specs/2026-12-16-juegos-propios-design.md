# Juegos del sitio, segunda versión: tres propios y Hypersomnia

Fecha: 16-12-2026. Reemplaza a `2026-12-15-juegos-design.md` (OpenTTD y Freedoom).

## 1. Intención

El dueño probó OpenTTD y Freedoom y no le gustaron: los encontró anticuados, no lo motivaron a seguir jugando, al pulsar
«Jugar» quedaban en una caja chica (1180 × 737 px en una pantalla de 1920) y el texto de la sección de la portada se veía
mal (las partículas del fondo pasan por encima del texto gris y la frase «Lo que hice por gusto» atribuía al dueño juegos
que no hizo). Pidió juegos modernos, contra un bot, creativos, y algo del estilo de GTA.

GTA San Andreas queda descartado: todo repositorio que lo trae (re3, reVC, gta-reversed, OpenRW, open.mp) necesita los
archivos de Rockstar, y Take-Two bajó las versiones de navegador de Vice City (dic-2025) y de GTA V (oct-2026).

Lo que se construye:

- **Tres juegos hechos aquí**, contra un bot: Gato, Cuatro en línea y Ajedrez. Además de entretener, muestran a un posible
  cliente lo que el dueño sabe hacer, y vuelven cierta la frase «lo que hice por gusto».
- **Hypersomnia**, un juego libre de disparos visto desde arriba (AGPL-3.0, en Steam desde 2024), con bots y multijugador
  en línea, incrustado desde su sitio oficial.

El propósito del portafolio sigue siendo conseguir clientes: los juegos son un rincón al final, nunca antes del contacto.

## 2. Objetivos, no objetivos y anti-objetivos

**Objetivos**
- Tres juegos propios que den ganas de volver: partidas cortas, un bot con niveles y un marcador que se guarda.
  Hypersomnia trae sus propios bots y partidas en línea; el sitio no controla sus resultados.
- Al jugar, el juego ocupa el ancho de la ventana (sin pasar a pantalla completa) y queda entero a la vista.
- Todo en español (salvo la interfaz interna de Hypersomnia, que es del proyecto y está en inglés).
- Funciona en computador, tablet y teléfono (Hypersomnia, solo con teclado y mouse: ver §7).
- La portada no pierde velocidad: al abrirla no se descarga código de los juegos, ni el motor de ajedrez, ni el iframe.
  Las imágenes de las tarjetas son diferidas (pueden pedirse al acercarse a la sección) y Next puede precargar las rutas de
  los juegos cuando sus enlaces entran en pantalla; ambas cosas están permitidas.

**No objetivos**
- Multijugador propio entre personas (Hypersomnia ya lo trae).
- Cuentas, rankings o datos en el servidor: el marcador vive en el navegador.
- Traducir Hypersomnia.

**Anti-objetivos** (fallaría aunque funcione)
- Que la sección de juegos compita con Proyectos, Herramientas o Contacto.
- Que parezca una plantilla o un juego genérico de internet: los tableros llevan la marca del sitio.
- Que un juego bloquee la página mientras el bot piensa.
- Copiar el nombre, el arte o el aspecto de un juego comercial.

## 3. Restricciones

- Next 16 App Router, como el resto del sitio. Sin dependencias nuevas salvo las nombradas aquí.
- Colores y tipografía del sitio (variables de tema claro y oscuro); la marca «n.» con su punto de acento.
- Sin cajas de aviso, sin rótulos en mayúsculas, sin numeración decorativa.
- Seguir modern-web-guidance (diálogos nativos, `prefers-reduced-motion`, INP).
- CSP con nonce del sitio: lo que un juego necesite se abre solo en las rutas que lo usan.
- Pruebas: Playwright. La lógica pura (reglas y bots) se prueba con el mismo runner, sin navegador.

## 4. Enfoques considerados

**Qué juegos.** El dueño eligió Gato, Cuatro en línea y Ajedrez entre cuatro propuestas, y Hypersomnia entre tres juegos
libres de estilo GTA:
- gta7 (MIT): una ciudad 3D liviana, pero es un prototipo hecho en una sesión.
- Solana Bay (MIT): mucho más completo, pero de 55 a 160 MB y con modelos de licencia dudosa.
- Hypersomnia: el más pulido, aunque en inglés y no de ciudad abierta.

**Cómo traer Hypersomnia.**
- *Incrustar play.hypersomnia.io (elegido).* Su página permite incrustarse (`frame-ancestors *`) y su versión web corre en un
  solo hilo. Siempre está al día con sus servidores; una versión compilada aquí quedaría fuera de los servidores oficiales
  en cuanto cambien el protocolo, lo que ocurre en cada versión menor.
- *Compilarlo y alojarlo en juegos.devnico.cl.* Permitiría traducirlo, pero cuesta mantenerlo, pesa unos 100 MB y se
  desconecta de las partidas en línea con cada actualización.

**El motor de ajedrez.**
- *Stockfish compilado a WebAssembly, versión liviana de un hilo (elegido).* Cubre de principiante a maestro.
- *Un motor propio en TypeScript.* No pasa de un nivel intermedio y no aporta nada al visitante.

## 5. Decisiones

### 5.1 Se retiran OpenTTD y Freedoom
- Sus páginas `/juegos/openttd` y `/juegos/freedoom` redirigen de forma permanente a `/juegos` (308 de Next, que Google
  trata igual que 301). `/juegos` sigue siendo una página de juegos: es el destino más cercano en contenido.
- Salen del modo escritorio: íconos, accesos, carpeta Juegos, sugeridas e íconos dibujados.
- Salen del sitemap, de llms.txt, de la CSP y de la Permissions-Policy (`ORIGEN_JUEGOS`).
- juegos.devnico.cl (hoy el Worker «juegos» de Cloudflare, con archivos estáticos) se reemplaza por un Worker mínimo que
  responde 301 a `https://devnico.cl/juegos` en todas sus rutas, por HTTPS.
  - Los archivos de los juegos dejan de publicarse.
  - Se retiran del repositorio los archivos versionados de `infra/juegos`, que siguen en el historial. Se conserva solo lo
    necesario para publicar la redirección.
- Las capturas `public/juegos/openttd*` y `freedoom*` se borran.

### 5.2 Marco común de los tres juegos propios
- Código en `src/modules/juegos/<juego>/`, en dos capas:
  - `motor.ts`: reglas y bot puros, sin DOM, probados con la misma herramienta de pruebas.
  - Un componente de React con la interfaz.
- El mismo componente se usa en `/juegos/<slug>` y como ventana del modo escritorio, sin iframe.
- **El bot nunca bloquea la página.**
  - Piensa en un Web Worker, con un tiempo máximo por jugada.
  - La jugada de la persona se pinta de inmediato. Después, el tablero se ve en espera y la respuesta del bot se muestra con
    una pausa mínima de 350 ms, para que se note que jugó.
  - El Worker informa la mejor jugada tras cada profundidad completada. Al cumplirse el tiempo se usa la última informada;
    si no hubo ninguna, una jugada legal de respaldo (la más central).
- **Controles de cada partida:**
  - Nivel del bot, que se puede cambiar entre partidas.
  - Quién empieza.
  - «Partida nueva» y «Deshacer», que retrocede la jugada propia y la del bot.
  - Marcador de ganadas, perdidas y empates por nivel y, en el Gato, también por modo.
  - El marcador, el último nivel y la partida en curso (en ajedrez, con su historial completo, para deshacer y detectar
    repeticiones tras recargar) se guardan en `localStorage`.
- **Deshacer:**
  - Retrocede la última jugada propia y la respuesta del bot.
  - Está desactivado mientras el bot piensa, si el bot abrió y la persona aún no juega, y cuando la partida terminó (el
    resultado ya se contó).
- **Accesibilidad:**
  - Un solo punto de foco en el tablero (tabindex móvil); Tab entra y sale del tablero.
  - Cada jugada se anuncia en una región `aria-live` («El bot juega en la columna 4»), incluidas capturas, jaque y fin.
  - Fin de partida en un `<dialog>` nativo con «Jugar otra»; al cerrarlo, el foco vuelve al tablero.
  - Las animaciones se reducen con `prefers-reduced-motion`.
  - El teclado de cada tablero está en su sección (§5.3 a §5.5).
- **Tamaño:**
  - El tablero se dimensiona por el lado menor disponible.
  - Desde 600 px de alto de ventana, el tablero y los controles principales quedan a la vista sin bajar.
  - El tablero no baja de 280 px. Por debajo de eso, o con zoom, la página se desplaza. La lista de jugadas del ajedrez se
    desplaza dentro de su propio panel. En una ventana chica del modo escritorio, se desplaza el contenido de la ventana.
- **Sonido:** no lleva, para no sorprender en una oficina.

### 5.3 Gato
- **Modos:**
  - Clásico de 3 × 3.
  - «Infinito»:
    - Cada jugador tiene como máximo 3 fichas, y al poner la cuarta desaparece su ficha más antigua. Esa ficha se ve
      atenuada desde antes, para que se pueda planear.
    - Si la misma posición, con el mismo jugador por mover, se repite tres veces, es empate. Es raro, pero evita partidas
      sin fin.
    - En las propuestas al dueño este modo se llamó «sin empates». Se renombra porque, con juego perfecto, puede ciclar.
- **Niveles:**
  - Fácil: elige al azar entre jugadas que no pierden de inmediato, salvo un 30 % de errores.
  - Medio: minimax a 2 jugadas.
  - Imbatible: minimax completo; en el modo clásico nunca pierde.
- **En «Infinito»** el árbol no termina: búsqueda con límite de profundidad (8 jugadas, con tabla de posiciones vistas)
  y la misma escala de niveles. Aquí «Imbatible» es el nivel más fuerte, no una garantía de no perder.
- **Teclado:**
  - Grilla de 3 × 3 botones; las flechas mueven el foco y Enter o Espacio juegan.
  - Cada casilla se nombra «Fila 1, columna 2: vacía», «…: X» u «…: O, desaparece en la próxima jugada».
- **Aspecto:**
  - La X y la O se dibujan con un trazo que se anima al aparecer.
  - La O del jugador va en el color de acento del sitio.
  - La línea ganadora se traza encima.

### 5.4 Cuatro en línea
- Tablero de 7 columnas por 6 filas.
- **Bot:** negamax con poda alfa-beta sobre tableros de bits, profundización iterativa con límite de tiempo y orden de
  columnas desde el centro.
- **Niveles por profundidad o tiempo:**
  - Fácil: 2 jugadas, con errores ocasionales.
  - Medio: 6 jugadas.
  - Difícil: hasta 1,5 s por jugada.
- **Las fichas caen** con aceleración y un rebote corto (Web Animations); con movimiento reducido, aparecen en su lugar.
- **Mouse:** una ficha fantasma sobre la columna apuntada. En pantallas táctiles, tocar la columna juega.
- **Teclado:**
  - Se juega por columna: una fila de 7 botones, con izquierda y derecha para moverse y Enter o Espacio para soltar la ficha.
  - Cada columna se nombra «Columna 4, quedan 2 espacios»; las llenas se anuncian como llenas y no se pueden elegir.
- **Colores:** acento del sitio para quien juega y un tono cálido para el bot, con contraste suficiente en ambos temas;
  las fichas se distinguen también por un dibujo interior, no solo por el color.

### 5.5 Ajedrez
- **Librerías:**
  - Reglas, jugadas legales y notación con chess.js (BSD-2).
  - Motor: Stockfish en WebAssembly, versión liviana de un hilo (GPL-3), en un Worker.
    - Se descarga recién al empezar a jugar, desde el propio sitio.
    - Se muestra su peso antes.
    - Se enlaza su código fuente en la página.
- **Niveles:** Principiante, Aficionado, Club, Experto y Maestro.
  - Club, Experto y Maestro usan el ajuste de fuerza del motor (`UCI_LimitStrength` con `UCI_Elo`, o `Skill Level`) y un
    tiempo por jugada.
  - El Elo más bajo de Stockfish (unos 1320) sigue siendo fuerte para quien recién aprende. Por eso Principiante y
    Aficionado piden varias jugadas candidatas (`MultiPV`) y eligen entre ellas con un azar ponderado que a veces deja
    piezas sin defender.
  - Criterio: alguien que conoce las reglas y ve las capturas evidentes le gana a Principiante.
- **Pista:** analiza la posición a fuerza completa, sin el ajuste de nivel, durante un segundo, y muestra la mejor jugada
  encontrada.
- **Ayudas:**
  - «Pista» resalta la mejor jugada.
  - Deshacer.
  - Último movimiento marcado.
  - Jaque visible.
  - Promoción con un selector.
  - Lista de jugadas.
  - Girar el tablero.
  - Coordenadas de a1 a h8 en el borde.
- **Interacción:**
  - Mouse: arrastrar la pieza, o tocar la pieza y luego la casilla.
  - Teclado:
    - Grilla de 8 × 8; las flechas recorren las casillas.
    - Enter o Espacio sobre una pieza propia la elige: queda marcada y se anuncia con sus destinos posibles. Sobre un destino
      legal, mueve. Escape cancela.
  - Cada casilla se nombra con su coordenada y su contenido: «e4, caballo blanco», «d5, vacía, destino posible».
- **Piezas:** juego SVG de licencia libre (por ejemplo, cburnett, CC BY-SA 3.0, con su crédito); el tablero va en los
  neutros del sitio.
- **CSP:**
  - El motor se compila dentro de su Worker, servido como archivo propio del sitio. Un Worker cargado desde una URL tiene la
    CSP de su propia respuesta.
  - Esa respuesta, y solo esa, lleva `script-src 'self' 'wasm-unsafe-eval'`.
  - La CSP de las páginas no cambia: ya permite `worker-src 'self'`. Así funciona igual al llegar al ajedrez navegando
    desde otra página del sitio.
  - Una prueba verifica que ninguna página tenga `'wasm-unsafe-eval'` en su CSP por esta causa, y que el motor responda
    tras navegar desde la portada.
- **Licencia GPL-3 de Stockfish:**
  - Servir el motor es distribuirlo. Junto al binario se publican, en el propio sitio, la licencia y el archivo del código
    fuente exacto de esa versión, con sus scripts de compilación.
  - La página de créditos enlaza a ambos. Al actualizar el motor, se actualizan juntos.

### 5.6 Hypersomnia
- **El iframe:**
  - Apunta a `https://play.hypersomnia.io/` detrás de una fachada: captura y «Jugar (descarga N MB)», con N medido.
  - Al pulsar, se monta el iframe con el foco adentro.
  - El sandbox permite scripts, mismo origen, bloqueo del puntero y ventanas emergentes que salen del sandbox (el inicio
    de sesión con Steam o Discord). Se le delegan pantalla completa, mando y sonido.
  - Ese origen se agrega a `frame-src` y a la Permissions-Policy de todas las páginas, como hoy se hace con
    juegos.devnico.cl. Next conserva las políticas del documento al navegar entre páginas, así que no pueden variar por
    ruta.
  - Bajo el juego queda siempre visible «Abrirlo en una pestaña aparte». La página no puede saber con certeza si el juego
    cargó bien dentro del iframe.
- **Riesgo a verificar primero:** la página de Hypersomnia intenta aislarse entre orígenes con un service worker y avisa
  que, dentro de un iframe, la página contenedora debe aislarse también. Antes de construir lo demás se comprueba, con un
  perfil limpio y con su service worker ya registrado, que dentro del iframe y sin aislar devnico.cl:
  - el juego carga;
  - se juega una partida contra bots;
  - se puede jugar como invitado, sin cuenta.
  - Si no funciona, «Jugar» abre play.hypersomnia.io en una pestaña nueva, y su acceso en el modo escritorio también.
  - Si exige cuenta para jugar, Hypersomnia no se publica y se avisa al dueño.
  - El inicio de sesión con Steam o Discord dentro del iframe puede fallar si el navegador limita el almacenamiento de
    terceros. Es opcional y no se promete.
  - El sitio no se aísla entre orígenes: rompería otras incrustaciones.
- **Teléfono y tablet:** el juego necesita teclado y mouse. En dispositivos solo táctiles, la página lo dice en una línea y
  ofrece abrirlo igual en una pestaña.
- **Créditos:** Hypersomnia, AGPL-3.0, con enlace a su repositorio. «devnico.cl no está afiliado al proyecto».
- La página explica en español los controles básicos y que la interfaz del juego está en inglés.

### 5.7 Páginas
- **`/juegos`**: una tarjeta por juego, con su imagen, nombre, una línea y el detalle (contra un bot, o en línea con bots).
- **`/juegos/<slug>`** (gato, cuatro-en-linea, ajedrez, hypersomnia):
  - Primero el juego mismo y, debajo, cómo se juega, los créditos y otro juego.
  - Se conservan las migas, el JSON-LD `VideoGame` (autor: el dueño en los propios, el proyecto en Hypersomnia) y los
    metadatos.
- **Tamaño al jugar** (el pedido del dueño):
  - El área del juego rompe el ancho de lectura y usa el ancho de la ventana, con un margen de 16 a 24 px a los lados, y el
    alto disponible bajo la cabecera.
  - Al empezar a jugar, la página se desplaza para que el juego quede entero a la vista.
  - En los juegos propios, el tablero crece hasta ese alto y los controles van al lado en pantallas anchas y debajo en las
    angostas.

### 5.8 Portada: «Rincones del sitio»
- **Solo tarjetas**, decidido por el dueño:
  - Los cuatro juegos.
  - Debajo, los mismos dos enlaces de hoy (Modo escritorio y Cómo se hizo).
- **Texto nuevo y cierto:** dice que Gato, Cuatro en línea y Ajedrez se hicieron aquí, y que Hypersomnia es un juego libre
  que se juega en línea.
- **Legibilidad:** ninguna partícula del motor puede cruzar el texto de la sección, en ambos temas. Se elige o ajusta la
  forma del motor (hoy `marco`) para que deje libre la zona del texto, como hace `anillo` en Contacto. Se comprueba con
  capturas a 1366, 1920 y 390 px de ancho.
- **Imágenes:** las de las tarjetas se cargan solo con `loading="lazy"`, en AVIF a 640 y 960 px. Las de los juegos propios
  son capturas reales de sus tableros.

### 5.9 Modo escritorio
- **Carpeta Juegos:** Gato, Cuatro en línea, Ajedrez y Hypersomnia.
- **Accesos en el escritorio:** Ajedrez y Hypersomnia (13 íconos, como hoy).
- **Sugeridas del Inicio:** Ajedrez en lugar de Freedoom.
- **Ventanas:**
  - Los juegos propios abren como apps nativas del escritorio, sin iframe.
  - Hypersomnia abre en una ventana grande (cerca del 90 % del escritorio).
- Íconos dibujados nuevos para los cuatro juegos, en el estilo de los demás.

### 5.10 SEO y llms.txt
- Sitemap con `/juegos` y las cuatro páginas.
- llms.txt describe los cuatro juegos con lo que se hace en cada uno.
- Las 301 de §5.1 conservan lo que ya se haya indexado.

## 6. Lo que queda al constructor
- Los textos finales de cada página, siguiendo el tono del sitio (directo, en segunda persona, sin vender).
- La forma exacta del motor de partículas en «Rincones», con la condición de §5.8.
- Los parámetros finos de los bots, siempre que Fácil sea ganable por un principiante y el nivel más alto le cueste a un
  jugador con experiencia.
- La compilación concreta de Stockfish (versión liviana de un hilo) y cómo se sirve. Debe ser una versión publicada, con
  su licencia y su código fuente enlazados.
- El Worker de la redirección de juegos.devnico.cl de §5.1 (necesita el token de Cloudflare vigente).

## 7. Riesgos
- **Hypersomnia dentro del iframe** (§5.6): se prueba antes que todo lo demás. Si falla, se abre en una pestaña.
- **Peso de Hypersomnia:** su sitio anuncia unos 100 MB de datos. Se mide lo que de verdad se transfiere y se muestra en
  «Jugar».
- **Stockfish y la CSP:** `'wasm-unsafe-eval'` queda solo en la respuesta del Worker del motor (§5.5). Hay que comprobar
  las cabeceras efectivas también en producción, detrás de nginx y Cloudflare.
- **INP con el bot de Cuatro en línea:** si el Worker no responde a tiempo, se corta por tiempo y se juega la mejor jugada
  encontrada.
