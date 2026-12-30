/**
 * Datos ocultos de Word, Excel, PowerPoint y los formatos abiertos (ODT, ODS, ODP): autores, empresa, minutos de edición, carpetas del equipo,
 * impresoras y las fotos con ubicación que lleven dentro. El contenido que se ve no se toca: si trae comentarios, cambios sin aceptar u hojas
 * ocultas, se avisa y queda a criterio de quien lo manda.
 */
import JSZip from "jszip";
import { leerFoto, limpiarFoto } from "../metadatos-foto";
import { sinFichaAntigua } from "./antiguo";
import { LOCAL, camposSinCarpeta, dibujosDentro, mediosDentro, recortes, resuelve, sinBiblioteca, sinCarpetaDeObjeto, sinNotasXml, sinRestos, sinRutasXml, soloNombre, trozosInsertados } from "./restos";
import { NoSePuede, VACIA, type Dato, type Lectura } from "./tipos";

const TOPE = 400 * 1024 * 1024, XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const sinCodigos = (t: string) => t.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Math.min(0x10ffff, Number(n)))).replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().slice(0, 300);
const pon = (l: Lectura, nombre: string, valor: string | undefined, grupo: Dato["grupo"]) => { const crudo = sinCodigos(valor ?? ""), v = grupo === "cuando" ? crudo.replace(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)[\d:.]*/, "$1 $2").replace(/Z$/, " UTC") : crudo; if (v && l.datos.length < 200 && !l.datos.some((d) => d.nombre === nombre && d.valor === v)) l.datos.push({ nombre, valor: v, grupo }); };
const avisa = (l: Lectura, t: string) => { if (!l.avisos.includes(t) && l.avisos.length < 40) l.avisos.push(t); };
const etiqueta = (x: string, n: string) => new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`).exec(x)?.[1];
const cuenta = (l: Lectura, x: string) => { for (const m of x.matchAll(/userId="([^"]*)"/g)) if (m[1] !== "Autor") pon(l, "Cuenta de quien comentó", m[1], "quien"); };
const cuantos = (x: string, r: RegExp) => x.match(r)?.length ?? 0, varios = (n: number, uno: string, mas: string) => `${n} ${n === 1 ? uno : mas}`;

const FICHA: [string, string, Dato["grupo"]][] = [["dc:creator", "Autor", "quien"], ["cp:lastModifiedBy", "Última persona que lo editó", "quien"], ["dcterms:created", "Creado", "cuando"], ["dcterms:modified", "Modificado", "cuando"], ["cp:lastPrinted", "Impreso", "cuando"], ["dc:title", "Título", "archivo"], ["dc:subject", "Asunto", "archivo"], ["dc:description", "Comentario", "archivo"], ["cp:keywords", "Palabras clave", "archivo"], ["cp:category", "Categoría", "archivo"], ["cp:contentStatus", "Estado", "archivo"], ["cp:revision", "Veces guardado", "archivo"]];
const PROGRAMA: [string, string, Dato["grupo"]][] = [["Company", "Empresa", "quien"], ["Manager", "Jefatura", "quien"], ["Application", "Programa", "equipo"], ["TotalTime", "Minutos de edición", "cuando"], ["Template", "Plantilla", "archivo"], ["HyperlinkBase", "Carpeta de los enlaces", "archivo"]];
const ABIERTA: [string, string, Dato["grupo"]][] = [["meta:initial-creator", "Autor", "quien"], ["dc:creator", "Última persona que lo editó", "quien"], ["meta:creation-date", "Creado", "cuando"], ["dc:date", "Modificado", "cuando"], ["meta:printed-by", "Impreso por", "quien"], ["meta:print-date", "Impreso", "cuando"], ["dc:title", "Título", "archivo"], ["dc:subject", "Asunto", "archivo"], ["dc:description", "Comentario", "archivo"], ["meta:keyword", "Palabras clave", "archivo"], ["meta:generator", "Programa", "equipo"], ["meta:editing-duration", "Tiempo de edición", "cuando"]];
const FOTO = /\.(jpe?g|jfif|png|webp)$|^(?:ObjectReplacements|Pictures)\//i, ES_ARCHIVO = /^(?:[a-z]:|file:|\\\\|\/(?:home|users)\/)|[\\/].*\.\w{2,5}$|\.(?:jpe?g|png|gif|bmp|tiff?|webp|heic|emf|wmf|svg)$/i;

/** Un paquete abierto: lo que se lee, lo que se cambia y lo que se saca. */
class Paquete {
    private texto = new Map<string, string>(); private binario = new Map<string, Uint8Array>(); private fuera = new Set<string>();
    constructor(readonly zip: JSZip) {}
    rutas() { return Object.values(this.zip.files).filter((f) => !f.dir && !this.fuera.has(f.name)).map((f) => f.name); }
    hay(r: string) { return !!this.zip.files[r] && !this.fuera.has(r); }
    async lee(r: string): Promise<string> { if (!this.hay(r)) return ""; const t = this.texto.get(r) ?? await this.zip.files[r]!.async("string"); this.texto.set(r, t); return t; }
    async bytes(r: string) { return this.binario.get(r) ?? this.zip.files[r]!.async("uint8array"); }
    pon(r: string, t: string) { this.texto.set(r, t); }
    ponBytes(r: string, b: Uint8Array) { this.binario.set(r, b); }
    async cambia(r: string, f: (x: string) => string) { if (this.hay(r)) this.pon(r, f(await this.lee(r))); }
    /** Saca una parte y todo lo que la nombra: su tipo, sus relaciones y la fila de quien la usaba. Devuelve los números con que la llamaban. */
    async quita(r: string): Promise<{ de: string; id: string }[]> {
        if (!this.hay(r)) return []; this.fuera.add(r); const suya = r.replace(/([^/]+)$/, "_rels/$1.rels"); if (this.hay(suya)) this.fuera.add(suya); const ids: { de: string; id: string }[] = [];
        await this.cambia("[Content_Types].xml", (x) => x.replace(/<Override\b[^>]*\/>/g, (t) => (t.includes(`PartName="/${r}"`) ? "" : t)));
        await this.cambia("META-INF/manifest.xml", (x) => x.replace(/<manifest:file-entry\b[^>]*?(?:\/>|>\s*<\/manifest:file-entry>)/g, (t) => (t.includes(`full-path="${r}"`) || /full-path="(?:Versions|Configurations2|Thumbnails)\/[^"]*"/.test(t) ? "" : t)));
        for (const rel of this.rutas().filter((p) => p.endsWith(".rels"))) {
            const base = rel.replace(/_rels\/[^/]+$/, ""), de = rel.replace(/_rels\/([^/]+)\.rels$/, "$1");
            await this.cambia(rel, (x) => x.replace(/<Relationship\b[^>]*?(?:\/>|>\s*<\/Relationship>)/g, (t) => {
                const a = /\bTarget="([^"]*)"/.exec(t)?.[1] ?? ""; if (/TargetMode="External"/.test(t) || resuelve(base, a) !== r) return t;
                ids.push({ de, id: /\bId="([^"]*)"/.exec(t)?.[1] ?? "" }); return "";
            }));
        }
        return ids;
    }
    async arma(tipo: string): Promise<Blob> {
        const z = new JSZip(), date = new Date(Date.UTC(1980, 0, 1, 12));
        // El orden y el primer archivo sin comprimir importan en los formatos abiertos.
        for (const r of this.rutas()) z.file(r, this.binario.get(r) ?? this.texto.get(r) ?? await this.zip.files[r]!.async("uint8array"), { date, createFolders: false, compression: r === "mimetype" ? "STORE" : "DEFLATE" });
        return z.generateAsync({ type: "blob", mimeType: tipo, platform: "DOS" });
    }
}

export type Oficina = "word" | "excel" | "powerpoint" | "abierto";
/** Qué es, por lo que trae dentro. Un .doc, .xls o .ppt antiguo no es un ZIP: se dice, no se limpia. */
export async function abrirOficina(b: Uint8Array): Promise<{ que: Oficina; p: Paquete } | null> {
    if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) throw new NoSePuede(new TextDecoder("utf-16le").decode(b.subarray(0, Math.min(b.length, 1 << 20)).slice()).includes("EncryptedPackage") ? "clave" : "viejo");
    if (b[0] !== 0x50 || b[1] !== 0x4b) return null;
    let zip: JSZip; try { zip = await JSZip.loadAsync(b); } catch { throw new NoSePuede("danado"); }
    const total = Object.values(zip.files).reduce((s, f) => s + ((f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0), 0); if (total > TOPE || Object.keys(zip.files).length > 20_000) throw new NoSePuede("danado");
    const p = new Paquete(zip); if (p.hay("mimetype") && p.hay("content.xml")) return { que: "abierto", p };
    const que = p.hay("word/document.xml") ? "word" : p.hay("xl/workbook.xml") ? "excel" : p.hay("ppt/presentation.xml") ? "powerpoint" : null; return que ? { que, p } : null;
}

async function ficha(p: Paquete, l: Lectura) {
    for (const r of p.rutas()) {
        if (/^docProps\/core\d*\.xml$/.test(r)) { const x = await p.lee(r); for (const [e, n, g] of FICHA) pon(l, n, etiqueta(x, e), g); p.pon(r, `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"/>`); }
        else if (r === "docProps/app.xml") { const x = await p.lee(r); for (const [e, n, g] of PROGRAMA) { const v = etiqueta(x, e); if (!(e === "TotalTime" && v === "0")) pon(l, n, v, g); } p.pon(r, `${XML}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"/>`); }
        else if (r === "docProps/custom.xml") { for (const m of (await p.lee(r)).matchAll(/<property\b[^>]*\bname="([^"]*)"[^>]*>([\s\S]*?)<\/property>/g)) pon(l, sinCodigos(m[1]!), m[2], "archivo"); await p.quita(r); }
        else if (/^docProps\/thumbnail\./.test(r)) { pon(l, "Miniatura", "una imagen de la primera página", "archivo"); await p.quita(r); }
        else if (/^_xmlsignatures\//.test(r)) { avisa(l, "Venía con firma digital: la copia limpia ya no la lleva."); await p.quita(r); }
    }
}
async function fotos(p: Paquete, l: Lectura) {
    let con = 0;
    for (const r of p.rutas().filter((x) => FOTO.test(x))) try {
        const b = await p.bytes(r); if (!/\.\w+$/.test(r) && !(b[0] === 0x89 && b[1] === 0x50) && !(b[0] === 0xff && b[1] === 0xd8)) continue; if (/\.(?:emf|wmf|svm|svg|gif|bmp|tiff?|heic|pdf|eps)$/i.test(r)) continue; const buf = b.slice().buffer, f = leerFoto(buf); const c = limpiarFoto(buf).limpia; if (c.byteLength > buf.byteLength - 40 && !f.datos.length && !f.gps && !f.credenciales && !f.ia) continue; con++;
        if (f.gps) l.lugar ??= { lat: f.gps.latitude, lon: f.gps.longitude }; for (const d of f.datos) if (d.grupo === "quien" || d.grupo === "equipo" || d.grupo === "cuando") pon(l, `${d.nombre}, en una foto`, d.valor, d.grupo);
        p.ponBytes(r, new Uint8Array(c));
    } catch { avisa(l, "Trae una imagen que no se pudo revisar."); }
    if (con) pon(l, "Fotos con datos propios", String(con), "archivo");
}
/** Lo que apunta a una carpeta del equipo: queda solo el nombre del archivo, y el enlace sirve igual si los dos van juntos. */
async function enlaces(p: Paquete, l: Lectura) {
    for (const r of p.rutas().filter((x) => x.endsWith(".rels"))) await p.cambia(r, (x) => x.replace(/<Relationship\b[^>]*TargetMode="External"[^>]*>/g, (t) => t.replace(/\bTarget="([^"]*)"/, (igual, crudo: string) => {
        const a = sinCodigos(crudo); if (!LOCAL.test(a) && !/^\/[^/]/.test(a)) return igual; pon(l, "Carpeta o archivo de tu equipo", decodifica(a), "quien"); return `Target="${soloNombre(crudo)}"`;
    })));
}
const decodifica = (a: string) => { try { return decodeURIComponent(a); } catch { return a; } };
/** «Imagen 1», «Cuadro de texto 2» o «Google Shape;54;p13» los pone el programa; los demás los escribió alguien. «!!» los usa una transición. */
const DE_FABRICA = /^$|^!!|^Google Shape;|^[\p{L}\s/:;.,()'-]{1,60}\s?\d*$/u, conNumero = /\s\d+$|^Google Shape;|^!!|^$/;
interface Vistos { alternativos: number; macros: boolean }
const sinNombres = (l: Lectura, v: Vistos) => (x: string) => x.replace(/<(\w+:(?:cNvPr|docPr))\b[^>]*>/g, (t) => t.replace(/\s(name|descr|title)="([^"]*)"/g, (a, k: string, crudo: string) => {
    const q = sinCodigos(crudo); if (ES_ARCHIVO.test(q)) { pon(l, "Nombre original de una imagen", crudo, "archivo"); return k === "name" ? ' name="Imagen"' : ` ${k}=""`; }
    if (k !== "name") { if (q) v.alternativos++; return a; }
    if (v.macros || q === "Imagen" || q === "Objeto" || (DE_FABRICA.test(q) && conNumero.test(q))) return a; pon(l, "Nombre de un objeto", crudo, "archivo"); return ' name="Objeto"';
}));
/** Las formas antiguas (VML) guardan aparte el nombre del archivo y su carpeta. */
const sinVml = (l: Lectura, v: Vistos) => (x: string) => x.replace(/<v:\w+\b[^>]*>/g, (t) => t.replace(/\s(o:title|o:href|alt)="([^"]*)"/g, (a, k: string, crudo: string) => {
    const q = sinCodigos(crudo); if (!q) return a; if (k === "alt" && !ES_ARCHIVO.test(q)) { v.alternativos++; return a; } if (k === "o:href" && /^(?:https?|mailto):/i.test(q)) return a; pon(l, k === "o:href" ? "Carpeta o archivo de tu equipo" : "Nombre original de una imagen", crudo, k === "o:href" ? "quien" : "archivo"); return "";
}));
const CONEXION = "Tenía una conexión a una base de datos u otro origen de datos: en la copia limpia ya no se actualiza desde ahí.";
const tapa = (l: Lectura, n: number, donde: string) => { if (n) avisa(l, `Tiene ${varios(n, "objeto oculto", "objetos ocultos")} ${donde}: ${n === 1 ? "se muestra" : "se muestran"} desde el panel de selección.`); };
const BLANCO = "Tiene texto en letra blanca sobre fondo blanco: no se ve, pero al seleccionarlo aparece.";
/** Letra blanca donde nada del documento pinta un fondo. Con cualquier fondo de color a la vista no se puede saber, y no se dice nada. */
const enBlanco = (x: string) => !/<w:shd\b[^>]*w:fill="(?!auto|FFFFFF)|<w:(?:highlight|background)\b|<v:|<wp:|<mc:/i.test(x) && [...x.matchAll(/<w:r\b[^>]*>(?:(?!<\/w:r>)[\s\S])*?<w:color\b[^>]*w:val="FFFFFF"(?:(?!<\/w:r>)[\s\S])*?<w:t\b[^>]*>([^<]*)/gi)].some((m) => m[1]!.trim());
/** Quién reaccionó a un comentario y cuándo. El comentario queda; el pulgar arriba, no. */
const sinReacciones = (l: Lectura) => (x: string) => x.replace(/<(\w+):reactions\b[^>]*>[\s\S]*?<\/\1:reactions>/g, (e) => { for (const m of e.matchAll(/\s(?:\w+:)?(?:userName|displayName)="([^"]*)"/g)) pon(l, "Quién reaccionó a un comentario", m[1], "quien"); return ""; }).replace(/\s(?:\w+:)?dateUtc="[^"]*"/g, "");
/** Google Sheets escribe la firma dentro del texto del comentario: «ID#… Nombre    (fecha hora)». */
const sinFirmaDeGoogle = (l: Lectura) => (x: string) => !/ID#[\w-]{8,}/.test(x) ? x : x.replace(/ID#[\w-]{8,}/g, "").replace(/([^\n<>()=]{1,120}?)[ \u00a0]{2,}\((\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\)/g, (_, q: string, cuando: string) => { NOMBRES(l, q.replace(/^[\s-]+/, "")); pon(l, "Fecha de un comentario", cuando, "cuando"); return "Autor"; });
/** Los valores que una tabla dinámica recuerda y ya ninguna fila usa: lo borrado del origen. Solo si se entiende cada fila guardada. */
function sinRecuerdos(l: Lectura, ficha: string, filas: string): string {
    const campos = [...ficha.matchAll(/<cacheField\b[^>]*?(?:\/>|>[\s\S]*?<\/cacheField>)/g)].map((m) => m[0]), conDatos = campos.filter((c) => !/^<cacheField\b[^>]*\sdatabaseField="0"/.test(c));
    const usados = conDatos.map(() => new Set<number>()), registros = [...filas.matchAll(/<r>([\s\S]*?)<\/r>/g)];
    if (!registros.length) return ficha;
    for (const r of registros) { const celdas = [...r[1]!.matchAll(/<([xnsdbem])\b([^>]*?)(?:\/>|>[\s\S]*?<\/\1>)/g)]; if (celdas.length !== conDatos.length) return ficha; celdas.forEach((c, i) => { if (c[1] === "x") usados[i]!.add(Number(/\sv="(\d+)"/.exec(c[2]!)?.[1])); }); }
    let k = 0, viejos = 0;
    return ficha.replace(/<cacheField\b[^>]*?(?:\/>|>[\s\S]*?<\/cacheField>)/g, (c) => {
        const suyos = conDatos.includes(c) ? usados[k++]! : null; if (!suyos || !/<sharedItems\b[^>]*>/.test(c)) return c;
        return c.replace(/(<sharedItems\b[^>]*>)([\s\S]*?)(<\/sharedItems>)/, (_, a: string, items: string, z: string) => { let i = -1; return a + items.replace(/<([nsdbem])\b([^>]*?)(\/>|>[\s\S]*?<\/\1>)/g, (e, tipo: string) => { i++; if (tipo !== "s" || suyos.has(i)) return e; const q = /\sv="([^"]*)"/.exec(e)?.[1]; if (!q || /^\(borrado /.test(q)) return e; pon(l, "Valor borrado que guardaba la tabla dinámica", q, "archivo"); return e.replace(/\sv="[^"]*"/, ` v="(borrado ${k}.${++viejos})"`); }) + z; });
    });
}
const alternativos = (l: Lectura, v: Vistos) => { if (v.alternativos) avisa(l, `Tiene texto alternativo en ${varios(v.alternativos, "imagen u objeto", "imágenes u objetos")}: lo leen los lectores de pantalla y cualquiera que lo busque.`); };
/** El gráfico que vino de otro archivo guarda el nombre de ese archivo y de su hoja. */
const sinLibro = (l: Lectura) => (x: string) => x.replace(/<c:f>([^<]*)<\/c:f>/g, (a, f: string) => { if (!/\[[^\]]*\.\w+\]/.test(f)) return a; pon(l, "Archivo y hoja de donde salió un gráfico", f, "archivo"); return `<c:f>${f.replace(/(?:'|&apos;)?[^'!]*\[[^\]]*\][^!]*!/, "Hoja1!")}</c:f>`; });
const NOMBRES = (l: Lectura, v: string) => { if (!/^(autor|author|unknown author|)$/i.test(sinCodigos(v))) pon(l, "Nombre en comentarios o cambios", v, "quien"); };

async function word(p: Paquete, l: Lectura) {
    const partes = p.rutas().filter((r) => /^word\/[^/]+\.xml$/.test(r)); let nuevas = 0, borradas = 0, ocultas = 0, formato = 0, tapados = 0; const v: Vistos = { alternativos: 0, macros: p.rutas().some((r) => /vbaProject\.bin$/.test(r)) }, ruta = (a: string) => pon(l, "Carpeta o archivo de tu equipo", a.replace(/\\\\/g, "\\"), "quien");
    for (const r of partes) {
        const x = await p.lee(r); nuevas += cuantos(x, /<w:(?:ins|moveTo)\b[^>]*w:author/g); borradas += cuantos(x, /<w:(?:del|moveFrom)\b[^>]*w:author/g); ocultas += cuantos(x, /<w:vanish(?:\s+w:val="(?:1|true|on)")?\s*\/>/g); formato += cuantos(x, /<w:\w+PrChange\b[^>]*w:author/g);
        for (const m of x.matchAll(/<w:smartTag\b[^>]*>\s*<w:smartTagPr>([\s\S]*?)<\/w:smartTagPr>/g)) for (const q of m[1]!.matchAll(/\sw:val="([^"]*)"/g)) pon(l, "Etiqueta automática de Word", q[1], "archivo");
        for (const m of x.matchAll(/<w:tag\b[^>]*\sw:val="([^"]*)"/g)) pon(l, "Etiqueta interna de un campo", m[1], "archivo");
        for (const m of x.matchAll(/<w:permStart\b[^>]*\sw:ed="([^"]*)"/g)) if (m[1] !== "usuario") pon(l, "Cuenta con permiso para editar", m[1], "quien");
        for (const m of x.matchAll(/\sw:author="([^"]*)"/g)) NOMBRES(l, m[1]!);
        v.alternativos += [...x.matchAll(/<w:tbl(?:Caption|Description)\b[^>]*\sw:val="([^"]+)"/g)].filter((m) => m[1]!.trim()).length;
        p.pon(r, camposSinCarpeta(sinBiblioteca(sinVml(l, v)(sinNombres(l, v)(x)), (que) => pon(l, "Biblioteca de citas", `${que}: tu usuario y tus fichas. Las citas quedan como texto`, "quien")), ruta).replace(/(<w:permStart\b[^>]*\sw:ed=)"[^"]*"/g, '$1"usuario"').replace(/<w(?:15)?:dataBinding\b[^>]*\/>/g, "").replace(/<w:tag\b[^>]*\/>/g, "").replace(/<w:smartTagPr>[\s\S]*?<\/w:smartTagPr>|<\/?w:smartTag\b[^>]*>/g, "").replace(/\sw:author="[^"]*"/g, ' w:author="Autor"').replace(/\sw:initials="[^"]*"/g, ' w:initials="A"').replace(/\sw:date="[^"]*"/g, "").replace(/\sw:rsid\w*="[^"]*"/g, "")); await p.cambia(r, sinReacciones(l)); tapados += cuantos(x, /<wp:docPr\b[^>]*\shidden="(?:1|true)"/g);
    }
    const s = "word/settings.xml", x = await p.lee(s); for (const m of x.matchAll(/<w:(?:docVar)\b[^>]*w:name="([^"]*)"[^>]*w:val="([^"]*)"/g)) pon(l, sinCodigos(m[1]!), m[2], "archivo"); for (const m of x.matchAll(/<w:(?:connectString|query)\b[^>]*w:val="([^"]*)"/g)) pon(l, "Origen de los datos de la correspondencia", m[1], "quien"); if (/<w:mailMerge>/.test(x)) avisa(l, CONEXION);
    await p.cambia(s, (t) => t.replace(/<w:rsids>[\s\S]*?<\/w:rsids>/g, "").replace(/<w:docVars>[\s\S]*?<\/w:docVars>/g, "").replace(/<w:mailMerge>[\s\S]*?<\/w:mailMerge>/g, "").replace(/<w:attachedTemplate\b[^>]*\/>/g, "").replace(/<w1[45]:docId\b[^>]*\/>/g, "").replace(/<w:saveThroughXslt\b[^>]*\/>/g, ""));
    await p.cambia("word/_rels/settings.xml.rels", (t) => t.replace(/<Relationship\b[^>]*(?:attachedTemplate|mailMergeSource|mailMergeHeaderSource)[^>]*\/>/g, ""));
    cuenta(l, await p.lee("word/people.xml")); for (const r of p.rutas().filter((q) => /^word\/charts\/chart[^/]*\.xml$/.test(q))) await p.cambia(r, (t) => sinLibro(l)(sinNombres(l, v)(t)));
    for (const r of ["word/people.xml", "word/documenttasks/documenttasks1.xml"]) await p.quita(r);
    alternativos(l, v);
    const c = cuantos(await p.lee("word/comments.xml"), /<w:comment\b/g); if (c) avisa(l, `Tiene ${varios(c, "comentario", "comentarios")}: quien lo abra puede leerlos.`);
    if (nuevas + borradas) avisa(l, `Tiene ${varios(nuevas + borradas, "cambio sin aceptar", "cambios sin aceptar")}: lo borrado todavía se puede leer. Acéptalos en Word antes de mandarlo.`); else if (formato) avisa(l, `Tiene ${varios(formato, "cambio de formato sin aceptar", "cambios de formato sin aceptar")}.`);
    if (ocultas) avisa(l, "Tiene texto oculto: no se ve, pero está."); tapa(l, tapados, "en el documento"); if (enBlanco(`${await p.lee("word/styles.xml")}${await p.lee("word/document.xml")}`)) avisa(l, BLANCO);
}
async function excel(p: Paquete, l: Lectura) {
    const libro = "xl/workbook.xml", x = await p.lee(libro), v: Vistos = { alternativos: 0, macros: p.rutas().some((r) => /vbaProject\.bin$/.test(r)) }; for (const m of x.matchAll(/absPath\b[^>]*\burl="([^"]*)"/g)) pon(l, "Carpeta donde se guardó", m[1], "quien"); for (const m of x.matchAll(/<fileSharing\b[^>]*userName="([^"]*)"/g)) pon(l, "Reservado por", m[1], "quien");
    const esconde = [...x.matchAll(/<sheet\b[^>]*>/g)].filter((m) => /state="(?:hidden|veryHidden)"/.test(m[0])).map((m) => sinCodigos(/name="([^"]*)"/.exec(m[0])?.[1] ?? "")); if (esconde.length) avisa(l, `Tiene ${varios(esconde.length, "hoja oculta", "hojas ocultas")}: ${esconde.slice(0, 5).join(", ")}. Se muestran con dos clics.`);
    await p.cambia(libro, (t) => t.replace(/<mc:AlternateContent\b[^>]*>(?:(?!<\/mc:AlternateContent>)[\s\S])*?absPath[\s\S]*?<\/mc:AlternateContent>/g, "").replace(/<x15ac:absPath\b[^>]*\/>/g, "").replace(/(<fileSharing\b[^>]*?)\suserName="[^"]*"/g, "$1").replace(/<xr:revisionPtr\b[^>]*\/>/g, "").replace(/<(customWorkbookViews|webPublishObjects|webPublishing)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1>)/g, (e, k: string) => { for (const m of e.matchAll(/\s(?:name|destinationFile)="([^"]*)"/g)) pon(l, k === "customWorkbookViews" ? "Vista guardada con nombre" : "Dónde se publicó", m[1], "quien"); return ""; }).replace(/<definedName\b[^>]*>/g, (e) => e.replace(/\scomment="([^"]*)"/, (_, q: string) => { pon(l, "Comentario de un nombre definido", q, "archivo"); return ""; })));
    const tapados = [...x.matchAll(/<definedName\b[^>]*hidden="1"[^>]*>/g)].map((m) => sinCodigos(/\sname="([^"]*)"/.exec(m[0])?.[1] ?? "")).filter((q) => !q.startsWith("_xl")); if (tapados.length) avisa(l, `Tiene ${varios(tapados.length, "nombre definido oculto", "nombres definidos ocultos")}: ${tapados.slice(0, 5).join(", ")}.`);
    if (p.rutas().some((r) => /^xl\/externalLinks\/externalLink\d*\.xml$/.test(r))) avisa(l, "Guarda valores copiados de otro archivo al que está enlazado.");
    await huerfanas(p, l);
    let notas = 0, escondidos = 0; const invisibles = new Set<string>(); { const e = await p.lee("xl/styles.xml"), nada = new Set([...e.matchAll(/<numFmt\b[^>]*>/g)].filter((m) => /\sformatCode="(?:;|&quot;)+"/.test(m[0]) && /;;/.test(m[0])).map((m) => /numFmtId="(\d+)"/.exec(m[0])?.[1])); [...(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(e)?.[1] ?? "").matchAll(/<xf\b[^>]*>/g)].forEach((m, i) => { if (nada.has(/\snumFmtId="(\d+)"/.exec(m[0])?.[1])) invisibles.add(String(i)); }); }
    for (const r of p.rutas()) {
        if (/^xl\/comments[^/]*\.xml$|^xl\/comments\//.test(r)) { const t = await p.lee(r); notas += cuantos(t, /<comment\b/g); for (const m of t.matchAll(/<author>([^<]*)<\/author>/g)) if (!/^tc=\{/.test(m[1]!)) NOMBRES(l, m[1]!); const quienes = [...t.matchAll(/<author>(?!tc=\{)([^<]+)<\/author>/g)].map((m) => m[1]!); p.pon(r, t.replace(/<author>(?!tc=\{)[^<]*<\/author>/g, "<author>Autor</author>").replace(/(<t(?:\s[^>]*)?>)([^<]*):(\s*<\/t>)/g, (a, o: string, q: string, f: string) => (quienes.includes(q) ? `${o}Autor:${f}` : a))); await p.cambia(r, sinFirmaDeGoogle(l)); }
        else if (/^xl\/persons\//.test(r)) { const t = await p.lee(r); for (const m of t.matchAll(/displayName="([^"]*)"/g)) NOMBRES(l, m[1]!); cuenta(l, t); p.pon(r, t.replace(/displayName="[^"]*"/g, 'displayName="Autor"').replace(/userId="[^"]*"/g, 'userId="Autor"').replace(/providerId="[^"]*"/g, 'providerId="None"')); }
        else if (/^xl\/threadedComments\//.test(r)) await p.cambia(r, (t) => sinReacciones(l)(t).replace(/\sdT="[^"]*"/g, ""));
        else if (r === "xl/xmlMaps.xml") await p.cambia(r, (t) => t.replace(/<DataBinding\b[^>]*?(?:\/>|>[\s\S]*?<\/DataBinding>)/g, (e) => { pon(l, "Archivo del que se importaron datos", e.replace(/<[^>]*>/g, " ").trim() || /FileBindingName="([^"]*)"/.exec(e)?.[1] || "un archivo XML", "quien"); return ""; }));
        else if (/^xl\/model\//.test(r)) avisa(l, "Trae un modelo de datos: son las tablas completas con que se hizo, aunque no se vean.");
        else if (/^xl\/pivotCache\/pivotCacheDefinition/.test(r)) { const t = await p.lee(r); pon(l, "Actualizado por", /refreshedBy="([^"]*)"/.exec(t)?.[1], "quien"); avisa(l, "Tiene una tabla dinámica: guarda una copia de los datos con que se hizo, aunque los hayas borrado."); let viejos = 0; const filas = p.rutas().filter((q) => /^xl\/pivotCache\/pivotCacheRecords/.test(q) && q.replace(/\D/g, "") === r.replace(/\D/g, ""))[0]; p.pon(r, sinRecuerdos(l, t, filas ? await p.lee(filas) : "").replace(/\srefreshedBy="[^"]*"/g, "").replace(/\srefreshedDate(?:Iso)?="[^"]*"/g, "").replace(/<s\b[^>]*\su="1"[^>]*\/>/g, (e) => { const q = /\sv="([^"]*)"/.exec(e)?.[1]; if (!q || /^\(borrado \d+\)$/.test(q)) return e; pon(l, "Valor borrado que guardaba la tabla dinámica", q, "archivo"); return e.replace(/\sv="[^"]*"/, ` v="(borrado ${++viejos})"`); })); }
        else if (/^xl\/revisions\//.test(r)) { for (const m of (await p.lee(r)).matchAll(/userName="([^"]*)"/g)) NOMBRES(l, m[1]!); avisa(l, "Tiene historial de cambios: guarda el valor anterior de cada celda y quién la cambió."); await p.quita(r); }
        else if (r === "xl/connections.xml") { avisa(l, CONEXION); await p.cambia(r, (t) => t.replace(/\s(connection|command|serverCommand|sourceFile|odcFile|url|post|editPage|description|singleSignOnId)="([^"]*)"/g, (_, k: string, q: string) => { pon(l, "Origen de los datos", q, "quien"); return /^(connection|url)$/.test(k) ? ` ${k}=""` : ""; })); }
        else if (/^xl\/.*\.vml$/.test(r)) await p.cambia(r, sinVml(l, v));
        else if (/^xl\/.*\.xml$/.test(r)) { if (/^xl\/drawings\//.test(r)) escondidos += cuantos(await p.lee(r), /<xdr:cNvPr\b[^>]*\shidden="(?:1|true)"/g); if (invisibles.size && /^xl\/worksheets\//.test(r)) for (const m of (await p.lee(r)).matchAll(/<c\b[^>]*\ss="(\d+)"[^>]*>\s*<(?:v|is|f)\b/g)) if (invisibles.has(m[1]!)) { avisa(l, "Tiene celdas con un formato que las deja en blanco: el contenido no se muestra, pero está."); break; } if (/^xl\/tables\//.test(r) && /\saltText(?:Summary)?="[^"]*\S[^"]*"/.test(await p.lee(r))) v.alternativos++; if (/^xl\/worksheets\//.test(r)) { const e = [...(await p.lee(r)).matchAll(/<scenario\b[^>]*\sname="([^"]*)"/g)].map((m) => sinCodigos(m[1]!)); if (e.length) avisa(l, `Tiene ${varios(e.length, "escenario guardado", "escenarios guardados")}: ${e.slice(0, 5).join(", ")}.`); const t = await p.lee(r); if (/<row\b[^>]*\shidden="(?:1|true)"[^>]*>\s*<c\b/.test(t) || /<col\b[^>]*\shidden="(?:1|true)"/.test(t)) avisa(l, "Tiene filas o columnas ocultas: se muestran con dos clics."); } await p.cambia(r, (t) => hoja(l)(sinLibro(l)(sinNombres(l, v)(t))).replace(/\sxr\d*:uid="[^"]*"/g, "")); }
    }
    if (notas) avisa(l, `Tiene ${varios(notas, "comentario", "comentarios")}: quien lo abra puede leerlos, y Excel suele escribir el nombre dentro del texto.`); tapa(l, escondidos, "sobre las hojas"); await sinCodigosDePersona(p, /^xl\/persons\//, /^xl\/threadedComments\//); alternativos(l, v);
}
/** Lo que una hoja o una tabla guarda de quien la hizo: carpetas en las fórmulas, usuarios, permisos. */
const hoja = (l: Lectura) => (x: string) => x
    .replace(/('|&apos;)((?:[A-Za-z]:[\\/]|\\\\|file:)(?:(?!\1|\[)[^<>"])*)\[/g, (_, c: string, a: string) => { pon(l, "Carpeta o archivo de tu equipo", a, "quien"); return `${c}[`; })
    .replace(/<scenario\b[^>]*>/g, (e) => e.replace(/\s(?:user|comment)="([^"]*)"/g, (_, q: string) => { pon(l, "Quién hizo un escenario", q, "quien"); return ""; }))
    .replace(/<protectedRange\b[^>]*?(?:\/>|>[\s\S]*?<\/protectedRange>)/g, (e) => { const m = /\sname="([^"]*)"/.exec(e)?.[1] ?? ""; if (/securityDescriptor/.test(e)) pon(l, "Cuentas con permiso para editar", "van en un rango protegido", "quien"); if (!/^Rango\d*$/.test(m)) pon(l, "Nombre de un rango protegido", m, "archivo"); return e.replace(/\ssecurityDescriptor="[^"]*"/g, "").replace(/<securityDescriptor>[\s\S]*?<\/securityDescriptor>/g, "").replace(/\sname="([^"]*)"/, (a, q: string) => (/^Rango\d*$/.test(q) ? a : ` name="Rango${Math.abs([...q].reduce((s, y) => (s * 31 + y.charCodeAt(0)) | 0, 7)) % 1e6}"`)); })
    .replace(/<(customSheetViews|webPublishItems)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1>)/g, "")
    .replace(/<table\b[^>]*>/g, (e) => e.replace(/\scomment="([^"]*)"/, (_, q: string) => { pon(l, "Comentario de una tabla", q, "archivo"); return ""; }));
/** El texto de una celda borrada puede quedar en la lista común de textos. Si no se entiende cada celda, no se toca nada. */
async function huerfanas(p: Paquete, l: Lectura) {
    if (!p.hay("xl/sharedStrings.xml")) return; const usadas = new Set<number>();
    for (const r of p.rutas().filter((q) => /^xl\/(?:worksheets|macrosheets|dialogsheets)\/[^/]+\.xml$/.test(q))) {
        const x = await p.lee(r); let vistas = 0; for (const m of x.matchAll(/<c\b[^>]*\st="s"[^>]*>\s*(?:<f\b[^>]*?(?:\/>|>[^<]*<\/f>)\s*)?<v>(\d+)<\/v>/g)) { usadas.add(Number(m[1])); vistas++; }
        if (vistas !== cuantos(x, /<c\b[^>]*\st="s"/g)) return;
    }
    let i = 0; await p.cambia("xl/sharedStrings.xml", (t) => t.replace(/<si\b[^>]*?(?:\/>|>[\s\S]*?<\/si>)/g, (s) => { if (usadas.has(i++) || !sinCodigos(s)) return s; pon(l, "Texto de una celda borrada", s, "archivo"); return "<si><t/></si>"; }));
}
/** Lo que quedó entero fuera de la diapositiva. Dentro de un grupo las medidas son otras: no se cuenta. */
function afuera(t: string, w: number, h: number): number {
    let n = 0; for (const m of t.replace(/<p:grpSp>[\s\S]*?<\/p:grpSp>/g, "").matchAll(/<(?:a|p):off x="(-?\d+)" y="(-?\d+)"\s*\/>\s*<a:ext cx="(\d+)" cy="(\d+)"/g)) { const [x, y, cx, cy] = m.slice(1).map(Number) as [number, number, number, number]; if (cx + cy > 0 && (x >= w || y >= h || x + cx <= 0 || y + cy <= 0)) n++; } return n;
}
async function powerpoint(p: Paquete, l: Lectura) {
    let notas = 0, dichos = 0, escondidas = 0, fuera = 0, tapados = 0; const tam = /<p:sldSz\b[^>]*?\bcx="(\d+)"[^>]*?\bcy="(\d+)"/.exec(await p.lee("ppt/presentation.xml")), v: Vistos = { alternativos: 0, macros: p.rutas().some((r) => /vbaProject\.bin$/.test(r)) };
    for (const r of p.rutas()) {
        if (/^ppt\/(?:commentAuthors|authors)\.xml$/.test(r)) { const t = await p.lee(r); for (const m of t.matchAll(/\bname="([^"]*)"/g)) NOMBRES(l, m[1]!); cuenta(l, t); p.pon(r, t.replace(/\bname="[^"]*"/g, 'name="Autor"').replace(/\binitials="[^"]*"/g, 'initials="A"').replace(/userId="[^"]*"/g, 'userId="Autor"').replace(/providerId="[^"]*"/g, 'providerId="None"')); }
        else if (/^ppt\/comments\//.test(r)) { const t = await p.lee(r); dichos += cuantos(t, /<p(?:188)?:cm\b/g); p.pon(r, sinReacciones(l)(t).replace(/\s(?:dt|created)="[^"]*"/g, (a) => (a.trim().startsWith("created") ? ' created="1980-01-01T00:00:00.000"' : ""))); }
        else if (/^ppt\/(?:changesInfos\/|revisionInfo\.xml)/.test(r)) { for (const m of (await p.lee(r)).matchAll(/\bname="([^"]*)"/g)) NOMBRES(l, m[1]!); await p.quita(r); }
        else if (/^ppt\/.*\.xml$/.test(r)) { const t = await p.lee(r); if (/^ppt\/slides\//.test(r) && /<p:sld\b[^>]*show="0"/.test(t)) escondidas++; if (/^ppt\/slides\//.test(r)) { tapados += cuantos(t, /<p:cNvPr\b[^>]*\shidden="(?:1|true)"/g); if (tam) fuera += afuera(t, Number(tam[1]), Number(tam[2])); } if (/^ppt\/notesSlides\//.test(r)) { const cuerpo = /type="body"[\s\S]*?<p:txBody>([\s\S]*?)<\/p:txBody>/.exec(t)?.[1]; if (cuerpo && sinCodigos(cuerpo)) notas++; } p.pon(r, sinLibro(l)(sinVml(l, v)(sinNombres(l, v)(t)))); }
        else if (/^ppt\/.*\.vml$/.test(r)) await p.cambia(r, sinVml(l, v));
    }
    await sinCodigosDePersona(p, /^ppt\/authors\.xml$/, /^ppt\/comments\//); await plantilla(p, l); alternativos(l, v);
    if (dichos) avisa(l, `Tiene ${varios(dichos, "comentario", "comentarios")}: quien lo abra puede leerlos.`); if (notas) avisa(l, `Tiene notas del orador en ${varios(notas, "diapositiva", "diapositivas")}: quien lo abra puede leerlas.`); if (escondidas) avisa(l, `Tiene ${varios(escondidas, "diapositiva oculta", "diapositivas ocultas")}.`);
    if (tapados) avisa(l, `Tiene ${varios(tapados, "objeto oculto", "objetos ocultos")} en las diapositivas: se muestran desde el panel de selección.`); if (fuera) avisa(l, `Tiene ${varios(fuera, "objeto", "objetos")} fuera del borde de la diapositiva: no se ven al presentar, pero están.`);
}
/** Cada persona que comenta lleva un código que se repite en todos sus archivos: se cambia por uno que solo sirve dentro de este. */
async function sinCodigosDePersona(p: Paquete, lista: RegExp, donde: RegExp) {
    const son: string[] = []; for (const r of p.rutas().filter((q) => lista.test(q))) for (const m of (await p.lee(r)).matchAll(/<(?:\w+:)?(?:person|author)\b[^>]*\sid="(\{[0-9A-Fa-f-]{36}\})"/g)) if (!son.includes(m[1]!)) son.push(m[1]!);
    for (const r of p.rutas().filter((q) => lista.test(q) || donde.test(q))) await p.cambia(r, (t) => son.reduce((x, g, i) => x.replaceAll(g, `{00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}}`), t));
}
/** Texto en diseños que ninguna diapositiva usa y en las hojas para repartir: no se ve al presentar. */
async function plantilla(p: Paquete, l: Lectura) {
    const usados = new Set<string>(); for (const r of p.rutas().filter((q) => /^ppt\/slides\/_rels\//.test(q))) for (const m of (await p.lee(r)).matchAll(/Target="([^"]*slideLayouts[^"]*)"/g)) usados.add(resuelve("ppt/slides/", m[1]!));
    const dicho: string[] = [], textos = (x: string) => [...x.replace(/<a:fld\b[\s\S]*?<\/a:fld>/g, "").matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => sinCodigos(m[1]!)).join(" ").trim();
    for (const r of p.rutas()) {
        if (/^ppt\/slideLayouts\/[^/]+\.xml$/.test(r) && !usados.has(r)) for (const m of (await p.lee(r)).matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)) { if (!/<p:ph\b/.test(m[0])) dicho.push(textos(m[0])); }
        else if (/^ppt\/(?:handoutMasters|notesMasters)\/[^/]+\.xml$/.test(r)) for (const m of (await p.lee(r)).matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)) if (!/<p:ph\b[^>]*type="body"/.test(m[0])) dicho.push(textos(m[0]));
    }
    const l2 = dicho.filter(Boolean); if (l2.length) avisa(l, `Tiene texto en la plantilla que no se ve al presentar: «${l2.slice(0, 4).join("», «").slice(0, 200)}».`);
}
const META_VACIA = '<?xml version="1.0" encoding="UTF-8"?>\n<office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" office:version="1.3"><office:meta/></office:document-meta>';
const literal = (k: string) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Un cambio registrado sin fecha deja de serlo para LibreOffice, y lo borrado vuelve a verse: va una fecha cualquiera. */
const SIN_FECHA = "<dc:date>2000-01-01T00:00:00</dc:date>", EN_CM: Record<string, number> = { cm: 1, mm: 0.1, in: 2.54, pt: 2.54 / 72, pc: 2.54 / 6, px: 2.54 / 96 };
/** Objetos que quedaron completamente fuera de la hoja de una presentación o un dibujo. */
function fueraDeLamina(t: string, todo: string): number {
    const cm = (q: string | undefined) => { const m = /^(-?[\d.]+)(cm|mm|in|pt|pc|px)$/.exec(q ?? ""); return m ? Number(m[1]) * EN_CM[m[2]!]! : NaN; }, mayor = (k: string) => Math.max(0, ...[...todo.matchAll(new RegExp(`fo:page-${k}="([^"]*)"`, "g"))].map((m) => cm(m[1])).filter(Number.isFinite)), ancho = mayor("width"), alto = mayor("height"); if (!ancho || !alto) return 0; let n = 0;
    for (const h of t.matchAll(/<draw:page\b[\s\S]*?<\/draw:page>/g)) for (const m of h[0].replace(/<presentation:notes\b[\s\S]*?<\/presentation:notes>/g, "").replace(/<draw:g\b[\s\S]*?<\/draw:g>/g, "").matchAll(/<draw:(?:frame|custom-shape|rect|ellipse|circle)\b[^>]*>/g)) { const de = (k: string) => cm(new RegExp(`\\ssvg:${k}="([^"]*)"`).exec(m[0])?.[1]), x = de("x"), y = de("y"), w = de("width"), al = de("height"); if (!/draw:transform=/.test(m[0]) && (x + w <= 0 || y + al <= 0 || x >= ancho || y >= alto)) n++; }
    return n;
}
async function abierto(p: Paquete, l: Lectura) {
    let versiones = 0;
    for (const r of p.rutas()) {
        if (r === "manifest.rdf") { const t = [...(await p.lee(r)).matchAll(/>([^<>]*[^\s<>][^<>]*)<|\srdf:resource="([^"]*)"/g)].map((m) => m[1] ?? m[2]!).filter((q) => !/docs\.oasis-open\.org/.test(q)).join(" "); if (t) pon(l, "Ficha de datos enlazados", t, "quien"); await p.quita(r); continue; }
        if (/^Thumbnails\//.test(r)) { pon(l, "Miniatura", "una imagen de la primera página", "archivo"); await p.quita(r); }
        else if (/^META-INF\/.*signatures\.xml$/.test(r)) { avisa(l, "Venía con firma digital: la copia limpia ya no la lleva."); await p.quita(r); }
        else if (/^Versions\//.test(r) || r === "VersionList.xml") { if (r === "VersionList.xml") for (const m of (await p.lee(r)).matchAll(/VL:(?:creator|comment)="([^"]*)"/g)) pon(l, "Dato de una versión anterior", m[1], "quien"); else versiones++; await p.quita(r); }
        // Menús y atajos de quien lo hizo, y lo que dejan los sistemas al volver a comprimir.
        else if (/^Configurations2\//.test(r)) { if (sinCodigos(await p.lee(r)) || /xlink:href="[^"]*(?:macro|script)/i.test(await p.lee(r))) pon(l, "Menús y atajos propios", soloNombre(r), "equipo"); await p.quita(r); }
        else if (/(^|\/)(?:\.DS_Store|Thumbs\.db|desktop\.ini)$|^__MACOSX\//.test(r)) { pon(l, "Resto que el documento no usa", soloNombre(r), "archivo"); await p.quita(r); }
    }
    if (versiones) pon(l, "Versiones anteriores", `${versiones}, dentro del archivo`, "archivo");
    for (const r of p.rutas().filter((q) => /(^|\/)meta\.xml$/.test(q))) {
        const x = await p.lee(r); for (const [e, n, g] of ABIERTA) pon(l, n, etiqueta(x, e), g); for (const m of x.matchAll(/<meta:user-defined\b[^>]*meta:name="([^"]*)"[^>]*>([^<]*)</g)) pon(l, sinCodigos(m[1]!), m[2], "archivo"); for (const m of x.matchAll(/<meta:template\b[^>]*xlink:href="([^"]*)"/g)) pon(l, "Plantilla", m[1], "archivo");
        p.pon(r, META_VACIA);
    }
    for (const r of p.rutas().filter((q) => /(^|\/)settings\.xml$/.test(q))) {
        for (const m of (await p.lee(r)).matchAll(/config:name="PrinterName"[^>]*>([^<]*)</g)) pon(l, "Impresora", m[1], "equipo");
        await p.cambia(r, (t) => t.replace(/<config:config-item\b[^>]*config:name="(?:PrinterName|PrinterSetup|Rsid|RsidRoot|CurrentDatabase\w+|PrintFaxName)"[^>]*?(?:\/>|>[^<]*<\/config:config-item>)/g, ""));
    }
    let notas = 0, cambios = 0, orador = 0; const v: Vistos = { alternativos: 0, macros: p.rutas().some((r) => /^Basic\//.test(r)) }, partes = p.rutas().filter((r) => /(^|\/)(?:content|styles)\.xml$/.test(r)), todo = (await Promise.all(partes.map((r) => p.lee(r)))).join("");
    const estilos = [...todo.matchAll(/<style:style\b((?:[^>/]|\/(?!>))*)>([\s\S]*?)<\/style:style>/g)].map((m) => ({ nombre: /style:name="([^"]*)"/.exec(m[1]!)?.[1] ?? "", todo: m[0] })), oculta = (r: RegExp) => new Set(estilos.filter((m) => m.nombre && r.test(m.todo)).map((m) => m.nombre)), invisibles = oculta(/<style:text-properties\b[^>]*text:display="none"/), hojas = oculta(/table:display="false"/), laminas = oculta(/presentation:visibility="hidden"/), capas = [...todo.matchAll(/<draw:layer\b[^>]*>/g)].filter((m) => /draw:display="(?:none|printer)"|draw:visible="false"/.test(m[0])).map((m) => /draw:name="([^"]*)"/.exec(m[0])?.[1] ?? "").filter((q) => q && new RegExp(`draw:layer="${literal(q)}"`).test(todo)); if (capas.length) avisa(l, `Tiene contenido en ${varios(capas.length, "capa oculta", "capas ocultas")}: ${capas.slice(0, 5).map(sinCodigos).join(", ")}.`);
    for (const r of partes) {
        // Variables y pies declarados que ninguna parte muestra.
        await p.cambia(r, (y) => y.replace(/<text:user-field-decl\b[^>]*?(?:\/>|><\/text:user-field-decl>)/g, (f) => { const k = /text:name="([^"]*)"/.exec(f)?.[1] ?? "", q = /office:(?:string-)?value="([^"]*)"/.exec(f)?.[1]; if (new RegExp(`<text:user-field-(?:get|input)\\b[^>]*text:name="${literal(k)}"`).test(todo)) return f; pon(l, k || "Variable", q, "archivo"); return ""; })
            .replace(/<presentation:(footer|header|date-time)-decl\b[^>]*presentation:name="([^"]*)"[^>]*>([\s\S]*?)<\/presentation:\1-decl>/g, (f, k: string, nombre: string, q: string) => { if (new RegExp(`presentation:use-${k}-name="${literal(nombre)}"`).test(todo)) return f; pon(l, "Pie de página sin usar", q, "archivo"); return ""; }));
        // Zotero guarda la cita entera en el nombre de la marca. La del comienzo y la del final tienen que llamarse igual.
        const citas = new Map<string, string>(); await p.cambia(r, (y) => y.replace(/(\stext:name=")((?:ZOTERO|CSL|Mendeley|EN\.CITE)[^"]*)(?=")/g, (_, a: string, q: string) => { pon(l, "Biblioteca de citas", "Zotero o Mendeley: tu usuario y tus fichas. Las citas quedan como texto", "quien"); if (!citas.has(q)) citas.set(q, `Cita ${citas.size + 1}`); return a + citas.get(q)!; }));
        for (const m of (await p.lee(r)).matchAll(/<form:hidden\b[^>]*\sform:value="([^"]*)"/g)) if (sinCodigos(m[1]!)) avisa(l, `Tiene un campo oculto con un valor: «${sinCodigos(m[1]!).slice(0, 80)}».`);
        const t = await p.lee(r); notas += cuantos(t, /<office:annotation\b/g); cambios += cuantos(t, /<text:changed-region\b|<table:cell-content-change\b/g); for (const m of t.matchAll(/<dc:creator>([^<]*)<\/dc:creator>/g)) NOMBRES(l, m[1]!);
        for (const m of t.matchAll(/<presentation:notes\b[\s\S]*?<\/presentation:notes>/g)) if (sinCodigos(m[0].replace(/<draw:page-thumbnail\b[^>]*>|<text:page-number>[^<]*<\/text:page-number>/g, ""))) orador++;
        if (/<table:table-(?:row|column)\b[^>]*table:visibility="collapse"/.test(t)) avisa(l, "Tiene filas o columnas ocultas: se muestran con dos clics.");
        if (/<text:section\b[^>]*text:display="(?:none|condition)"/.test(t) || (invisibles.size && [...t.matchAll(/<text:(?:p|h|span|a)\b[^>]*text:style-name="([^"]*)"/g)].some((m) => invisibles.has(m[1]!)))) avisa(l, "Tiene texto oculto: no se ve, pero está.");
        const escondidas = [...t.matchAll(/<table:table\b[^>]*>/g)].filter((m) => hojas.has(/table:style-name="([^"]*)"/.exec(m[0])?.[1] ?? "-")).map((m) => sinCodigos(/table:name="([^"]*)"/.exec(m[0])?.[1] ?? "")).filter((q) => !/^'?file:/.test(q)); if (escondidas.length) avisa(l, `Tiene ${varios(escondidas.length, "hoja oculta", "hojas ocultas")}: ${escondidas.slice(0, 5).join(", ")}. Se muestran con dos clics.`);
        const saltadas = [...t.matchAll(/<draw:page\b[^>]*draw:style-name="([^"]*)"/g)].filter((m) => laminas.has(m[1]!)).length; if (saltadas) avisa(l, `Tiene ${varios(saltadas, "diapositiva oculta", "diapositivas ocultas")}.`);
        const escenas = cuantos(t, /<table:scenario\b/g); if (escenas) avisa(l, `Tiene ${varios(escenas, "escenario guardado", "escenarios guardados")}, con otros valores.`);
        if (/<table:table-source\b/.test(t)) avisa(l, "Guarda valores copiados de otro archivo al que está enlazado.");
        if (/<table:database-source-\w+\b/.test(t)) avisa(l, CONEXION);
        const ruta = (a: string) => pon(l, "Carpeta o archivo de tu equipo", decodifica(sinCodigos(a)), "quien");
        await p.cambia(r, (y) => y.replace(/<table:scenario\b[^>]*>/g, (e) => e.replace(/\stable:comment="([^"]*)"/, (_, q: string) => { pon(l, "Comentario de un escenario", q, "quien"); return ""; })).replace(/xlink:href="(file:[^"]*|(?:\.\.\/)+[^"/]+\/[^"]*)"/g, (_, a: string) => { ruta(a); return `xlink:href="../${soloNombre(a)}"`; })
            // El mismo archivo se nombra igual en la fórmula y en la tabla que guarda sus valores: se acortan las dos.
            .replace(/<[^<>]*file:\/\/[^<>]*>/g, (e) => e.replace(/file:\/\/[^'"#<>\]]*\/([^'"#<>/\]]+)/g, (a, nombre: string) => { ruta(a); return `../${nombre}`; }))
            .replace(/<table:database-source-\w+\b[^>]*>/g, (e) => e.replace(/\stable:(database-name|sql-statement|database-table-name|query-name)="([^"]*)"/g, (_, k: string, q: string) => { pon(l, "Origen de los datos", q, "quien"); return ` table:${k}=""`; }))
            .replace(/<office:annotation\b[^>]*>/g, (e) => e.replace(/\s(?:draw|office|loext):name="([^"]*)"/g, (a, q: string) => (/^(?:__Annotation__|_*\d)/.test(q) || new RegExp(`annotation-end[^>]*"${literal(q)}"`).test(y) ? a : "")))
            .replace(/<office:annotation\b[\s\S]*?<\/office:annotation>/g, sinFirmaDeGoogle(l)).replace(/<dc:creator>[^<]*<\/dc:creator>/g, "<dc:creator>Autor</dc:creator>").replace(/<office:change-info\b[\s\S]*?<\/office:change-info>/g, (f) => f.replace(/<dc:date>[^<]*<\/dc:date>/g, SIN_FECHA)).replace(/<dc:date>(?!2000-01-01T00:00:00<)[^<]*<\/dc:date>/g, "").replace(/<(meta:creator-initials|loext:sender-initials)>[^<]*<\/\1>/g, "").replace(/\sofficeooo:(?:paragraph-)?rsid="[^"]*"/g, "")
            .replace(/<draw:(?!page\b|layer\b|marker\b|gradient\b|hatch\b|fill-image\b|stroke-dash\b|opacity\b)[\w-]+\b[^>]*>/g, (f) => f.replace(/\sdraw:name="([^"]*)"/, (a, crudo: string) => { const q = sinCodigos(crudo), archivo = ES_ARCHIVO.test(q); if (!q || v.macros || (!archivo && DE_FABRICA.test(q) && (conNumero.test(q) || /^[\p{L}]+\d+$/u.test(q)))) return a; pon(l, archivo ? "Nombre original de una imagen" : "Nombre de un objeto", q, "archivo"); return ""; }))
            .replace(/<svg:(title|desc)>([^<]*)<\/svg:\1>/g, (f, _k, q: string) => { if (!ES_ARCHIVO.test(sinCodigos(q))) { if (sinCodigos(q)) v.alternativos++; return f; } pon(l, "Nombre original de una imagen", q, "archivo"); return ""; }));
    }
    // Un documento metido dentro de otro va en su propia carpeta. Un gráfico o una fórmula también, y esos se ven.
    for (const r of partes) if (/^.+\/content\.xml$/.test(r) && /<office:(?:spreadsheet|text|presentation|drawing)\b/.test(await p.lee(r))) { avisa(l, "Trae otro documento incrustado: quien lo abra puede verlo entero."); break; }
    const fuera = p.rutas().includes("content.xml") ? fueraDeLamina(await p.lee("content.xml"), todo) : 0; if (fuera) avisa(l, `Tiene ${varios(fuera, "objeto", "objetos")} fuera del borde de la diapositiva: no se ven al presentar, pero están.`);
    if (notas) avisa(l, `Tiene ${varios(notas, "comentario", "comentarios")}: quien lo abra puede leerlos.`); if (cambios) avisa(l, `Tiene ${varios(cambios, "cambio sin aceptar", "cambios sin aceptar")}: lo borrado todavía se puede leer.`);
    if (orador) avisa(l, `Tiene notas del orador en ${varios(orador, "diapositiva", "diapositivas")}: quien lo abra puede leerlas.`); alternativos(l, v);
}
/** Lee y limpia de una pasada. `limpia` es null si solo se pidió leer. */
export async function trabajarOficina(b: Uint8Array, tipo: string, limpiar: boolean, hondo = 0): Promise<{ que: Oficina; lectura: Lectura; limpia: Blob | null }> {
    const a = await abrirOficina(b); if (!a) throw new NoSePuede("danado"); const { que, p } = a, l = VACIA();
    await sinNotasXml(p, l, pon); await ficha(p, l); if (que !== "abierto") await sinRestos(p, l, pon); await enlaces(p, l); await (que === "word" ? word : que === "excel" ? excel : que === "powerpoint" ? powerpoint : abierto)(p, l); await fotos(p, l); await dibujosDentro(p, l, pon, avisa); await trozosInsertados(p, l, pon, avisa); await mediosDentro(p, l, pon, avisa); await sinRutasXml(p, l, pon); await recortes(p, l, avisa);
    for (const r of p.rutas()) {
        if (/vbaProject\.bin$|^Basic\/.*\.xml$/.test(r)) avisa(l, "Trae macros: no se revisaron.");
        else if (/embeddings\/.*\.(docx|xlsx|pptx|docm|xlsm)$/i.test(r) && hondo < 2) try { const d = await trabajarOficina(await p.bytes(r), "", limpiar, hondo + 1); for (const x of d.lectura.datos) pon(l, `${x.nombre}, en un archivo incrustado`, x.valor, x.grupo); avisa(l, "Trae otro documento incrustado: quien lo abra puede verlo entero."); if (d.limpia) p.ponBytes(r, new Uint8Array(await d.limpia.arrayBuffer())); } catch { avisa(l, "Trae un documento incrustado que no se pudo revisar."); }
        else if (/embeddings\//.test(r)) { avisa(l, "Trae un objeto incrustado que no se revisó por dentro."); const b1 = await p.bytes(r), b2 = sinCarpetaDeObjeto(b1, (a) => pon(l, "Carpeta de un archivo incrustado", a, "quien")), b3 = sinFichaAntigua(b2 ?? b1, (k, v, g) => pon(l, `${k}, en un archivo incrustado`, v, g)); if (b3 ?? b2) p.ponBytes(r, (b3 ?? b2)!); }
        else if (/^Object[^/]*$/.test(r)) avisa(l, "Trae un objeto incrustado que no se revisó por dentro.");
    }
    return { que, lectura: l, limpia: limpiar ? await p.arma(tipo) : null };
}
