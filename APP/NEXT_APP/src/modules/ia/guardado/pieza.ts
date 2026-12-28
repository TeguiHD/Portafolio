import type { SlugIA } from "@/lib/ia";

/**
 * Lo que un caso puede guardar en el equipo o pasarle a otro: un archivo, un texto, o los dos. Aquí va lo que no necesita navegador (qué caso
 * recibe qué, cómo se busca, cómo se llama al bajarlo); la base está en ./base.ts.
 */
export interface Pieza {
    titulo: string;
    texto?: string;
    archivo?: Blob;
    /** El nombre del archivo al bajarlo, con su extensión. */
    nombre?: string;
    /** Lo que el caso necesita para volver a abrirla tal como estaba. */
    datos?: unknown;
}

/** Lo que se muestra en la lista: sin el archivo ni los datos, que se leen recién al abrirla. */
export interface Ficha {
    id: string;
    caso: SlugIA;
    titulo: string;
    texto: string;
    fecha: number;
    /** El tipo del archivo, vacío si solo hay texto. */
    tipo: string;
    nombre: string;
    bytes: number;
    /** ¿El caso puede volver a abrirla? */
    seAbre: boolean;
}

export type Clase = "audio" | "imagen" | "video" | "texto";
export const claseDe = (tipo: string): Clase => (tipo.startsWith("audio/") ? "audio" : tipo.startsWith("image/") ? "imagen" : tipo.startsWith("video/") ? "video" : "texto");

/** Los casos que toman cada clase de archivo, en el orden en que conviene ofrecerlos. */
const RECIBEN: Record<Clase, readonly SlugIA[]> = {
    audio: ["voz", "limpia", "tararea"],
    video: ["voz", "limpia"],
    imagen: ["colorea", "recorta", "relieve"],
    texto: [],
};
/** Un canto de ave no sigue en ninguno: Voz busca palabras y Limpia trata al pájaro como ruido. */
const SIN_SEGUIR: readonly SlugIA[] = ["trino"];
/** Una conversación no es una melodía. */
const NO: Partial<Record<SlugIA, readonly SlugIA[]>> = { voz: ["tararea"], tararea: ["voz"] };
/** Dónde puede seguir una pieza que salió de `caso`: nunca en el mismo. */
export const sigueEn = (caso: SlugIA, tipo: string): SlugIA[] => (SIN_SEGUIR.includes(caso) ? [] : RECIBEN[claseDe(tipo)].filter((c) => c !== caso && !NO[caso]?.includes(c)));
/** Dónde puede seguir el texto de un caso: lo que se dijo o se escribió, no una tabla ni unas notas musicales. A una grabación larga se le puede preguntar. */
export const sigueTexto = (caso: SlugIA): SlugIA[] => (caso === "voz" || caso === "subtitula" ? ["subraya", "traduce"] : caso === "lapiz" || caso === "sin-manos" ? ["traduce"] : []);
export const HACIA_TEXTO: Partial<Record<SlugIA, string>> = { traduce: "Traducir el texto", subraya: "Preguntarle al texto" };
export const recibe = (caso: SlugIA, tipo: string): boolean => RECIBEN[claseDe(tipo)].includes(caso) || ((caso === "traduce" || caso === "subraya") && claseDe(tipo) === "texto");

const plano = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Las fichas que tienen todas las palabras buscadas, en el título, el texto o el nombre del caso; las más nuevas primero. */
export function buscarFichas(fichas: Ficha[], consulta: string, caso: SlugIA | "", nombreDe: (c: SlugIA) => string): Ficha[] {
    const palabras = plano(consulta).split(/\s+/).filter(Boolean);
    return fichas.filter((f) => {
        if (caso && f.caso !== caso) return false;
        const donde = plano(`${f.titulo} ${f.texto} ${f.nombre} ${nombreDe(f.caso)}`);
        return palabras.every((p) => donde.includes(p));
    }).sort((a, b) => b.fecha - a.fecha);
}

/** El trozo del texto donde aparece lo buscado, para mostrarlo en la lista; sin búsqueda, el comienzo. */
export function extracto(texto: string, consulta: string, largo = 180): string {
    const limpio = texto.replace(/\s+/g, " ").trim(), palabra = plano(consulta).split(/\s+/).find((p) => p && plano(limpio).includes(p));
    if (limpio.length <= largo) return limpio;
    const en = palabra ? plano(limpio).indexOf(palabra) : 0;
    let de = Math.max(0, en - Math.round(largo / 3));
    if (de > 0) { const e = limpio.indexOf(" ", de); if (e >= 0 && e < en) de = e + 1; }
    let a = Math.min(limpio.length, de + largo);
    if (a < limpio.length) { const e = limpio.lastIndexOf(" ", a); if (e > en) a = e; }
    return `${de ? "…" : ""}${limpio.slice(de, a)}${a < limpio.length ? "…" : ""}`;
}

/** «voz-clase-3.webm» → «voz-clase-3», sin lo que un sistema de archivos rechaza. */
export const nombreBase = (n: string, siNo = "archivo") => n.replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}_ -]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) || siNo;

const EXTENSIONES: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/ogg": "ogg", "audio/midi": "mid", "video/mp4": "mp4", "video/webm": "webm", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
/** El nombre con que se baja: el suyo si trae extensión; si no, según el tipo. */
export function nombreAlBajar(f: Pick<Ficha, "nombre" | "titulo" | "tipo">): string {
    if (/\.[a-z0-9]{2,5}$/i.test(f.nombre)) return f.nombre;
    const ext = f.tipo ? EXTENSIONES[f.tipo.split(";")[0]] : "txt";
    return `${nombreBase(f.nombre || f.titulo)}${ext ? `.${ext}` : ""}`;
}

/** Lo que se deja para otro caso caduca: si no se abrió en diez minutos, se bota sin usar. */
export const CADUCA_MS = 10 * 60_000;
export const vigente = (dejado: number, ahora: number) => ahora >= dejado && ahora - dejado < CADUCA_MS;
