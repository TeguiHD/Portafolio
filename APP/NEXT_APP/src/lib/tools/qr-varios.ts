import { formatURL } from "@/utils/qr-data-formats";
import { leerWifi } from "@/lib/tools/qr-autorrelleno";

/** Tope de códigos por tanda: doscientos PNG de 1024 px caben de sobra en la memoria de un celular. */
export const MAX_VARIOS = 200;
export interface QrDeLista { nombre: string; contenido: string }

/** «tienda.cl/mesa-4» es un enlace aunque venga sin https; un correo, una frase o un número no. */
const pareceEnlace = (t: string) => /^(https?:\/\/)?([\p{L}\d-]+\.)+\p{L}{2,}(:\d+)?([/?#]\S*)?$/iu.test(t);

/**
 * Una lista pegada: un código por línea, con su nombre o sin él. Dos columnas copiadas de una planilla llegan separadas
 * por un tabulador; a mano se usa «;». Un contenido con su propio esquema (WIFI:…;, MECARD:…;) no se corta por sus «;».
 */
export function leerLista(texto: string): { codigos: QrDeLista[]; sobran: number } {
    const todos: QrDeLista[] = [];
    for (const linea of texto.split(/\r?\n/)) {
        const limpia = linea.trim();
        if (!limpia) continue;
        const corte = linea.includes("\t") ? linea.indexOf("\t") : /^[a-z][a-z\d+.-]*:/i.test(limpia) ? -1 : linea.indexOf(";");
        const nombre = corte < 0 ? "" : linea.slice(0, corte).trim(), dato = corte < 0 ? limpia : linea.slice(corte + 1).trim();
        if (!dato) continue;
        const contenido = pareceEnlace(dato) ? formatURL(dato) : dato;
        todos.push({ nombre: nombre || dato.replace(/^https?:\/\//i, "").slice(0, 60), contenido });
    }
    return { codigos: todos.slice(0, MAX_VARIOS), sobran: Math.max(0, todos.length - MAX_VARIOS) };
}

/**
 * El lado mínimo, en centímetros, para escanearlo desde esa distancia. La regla de uso común es un décimo de la distancia
 * para un código de 25 módulos; uno más denso crece en proporción, porque lo que la cámara distingue es el módulo.
 */
export function ladoParaImprimir(modulos: number, metros: number): number {
    return Math.max(2, Math.ceil(metros * 10 * (modulos / 25) * 2) / 2);
}

export interface QrLeido { clase: string; destino: string | null; datos: [string, string][]; avisos: string[] }

const ACORTADORES = new Set(["bit.ly", "t.co", "tinyurl.com", "goo.gl", "is.gd", "ow.ly", "cutt.ly", "rb.gy", "shorturl.at", "t.ly", "buff.ly", "acortar.link", "qrco.de", "me-qr.com", "l.ead.me", "qr1.be", "scnv.io"]);

/** Lo que trae un QR ajeno, dicho antes de abrirlo: a dónde lleva y qué mirar. No consulta ninguna lista ni visita el enlace. */
export function describirQr(texto: string): QrLeido {
    const t = texto.trim(), base = { destino: null, avisos: [] as string[] };
    const red = leerWifi(t);
    if (red) return { ...base, clase: "Una red Wi-Fi", datos: [["Red", red.ssid], ["Contraseña", red.password ?? "Sin contraseña"], ["Seguridad", red.encryption === "nopass" ? "Abierta" : red.encryption]], avisos: red.encryption === "nopass" ? ["Es una red abierta: cualquiera cerca puede ver parte de lo que envías."] : [] };
    if (/^https?:\/\//i.test(t)) {
        let u: URL;
        try { u = new URL(t); } catch { return { ...base, clase: "Un enlace mal escrito", datos: [["Texto", t]], avisos: ["El navegador no lo reconoce como dirección."] }; }
        const avisos: string[] = [], host = u.hostname.replace(/^www\./, "");
        if (u.protocol === "http:") avisos.push("Va sin cifrar (http): no escribas claves ni datos de pago ahí.");
        if (ACORTADORES.has(host)) avisos.push("Es un enlace acortado o intermediario: el destino final no se ve hasta abrirlo.");
        if (u.username || u.password) avisos.push(`Trae texto antes de una arroba para confundir: el sitio de verdad es ${u.hostname}.`);
        if (/(^|\.)xn--/.test(u.hostname)) avisos.push("El dominio usa letras que pueden imitar a otras: revísalo con calma.");
        if (/^[\d.]+$/.test(u.hostname) || u.hostname.startsWith("[")) avisos.push("Lleva a una dirección numérica, no a un dominio con nombre.");
        return { clase: "Un enlace", destino: u.href, datos: [["Sitio", u.hostname], ...(u.pathname.length > 1 || u.search ? [["Dirección completa", u.href] as [string, string]] : [])], avisos };
    }
    const [, esquema = "", resto = ""] = /^([a-z][a-z\d+.-]*):([\s\S]*)$/i.exec(t) ?? [], e = esquema.toLowerCase();
    if (e === "begin" || e === "mecard") {
        const valor = (clave: string) => (new RegExp(`(?:^|[\\r\\n;:])${clave}[^:\\r\\n]*:([^\\r\\n;]+)`, "i").exec(t)?.[1] ?? "").replace(/\\(.)/g, "$1").trim();
        if (/^BEGIN:VEVENT|BEGIN:VCALENDAR/i.test(t)) return { ...base, clase: "Un evento para el calendario", datos: filas([["Título", valor("SUMMARY")], ["Lugar", valor("LOCATION")]]) };
        return { ...base, clase: "Un contacto", datos: filas([["Nombre", valor("FN") || valor("N")], ["Teléfono", valor("TEL")], ["Correo", valor("EMAIL")], ["Sitio", valor("URL")]]) };
    }
    if (e === "tel") return { ...base, clase: "Un número para llamar", datos: [["Teléfono", resto]], avisos: ["Al escanearlo, el celular propone llamar a ese número."] };
    if (e === "sms" || e === "smsto") return { ...base, clase: "Un mensaje de texto", datos: [["Para", resto.split(/[?:]/)[0]!]], avisos: ["Algunos números cortos cobran por mensaje: revísalo antes de enviar."] };
    if (e === "mailto") return { ...base, clase: "Un correo", datos: [["Para", resto.split("?")[0]!]] };
    if (e === "geo") return { ...base, clase: "Un lugar en el mapa", datos: [["Coordenadas", resto.split("?")[0]!]] };
    if (["bitcoin", "ethereum", "litecoin"].includes(e)) return { ...base, clase: "Un pago en criptomonedas", datos: [["Dirección", resto.split("?")[0]!]], avisos: ["Un pago así no se puede deshacer: confirma la dirección con quien cobra."] };
    return { ...base, clase: "Un texto", datos: [["Texto", t]] };
}
const filas = (f: [string, string][]): [string, string][] => f.filter(([, v]) => v !== "");
