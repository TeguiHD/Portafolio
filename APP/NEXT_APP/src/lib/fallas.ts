/**
 * Lo que ha fallado en el sitio, en español y en inglés (/fallas y /en/incidents). Solo entra lo comprobado, con la fecha
 * de Chile, y el commit cuando el arreglo está en el repositorio. Nada de clientes, de terceros ni de la
 * infraestructura: qué pasó y qué cambió, no con qué equipos ni dónde. Cada texto, en una frase o dos: el detalle está en el código.
 */
export type Idioma = "es" | "en";
type Texto = Record<Idioma, string>;
export interface Falla { id: string; /** El día en que se supo. */ fecha: string; titulo: Texto; duro: Texto; paso: Texto; causa: Texto; cambio: Texto; commit?: string; /** Lo que cualquiera puede correr para comprobar el arreglo. */ comprobar?: string;
    /** Qué lo vigila ahora: sin esto la falla no está cerrada. `archivo`, desde la raíz del repositorio. */
    vigila: { que: Texto; archivo: string } }

export const RUTA_FALLAS = "/fallas", RUTA_INCIDENTS = "/en/incidents";
const REPO = "https://github.com/TeguiHD/Portafolio";
export const urlCommit = (f: Falla) => (f.commit ? `${REPO}/commit/${f.commit}` : null);
export const urlVigila = (f: Falla) => `${REPO}/blob/main/${f.vigila.archivo}`;
const REVISION = "APP/NEXT_APP/scripts/revisar-produccion.mjs", PRUEBAS = "APP/NEXT_APP/tests/e2e/";

export const FALLAS: Falla[] = [
    {
        id: "manual-urgencias", fecha: "2026-12-30", duro: { es: "Duró menos de un día", en: "Lasted less than a day" }, commit: "0bcee1f4",
        titulo: { es: "El manual contestaba urgencias con la ficha de un aparato", en: "The manual answered emergencies with a guide about a device" },
        paso: { es: "A «mi hijo se echó una pila a la boca» respondía primero con la ficha de baterías. Pasó en 45 de 80 urgencias de prueba que nombraban un aparato.", en: "“My son put a battery in his mouth” got the battery guide first. It happened in 45 of 80 test emergencies that mentioned a device." },
        causa: { es: "El buscador le hacía más caso al aparato que a la persona. De las 60 urgencias de mi examen, solo cinco nombraban un aparato.", en: "The search paid more attention to the device than to the person. Only five of the 60 emergencies in my exam mentioned a device." },
        cambio: { es: "Si la frase habla de alguien herido o en peligro, va primero el teléfono. En esas 80 queda una, y antes de cada ficha de aparato sale el 131.", en: "If the sentence is about someone hurt or in danger, the phone number comes first. One of those 80 is left, and every device guide now follows the 131 ambulance line." },
        vigila: { archivo: `${PRUEBAS}manual-personas-logica.spec.ts`, que: { es: "Una prueba hace cientos de preguntas de urgencia y exige que ninguna reciba la ficha de un aparato.", en: "A test asks hundreds of emergency questions and requires that none gets a guide about a device." } },
    },
    {
        id: "privacidad", fecha: "2026-12-30", duro: { es: "Duró 6 días; el registro, desde el principio", en: "Lasted 6 days; the log, from the start" }, commit: "7fda8912",
        titulo: { es: "Guardaba más de lo que decía la página de privacidad", en: "I kept more data than the privacy page said" },
        paso: { es: "Con «No rastrear» quedaban cinco datos de más y «No contar» no valía en las herramientas. El registro y algunos contadores de pedidos anotaban la IP completa, y el blog, la ciudad.", en: "“Do Not Track” still kept five extra pieces of data, and “Do not count me” did not apply to the tools. The log and some request counters kept full IPs, and the blog, the city." },
        causa: { es: "Cada contador tenía su propia regla. Revisé que el aviso estuviera en la página, no qué quedaba escrito.", en: "Each counter had its own rule. I checked that the notice was on the page, not what ended up stored." },
        cambio: { es: "Todos pasan por la misma regla, el registro recorta la dirección y los contadores guardan solo una huella. La página de privacidad dice ahora lo que faltaba.", en: "They all go through the same rule, the log trims the address and the counters keep only a fingerprint. The privacy page now states what was missing." },
        vigila: { archivo: `${PRUEBAS}medidas-logica.spec.ts`, que: { es: "Una prueba arma una visita con «No rastrear» y exige que queden solo los datos prometidos.", en: "A test builds a visit with “Do Not Track” and requires that only the promised data is kept." } },
    },
    {
        id: "pool-goma", fecha: "2026-12-29", duro: { es: "Duró 7 días", en: "Lasted 7 days" }, commit: "d49a4fd5",
        titulo: { es: "En el pool, una bola podía quedar metida en la goma", en: "In pool, a ball could end up stuck inside the cushion" },
        paso: { es: "Cerca de una esquina, a veces la bola atravesaba el borde y se detenía adentro.", en: "Near a corner, the ball sometimes went through the edge and stopped inside it." },
        causa: { es: "En cuatro de los doce bordes de las troneras el rebote empujaba hacia adentro. Mis pruebas medían si la bola salía de la mesa, no esto.", en: "At four of the twelve pocket edges the bounce pushed inwards. My tests checked whether a ball left the table, not this." },
        cambio: { es: "El rebote va hacia afuera. Una partida guardada con la bola metida se arregla al seguirla.", en: "The bounce now pushes outwards. A saved game with a stuck ball fixes itself when resumed." },
        vigila: { archivo: `${PRUEBAS}pool-logica.spec.ts`, que: { es: "Una prueba juega cientos de tiros contra las esquinas y exige que ninguna bola toque la goma por dentro.", en: "A test plays hundreds of shots at the corners and requires that no ball ends up inside the cushion." } },
    },
    {
        id: "tiempo-de-santiago", fecha: "2026-12-29", duro: { es: "No sé desde cuándo", en: "I do not know since when" }, commit: "a7af938d",
        titulo: { es: "«Usar mi ubicación» mostraba siempre el tiempo de Santiago", en: "“Use my location” always showed the weather for Santiago" },
        paso: { es: "En el blog, quien daba su ubicación desde otra ciudad veía el tiempo de Santiago, sin ningún aviso.", en: "On the blog, anyone sharing their location from another city got the weather for Santiago, with no warning." },
        causa: { es: "El nombre del lugar se pedía a una dirección que no existe. Al fallar, el programa seguía callado con la ciudad por omisión.", en: "The place name was requested from an address that does not exist. When that failed, the code silently fell back to the default city." },
        cambio: { es: "El pronóstico se pide para el punto que llega, y el nombre se busca entre los lugares que el sitio ya tiene.", en: "The forecast is requested for the point received, and the name is looked up among the places the site already has." },
        vigila: { archivo: `${PRUEBAS}pulso-lugar-logica.spec.ts`, que: { es: "Una prueba da puntos de Chile y de otros países y exige el nombre de cada uno.", en: "A test gives points in Chile and other countries and requires the right name for each." } },
    },
    {
        id: "corte-al-publicar", fecha: "2026-12-29", duro: { es: "Entre 10 y 20 segundos cada vez", en: "10 to 20 seconds each time" }, commit: "02b938c0",
        titulo: { es: "El sitio se cortaba cada vez que publicaba una versión nueva", en: "The site went down every time I released a new version" },
        paso: { es: "Quien entraba justo en ese momento veía un error. No sé desde cuándo pasaba.", en: "Anyone arriving at that moment saw an error. I do not know when it started." },
        causa: { es: "La versión anterior se apagaba antes de que la nueva pudiera responder, y nada medía ese rato.", en: "The old version was switched off before the new one could respond, and nothing measured that gap." },
        cambio: { es: "La versión anterior atiende hasta que la nueva responde, y la copia de archivos tiene un límite. Aun así, una publicación posterior cortó el sitio 12 segundos: sigue sin resolverse.", en: "The old version serves until the new one responds, and file copying is now throttled. Even so, a later release cut the site for 12 seconds: not solved yet." },
        vigila: { archivo: "APP/NEXT_APP/scripts/pulso.mjs", que: { es: "Mientras sale una versión, un programa pide una página cada segundo y anota los segundos sin respuesta.", en: "While a release goes out, a script requests a page every second and records the seconds without a response." } },
    },
    {
        id: "reflejos", fecha: "2026-12-28", duro: { es: "Duró menos de un día", en: "Lasted less than a day" }, commit: "eb3ca1d5",
        titulo: { es: "El mapa mostraba fuego donde había paneles solares", en: "The map showed fire where there were solar panels" },
        paso: { es: "En el desierto de Atacama, el sol reflejado en los paneles aparecía como focos de calor.", en: "In the Atacama desert, sunlight reflected off the panels showed up as hotspots." },
        causa: { es: "El satélite marca esas lecturas como poco confiables, y el mapa no miraba esa marca.", en: "The satellite flags those readings as low confidence, and the map ignored the flag." },
        cambio: { es: "Esas lecturas no se muestran. Tampoco las de día en 1.088 puntos del norte donde el reflejo se repite.", en: "Those readings are no longer shown. Neither are daytime ones at 1,088 spots in the north where the glare recurs." },
        vigila: { archivo: `${PRUEBAS}mapa-logica.spec.ts`, que: { es: "Una prueba le da al mapa un reflejo y un incendio, y exige que muestre solo el incendio.", en: "A test gives the map a reflection and a fire, and requires it to show only the fire." } },
    },
    {
        id: "pantalla-encendida", fecha: "2026-12-28", duro: { es: "Duró 4 días", en: "Lasted 4 days" },
        titulo: { es: "La pantalla se podía apagar mientras «Oído» escuchaba", en: "The screen could turn off while “Oído” was listening" },
        paso: { es: "En Chrome, el aviso de timbre o de llanto podía quedar en una pantalla apagada. En Cuenta y Ángulo pasaba lo mismo con la cámara.", en: "In Chrome, a doorbell or crying alert could end up on a dark screen. Cuenta and Ángulo had the same problem with the camera." },
        causa: { es: "Una cabecera de seguridad prohibía mantener la pantalla encendida en todo el sitio, y el pedido fallaba en silencio.", en: "A security header forbade keeping the screen on across the whole site, and the request failed silently." },
        cambio: { es: "Esas tres páginas tienen el permiso. Las demás siguen sin él.", en: "Those three pages have the permission. The rest still do not." },
        vigila: { archivo: `${PRUEBAS}permisos.spec.ts`, que: { es: "Una prueba abre Oído y pide la pantalla encendida de verdad.", en: "A test opens Oído and really asks to keep the screen on." } },
    },
    {
        id: "escritorio-bloqueado", fecha: "2026-12-28", duro: { es: "Duró 11 días", en: "Lasted 11 days" },
        titulo: { es: "El escritorio podía quedar bloqueado al perder una partida", en: "Desktop mode could freeze when you lost a game" },
        paso: { es: "Si minimizabas el juego justo cuando ganaba el bot, nada respondía a los clics. No deja registro: no sé si le pasó a alguien.", en: "If you minimized a game just as the bot won, nothing responded to clicks. It leaves no record: I do not know whether it happened to anyone." },
        causa: { es: "El aviso de fin de partida se abría en una ventana que ya se iba: invisible y encima de todo.", en: "The end-of-game message opened in a window that was on its way out: invisible, and on top of everything." },
        cambio: { es: "El aviso se cierra con la ventana y vuelve cuando la abres.", en: "The message closes with the window and comes back when you open it." },
        vigila: { archivo: `${PRUEBAS}escritorio-juegos.spec.ts`, que: { es: "Una prueba minimiza la ventana en el instante en que termina la partida.", en: "A test minimizes the window at the very moment the game ends." } },
    },
    {
        id: "lapiz", fecha: "2026-12-28", duro: { es: "Duró 2 días, a ratos", en: "Lasted 2 days, on and off" },
        titulo: { es: "«Lápiz» no podía leer lo que escribías", en: "“Lápiz” could not read your handwriting" },
        paso: { es: "Pedía probar en un rato, pero ese día ya no iba a funcionar. No encontré visitas a las que les pasara.", en: "It asked you to try again later, but it was not going to work that day. I found no visitor who ran into it." },
        causa: { es: "El modelo tiene una cuota diaria y mis pruebas la gastaban traduciendo las mismas noticias una y otra vez.", en: "The model has a daily quota, and my tests spent it translating the same news over and over." },
        cambio: { es: "Las pruebas ya no usan esa cuota. Si se acaba, la página lo dice.", en: "Tests no longer use that quota. If it runs out, the page says so." },
        vigila: { archivo: REVISION, que: { es: "Tras cada publicación, el revisor le pide que lea «hola».", en: "After every release, the checker asks it to read “hola”." } },
    },
    {
        id: "volver", fecha: "2026-12-28", duro: { es: "Duró 5 días", en: "Lasted 5 days" },
        titulo: { es: "Al salir de un juego, «volver» no respondía a la primera", en: "After leaving a game, the first “back” did nothing" },
        paso: { es: "Pasaba en Android. Además, cada juego en 3D que abrías seguía ocupando memoria.", en: "It happened on Android. Each 3D game you opened also kept its memory." },
        causa: { es: "El juego pedía que le avisaran del botón «volver», y al irse nadie retiraba ese pedido.", en: "The game asked to be told about the back button, and nobody withdrew that request when it left." },
        cambio: { es: "El pedido se retira cuando el juego sale de la página.", en: "The request is withdrawn when the game leaves the page." },
        vigila: { archivo: `${PRUEBAS}juegos-salir.spec.ts`, que: { es: "Una prueba entra y sale de cuatro juegos y cuenta las escenas en 3D que siguen vivas.", en: "A test enters and leaves four games and counts the 3D scenes still alive." } },
    },
    {
        id: "escrito-antes", fecha: "2026-12-28", duro: { es: "No sé cuánto duró", en: "I do not know how long it lasted" }, commit: "ea6bcfdb",
        titulo: { es: "Las herramientas perdían lo que escribías muy pronto", en: "The tools lost what you typed too early" },
        paso: { es: "Con un teléfono o una conexión lentos, lo escrito antes de que la página respondiera se borraba. Puede venir desde las primeras herramientas.", en: "On a slow phone or connection, text typed before the page responded was erased. It may go back to the first tools." },
        causa: { es: "Al despertar, la página partía de los datos del ejemplo sin mirar el campo. Mis pruebas siempre esperaban a que cargara.", en: "On waking up, the page started from the example data without looking at the field. My tests always waited for it to load." },
        cambio: { es: "El campo ya no se toca: solo se avisa a la página. Costó tres intentos: antes, «1.850.000» podía quedar en 185 y en Android «hola» salía «hoholhola».", en: "The field is no longer touched; the page is only told. It took three tries: before, “1.850.000” could end up as 185 and, on Android, “hola” came out as “hoholhola”." },
        vigila: { archivo: `${PRUEBAS}escrito-antes.spec.ts`, que: { es: "Una prueba escribe en once herramientas antes y durante la carga, también como el teclado de Android, y exige el mismo resultado.", en: "A test types into eleven tools before and during loading, the way an Android keyboard does too, and requires the same result." } },
    },
    {
        id: "correo", fecha: "2026-12-27", duro: { es: "Duró 12 días", en: "Lasted 12 days" }, comprobar: "dig +short TXT _dmarc.devnico.cl",
        titulo: { es: "Mi propio dominio no protegía su correo", en: "My own domain did not protect its email" },
        paso: { es: "Publico un índice que les baja la nota a las instituciones que no protegen su correo, y devnico.cl tampoco lo hacía.", en: "I publish an index that marks down institutions with unprotected email, and devnico.cl had the same gap." },
        causa: { es: "Al cambiar de dominio faltó el registro DMARC, que dice qué hacer con los correos falsos.", en: "When I changed domains I missed the DMARC record, which says what to do with forged mail." },
        cambio: { es: "El registro está puesto y pide apartar los falsos.", en: "The record is in place and asks for forged mail to be set aside." },
        vigila: { archivo: REVISION, que: { es: "Tras cada publicación se consulta el registro. Si falta, la revisión falla.", en: "After each release the record is looked up. If it is missing, the check fails." } },
    },
    {
        id: "programas-viejos", fecha: "2026-12-26", duro: { es: "Duró 23 minutos", en: "Lasted 23 minutes" }, commit: "8b3f2ecb",
        titulo: { es: "Trino y Oído se quedaron cargando", en: "Two AI pages never finished loading" },
        paso: { es: "Las dos páginas abrían, pero la herramienta no partía.", en: "Both pages opened, but the tool inside never started." },
        causa: { es: "Cloudflare guardaba sus programas una semana: la página nueva recibía el programa anterior.", en: "Cloudflare kept their scripts for a week: the new page was served the old script." },
        cambio: { es: "La dirección de cada programa lleva una huella de su contenido.", en: "Every script address now carries a fingerprint of its content." },
        vigila: { archivo: REVISION, que: { es: "Tras cada publicación se compara, byte por byte, lo que recibe el público con lo publicado.", en: "After each release, what the public receives is compared byte by byte with what was published." } },
    },
    {
        id: "cabeceras", fecha: "2026-12-26", duro: { es: "Duró unos 10 minutos", en: "Lasted about 10 minutes" },
        titulo: { es: "Casi ninguna ventana del modo escritorio abría", en: "Almost no window opened in desktop mode" },
        paso: { es: "52 de las 53 páginas que se abren ahí respondían con un error.", en: "52 of the 53 pages that open there returned an error." },
        causa: { es: "Sus cabeceras pasaron los 4 KB que el servidor web acepta de fábrica. En las pruebas ese servidor no estaba.", en: "Their headers grew past the 4 KB the web server accepts by default. That server was not part of the tests." },
        cambio: { es: "Subí el límite.", en: "I raised the limit." },
        vigila: { archivo: REVISION, que: { es: "Tras cada publicación se abren todas las direcciones del sitio, con esas ventanas incluidas.", en: "After each release every address on the site is opened, those windows included." } },
    },
    {
        id: "descargas", fecha: "2026-12-25", duro: { es: "Duró menos de un día", en: "Lasted less than a day" },
        titulo: { es: "Encuentra no lograba bajar su modelo", en: "A 90 MB model could not be downloaded" },
        paso: { es: "Los archivos de 70 y 90 MB llegaban cortados.", en: "The 70 and 90 MB files arrived cut short." },
        causa: { es: "El servidor web dejaba lo que faltaba enviar en un espacio de 32 MB y, al llenarse, cortaba.", en: "The web server parked unsent data in a 32 MB space and hung up when it filled." },
        cambio: { es: "Ahora envía al ritmo de quien recibe.", en: "It now sends at the pace of the receiver." },
        vigila: { archivo: REVISION, que: { es: "Tras cada publicación se bajan completos los archivos de más de 60 MB.", en: "After each release every file over 60 MB is downloaded in full." } },
    },
    {
        id: "firefox", fecha: "2026-12-24", duro: { es: "Duró 2 días", en: "Lasted 2 days" }, commit: "d8214365",
        titulo: { es: "El 3D no se movía en Firefox", en: "The 3D scenes did not move in Firefox" },
        paso: { es: "La historia de la portada, las maquetas, un juego y un caso de IA eran una imagen fija.", en: "The home page story, the 3D models, a game and an AI page were a still image." },
        causa: { es: "Un programa gráfico declaraba una variable con dos precisiones. Chrome lo acepta, Firefox no, y mis pruebas corrían solo en Chrome.", en: "One shader declared a variable with two precisions. Chrome accepts that, Firefox does not, and my tests ran only in Chrome." },
        cambio: { es: "Las páginas con 3D se abren también en Firefox antes de publicar.", en: "Pages with 3D are also opened in Firefox before a release." },
        vigila: { archivo: `${PRUEBAS}sombreadores-logica.spec.ts`, que: { es: "Una prueba compara las precisiones de todos los programas gráficos.", en: "A test compares the precisions of every shader." } },
    },
    {
        id: "sin-servicio", fecha: "2026-12-21", duro: { es: "Duró parte de dos días", en: "Lasted part of two days" },
        titulo: { es: "El sitio quedó fuera de línea", en: "The site went offline" },
        paso: { es: "Quien entró el 20 o el 21 de diciembre pudo ver un error de Cloudflare. El robot de Google recibió 107.", en: "Visitors on December 20 and 21 could see a Cloudflare error. Google's crawler received 107 of them." },
        causa: { es: "El servidor quedó fuera de línea, y todas las páginas dependían de él.", en: "The server was offline, and every page depended on it." },
        cambio: { es: "Cloudflare muestra una copia guardada si el servidor no responde. Los formularios y las salas de juego todavía lo necesitan.", en: "Cloudflare serves a stored copy when the server does not answer. Forms and game rooms still need it." },
        vigila: { archivo: "infra/vigia/logica.mjs", que: { es: "Un vigía externo revisa el sitio cada dos minutos y me escribe a la tercera falla seguida.", en: "An outside watcher checks the site every two minutes and emails me on the third failure in a row." } },
    },
    {
        id: "primera-visita", fecha: "2026-12-16", duro: { es: "Duró hasta 20 días", en: "Lasted up to 20 days" }, commit: "12e32feb",
        titulo: { es: "En la primera visita al escritorio no se podía abrir nada", en: "First-time visitors could not open anything in desktop mode" },
        paso: { es: "Los íconos se veían, pero ningún clic los abría. A mí me funcionaba porque ya había entrado antes: me avisaron quienes lo usaron.", en: "Icons were visible but no click opened them. It worked for me because I had been there before: the people who used it told me." },
        causa: { es: "La pantalla de bloqueo quedaba invisible y cerrada encima del escritorio.", en: "The lock screen stayed invisible and locked on top of the desktop." },
        cambio: { es: "Cada pantalla tiene su propio elemento.", en: "Each screen has its own element." },
        vigila: { archivo: `${PRUEBAS}escritorio-detalles.spec.ts`, que: { es: "Una prueba entra como alguien que nunca ha venido y abre una ventana.", en: "A test enters as someone who has never been there and opens a window." } },
    },
    {
        id: "reinicio", fecha: "2026-11-27", duro: { es: "No quedó medido cuánto duró", en: "Its length was not measured" },
        titulo: { es: "El sitio no volvió solo después de un reinicio", en: "The site did not come back after a reboot" },
        paso: { es: "Hubo que levantarlo a mano.", en: "It had to be started by hand." },
        causa: { es: "Uno de los servicios que lo levantan se cayó al partir.", en: "One of the services that start it crashed on boot." },
        cambio: { es: "Corregí el arranque y el 7 de diciembre lo reinicié a propósito: volvió solo.", en: "I fixed the startup and on December 7 rebooted it on purpose: it came back on its own." },
        vigila: { archivo: "APP/NEXT_APP/src/lib/caidas.ts", que: { es: "Si pasa 20 minutos sin funcionar, mi panel abre un caso que no se cierra sin anotar la causa.", en: "After 20 minutes down, my admin panel opens a case that cannot be closed without a cause." } },
    },
];

/**
 * Qué vuelve solo y qué no, con lo medido en un ensayo del 27-12-2026 (contenedor desechable: 121 s en notarse, 17 en volver).
 * Va escrito así porque «se arregla solo» era más de lo que el sitio hace.
 */
const PRUEBA_IA = "https://huggingface.co/blog/ibm-research/itbench-aa";
export const RECUPERA: { titulo: Texto; intro: Texto; puntos: { nombre: Texto; que: Texto; fuente?: { texto: Texto; href: string } }[] } = {
    titulo: { es: "Qué pasa cuando algo se cae", en: "What happens when something breaks" },
    intro: { es: "Las fallas que vi al publicar duraron 10 y 23 minutos. Las que nadie vio, días.", en: "Failures I saw right after a release lasted 10 and 23 minutes. The ones nobody saw lasted days." },
    puntos: [
        { nombre: { es: "Primero, que vuelva", en: "First, get it back" }, que: { es: "Si un programa se cuelga, se reinicia. Si no basta y la versión tiene menos de tres días, vuelve la anterior. Está ensayado; todavía no le toca una caída de verdad.", en: "If a program hangs, it restarts. If that is not enough and the release is under three days old, the previous one comes back. It has been rehearsed; no real outage has tested it yet." } },
        { nombre: { es: "Lo que nada toca solo", en: "What nothing touches on its own" }, que: { es: "La base de datos: devolverla atrás puede perder datos.", en: "The database: rolling it back can lose data." } },
        { nombre: { es: "Quién me avisa", en: "Who tells me" }, que: { es: "Un vigía externo, a la tercera falla seguida. También el servidor, cuando vuelve a la versión anterior o ya no puede seguir solo.", en: "An outside watcher, on the third failure in a row. Also the server, when it goes back a release or cannot go on alone." } },
        { nombre: { es: "Quién busca la causa", en: "Who finds the cause" }, que: { es: "Yo, con IA para leer registros. Cada caída queda abierta hasta que escribo por qué pasó y qué cambié. A la IA no la dejo corregir sola: en una prueba pública de mayo de 2026, los mejores modelos no llegaron a la mitad del puntaje.", en: "I do, with AI to read logs. Every outage stays open until I write down why it happened and what I changed. I do not let AI fix things unattended: in a public benchmark from May 2026, the best models scored under half." }, fuente: { texto: { es: "ITBench-AA, de IBM Research", en: "ITBench-AA, by IBM Research" }, href: PRUEBA_IA } },
    ],
};

export const fechaLarga = (f: string, idioma: Idioma) => new Intl.DateTimeFormat(idioma === "es" ? "es-CL" : "en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${f}T00:00:00Z`));
