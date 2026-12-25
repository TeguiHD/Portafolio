/**
 * El documento de ejemplo de «Subraya» (public/ia/subraya-codigo-del-trabajo.pdf): un extracto del Código del Trabajo tal como lo publica la
 * Biblioteca del Congreso Nacional en Ley Chile, puesto en un PDF para poder marcar la frase en su hoja. Sin las notas al margen (qué ley cambió
 * cada línea). Quedaron fuera los artículos de la jornada: la reducción a 40 horas rige por etapas y leerlos sueltos confunde.
 *
 * Ley Chile pide ahora una clave para bajar el XML: hay que solicitarla a la Biblioteca del Congreso y guardar la norma 207436 como codigo.xml.
 *
 *     node scripts/subraya-ejemplo.mjs codigo.xml
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";

const xml = readFileSync(process.argv[2], "utf8"), version = /<Norma [^>]*fechaVersion="([\d-]+)"/.exec(xml)[1];
const QUIERO = [[66, 76, "El feriado anual y los permisos"], [159, 163, "El término del contrato"], [168, 168, ""], [172, 172, ""], [177, 177, ""]];

const abrir = (t) => t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
/** Sin las notas al margen, y con los renglones de cada inciso unidos. */
function incisos(t) {
    const sale = [];
    for (const l of t.split("\n")) {
        const sangria = l.length - l.trimStart().length; if (!l.trim()) { sale.push(""); continue; }
        if (sangria > 40) continue;
        const r = l.trim().replace(/^(.{12,}?\S)\s{3,}\S.*$/, "$1");
        // Un inciso parte con sangría o con su número; lo demás sigue al renglón de antes.
        if (!sale.length || sale.at(-1) === "" || (sangria >= 4 && sangria < 12) || /^(?:\d{1,2}|[a-zñ])\s?[.)][-\s]/.test(r)) sale.push(r); else sale[sale.length - 1] += ` ${r}`;
    }
    return sale.map((p) => p.replace(/\s+/g, " ").replace(/\s([.,;])/g, "$1").trim()).filter(Boolean);
}
const articulos = [...xml.matchAll(/<EstructuraFuncional [^>]*tipoParte="Art[^"]*culo"[^>]*>\s*<Texto[^>]*>([\s\S]*?)<\/Texto>/g)].map((m) => ({ cabeza: m[0].slice(0, m[0].indexOf(">")), texto: abrir(m[1]) }))
    .filter((a) => !/derogado="derogado"|transitorio="transitorio"/.test(a.cabeza)).map((a) => ({ n: +(/^\s*Art[^\d]{0,12}(\d+)/.exec(a.texto)?.[1] ?? 0), p: incisos(a.texto) }));

const pdf = await PDFDocument.create(), letra = await pdf.embedFont(StandardFonts.TimesRoman), negra = await pdf.embedFont(StandardFonts.TimesRomanBold);
const ANCHO = 612, ALTO = 792, M = 78, TINTA = rgb(0.1, 0.1, 0.1), GRIS = rgb(0.38, 0.38, 0.38);
let hoja, y; const nueva = () => { hoja = pdf.addPage([ANCHO, ALTO]); y = ALTO - M; hoja.drawText(String(pdf.getPageCount()), { x: ANCHO / 2 - 3, y: 42, size: 9, font: letra, color: GRIS }); };
function parrafo(t, { fuente = letra, cuerpo = 11.5, color = TINTA, sangria = 0, despues = 7 } = {}) {
    const alto = cuerpo * 1.36, renglones = []; let r = "";
    for (const p of t.split(" ")) { const v = r ? `${r} ${p}` : p; if (fuente.widthOfTextAtSize(v, cuerpo) > ANCHO - 2 * M - (renglones.length ? 0 : sangria)) { renglones.push(r); r = p; } else r = v; }
    renglones.push(r);
    renglones.forEach((l, i) => { if (y - alto < M) nueva(); y -= alto; hoja.drawText(l, { x: M + (i ? 0 : sangria), y, size: cuerpo, font: fuente, color }); });
    y -= despues;
}
nueva();
parrafo("Código del Trabajo", { fuente: negra, cuerpo: 22, despues: 4 });
parrafo(`Extracto: feriado, permisos y término del contrato. Texto publicado en Ley Chile, de la Biblioteca del Congreso Nacional, en su versión del ${new Date(`${version}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })}. Es una copia para probar «Subraya»; para un trámite, consulta el original en bcn.cl.`, { cuerpo: 10, color: GRIS, despues: 16 });
let cuantos = 0, palabras = 0;
for (const [de, a, titulo] of QUIERO) {
    if (titulo) { y -= 8; if (y < 160) nueva(); parrafo(titulo, { fuente: negra, cuerpo: 14, despues: 8 }); }
    for (const art of articulos.filter((x) => x.n >= de && x.n <= a)) { cuantos++; for (const [i, p] of art.p.entries()) { palabras += p.split(" ").length; parrafo(p, { sangria: i ? 0 : 0, despues: i === art.p.length - 1 ? 12 : 6 }); } }
}
pdf.setTitle("Código del Trabajo (extracto)"); pdf.setLanguage("es-CL"); pdf.setCreationDate(new Date(`${version}T12:00:00Z`)); pdf.setModificationDate(new Date(`${version}T12:00:00Z`));
const bytes = await pdf.save(); writeFileSync("public/ia/subraya-codigo-del-trabajo.pdf", bytes);
console.log(`${cuantos} artículos, ${palabras} palabras, ${pdf.getPageCount()} hojas, ${bytes.length} bytes, versión ${version}`);
