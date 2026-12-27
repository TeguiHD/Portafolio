/**
 * Lo que ha fallado en el sitio, en español y en inglés (/fallas y /en/incidents). Solo entra lo comprobado, con la fecha
 * de Chile, y el commit cuando el arreglo está en el repositorio. Nada de clientes ni de terceros.
 */
export type Idioma = "es" | "en";
type Texto = Record<Idioma, string>;
export interface Falla { id: string; /** El día en que se supo. */ fecha: string; titulo: Texto; duro: Texto; paso: Texto; causa: Texto; cambio: Texto; commit?: string; /** Lo que cualquiera puede correr para comprobar el arreglo. */ comprobar?: string }

export const RUTA_FALLAS = "/fallas", RUTA_INCIDENTS = "/en/incidents";
const REPO = "https://github.com/TeguiHD/Portafolio/commit/";
export const urlCommit = (f: Falla) => (f.commit ? REPO + f.commit : null);

export const FALLAS: Falla[] = [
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
    },
    {
        id: "reinicio", fecha: "2026-11-27",
        titulo: { es: "El sitio no volvió solo después de un reinicio", en: "The site did not come back after a reboot" },
        duro: { es: "No quedó medido", en: "Not measured" },
        paso: { es: "El servidor se reinició y hubo que levantar el sitio a mano.", en: "The server rebooted and the site had to be started by hand." },
        causa: { es: "Uno de los servicios que lo levantan se cayó al partir.", en: "One of the services that start it crashed on boot." },
        cambio: { es: "Corregí el arranque. El 7 de diciembre lo reinicié para probarlo y el sitio volvió solo.", en: "I fixed the startup. On December 7 I rebooted it as a test and the site came back on its own." },
    },
];

export const fechaLarga = (f: string, idioma: Idioma) => new Intl.DateTimeFormat(idioma === "es" ? "es-CL" : "en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${f}T00:00:00Z`));
