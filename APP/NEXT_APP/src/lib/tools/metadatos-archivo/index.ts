/** Lee y limpia cualquier archivo que se suelte. Cada formato baja su propio código recién cuando hace falta. */
import { BYTES_CABECERA, formatoPorBytes } from "../firmas-imagen";
import { leerFoto, limpiarFoto, loQueDice, type LecturaFoto } from "../metadatos-foto";
import type { Medio } from "./medios";
import { NoSePuede, type Lectura } from "./tipos";

export type { Dato, Lectura } from "./tipos";
type Clase = "foto" | "oficina" | "pdf" | Medio;
/** `copia`: si se ofrece la copia limpia. Solo los tipos que pasaron su examen a ciegas (fotos, Word, PowerPoint, audio y video MP4, MOV, MKV y WebM): de los demás se muestra lo que traen. */
export interface Leido { archivo: File; clase: Clase | null; copia: boolean; lectura: Lectura | null; dichos: string[]; falla: string; consejo?: string }

const HEIC = "image/heic", FOTOS = ["image/jpeg", "image/png", "image/webp", HEIC], MB = 1024 * 1024, TOPE = 150 * MB, TOPE_MEDIO = 4096 * MB;
const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const FALLAS = {
    danado: "No se pudo leer: el archivo viene cortado o dañado.",
    clave: "Pide contraseña. Quítasela en el programa con que se hizo y vuelve a soltarlo.",
    viejo: "Es un Word, Excel o PowerPoint antiguo (.doc, .xls, .ppt). Guárdalo como .docx, .xlsx o .pptx y vuelve a soltarlo.",
    otro: "Este tipo de archivo no se sabe revisar. Sirven JPG, PNG, WebP, HEIC, Word, Excel, PowerPoint, OpenDocument, PDF, video y audio.",
    grande: "Es muy grande para revisarlo en el navegador.",
} as const;
/** Por qué no se entregó una copia, para decirlo al lado del nombre del archivo. */
const CORTAS: Record<keyof typeof FALLAS, string> = { danado: "viene cortado o dañado", clave: "pide contraseña", viejo: "es un formato antiguo", otro: "ese tipo no se sabe revisar", grande: "es muy grande" };
export function porQueNo(l: Leido, e: unknown): string {
    if (l.lectura && !l.copia) return "de ese tipo no hay copia limpia";
    if (e instanceof Error && /queda algo|todavía trae datos/.test(e.message)) return "al volver a leer la copia quedaban datos";
    const leyendo = (Object.keys(FALLAS) as (keyof typeof FALLAS)[]).find((k) => FALLAS[k] === l.falla);
    return CORTAS[leyendo ?? (e instanceof NoSePuede ? e.falla : "danado")];
}
const queFalla = (e: unknown) => (e instanceof NoSePuede ? FALLAS[e.falla] : FALLAS.danado);

async function claseDe(f: File): Promise<{ clase: Clase; tipo: string } | null> {
    const b = new Uint8Array(await f.slice(0, 1024).arrayBuffer()), tipo = formatoPorBytes(b.subarray(0, BYTES_CABECERA));
    if (tipo && FOTOS.includes(tipo)) return { clase: "foto", tipo };
    if (new TextDecoder("latin1").decode(b).includes("%PDF-")) return { clase: "pdf", tipo: "application/pdf" };
    if ((b[0] === 0x50 && b[1] === 0x4b) || (b[0] === 0xd0 && b[1] === 0xcf)) return { clase: "oficina", tipo: f.type };
    if (tipo) return null;
    const m = await (await import("./medios")).queMedio(f); return m ? { clase: m, tipo: f.type } : null;
}

function deFoto(l: LecturaFoto): Lectura {
    const datos = [...l.datos]; if (l.credenciales) datos.push({ nombre: "Credenciales de contenido", valor: "quién la hizo y con qué, firmado", grupo: "quien" }); if (l.ia) datos.push({ nombre: "Marca de IA", valor: "anotada en el archivo", grupo: "archivo" });
    return { datos, lugar: l.gps ? { lat: l.gps.latitude, lon: l.gps.longitude } : null, avisos: [] };
}
const NOMBRES = /^(Autor|Última persona|Nombre en|Grabado por|Impreso por|Firmado por|Reservado por|Actualizado por|Jefatura)/, FECHAS = /^(Grabado|Creado|Fecha|Modificado)/, APARATO = /^(Marca|Modelo|Equipo|Impresora)/;
/** Lo más delicado, primero y en palabras. */
function enPalabras(l: Lectura, medio: boolean): string[] {
    const de = (r: RegExp, n: number) => [...new Set(l.datos.filter((d) => r.test(d.nombre)).map((d) => d.valor))].slice(0, n), s: string[] = [], nombres = de(NOMBRES, 3), empresa = de(/^(Empresa|Company|Company, )/, 1), carpeta = de(/^Carpeta/, 1), fecha = de(FECHAS, 1), equipos = de(APARATO, 2), aparato = equipos.length ? equipos : de(/^Programa/, 2);
    if (l.lugar) s.push(medio ? "Dónde se grabó, con precisión de metros." : "Dónde se tomó una foto que lleva dentro, con precisión de metros.");
    if (nombres.length) s.push(`${nombres.length === 1 ? "Un nombre" : "Nombres"}: ${nombres.join(", ")}.`); if (empresa.length) s.push(`La empresa: ${empresa[0]}.`); if (carpeta.length) s.push(`Una carpeta de tu computador: ${carpeta[0]}`);
    if (fecha.length) s.push(`Cuándo: ${fecha[0]}.`); if (aparato.length) s.push(`Con qué: ${aparato.join(", ")}.`); if (l.datos.some((d) => d.nombre === "Versiones anteriores")) s.push("Una versión anterior del documento, completa.");
    return s.length || !l.datos.length ? s : [`${l.datos.length === 1 ? "Un dato" : `${l.datos.length} datos`} que no se ven al abrirlo.`];
}

/** Lee un archivo. Nunca lanza: lo que no se puede leer vuelve con su explicación. */
export async function leerArchivo(archivo: File, avanza?: (texto: string) => void): Promise<Leido> {
    const no = (falla: string): Leido => ({ archivo, clase: null, copia: false, lectura: null, dichos: [], falla });
    try {
        const c = await claseDe(archivo); if (!c) return no(FALLAS.otro); const { clase, tipo } = c;
        if (archivo.size > (["foto", "pdf", "oficina"].includes(clase) ? TOPE : TOPE_MEDIO)) return no(FALLAS.grande);
        const f = tipo && tipo !== archivo.type ? new File([archivo], archivo.name, { type: tipo, lastModified: archivo.lastModified }) : archivo;
        if (clase === "foto") { const l = leerFoto(await f.arrayBuffer()); return { archivo: f, clase, copia: true, lectura: deFoto(l), dichos: loQueDice(l), falla: "" }; }
        if (clase === "oficina") { const { que, lectura } = await (await import("./oficina")).trabajarOficina(new Uint8Array(await f.arrayBuffer()), f.type, false); return { archivo: f, clase, copia: que === "word" || que === "powerpoint", ...(que === "excel" ? { consejo: "Excel puede quitarlos: Archivo, Información, Comprobar si hay problemas, Inspeccionar documento." } : {}), lectura, dichos: enPalabras(lectura, false), falla: "" }; }
        if (clase === "pdf") {
            const b = new Uint8Array(await f.arrayBuffer()), { lectura } = await (await import("./pdf")).trabajarPdf(b, false);
            // Que no se pueda dibujar no impide limpiarlo.
            try { lectura.avisos.unshift(...await tapados(b, avanza)); } catch { lectura.avisos.push("No se pudo revisar si hay texto tapado."); }
            return { archivo: f, clase, copia: false, lectura, dichos: enPalabras(lectura, false), falla: "" };
        }
        const m = await import("./medios"), lectura = await m.leerMedio(f, clase); return { archivo: f, clase, // AVI y OGG con imagen nunca entraron en un examen.
            copia: clase === "mp4" || clase === "mkv" || await m.soloSonido(f, clase), lectura, dichos: enPalabras(lectura, true), falla: "" };
    } catch (e) { return no(queFalla(e)); }
}

const PAGINAS = 200;
async function tapados(b: Uint8Array, avanza?: (texto: string) => void): Promise<string[]> {
    const [{ abrirVista, OPERACIONES }, { tachadosQueNoTapan }] = await Promise.all([import("@/components/tools/documentos/vista"), import("./tachados")]), ops = await OPERACIONES(), doc = await abrirVista(b), l: string[] = [], hasta = Math.min(PAGINAS, doc.numPages), aparte = { invisible: false, afuera: "" };
    try {
        for (let i = 1; i <= hasta; i++) { if (i % 10 === 0) avanza?.(`Buscando texto tapado: página ${i} de ${hasta}…`); const p = await doc.getPage(i), [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = p.view; for (const t of tachadosQueNoTapan(await p.getOperatorList(), ops, { x0, y0, x1, y1 }, aparte)) { const s = `Hay texto tapado que se puede copiar igual, en la página ${i}: «${t.texto}».`; if (!l.includes(s)) l.push(s); } p.cleanup(); }
    } finally { void doc.loadingTask.destroy(); }
    if (aparte.afuera) l.push(`Hay texto fuera del borde de la página: «${aparte.afuera}».`);
    if (aparte.invisible) l.push("Trae texto invisible sobre la imagen, el que reconoció el escáner: si algo quedó tachado o tapado en la imagen, debajo sigue completo.");
    return [...l.slice(0, 8), ...(l.length > 8 ? [`Y ${l.length - 8} textos tapados más.`] : []), ...(doc.numPages > hasta ? [`Se buscó texto tapado solo en las primeras ${hasta} páginas.`] : [])];
}

/** La copia limpia, ya comprobada: se vuelve a leer y, si algo quedó, no se entrega. */
export async function limpiarArchivo({ archivo, clase }: Leido): Promise<{ limpia: File; conservaOrientacion: boolean }> {
    if (!clase) throw new NoSePuede("danado");
    const punto = archivo.name.lastIndexOf("."), base = (punto > 0 ? archivo.name.slice(0, punto) : archivo.name) || "archivo", ext = punto > 0 ? archivo.name.slice(punto) : "", nombre = (s: string, e = ext) => `${base}${s}${e}`;
    if (clase === "foto") {
        const heic = archivo.type === HEIC, de: Blob = heic ? await (await import("../heic")).heicAJpg(archivo) : archivo, r = limpiarFoto(await de.arrayBuffer()), tipo = heic ? "image/jpeg" : archivo.type;
        return { limpia: new File([r.limpia], nombre("_limpia", `.${EXTENSION[tipo] ?? "jpg"}`), { type: tipo }), conservaOrientacion: !heic && r.conservaOrientacion };
    }
    let copia: Blob, queda: Lectura;
    if (clase === "oficina" || clase === "pdf") {
        const trabaja = clase === "pdf" ? (await import("./pdf")).trabajarPdf : await import("./oficina").then((m) => (b: Uint8Array, l: boolean) => m.trabajarOficina(b, archivo.type, l));
        copia = (await trabaja(new Uint8Array(await archivo.arrayBuffer()), true)).limpia!; queda = (await trabaja(new Uint8Array(await copia.arrayBuffer()), false)).lectura;
    } else { const m = await import("./medios"); copia = await m.limpiarMedio(archivo, clase); queda = await m.leerMedio(copia, clase); }
    if (queda.datos.length || queda.lugar) throw new Error("queda algo");
    return { limpia: new File([copia], nombre("_limpio"), { type: archivo.type }), conservaOrientacion: false };
}
