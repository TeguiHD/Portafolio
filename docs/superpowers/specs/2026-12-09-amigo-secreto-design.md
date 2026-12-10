# Amigo secreto: sorteo con enlaces personales y chat anónimo de caricaturas

Fecha: 09-12-2026. Herramienta nueva (la n.º 34), pedida por el dueño: «amigo secreto, invitaciones por correo,
listado de amigos secretos, un chat secreto caricaturesco en la app, claro un login».

## Intención

Que un grupo (familia, oficina, curso) haga su amigo secreto sin papelitos y sin que nadie, ni quien organiza, sepa
quién le regala a quién. Cada persona entra por su enlace, ve a quién le tocó, deja pistas de lo que le gustaría y
puede conversar de forma anónima para pedir o dar pistas. Es la primera herramienta del sitio que guarda datos de
visitantes en el servidor: por eso guarda lo mínimo y lo borra solo.

## Lo que decidió el dueño (09-12-2026)

- **Chat anónimo de a dos**: cada persona conversa con quien le tocó regalar y con quien le regala, sin saber quién
  es; cada lado aparece como un personaje de caricatura. No hay sala grupal.
- **Invitaciones por enlace ahora, correo después**: cada participante recibe un enlace personal que el organizador
  comparte por WhatsApp; ese enlace es su entrada (sin contraseña). El correo se agrega cuando haya dominio y servicio
  de envío.
- **Avisar si el enlace ya se abrió**: el organizador reparte todos los enlaces y podría abrir uno ajeno. No se
  impide (se puede entrar desde más de un equipo), pero cada participante ve «tu enlace ya se abrió antes, el día X»
  cuando alguien entró antes que él desde otro navegador.
- **Dos listados**: las personas del grupo (quién ya abrió su enlace) y «Mis amigos secretos», con todos los grupos
  en que participa desde ese navegador.
- **Fuera del respaldo**: las tablas del amigo secreto no entran en el volcado diario. Lo borrado queda borrado; si
  hay que restaurar la base, los grupos vivos se pierden y se sortea de nuevo.

## Enfoques considerados

- **A. Enlaces personales con sesión propia (elegido).** El servidor hace el sorteo y entrega un enlace secreto por
  persona. El enlace se canjea por una sesión (cookie) y no vuelve a viajar. Permite chat, lista de deseos y, más
  adelante, mandar el mismo enlace por correo sin cambiar el modelo.
- **B. Cuentas con Auth.js y enlace mágico por correo.** Es el «login» clásico, pero hoy no se puede enviar correo a
  terceros (sin servicio de envío ni dominio verificado; nicoholas.dev está estacionado) y obliga a cada invitado a
  tener cuenta para un juego de una vez. Se descarta para la primera versión; el correo llega en la fase 3 sobre A.
- **C. Todo en el enlace, sin servidor.** El resultado va cifrado dentro de cada enlace. No guarda nada, pero no
  permite chat ni lista de deseos, que son lo pedido. Descartado.

## Objetivos

1. Crear un grupo en menos de un minuto: nombre del grupo, fecha del intercambio, monto sugerido (opcional), nombres
   (3 a 40) y, si hace falta, parejas que no pueden tocarse.
2. Sorteo justo y secreto: nadie se regala a sí mismo, se respetan las exclusiones, y el organizador no puede ver el
   resultado.
3. Un enlace por persona, con botón «Enviar por WhatsApp» y «Copiar».
4. Cada participante ve: a quién le regala (con una revelación animada), la lista de deseos de esa persona, el
   listado del grupo (quién ya abrió su enlace) y sus dos conversaciones anónimas.
5. Aspecto de caricatura propio en la zona del grupo: personajes dibujados para el sitio, globos de diálogo, humor.
6. Todo se borra solo 30 días después de la fecha del intercambio; el organizador puede borrar antes.

## No objetivos

- Cuentas con contraseña, correo (fase 3), sala grupal, notificaciones push, pagos, fotos o archivos en el chat.
- Moderación con personas: el chat es entre dos y se corta con «Silenciar».

## Antiobjetivos (si pasa esto, falló aunque funcione)

- Que el organizador, otro participante o un administrador del sitio pueda leer el sorteo o los chats desde la
  interfaz o desde el panel.
- Que un enlace secreto quede en registros del servidor, en las visitas (`PageView`), en la caché de Cloudflare
  (`infra/cache-paginas`) o en el historial de quien lo abre.
- Que el chat anónimo sirva para molestar sin salida: quien recibe siempre puede silenciar.
- Aspecto de «kit de IA»: nada de emojis como íconos, cajas de aviso ni rótulos en mayúsculas.

## Diseño

### Recorrido

1. **Crear** en `/herramientas/amigo-secreto` (página indexada, con el vocabulario de la mesa de dos lados: a la
   izquierda el grupo y los nombres, a la derecha lo que saldrá). Abre con un ejemplo cargado (cinco nombres) que no
   se guarda hasta apretar «Sortear».
2. **Sortear**: el servidor crea el grupo, sortea y devuelve la lista de enlaces: uno por persona y uno de
   organizador. Esa lista se muestra una sola vez; el enlace de organizador permite volver a verla.
3. **Entrar**: el enlace es `/amigo-secreto/entrar#<secreto>`. El secreto va en el fragmento (lo que sigue al `#`),
   que el navegador nunca envía al servidor. La página lo canjea por una sesión con una petición POST y limpia la
   barra de direcciones. Desde ahí, la persona está «dentro» en ese navegador.
4. **Mi amigo secreto** (`/amigo-secreto`): revelación de a quién le regala, deseos de esa persona, mis deseos, el
   listado del grupo y las dos conversaciones.
5. **Organizador**: ve el listado, quién abrió su enlace, puede reenviar enlaces, agregar su propia participación si
   quedó dentro del sorteo (por defecto participa), y borrar el grupo. No ve el sorteo ni los chats.

### Sorteo

Permutación al azar sin puntos fijos que respeta las exclusiones, con el generador seguro del sitio
(`enteroSeguro`, `src/lib/tools/numeros`). Se busca con mezcla y vuelta atrás; si las exclusiones lo hacen
imposible, se dice cuál nombre no tiene a quién regalar. El sorteo corre en el servidor y se guarda solo como «a
quién le regala cada participante».

### Chat

Cada regalo es un hilo entre dos: quien regala y quien recibe. Cada persona tiene, entonces, dos hilos. Texto de
hasta 500 caracteres. En cada hilo, cada lado ve al otro como un personaje (asignado al azar por hilo, distinto para
cada lado), nunca con su nombre; quien regala sí sabe a quién le escribe, quien recibe no sabe quién le escribe. Los
mensajes nuevos se piden cada pocos segundos mientras la pestaña está a la vista (consulta corta con cursor; sin
conexiones abiertas). «Silenciar» detiene los mensajes de ese hilo para quien lo pide.

### Datos

Tres tablas nuevas en Postgres (migración de Prisma): grupo (nombre, fecha, monto, cuándo se borra, huella del
secreto de organizador), participante (nombre, huella de su secreto, a quién le regala, deseos, cuándo abrió,
silencios) y mensaje (hilo, lado que escribe, texto, fecha). De los secretos se guarda solo la huella SHA-256. No se
guardan correos, teléfonos ni direcciones IP en estas tablas. De cada canje de enlace se guarda la fecha y una
huella del navegador que entró (derivada de su cookie de sesión, no de la IP), solo para poder decir «ya se abrió
antes». El volcado diario del servidor excluye estas tres tablas (cambio en el script de respaldo, fuera del repositorio).

Borrado: al pasar 30 días de la fecha del intercambio, el grupo y todo lo suyo se eliminan. El repositorio no tiene
programador de tareas: se comprueba al entrar y al crear, y se agrega una línea al cron diario del servidor (paso manual
del despliegue). La herramienta entra a la tabla `Tool` por migración, como las de Chile. La fecha del intercambio es obligatoria y como máximo a un año.

### Seguridad y privacidad

- Secretos de 32 bytes al azar. El de cada participante se deriva del de organizador (HMAC del secreto de
  organizador con el identificador del participante): así el enlace de organizador puede volver a mostrar los mismos
  enlaces aunque el servidor guarde solo huellas, y «reenviar» entrega el mismo enlace.
- La sesión es una cookie firmada (HMAC), como la del portal `/cotizacion` (`src/lib/portal-cliente.ts`,
  `src/lib/secure-token.ts`), sin tabla de sesiones: `HttpOnly`, `Secure`, `SameSite=Lax`. Una cookie admite un solo
  `Path`, así que son dos: una para `/amigo-secreto` y otra para `/api/amigo-secreto`.
- Un mismo navegador puede tener varias participaciones (familia y oficina, o dos personas con un teléfono): la
  sesión guarda una lista y `/amigo-secreto` muestra «Mis amigos secretos» para elegir; cada grupo vive en
  `/amigo-secreto/<identificador corto del grupo>`.
- La zona `/amigo-secreto` es `noindex`, lleva `Cache-Control: no-store` y `Referrer-Policy: no-referrer` (se agrega
  a la rama `no-store` de `src/proxy.ts`, que hoy manda `private, no-cache` y `strict-origin-when-cross-origin`), queda
  fuera de la caché de páginas de Cloudflare (su ruta no está en el patrón del Worker) y se suma a la lista de
  exclusión de `public/sw.js`.
- `/herramientas/amigo-secreto` sí entra en la caché de Cloudflare (se guarda sin cookies): la página de crear tiene
  que ser igual para todos; lo propio de cada persona llega después, por la API.
- El aviso de visitas registra `/amigo-secreto` sin fragmento ni parámetros (ya es así: solo manda la ruta).
- Límites por IP con el Redis que ya existe (`checkRateLimit`): crear grupos, canjear enlaces y enviar mensajes.
  Toda `/api/` comparte hoy 100 pedidos por minuto por IP (`src/lib/limite-proxy.ts`) y un grupo en el mismo Wi-Fi
  consultando el chat lo agotaría: `/api/amigo-secreto` lleva su propia regla.
- Cada consulta del servidor comprueba que quien pide es parte de ese hilo o de ese grupo. El panel de administración
  no tiene vista de estas tablas.
- Texto del chat y nombres siempre como texto (sin HTML). Política de privacidad del sitio: se agrega un párrafo con
  qué se guarda y cuándo se borra.

### Aspecto

La página de crear sigue la mesa de dos lados del sitio. La zona del grupo es más juguetona: doce personajes
originales en SVG (animales con antifaz), globos de diálogo con cola, la revelación como un regalo que se abre.
Colores y tipografías del sitio, temas claro y oscuro, movimiento reducido respetado. Antes de construir la zona del
grupo se muestran maquetas al dueño.

### Fases

1. Sorteo, enlaces, entrada, revelación, deseos, listado, borrado. Registro de la herramienta (ruta, guía, «Cómo se
   hizo», app del escritorio, `TOOL_COUNT` 34).
2. Chat anónimo de a dos con personajes y «Silenciar».
3. Correo: invitación y recordatorio con el mismo enlace, cuando haya dominio y servicio de envío.

## Decisiones mías (el dueño puede cambiarlas)

- Consulta periódica en vez de conexión abierta para el chat: el servidor tiene 2 núcleos y 2 GB, y los grupos son chicos.
- Dos rutas: la herramienta en `/herramientas/amigo-secreto` (para buscadores) y la zona privada en `/amigo-secreto`.
- Tope de 40 personas por grupo y 5 grupos nuevos por hora desde una misma red.
- El organizador participa por defecto y puede sacarse antes de sortear.
- Borrado a los 30 días de la fecha del intercambio.
- Una persona puede abrir su enlace en más de un equipo; cada canje crea una sesión nueva. No hay «un solo uso»,
  porque quien pierde la sesión (otro teléfono, modo privado) necesita volver a entrar.
- Los secretos de los participantes se derivan del de organizador, para poder mostrar de nuevo los mismos enlaces
  guardando solo huellas.

## Cómo se prueba

- Sorteo: nadie se toca a sí mismo, exclusiones respetadas, imposible detectado; miles de sorteos de un grupo chico
  reparten parejo.
- Permisos: un participante no puede leer otro hilo ni el sorteo; el organizador tampoco; sin sesión, nada.
- Aviso de apertura: quien entra segundo desde otro navegador ve la fecha del primer canje; quien vuelve a entrar
  desde el mismo navegador no ve aviso.
- Dos participaciones en un navegador: «Mis amigos secretos» lista las dos y cada una abre su grupo.
- El secreto no aparece en `PageView`, en el registro de nginx ni en las cabeceras `Referer` de las peticiones.
- Recorrido completo con base de prueba: crear, entrar con dos participantes, revelar, escribir deseos, chatear,
  silenciar, borrar. Borrado por fecha.
- Accesibilidad 100 en Lighthouse en las dos páginas; capturas en claro, oscuro y celular revisadas antes de cerrar.

## Lo que queda al constructor

Nombres de tablas, rutas de la API y componentes; el texto exacto de la guía y del mensaje de WhatsApp; el intervalo
de consulta del chat; el dibujo de los personajes (dentro de las reglas de marca del sitio).
