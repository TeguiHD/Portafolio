/**
 * Lo que un documento de oficina guarda y ningún lector muestra: partes que nadie nombra, fichas de complementos, carpetas dentro de los campos,
 * y los datos propios de los dibujos, videos y audios que lleva dentro.
 */
import type { Dato, Lectura } from "./tipos";

type Pon = (l: Lectura, nombre: string, valor: string | undefined, grupo: Dato["grupo"]) => void;
type Avisa = (l: Lectura, t: string) => void;
/** Lo que se necesita de un paquete ZIP. */
export interface Partes {
    rutas(): string[]; hay(r: string): boolean; lee(r: string): Promise<string>; bytes(r: string): Promise<Uint8Array>; ponBytes(r: string, b: Uint8Array): void;
    cambia(r: string, f: (x: string) => string): Promise<void>; quita(r: string): Promise<{ de: string; id: string }[]>;
}
export const LOCAL = /^(?:file:|[a-z]:[\\/]|\\\\|\/(?:home|users|mnt|media|volumes|[a-z])\/)/i;
export const soloNombre = (a: string) => a.split(/[\\/]|%5C|%2F/i).filter(Boolean).pop() ?? "";
export function resuelve(base: string, a: string): string { if (a.startsWith("/")) return a.slice(1); const l = base.split("/").filter(Boolean); for (const p of a.split("/")) if (p === "..") l.pop(); else if (p && p !== ".") l.push(p); return l.join("/"); }
const suRel = (r: string) => r.replace(/([^/]+)$/, "_rels/$1.rels"), baseDe = (rel: string) => rel.replace(/_rels\/[^/]+$/, "");

/** Por el tipo de la relación, que es fijo: la carpeta puede cambiar de un programa a otro. */
const SOBRAN: [RegExp, string, Dato["grupo"]][] = [
    [/\/customXml$/, "Ficha interna de la empresa", "archivo"], [/\/printerSettings$/, "Impresora", "equipo"], [/\/(?:tags|customProperty|webextension\w*)$/i, "Dato guardado por un complemento", "equipo"],
    [/\/glossaryDocument$/, "Autotextos guardados", "archivo"], [/\/classificationlabels$/, "Etiqueta de la empresa", "quien"],
    [/\/hdphoto$/, "Imagen original, antes del retoque", "archivo"], [/\/(?:recipientData|keyMapCustomizations|attachedToolbars)$/, "Ajustes personales de Word", "equipo"],
];
const NORMAL = /openxmlformats\.org\/|purl\.oclc\.org\/ooxml|schemas\.microsoft\.com\//;
const legible = (b: Uint8Array) => { const t = new TextDecoder("utf-16le").decode(b.slice(0, 400 - (400 % 2))).split("\0").find((x) => /^[\x20-\x7e\u00a0-\u017f]{4,}$/.test(x)); return t ?? ""; };

/** Saca las fichas de otros programas y toda parte a la que nada apunta: restos que Office se salta sin avisar. */
export async function sinRestos(p: Partes, l: Lectura, pon: Pon) {
    const fuera = new Map<string, [string, Dato["grupo"]]>();
    for (const rel of p.rutas().filter((r) => r.endsWith(".rels"))) for (const [t] of (await p.lee(rel)).matchAll(/<Relationship\b[^>]*>/g)) {
        if (/TargetMode="External"/.test(t)) continue; const tipo = /\bType="([^"]*)"/.exec(t)?.[1] ?? "", a = resuelve(baseDe(rel), /\bTarget="([^"]*)"/.exec(t)?.[1] ?? ""), s = SOBRAN.find(([r]) => r.test(tipo));
        if (s) fuera.set(a, [s[1], s[2]]); else if (tipo && !NORMAL.test(tipo)) fuera.set(a, ["Dato guardado por otro programa", "equipo"]);
    }
    for (const [r, [nombre, grupo]] of fuera) {
        if (!p.hay(r)) continue; const x = /\.(xml|rels)$/i.test(r) ? await p.lee(r) : "";
        pon(l, nombre, x ? [...x.matchAll(/(?:\s(?:val|value|name|displayName)="([^"]+)"|>([^<>]*[^\s<>][^<>]*)<)/g)].map((m) => m[1] ?? m[2]).join(" ").slice(0, 2000) || soloNombre(r) : legible(await p.bytes(r)) || soloNombre(r), grupo);
        for (const { de, id } of await p.quita(r)) await p.cambia(de, (t) => t.replace(/<(\w+:)?(?:tags|custData|customPr)\b[^>]*>/g, (e) => (e.includes(`:id="${id}"`) ? "" : e)).replace(/<(\w+:)?(custDataLst|customProperties)\b[^>]*>\s*<\/\1?\2>/g, "").replace(/<pageSetup\b[^>]*>/g, (e) => e.replace(new RegExp(`\\s\\w+:id="${id}"`), "")).replace(/<a:ext\b[^>]*>\s*<a14:imgProps\b(?:(?!<\/a14:imgProps>)[\s\S])*<\/a14:imgProps>\s*<\/a:ext>/g, (e) => (e.includes(`:embed="${id}"`) ? "" : e)));
    }
    // Los nombres de las partes no distinguen mayúsculas: sin esto se botaría una que sí se usa.
    const real = new Map(p.rutas().map((r) => [r.toLowerCase(), r])), vistas = new Set(["[content_types].xml", "_rels/.rels"]), pide = ["_rels/.rels"];
    while (pide.length) {
        const rel = pide.pop()!;
        for (const [t] of (await p.lee(rel)).matchAll(/<Relationship\b[^>]*>/g)) {
            if (/TargetMode="External"/.test(t)) continue; let a = resuelve(baseDe(rel), (/\bTarget="([^"]*)"/.exec(t)?.[1] ?? "").split("#")[0]!).toLowerCase(); if (!real.has(a)) try { a = decodeURIComponent(a); } catch { /* se busca como viene */ }
            if (!real.has(a) || vistas.has(a)) continue; vistas.add(a); const suya = real.get(suRel(a).toLowerCase()); if (suya) { vistas.add(suya.toLowerCase()); pide.push(suya); }
        }
    }
    // Si siguiendo las relaciones no se llega al documento, están mal escritas y no sirven para decidir qué sobra.
    if (!["word/document.xml", "xl/workbook.xml", "ppt/presentation.xml"].some((r) => vistas.has(r))) return;
    for (const r of p.rutas()) if (!vistas.has(r.toLowerCase())) { if (!/itemProps\d*\.xml$/.test(r)) pon(l, "Resto que el documento no usa", soloNombre(r), "archivo"); await p.quita(r); }
}

/** En las instrucciones de un campo queda solo el nombre del archivo. El texto viene con los códigos de XML puestos. */
const sinCarpetas = (t: string, visto: (ruta: string) => void) => t
    .replace(/(&quot;|")((?:file:|[a-z]:[\\/]|\\\\)(?:(?!&quot;|")[^<])*)\1/gi, (_, c: string, a: string) => { visto(a); return `${c}${soloNombre(a)}${c}`; })
    .replace(/(^|\s)((?:file:\/\/|[a-z]:\\|\\\\\\\\)[^\s"&<]+)/gi, (_, c: string, a: string) => { visto(a); return `${c}${soloNombre(a)}`; });
/** Word parte una instrucción en varios trozos: se juntan antes de buscar la carpeta. */
export function camposSinCarpeta(x: string, visto: (ruta: string) => void): string {
    const trozo = /(<w:instrText\b[^>]*>)([^<]*)(<\/w:instrText>)/g;
    return x.replace(/(<w:fldChar\b[^>]*"begin"[^>]*>)([\s\S]*?)(?=<w:fldChar\b)/g, (todo, a: string, medio: string) => {
        const junto = [...medio.matchAll(trozo)].map((m) => m[2]).join(""), bien = sinCarpetas(junto, visto); if (bien === junto) return todo; let i = 0;
        return a + medio.replace(trozo, (_, o: string, _t, c: string) => o + (i++ ? "" : bien) + c);
    }).replace(trozo, (_, o: string, t: string, c: string) => o + sinCarpetas(t, visto) + c).replace(/\sw:instr="([^"]*)"/g, (_, t: string) => ` w:instr="${sinCarpetas(t, visto)}"`);
}

const MEDIO = /\.(mp4|m4v|mov|m4a|3gp|mp3|wav|avi|mkv|webm|flac|og[ga]|opus|aiff?)$/i;
/** Videos y audios que van dentro: los mismos datos que tendrían sueltos. */
export async function mediosDentro(p: Partes, l: Lectura, pon: Pon, avisa: Avisa) {
    for (const r of p.rutas().filter((x) => MEDIO.test(x))) try {
        const m = await import("./medios"), f = new Blob([(await p.bytes(r)).slice()]), que = await m.queMedio(f); if (!que) throw 0;
        const d = await m.leerMedio(f, que); for (const x of d.datos) pon(l, `${x.nombre}, en un video o audio`, x.valor, x.grupo); l.lugar ??= d.lugar; d.avisos.forEach((a) => avisa(l, a));
        if (d.datos.length || d.lugar) p.ponBytes(r, new Uint8Array(await (await m.limpiarMedio(f, que)).arrayBuffer()));
    } catch { avisa(l, "Trae un video o un audio que no se pudo revisar."); }
}
/** Dibujos: el EMF guarda el programa y el título en su cabecera; el SVG, quién lo hizo y dónde lo guardó. */
export async function dibujosDentro(p: Partes, l: Lectura, pon: Pon, avisa: Avisa) {
    for (const r of p.rutas()) {
        if (/\.(tiff?|heic|heif|avif)$/i.test(r)) avisa(l, `Trae una imagen ${r.split(".").pop()!.toUpperCase()} que no se revisó.`);
        else if (/\.gif$/i.test(r)) { const s = sinDatosGif(await p.bytes(r), (t) => pon(l, "Comentario en una imagen", t, "archivo")); if (s) p.ponBytes(r, s); }
        else if (/\.svg$/i.test(r)) await p.cambia(r, (x) => sinDatosSvg(x, (n, v) => pon(l, `${n}, en un dibujo`, v, "quien")));
        else if (/\.emf$/i.test(r)) {
            const b = (await p.bytes(r)).slice(), v = new DataView(b.buffer); if (b.length < 88 || v.getUint32(0, true) !== 1 || v.getUint32(40, true) !== 0x464d4520) continue;
            const n = v.getUint32(60, true) * 2, en = v.getUint32(64, true); if (!n || en < 88 || en + n > v.getUint32(4, true) || en + n > b.length) continue;
            const t = new TextDecoder("utf-16le").decode(b.subarray(en, en + n)).replace(/\0+/g, " ").trim(); if (!t) continue; pon(l, "Título y programa, en un dibujo", t, "equipo"); b.fill(0, en, en + n); p.ponBytes(r, b);
        }
    }
}
/** Un GIF guarda comentarios y fichas en bloques sueltos: se copian todos los demás tal cual. */
export function sinDatosGif(b: Uint8Array, visto: (t: string) => void): Uint8Array | null {
    if (new TextDecoder("latin1").decode(b.subarray(0, 4)) !== "GIF8" || b.length < 14) return null; const queda: Uint8Array[] = [], tabla = (x: number) => (x & 0x80 ? 3 * 2 ** ((x & 7) + 1) : 0); let i = 13 + tabla(b[10]!), toco = false; queda.push(b.subarray(0, i));
    const trozos = (k: number) => { while (k < b.length && b[k]) k += b[k]! + 1; return k + 1; };
    while (i < b.length && b[i] !== 0x3b) {
        if (b[i] === 0x2c) { const fin = trozos(i + 10 + tabla(b[i + 9]!) + 1); queda.push(b.subarray(i, fin)); i = fin; continue; } if (b[i] !== 0x21) return null;
        const tipo = b[i + 1]!, fin = trozos(i + 2), nombre = tipo === 0xff ? new TextDecoder("latin1").decode(b.subarray(i + 3, i + 14)) : "", suyo = tipo === 0xfe || (tipo === 0xff && !/^(NETSCAPE2\.0|ANIMEXTS1\.0|ICCRGBG1012)$/.test(nombre));
        // La ficha XMP va escrita de corrido y termina en una rampa de 258 bytes que también se lee como trozos.
        if (suyo) { toco = true; visto(tipo === 0xfe ? new TextDecoder().decode(b.subarray(i + 3, fin - 1)) : nombre); } else queda.push(b.subarray(i, fin)); i = fin;
    }
    if (!toco) return null; const sale = new Uint8Array(queda.reduce((s, q) => s + q.length, 1)); let en = 0; for (const q of queda) { sale.set(q, en); en += q.length; } sale[en] = 0x3b; return sale;
}
/** Notas y órdenes para otros programas escritas en el XML: nadie las muestra. */
export async function sinNotasXml(p: Partes, l: Lectura, pon: Pon) {
    for (const r of p.rutas().filter((x) => /\.(xml|rels|vml|rdf)$/i.test(x))) await p.cambia(r, (x) => x.replace(/<!--([\s\S]*?)-->/g, (_, t: string) => { if (!/^\[if|^<!\[endif/.test(t.trim())) pon(l, "Nota de quien generó el archivo", t, "archivo"); return ""; })
        .replace(/<\?(?!xml\s|mso-application)([\s\S]*?)\?>/g, (_, t: string) => { pon(l, "Nota de quien generó el archivo", t, "archivo"); return ""; })
        // Cada forma lleva un código propio, que se repite en todo archivo que salga de este.
        .replace(/<(a|p):ext\b[^>]*>\s*<(?:a16|p14):creationId\b[^>]*?(?:\/>|>\s*<\/(?:a16|p14):creationId>)\s*<\/\1:ext>/g, "")
        // Google anota su sello para reconocer el original cuando el archivo vuelve.
        .replace(/<(\w+:)?ext\b[^>]*>(?:(?!<\/?(?:\w+:)?ext\b)[\s\S])*?<go:\w+CustomData\w*\b[\s\S]*?<\/\1?ext>/g, () => { pon(l, "Sello de Google", "con que reconoce el documento de origen", "archivo"); return ""; }));
}
/** Recortar una foto o un video en Office no borra lo recortado: solo lo esconde. */
export async function recortes(p: Partes, l: Lectura, avisa: Avisa) {
    let fotos = 0, medios = 0;
    for (const r of p.rutas().filter((x) => /\.(xml|vml)$/i.test(x))) { const x = await p.lee(r);
        for (const [e] of x.matchAll(/<a:srcRect\b[^>]*>|<v:imagedata\b[^>]*>|\sfo:clip="rect\([^"]*"/g)) if (/\s[ltrb]="[1-9]\d{3,}"|\scrop(?:left|top|right|bottom)="(?:[1-9]\d{2,}f|0?\.\d*[1-9])/.test(e) || (e.includes("fo:clip") && /[(,\s](?:[1-9][\d.]*|0?\.\d*[1-9])\s*(?:cm|mm|in|pt)/.test(e))) fotos++;
        for (const [e] of x.matchAll(/<p14:trim\b[^>]*>/g)) if (/\s(?:st|end)="[1-9]/.test(e)) medios++; }
    if (fotos) avisa(l, `Tiene ${fotos === 1 ? "una imagen recortada" : `${fotos} imágenes recortadas`}: lo recortado sigue dentro y quien lo abra puede verlo.`); if (medios) avisa(l, "Tiene un video o un audio recortado: lo que se cortó sigue dentro.");
}
/** Última red, cuando cada formato ya miró lo suyo: ninguna carpeta en un atributo. Las relaciones se miran aparte: ahí «/media/…» es una parte del propio archivo. */
export async function sinRutasXml(p: Partes, l: Lectura, pon: Pon) {
    for (const r of p.rutas().filter((x) => /\.(xml|vml|rdf)$/i.test(x) && !/^\[Content_Types\]|manifest\.xml$/.test(x))) await p.cambia(r, (x) => x.replace(/(\s[\w:.-]+=")((?:file:\/\/|[A-Za-z]:\\|\\\\)[^"<]*|\/(?:home|Users|Volumes|mnt|media)\/[^"<]*)(?=")/g, (_, k: string, a: string) => { pon(l, "Carpeta o archivo de tu equipo", a, "quien"); return k + soloNombre(a); }));
}
/** Zotero, EndNote y Mendeley escriben la biblioteca entera dentro de cada cita. La cita queda como texto, que es lo que se ve. */
export function sinBiblioteca(x: string, visto: (programa: string) => void): string {
    const pieza = /<w:fldChar\b[^>]*?(?:\/>|>[\s\S]*?<\/w:fldChar>)|<w:instrText\b[^>]*?(?:\/>|>([^<]*)<\/w:instrText>)/g, l = [...x.matchAll(pieza)], fuera = new Set<number>(), pila: { t: string; de: number[] }[] = [];
    l.forEach((m, i) => {
        const tipo = /fldCharType="(\w+)"/.exec(m[0])?.[1]; if (tipo === "begin") pila.push({ t: "", de: [i] }); else pila.at(-1)?.de.push(i); if (!tipo) { const q = pila.at(-1); if (q) q.t += m[1] ?? ""; }
        if (tipo === "end") { const q = pila.pop(), cual = q && /^\s*ADDIN\s+(?:(ZOTERO|CSL)_|(EN)\.|(Mendeley|PAPERPILE|CITAVI|Citavi|RW\.CITE))/.exec(q.t); if (q && cual) { q.de.forEach((k) => fuera.add(k)); visto(cual[2] ? "EndNote" : cual[3] ?? (cual[1] === "ZOTERO" ? "Zotero" : "Mendeley")); } }
    });
    if (!fuera.size) return x; let i = 0; return x.replace(pieza, (t) => (fuera.has(i++) ? "" : t));
}
/** Un trozo de HTML insertado trae la ficha de la página de donde salió. */
export async function trozosInsertados(p: Partes, l: Lectura, pon: Pon, avisa: Avisa) {
    for (const r of p.rutas()) if (/\.(?:x?html?)$/i.test(r)) await p.cambia(r, (x) => x.replace(/<!--([\s\S]*?)-->/g, (_, t: string) => { pon(l, "Nota en un trozo insertado", t, "archivo"); return ""; }).replace(/<meta\b[^>]*\bname=[^>]*>/gi, (t) => { pon(l, "Ficha de un trozo insertado", /\bcontent=(?:"([^"]*)"|'([^']*)')/i.exec(t)?.slice(1).find(Boolean) ?? "", "quien"); return ""; }));
        else if (/\.(?:mht|mhtml|rtf|txt|eml)$/i.test(r)) avisa(l, "Trae un trozo insertado de otro archivo, que no se revisó por dentro.");
}
export function sinDatosSvg(x: string, visto: (nombre: string, valor: string) => void): string {
    return x.replace(/<!--([\s\S]*?)-->/g, (_, t: string) => { visto("Comentario", t); return ""; }).replace(/<metadata\b[^>]*?(?:\/>|>([\s\S]*?)<\/metadata>)/g, (_, t?: string) => { if (t) visto("Ficha del autor", t); return ""; })
        .replace(/<(sodipodi|inkscape):[\w-]+\b[^>]*?(?:\/>|>[\s\S]*?<\/\1:[\w-]+>)/g, "").replace(/\s(?:sodipodi|inkscape):([\w-]+)="([^"]*)"/g, (_, k: string, v: string) => { if (/docname|filename/.test(k)) visto("Nombre original", v); return ""; });
}
/** Un archivo empaquetado como objeto guarda la carpeta de donde salió: se tapa con el mismo largo, porque el formato apunta a posiciones fijas. */
export function sinCarpetaDeObjeto(b: Uint8Array, visto: (ruta: string) => void): Uint8Array | null {
    if (b[0] !== 0xd0 || b[1] !== 0xcf) return null; const sale = b.slice(); let toco = false;
    const t = new TextDecoder("latin1").decode(b), tapa = (en: number, que: string, de: 1 | 2) => { const q = de === 2 ? que.replace(/\0/g, "") : que; if (/^_*$/.test(q.replace(/[\\:]/g, ""))) return; visto(q); for (let i = 0; i < que.length; i += de) if (!/[\\:]/.test(que[i]!)) sale[en + i] = 95; toco = true; };
    for (const m of t.matchAll(/(?:[A-Za-z]:|\\\\[\w.-]{1,60})\\(?:[^\\/:*?"<>|\p{Cc}]{1,100}\\)+(?=[^\\\p{Cc}]{1,120}\0)/gu)) tapa(m.index, m[0], 1);
    for (const m of t.matchAll(/(?:[A-Za-z]\0:\0\\\0|\\\0\\\0(?:[\w.-]\0){1,60}\\\0)(?:(?:[^\\/:*?"<>|\p{Cc}]\0){1,100}\\\0)+/gu)) tapa(m.index, m[0], 2);
    return toco ? sale : null;
}
