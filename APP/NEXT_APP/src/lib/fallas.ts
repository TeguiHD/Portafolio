/**
 * Lo que ha fallado en el sitio, en español y en inglés (/fallas y /en/incidents). Solo entra lo comprobado, con la fecha
 * de Chile, y el commit cuando el arreglo está en el repositorio. Nada de clientes, de terceros ni de la
 * infraestructura: qué pasó y qué cambió, no con qué equipos ni dónde.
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
        id: "pantalla-encendida", fecha: "2026-12-28",
        titulo: { es: "La pantalla se podía apagar mientras «Oído» escuchaba", en: "The screen could turn off while “Oído” was listening" },
        duro: { es: "Desde el 24 de diciembre", en: "Since December 24" },
        paso: {
            es: "Oído avisa en pantalla si suena el timbre o llora una guagua. En Chrome, la pantalla se podía apagar sola, como si nadie usara el equipo, y el aviso no se veía. En Cuenta y Ángulo pasaba lo mismo con la cámara.",
            en: "Oído shows an alert when the doorbell rings or a baby cries. In Chrome, the screen could turn off by itself, as if nobody were using the device, and the alert was not visible. Cuenta and Ángulo had the same problem with the camera.",
        },
        causa: {
            es: "Las páginas pedían mantener la pantalla encendida, pero una cabecera de seguridad lo prohibía en todo el sitio. El pedido fallaba sin decir nada.",
            en: "The pages asked to keep the screen on, but a security header forbade it across the whole site. The request failed without a word.",
        },
        cambio: {
            es: "Esas páginas ahora tienen el permiso. Las demás siguen sin él.",
            en: "Those pages now have the permission. The rest still do not.",
        },
        vigila: { archivo: `${PRUEBAS}permisos.spec.ts`, que: {
            es: "Una prueba abre Oído y pide la pantalla encendida de verdad, en vez de mirar solo que el programa lo intente.",
            en: "A test opens Oído and actually asks to keep the screen on, instead of only checking that the code tries.",
        } },
    },
    {
        id: "escritorio-bloqueado", fecha: "2026-12-28",
        titulo: { es: "El escritorio podía quedar bloqueado al perder una partida", en: "Desktop mode could freeze when you lost a game" },
        duro: { es: "Desde el 17 de diciembre", en: "Since December 17" },
        paso: {
            es: "Si minimizabas un juego justo cuando ganaba el bot, nada del escritorio respondía a los clics. No deja registro, así que no sé si le pasó a alguien.",
            en: "If you minimized a game just as the bot won, nothing on the desktop responded to clicks. It leaves no record, so I do not know whether it happened to anyone.",
        },
        causa: {
            es: "El aviso de fin de partida se abría dentro de una ventana que ya se estaba yendo: quedaba invisible y encima de todo. Una prueba lo buscaba, pero fallaba solo a veces y parecía lentitud del equipo.",
            en: "The end-of-game message opened inside a window that was already on its way out, so it sat on top of everything without being visible. A test looked for this, but it failed only now and then and looked like a slow machine.",
        },
        cambio: {
            es: "El aviso se cierra junto con la ventana y vuelve a salir cuando la abres de nuevo.",
            en: "The message now closes with the window and comes back when you open it again.",
        },
        vigila: { archivo: `${PRUEBAS}escritorio-juegos.spec.ts`, que: {
            es: "Una prueba minimiza la ventana en el mismo instante en que termina la partida, siempre.",
            en: "A test minimizes the window at the very moment the game ends, every time.",
        } },
    },
    {
        id: "lapiz", fecha: "2026-12-28",
        titulo: { es: "«Lápiz» no podía leer lo que escribías", en: "“Lápiz” could not read your handwriting" },
        duro: { es: "A ratos desde el 26 de diciembre", en: "On and off since December 26" },
        paso: {
            es: "Escribías una palabra, apretabas «Leer lo escrito» y salía que probaras en un rato. Ese día ya no iba a funcionar. No encontré visitas a las que les haya pasado.",
            en: "You wrote a word, pressed the button to read it and were told to try again in a while. It was not going to work that day. I found no visitor who ran into it.",
        },
        causa: {
            es: "El modelo que lee la letra tiene una cuota diaria, y mis pruebas gastaban esa misma cuota traduciendo noticias una y otra vez. Ninguna revisión hacía una lectura de verdad.",
            en: "The model that reads handwriting has a daily quota, and my own tests were spending it by translating the same news over and over. No check ever did a real reading.",
        },
        cambio: {
            es: "Las pruebas ya no usan esa cuota. Si algún día se acaba, la página lo dice.",
            en: "Tests no longer use that quota. If it ever runs out, the page says so.",
        },
        vigila: { archivo: REVISION, que: {
            es: "Después de cada publicación, el revisor le pide a «Lápiz» que lea «hola» y falla si no lo consigue.",
            en: "After every release, the checker asks “Lápiz” to read the word “hola” and fails if it cannot.",
        } },
    },
    {
        id: "volver", fecha: "2026-12-28",
        titulo: { es: "Al salir de un juego, «volver» no respondía a la primera", en: "After leaving a game, the first “back” did nothing" },
        duro: { es: "5 días, desde que los juegos llenan la pantalla", en: "5 days, since games started filling the screen" },
        paso: {
            es: "En Android, si salías de un juego a pantalla completa hacia otra página, el siguiente «volver» no hacía nada. Además, cada juego en 3D que abrías seguía ocupando memoria hasta cerrar la pestaña.",
            en: "On Android, if you left a full-screen game for another page, the next “back” did nothing. Each 3D game you opened also kept its memory until you closed the tab.",
        },
        causa: {
            es: "El juego le pide al navegador que le avise cuando aprietas «volver». Al irse a otra página nadie retiraba ese pedido, y el pedido retenía el juego entero.",
            en: "The game asks the browser to be told when you press “back”. Nobody withdrew that request when you moved to another page, and the request kept the whole game alive.",
        },
        cambio: {
            es: "El pedido se retira cuando el juego sale de la página, sin importar por dónde salgas.",
            en: "The request is withdrawn when the game leaves the page, whichever way you leave.",
        },
        vigila: { archivo: `${PRUEBAS}juegos-salir.spec.ts`, que: {
            es: "Una prueba entra y sale de cuatro juegos, exige que el primer «volver» funcione y cuenta las escenas en 3D que siguen vivas.",
            en: "A test enters and leaves four games, requires the first “back” to work and counts the 3D scenes still alive.",
        } },
    },
    {
        id: "escrito-antes", fecha: "2026-12-28",
        titulo: { es: "Las herramientas perdían lo que escribías muy pronto", en: "The tools lost what you typed too early" },
        duro: { es: "No lo sé: puede venir desde las primeras herramientas", en: "Unknown: possibly since the first tools" },
        paso: {
            es: "Con una conexión o un teléfono lentos, el campo se ve antes de que la página responda. Lo escrito en ese rato se borraba, o quedaba a la vista con el resultado del ejemplo.",
            en: "On a slow phone or connection, the field shows up before the page responds. Text typed in that gap was erased, or stayed on screen next to the result of the example.",
        },
        causa: {
            es: "La página llega lista para leer y sus programas la toman después. Al tomarla partían de los datos del ejemplo, sin mirar qué había en el campo. Mis pruebas siempre esperaban a que cargara.",
            en: "The page arrives ready to read and its scripts take over later. They started from the example data without looking at the field. My tests always waited for the page to load.",
        },
        cambio: {
            es: "Lo que se escribe antes se anota y se vuelve a poner cuando la página ya responde, en todo el sitio.",
            en: "Early typing is now recorded and entered again once the page responds, across the whole site.",
        },
        vigila: { archivo: `${PRUEBAS}escrito-antes.spec.ts`, que: {
            es: "Una prueba retiene los programas, escribe en siete herramientas y exige el mismo resultado que escribiendo con todo cargado.",
            en: "A test holds back the scripts, types into seven tools and requires the same result as typing with everything loaded.",
        } },
    },
    {
        id: "correo", fecha: "2026-12-27", comprobar: "dig +short TXT _dmarc.devnico.cl",
        titulo: { es: "Mi propio dominio no protegía su correo", en: "My own domain did not protect its email" },
        duro: { es: "12 días, desde que estrené el dominio", en: "12 days, since the domain went live" },
        paso: {
            es: "Publico un índice que les baja la nota a las instituciones que no protegen su correo de la suplantación, y devnico.cl tampoco lo hacía.",
            en: "I publish an index that marks down institutions whose email can be spoofed, and devnico.cl had the same gap.",
        },
        causa: {
            es: "Al cambiar de dominio configuré el envío y la firma de los correos, pero no el registro DMARC, que dice qué hacer con los falsos. Mi revisor público no mira el correo, así que no me avisó.",
            en: "When I changed domains I set up sending and signing, but not the DMARC record, which tells other servers what to do with forged mail. My public checker does not look at email, so it never warned me.",
        },
        cambio: {
            es: "El registro está publicado y pide apartar los correos falsos. El revisor ahora lleva a la revisión del correo.",
            en: "The record is published and asks for forged mail to be quarantined. The checker now links to the email check.",
        },
        vigila: { archivo: REVISION, que: {
            es: "Después de cada publicación se consulta el registro. Si falta o deja de pedir que se aparten los falsos, la revisión falla.",
            en: "After each release the record is looked up. If it is missing or stops asking for forged mail to be set aside, the check fails.",
        } },
    },
    {
        id: "programas-viejos", fecha: "2026-12-26", commit: "8b3f2ecb",
        titulo: { es: "Trino y Oído se quedaron cargando", en: "Two AI pages never finished loading" },
        duro: { es: "23 minutos", en: "23 minutes" },
        paso: { es: "Las dos páginas de IA abrían, pero la herramienta no llegaba a funcionar.", en: "Both pages opened, but the tool inside never started." },
        causa: {
            es: "Cloudflare guarda una semana los programas de esas páginas. Al publicar una versión nueva, la página nueva recibía el programa anterior.",
            en: "Cloudflare keeps those scripts for a week. After a release, the new page was served the old script.",
        },
        cambio: {
            es: "La dirección de cada programa lleva una huella de su contenido, y cada publicación compara lo que recibe el público con lo que se publicó.",
            en: "Every script address now carries a fingerprint of its content, and each release compares what the public receives with what was published.",
        },
        vigila: { archivo: REVISION, que: {
            es: "Después de cada publicación se baja cada programa como lo recibe el público y se compara, byte por byte, con el publicado.",
            en: "After each release every script is downloaded the way the public gets it and compared, byte by byte, with the published one.",
        } },
    },
    {
        id: "cabeceras", fecha: "2026-12-26",
        titulo: { es: "Casi ninguna ventana del modo escritorio abría", en: "Almost no window opened in desktop mode" },
        duro: { es: "Unos 10 minutos", en: "About 10 minutes" },
        paso: { es: "52 de las 53 páginas que se abren dentro del modo escritorio respondían con un error.", en: "52 of the 53 pages that open inside desktop mode returned an error." },
        causa: {
            es: "Las cabeceras de esas páginas pasaron los 4 KB que el servidor web acepta de fábrica. En las pruebas no se vio, porque ahí no está ese servidor.",
            en: "Their headers grew past the 4 KB the web server accepts by default. Tests missed it because that server is not part of the test setup.",
        },
        cambio: {
            es: "Subí el límite. La revisión que recorre el sitio después de publicar ahora también abre esas ventanas.",
            en: "I raised the limit. The crawl that runs after each release now opens those windows too.",
        },
        vigila: { archivo: REVISION, que: {
            es: "Después de cada publicación se abren todas las direcciones del sitio, con las ventanas del modo escritorio incluidas.",
            en: "After each release every address on the site is opened, including the desktop mode windows.",
        } },
    },
    {
        id: "descargas", fecha: "2026-12-25",
        titulo: { es: "Encuentra no lograba bajar su modelo", en: "A 90 MB model could not be downloaded" },
        duro: { es: "Menos de un día, desde que se publicó", en: "Less than a day, since its release" },
        paso: { es: "Los archivos más grandes del sitio, de 70 y 90 MB, llegaban cortados.", en: "The largest files on the site, 70 and 90 MB, arrived cut short." },
        causa: {
            es: "El servidor web dejaba lo que faltaba enviar en un espacio de 32 MB. Al llenarse, cortaba la descarga.",
            en: "The web server parked unsent data in a 32 MB space and dropped the download when it filled up.",
        },
        cambio: { es: "Ya no usa ese espacio: envía al ritmo del que recibe. Los dos archivos bajan completos.", en: "It no longer uses that space and sends at the pace of the receiver. Both files download in full." },
        vigila: { archivo: REVISION, que: {
            es: "Después de cada publicación se bajan completos los archivos de más de 60 MB, sin pasar por copias guardadas.",
            en: "After each release every file over 60 MB is downloaded in full, bypassing cached copies.",
        } },
    },
    {
        id: "firefox", fecha: "2026-12-24", commit: "d8214365",
        titulo: { es: "El 3D no se movía en Firefox", en: "The 3D scenes did not move in Firefox" },
        duro: { es: "2 días", en: "2 days" },
        paso: {
            es: "La historia de la portada, las maquetas, un juego y un caso de IA mostraban una imagen fija. Las pruebas pasaban, porque todas corrían en Chrome.",
            en: "The home page story, the 3D models, a game and an AI page showed a still image. Tests passed, because all of them ran in Chrome.",
        },
        causa: {
            es: "Un programa gráfico declaraba la misma variable con dos precisiones distintas. Chrome lo acepta y Firefox no.",
            en: "One shader declared the same variable with two different precisions. Chrome accepts that and Firefox does not.",
        },
        cambio: {
            es: "Una prueba compara esas variables en todos los programas gráficos, y antes de publicar las páginas con 3D se abren también en Firefox.",
            en: "A test compares those variables across every shader, and pages with 3D are also opened in Firefox before a release.",
        },
        vigila: { archivo: `${PRUEBAS}sombreadores-logica.spec.ts`, que: {
            es: "Una prueba compara las precisiones de todos los programas gráficos antes de publicar.",
            en: "A test compares the precisions of every shader before each release.",
        } },
    },
    {
        id: "sin-servicio", fecha: "2026-12-21",
        titulo: { es: "El sitio quedó fuera de línea", en: "The site went offline" },
        duro: { es: "Parte del 20 y del 21 de diciembre", en: "Part of December 20 and 21" },
        paso: { es: "Quien entró vio un error de Cloudflare. El robot de Google recibió 107.", en: "Visitors saw a Cloudflare error. Google's crawler received 107 of them." },
        causa: { es: "El servidor quedó fuera de línea, y todas las páginas dependían de él.", en: "The server was offline, and every page depended on it." },
        cambio: {
            es: "Cloudflare guarda una copia de las páginas y la muestra si el servidor no responde. Los formularios y las salas de juego todavía lo necesitan.",
            en: "Cloudflare keeps a copy of the pages and serves it when the server does not answer. Forms and game rooms still need the server.",
        },
        vigila: { archivo: "infra/vigia/logica.mjs", que: {
            es: "Un vigía que corre fuera del sitio lo revisa cada dos minutos y me escribe a la tercera falla seguida.",
            en: "A watcher that runs outside the site checks it every two minutes and emails me on the third failure in a row.",
        } },
    },
    {
        id: "primera-visita", fecha: "2026-12-16", commit: "12e32feb",
        titulo: { es: "En la primera visita al escritorio no se podía abrir nada", en: "First-time visitors could not open anything in desktop mode" },
        duro: { es: "Hasta 20 días: no sé desde qué versión", en: "Up to 20 days: I do not know which version started it" },
        paso: {
            es: "Los íconos se veían, pero ningún clic los abría. A mí me funcionaba, porque yo ya había entrado antes. Me avisaron quienes lo usaron.",
            en: "Icons were visible but no click opened them. It worked for me, because I had been there before. The people who used it told me.",
        },
        causa: {
            es: "La pantalla de bloqueo heredaba la animación de salida de la de encendido, así que quedaba invisible y con el escritorio cerrado debajo.",
            en: "The lock screen inherited the exit animation of the boot screen, so it was invisible with the desktop still locked underneath.",
        },
        cambio: { es: "Cada pantalla tiene su propio elemento, y una prueba entra como alguien que nunca ha venido.", en: "Each screen has its own element, and a test now enters as someone who has never been there." },
        vigila: { archivo: `${PRUEBAS}escritorio-detalles.spec.ts`, que: {
            es: "Una prueba recorre la primera visita completa, desde el encendido hasta abrir una ventana.",
            en: "A test walks through a whole first visit, from the boot screen to an open window.",
        } },
    },
    {
        id: "reinicio", fecha: "2026-11-27",
        titulo: { es: "El sitio no volvió solo después de un reinicio", en: "The site did not come back after a reboot" },
        duro: { es: "No quedó medido", en: "Not measured" },
        paso: { es: "El servidor se reinició y hubo que levantar el sitio a mano.", en: "The server rebooted and the site had to be started by hand." },
        causa: { es: "Uno de los servicios que lo levantan se cayó al partir.", en: "One of the services that start it crashed on boot." },
        cambio: { es: "Corregí el arranque. El 7 de diciembre lo reinicié para probarlo y el sitio volvió solo.", en: "I fixed the startup. On December 7 I rebooted it as a test and the site came back on its own." },
        vigila: { archivo: "APP/NEXT_APP/src/lib/caidas.ts", que: {
            es: "Si el servidor pasa 20 minutos sin funcionar, mi panel abre un caso que no se cierra hasta anotar la causa y qué cambié.",
            en: "If the server is down for 20 minutes, my admin panel opens a case that stays open until I write down the cause and what I changed.",
        } },
    },
];

/**
 * Qué vuelve solo y qué no, con lo medido en un ensayo del 27-12-2026 (contenedor desechable: 121 s en notarse, 17 en volver).
 * Va escrito así porque «se arregla solo» era más de lo que el sitio hace.
 */
const PRUEBA_IA = "https://huggingface.co/blog/ibm-research/itbench-aa";
export const RECUPERA: { titulo: Texto; intro: Texto; puntos: { nombre: Texto; que: Texto; fuente?: { texto: Texto; href: string } }[] } = {
    titulo: { es: "Qué pasa cuando algo se cae", en: "What happens when something breaks" },
    intro: {
        es: "Las fallas que se notaron al publicar duraron 10 y 23 minutos. Las que nadie vio duraron días. Lo que más demora no es arreglar: es enterarse.",
        en: "The failures I noticed right after a release lasted 10 and 23 minutes. The ones nobody saw lasted days. Fixing is not the slow part. Finding out is.",
    },
    puntos: [
        {
            nombre: { es: "Primero, que vuelva", en: "First, get it back" },
            que: {
                es: "Si un programa se cuelga, se reinicia. Si eso no basta y la versión tiene menos de tres días, el sitio vuelve solo a la anterior y la que falló queda guardada para revisarla. Esto lo agregué el 27 de diciembre: está ensayado, pero todavía no le toca una caída de verdad.",
                en: "If a program hangs, it is restarted. If that is not enough and the release is less than three days old, the site goes back to the previous one by itself and the broken one is kept for study. I added this on December 27: it has been rehearsed, but no real outage has tested it yet.",
            },
        },
        {
            nombre: { es: "Lo que nada toca solo", en: "What nothing touches on its own" },
            que: {
                es: "La base de datos, porque devolverla a un estado anterior puede perder datos. Tampoco los errores que no botan el sitio, que son casi todos los de esta página: a esos hay que encontrarlos.",
                en: "The database, because rolling it back can lose data. Nor the mistakes that do not take the site down, which are most of this page: those have to be found.",
            },
        },
        {
            nombre: { es: "Quién me avisa", en: "Who tells me" },
            que: {
                es: "Un vigía que corre fuera del sitio lo revisa cada dos minutos y me escribe a la tercera falla seguida. El servidor me escribe cuando vuelve a la versión anterior o cuando ya no puede seguir solo.",
                en: "A watcher that runs outside the site checks it every two minutes and emails me on the third failure in a row. The server emails me when it goes back to the previous release, or when it cannot go on alone.",
            },
        },
        {
            nombre: { es: "Quién busca la causa", en: "Who finds the cause" },
            que: {
                es: "Yo, con IA para leer registros y proponer causas. Cada caída queda abierta en mi panel hasta que escribo por qué pasó y qué cambié. A la IA no la dejo corregir sola: en una prueba pública de mayo de 2026, los mejores modelos sacaron menos de la mitad del puntaje.",
                en: "I do, using AI to read logs and suggest causes. Every outage stays open in my admin panel until I write down why it happened and what I changed. I do not let AI fix things unattended: in a public benchmark from May 2026, the best models scored under half.",
            },
            fuente: { texto: { es: "ITBench-AA, de IBM Research", en: "ITBench-AA, by IBM Research" }, href: PRUEBA_IA },
        },
    ],
};

export const fechaLarga = (f: string, idioma: Idioma) => new Intl.DateTimeFormat(idioma === "es" ? "es-CL" : "en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${f}T00:00:00Z`));
