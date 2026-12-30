/**
 * Qué se puede medir de una visita y cómo se limpia lo que llega. Lo usan el navegador y el servidor, sin tocar nada de
 * ninguno de los dos: se prueba solo.
 */

/** Zonas donde no se mide nada: son de una persona o llevan una clave en la dirección. */
const PRIVADAS = /^\/(admin|acceso|api|cambiar-clave|cotizacion|aprobar|amigo-secreto|plan\/cuenta|plan\/leer|forbidden|unauthorized|investigacion\/senales)(\/|$)/;
/** Una ruta de este sitio. «//otro», las barras invertidas y los caracteres de control no lo son: en un enlace del panel llevarían afuera. */
const PROPIA = /^\/(?!\/)[^\\\p{Cc}]*$/u;
export const seMide = (ruta: string): boolean => PROPIA.test(ruta) && !PRIVADAS.test(ruta);

/**
 * Dónde el texto de un botón lo escribí yo. En una herramienta, un juego o un caso de IA puede llevar algo de la persona
 * (el nombre de un archivo, de un jugador, una tarea), así que ahí queda solo el elemento.
 */
const CON_TEXTO = /^\/(blog|servicios|sobre-mi|contacto|privacidad|terminos|indice|juegos|herramientas|ia|investigacion)?$/;
export const guardaTexto = (ruta: string): boolean => CON_TEXTO.test(ruta);

export type Familia = "portada" | "herramienta" | "juego" | "ia" | "investigacion" | "blog" | "otra";
const FAMILIAS: [RegExp, Familia][] = [[/^\/herramientas\/([\w-]+)$/, "herramienta"], [/^\/juegos\/([\w-]+)$/, "juego"], [/^\/ia\/([\w-]+)$/, "ia"], [/^\/investigacion\/([\w-]+)$/, "investigacion"], [/^\/blog\/([\w-]+)$/, "blog"]];
/** De qué parte del sitio es una ruta, y su nombre corto. */
export function familiaDe(ruta: string): { familia: Familia; slug: string } {
    if (ruta === "/") return { familia: "portada", slug: "" };
    for (const [re, familia] of FAMILIAS) { const m = re.exec(ruta); if (m) return { familia, slug: m[1]! }; }
    return { familia: "otra", slug: ruta.slice(1) };
}

/**
 * - `toque`: tocó algo que responde. `mudo`: tocó algo que no hace nada. `insiste`: tres toques seguidos en el mismo punto.
 * - `3d`: movió o tocó una pieza de una escena. `juego`: empezó una partida. `uso`: usó de verdad la herramienta, el caso o el estudio.
 * - `contacto`: un paso del formulario. `historia`: algo que hizo en la historia de la portada.
 */
export const TIPOS = ["toque", "mudo", "insiste", "3d", "juego", "uso", "contacto", "historia"] as const;
export type Tipo = (typeof TIPOS)[number];
export const CON_PUNTO: ReadonlySet<Tipo> = new Set<Tipo>(["toque", "mudo", "insiste"]);

export interface Suceso { t: Tipo; o: string; e?: string; x?: number; y?: number }
export interface Cierre { vista: string; segundos: number; hondura: number; tramos: Record<string, number>; sucesos: Suceso[] }

export const MAX_SUCESOS = 60, MAX_CUERPO = 24_000;
const TRAMO = /^[a-z][\w-]{0,39}$/i;
/** Lo que arma calor.ts: `#id` o una cadena de `etiqueta:nth-of-type(n)`. */
const SELECTOR = /^(#[A-Za-z][\w-]{0,60}|body|main)(>[a-z][a-z0-9-]{0,30}:nth-of-type\(\d{1,4}\)){0,14}$/;
const OBJETIVO = /^[\p{L}\p{N}][\p{L}\p{N} :_./-]{0,79}$/u;
const VISTA = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const esNumeroDeVista = (v: unknown): v is string => typeof v === "string" && VISTA.test(v);

const entre = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null);
/** Texto de un botón: una línea corta, sin caracteres de control ni nada que parezca un correo, un teléfono o un RUT. */
export function etiquetaLimpia(v: unknown): string | undefined {
    if (typeof v !== "string") return undefined;
    const t = v.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 60);
    // «Tiempo en Iquique» dice dónde está la persona: las páginas que quedaron abiertas de antes del 30-12-2026 todavía lo mandan.
    return !t || /@|\d[\d .-]{6,}|Tiempo en /.test(t) ? undefined : t;
}

function suceso(x: unknown, ruta: string): Suceso | null {
    const s = (x && typeof x === "object" ? x : {}) as Record<string, unknown>, t = s.t as Tipo;
    if (!TIPOS.includes(t) || typeof s.o !== "string") return null;
    if (!CON_PUNTO.has(t)) return OBJETIVO.test(s.o) ? { t, o: s.o } : null;
    if (s.o.length > 400 || !SELECTOR.test(s.o)) return null;
    const px = entre(s.x, 0, 1), py = entre(s.y, 0, 1), e = guardaTexto(ruta) ? etiquetaLimpia(s.e) : undefined;
    return { t, o: s.o, ...(e ? { e } : {}), ...(px !== null && py !== null ? { x: px, y: py } : {}) };
}

/** Lo que manda la página al irse, o null si no calza. `ruta` es la que quedó guardada con la visita, no la que diga el navegador. */
export function leerCierre(x: unknown, ruta: string): Cierre | null {
    const c = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    if (!esNumeroDeVista(c.vista)) return null;
    const tramos: Record<string, number> = {};
    if (c.tramos && typeof c.tramos === "object") for (const [k, v] of Object.entries(c.tramos).slice(0, 24)) { const n = entre(v, 0, 7200); if (TRAMO.test(k) && n !== null) tramos[k] = Math.round(n); }
    const lista = Array.isArray(c.sucesos) ? c.sucesos.slice(0, MAX_SUCESOS) : [];
    return {
        vista: c.vista, segundos: Math.round(entre(c.segundos, 0, 7200) ?? 0), hondura: Math.round(entre(c.hondura, 0, 100) ?? 0), tramos,
        sucesos: lista.map((s) => suceso(s, ruta)).filter((s): s is Suceso => s !== null),
    };
}

// ---- Quién visita --------------------------------------------------------------------------------------------------

// «moto g power (2022)» es el teléfono que finge Lighthouse: un Chrome de verdad ya no dice el modelo.
const ROBOT = /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|playwright|puppeteer|selenium|phantom|curl|wget|python-|httpclient|okhttp|go-http|preview|facebookexternalhit|whatsapp\/|embedly|scrap|moto g power \(2022\)/i;
/** Un navegador sin nombre tampoco es una persona. */
export const esRobot = (ua: string | null | undefined): boolean => !ua || ua.length < 20 || ROBOT.test(ua);
/**
 * Las nubes donde corren los programas que recorren la web haciéndose pasar por un teléfono. Quedan fuera, porque por ahí también
 * entran personas, las VPN (Datacamp, M247) y el relevo privado de Apple (Cloudflare, Akamai, Fastly). Los nombres van enteros:
 * «Amazon…» también son proveedores de internet de Brasil y «Google Fiber» es la conexión de una casa.
 */
const NUBE = /^(amazon(\.com| data services| technologies)|google(?! (fiber|access))\b|microsoft\b|digitalocean|hetzner|ovh\b|contabo|scaleway|the constant company|vultr|linode|alibaba (cloud|\(us\))|(shenzhen )?tencent\b|huawei cloud|hostinger|oracle corporation|ionos)/i;
export const esDeCentroDeDatos = (red: string | null | undefined): boolean => !!red && NUBE.test(red);

export type Equipo = "celular" | "tableta" | "computador" | "tele";
/** Con qué entra: aparato, navegador y sistema. iPadOS se presenta como un Mac: `tactil` lo distingue. */
export function deAgente(ua: string, tactil = false): { equipo: Equipo; navegador: string; sistema: string } {
    const ipad = /iPad/.test(ua) || (tactil && /Macintosh/.test(ua));
    const equipo: Equipo = /\bTV\b|Smart-?TV|AppleTV|GoogleTV|HbbTV|Web0S|BRAVIA|\bAFT[A-Z]|CrKey|Tizen(?!.*Mobile)/i.test(ua) ? "tele" : ipad || /Tablet|PlayBook|Silk|(Android(?!.*Mobile))/.test(ua) ? "tableta" : /Mobi|iPhone|iPod|Android/.test(ua) ? "celular" : "computador";
    const navegador = /Edg(e|A|iOS)?\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox\/|FxiOS/.test(ua) ? "Firefox"
        : /Instagram|FBA[NV]|FB_IAB/.test(ua) ? "Dentro de Instagram o Facebook" : /LinkedInApp/.test(ua) ? "Dentro de LinkedIn" : /CriOS|Chrome\/|Chromium/.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Otro";
    const sistema = /iPhone|iPod/.test(ua) ? "iOS" : ipad ? "iPadOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "ChromeOS" : /Macintosh|Mac OS/.test(ua) ? "macOS" : /Linux|X11/.test(ua) ? "Linux" : "Otro";
    return { equipo, navegador, sistema };
}

/** «No rastrear» o Global Privacy Control, dicho por el navegador en cada pedido. */
export const cabeceraReserva = (h: { get(nombre: string): string | null }): boolean => h.get("sec-gpc") === "1" || h.get("dnt") === "1";

/** La IP sin lo que apunta a un equipo: el último número en IPv4, y en IPv6 todo menos los tres primeros grupos. */
export function ipRecortada(ip: string): string | undefined {
    const v4 = /^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/i.exec(ip);
    if (v4) return `${v4[1]}.${v4[2]}.${v4[3]}.x`;
    if (!ip.includes(":") || !/^[0-9a-f:]+$/i.test(ip)) return undefined;
    const [izq = "", der] = ip.toLowerCase().split("::"), a = izq.split(":").filter(Boolean), b = (der ?? "").split(":").filter(Boolean);
    const completa = der === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
    return `${completa.slice(0, 3).map((h) => h.replace(/^0+(?=.)/, "")).join(":")}::`;
}
