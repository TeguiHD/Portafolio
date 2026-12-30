import { leerArchivo } from "../../src/lib/tools/metadatos-archivo";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { PDFDocument, type PDFFont, PDFName, PDFOperator, type PDFPage, PDFString, StandardFonts, degrees, rgb } from "@cantoo/pdf-lib";
import JSZip from "jszip";
import { exifDeEjemplo } from "../../src/lib/tools/foto-ejemplo";
import { sinFichaAntigua } from "../../src/lib/tools/metadatos-archivo/antiguo";
import { leerMedio, limpiarMedio, queMedio, soloSonido } from "../../src/lib/tools/metadatos-archivo/medios";
import { trabajarOficina } from "../../src/lib/tools/metadatos-archivo/oficina";
import { trabajarPdf } from "../../src/lib/tools/metadatos-archivo/pdf";
import { sinFichaJpeg2000, sinNombreDePantalla } from "../../src/lib/tools/metadatos-archivo/perfil";
import { tachadosQueNoTapan } from "../../src/lib/tools/metadatos-archivo/tachados";
import type { Lectura } from "../../src/lib/tools/metadatos-archivo/tipos";

const junta = (...p: (string | number[] | Uint8Array)[]) => Buffer.concat(p.map((x) => (typeof x === "string" ? Buffer.from(x, "latin1") : Buffer.from(x))));
const de32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; }, le32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const blob = (b: Uint8Array) => new Blob([new Uint8Array(b)]), bytes = async (b: Blob) => Buffer.from(await b.arrayBuffer());
const dice = (l: Lectura) => Object.fromEntries(l.datos.map((d) => [d.nombre, d.valor]));
const foto = () => junta([0xFF, 0xD8], exifDeEjemplo(), [0xFF, 0xDA, 0, 2, 1, 2, 3, 0xFF, 0xD9]);

const caja = (t: string, ...c: (string | number[] | Uint8Array)[]) => { const d = junta(...c); return junta(de32(d.length + 8), t, d); };
const SONIDO = "sonido e imagen, tal cual";
/** Un video mínimo: la fecha en su cabecera, el lugar como lo escribe un teléfono y una pista. */
const mp4 = () => junta(caja("ftyp", "isom", [0, 0, 2, 0], "isommp42"), caja("moov",
    caja("mvhd", [0, 0, 0, 0], de32(2_082_844_800 + 1_715_000_000), de32(2_082_844_800 + 1_715_000_000), Buffer.alloc(88)),
    caja("trak", caja("tkhd", [0, 0, 0, 3], de32(2_082_844_800 + 1_715_000_000), de32(0), de32(1), Buffer.alloc(68)), caja("mdia", caja("hdlr", Buffer.alloc(8), "vide", Buffer.alloc(12), "Camara de Ana\0"))),
    caja("udta", caja("\xa9xyz", [0, 18, 0x15, 0xc7], "-33.4489-070.6693/"), caja("\xa9mod", [0, 8, 0, 0], "Celular9"))), caja("mdat", SONIDO));
const cuadro = (id: string, t: string) => junta(id, de32(t.length + 1), [0, 0, 3], t);
const mp3 = () => { const c = junta(cuadro("TPE1", "Ana Ejemplo"), cuadro("TIT2", "Nota de voz")); return junta("ID3", [3, 0, 0], [0, 0, c.length >> 7, c.length & 127], c, [0xFF, 0xFB, 0x90, 0x00], SONIDO, "TAG", "Nota de voz".padEnd(30, "\0"), "Ana Ejemplo".padEnd(30, "\0"), Buffer.alloc(65)); };
const trozo = (t: string, c: Buffer) => junta(t, le32(c.length), c, c.length % 2 ? [0] : []);
const wav = () => { const c = junta("WAVE", trozo("fmt ", Buffer.alloc(16)), trozo("LIST", junta("INFO", trozo("IART", junta("Ana Ejemplo\0")))), trozo("data", junta(SONIDO))); return junta("RIFF", le32(c.length), c); };
const ebml = (id: number[], c: Buffer) => junta(id, [0x40 | (c.length >> 8), c.length & 255], c);
const mkv = () => junta(ebml([0x1A, 0x45, 0xDF, 0xA3], junta([0x42, 0x82, 0x84], "webm")), ebml([0x18, 0x53, 0x80, 0x67], junta(
    ebml([0x15, 0x49, 0xA9, 0x66], junta(ebml([0x7B, 0xA9], junta("Cumple de Ana")), ebml([0x4D, 0x80], junta("Programa X")), ebml([0x57, 0x41], junta("Programa X")))),
    ebml([0x16, 0x54, 0xAE, 0x6B], ebml([0xAE], junta([0xD7, 0x81, 1], ebml([0x53, 0x6E], junta("Camara de Ana"))))), ebml([0x1F, 0x43, 0xB6, 0x75], junta(SONIDO)))));

test("video y audio: dice lo que traen, la copia no trae nada y el contenido queda igual", async () => {
    const casos: [string, Buffer, Record<string, string>][] = [["mp4", mp4(), { Modelo: "Celular9", "Programa de la pista": "Camara de Ana" }], ["mp3", mp3(), { Autor: "Ana Ejemplo", "Título": "Nota de voz" }], ["wav", wav(), { Autor: "Ana Ejemplo" }], ["mkv", mkv(), { "Título": "Cumple de Ana", Programa: "Programa X", "Nombre de la pista": "Camara de Ana" }]];
    for (const [que, b, esperado] of casos) {
        expect(await queMedio(blob(b)), que).toBe(que); const m = que as "mp4", l = await leerMedio(blob(b), m); expect(dice(l), que).toMatchObject(esperado);
        const limpia = await bytes(await limpiarMedio(blob(b), m)), otra = await leerMedio(blob(limpia), m); expect(otra.datos, que).toEqual([]); expect(otra.lugar, que).toBeNull();
        expect(limpia.toString("latin1"), que).not.toMatch(/Ana|Celular9|-33\.4489|Programa X/); expect(limpia.includes(SONIDO), que).toBe(true);
    }
    const l = await leerMedio(blob(mp4()), "mp4"); expect(l.lugar).toEqual({ lat: -33.4489, lon: -70.6693 }); expect(dice(l).Grabado).toBe("2024-05-06 12:53:20 UTC");
    // Las tablas de un MP4 y de un MKV apuntan a posiciones fijas: la copia mide lo mismo.
    for (const [q, b] of [["mp4", mp4()], ["mkv", mkv()]] as const) expect((await limpiarMedio(blob(b), q)).size, q).toBe(b.length);
});

test("distingue el sonido solo del video, y ofrece la copia limpia de los tipos que pasaron su examen", async () => {
    const pista = (t: string) => caja("trak", caja("mdia", caja("hdlr", Buffer.alloc(8), t, Buffer.alloc(13)))), arma = (...t: string[]) => new Blob([new Uint8Array(junta(caja("ftyp", "M4A ", de32(0)), caja("mdat", SONIDO), caja("moov", ...t.map(pista), caja("udta", caja("meta", de32(0), caja("hdlr", Buffer.alloc(8), "mdir", Buffer.alloc(13)))))))]);
    expect(await soloSonido(arma("soun"), "mp4")).toBe(true);
    for (const t of [["soun", "vide"], ["vide"], ["soun", "text"], ["soun", "sbtl"], []]) expect(await soloSonido(arma(...t), "mp4"), t.join("+")).toBe(false);
    const hoja = (marca: string, cuerpo: string) => junta("OggS", [0, marca === "abre" ? 2 : 0], Buffer.alloc(20), [1, cuerpo.length], cuerpo), ogg = (...c: string[]) => new Blob([new Uint8Array(junta(...c.map((x) => hoja("abre", x)), hoja("sigue", "OpusTags")))]);
    expect(await soloSonido(ogg("OpusHead\x01"), "ogg")).toBe(true); expect(await soloSonido(ogg("OpusHead\x01", "\x80theora\x03\x02"), "ogg")).toBe(false); expect(await soloSonido(ogg("fishead\0\x03"), "ogg")).toBe(false);
    // El video pasó su examen en MP4, MOV, MKV y WebM. Un OGG con imagen nunca se probó: se muestra y nada más.
    const da = async (b: Blob, n: string) => (await leerArchivo(new File([b], n))).copia;
    expect(await da(arma("vide", "soun"), "a.mp4")).toBe(true); expect(await da(blob(mkv()), "a.mkv")).toBe(true); expect(await da(ogg("OpusHead\x01", "\x80theora\x03\x02"), "a.ogv")).toBe(false);
    for (const q of ["mp3", "wav", "aiff", "flac"] as const) expect(await soloSonido(new Blob(["x"]), q)).toBe(true);
    for (const q of ["mkv", "avi"] as const) expect(await soloSonido(new Blob(["x"]), q)).toBe(false);
});

test("un archivo cortado o alterado nunca deja colgada la lectura", async () => {
    let r = 7; const azar = (n: number) => (r = (r * 48271) % 2147483647) % n, t = Date.now();
    for (const [que, b] of [["mp4", mp4()], ["mp3", mp3()], ["wav", wav()], ["mkv", mkv()]] as const) for (let i = 0; i < 400; i++) {
        const c = Buffer.from(b); for (let k = 0; k < 1 + (i % 4); k++) c[azar(c.length)] = [0, 255, 127, azar(256)][azar(4)]!; const roto = i % 5 ? c : c.subarray(0, azar(c.length));
        try { await limpiarMedio(blob(roto), que); } catch (e) { expect(String(e), que).toMatch(/NoSePuede|RangeError/); }
    }
    expect(Date.now() - t).toBeLessThan(20_000);
});

const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", W = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${R}"`;
const relaciones = (...l: [string, string, string, boolean?][]) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([id, t, a, e]) => `<Relationship Id="${id}" Type="${R}/${t}" Target="${a}"${e ? ' TargetMode="External"' : ""}/>`).join("")}</Relationships>`;
async function word() {
    const z = new JSZip(); z.file("[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/people.xml" ContentType="x"/><Override PartName="/docProps/custom.xml" ContentType="x"/></Types>');
    z.file("_rels/.rels", relaciones(["r1", "officeDocument", "word/document.xml"], ["r2", "custom-properties", "docProps/custom.xml"]));
    z.file("docProps/core.xml", "<cp:coreProperties><dc:creator>Ana Ejemplo</dc:creator><cp:lastModifiedBy>Luis &amp; Cía</cp:lastModifiedBy></cp:coreProperties>"); z.file("docProps/app.xml", "<Properties><Company>Empresa Ejemplo</Company><TotalTime>95</TotalTime></Properties>"); z.file("docProps/custom.xml", '<Properties><property name="Cliente"><vt:lpwstr>Cliente anterior</vt:lpwstr></property></Properties>');
    z.file("word/document.xml", `<w:document ${W}><w:body><w:p w:rsidR="00AB"><w:ins w:author="Ana Ejemplo" w:date="2026-01-01T00:00:00Z"><w:r><w:t>Presupuesto año 2026</w:t></w:r></w:ins><w:del w:author="Ana Ejemplo"><w:r><w:delText>antes decía otra cosa</w:delText></w:r></w:del></w:p></w:body></w:document>`);
    z.file("word/_rels/document.xml.rels", relaciones(["r1", "image", "media/a.jpg"], ["r2", "hyperlink", "file:///C:/Users/ana/Clientes/lista.xlsx", true], ["r3", "hyperlink", "https://example.com/a", true])); z.file("word/people.xml", '<w15:people><w15:person w15:author="Ana Ejemplo"/></w15:people>'); z.file("word/media/a.jpg", foto());
    return z.generateAsync({ type: "uint8array" });
}
test("Word: autores, empresa, carpetas y la foto de adentro se van; el texto queda y lo delicado se avisa", async () => {
    const { lectura: l, limpia } = await trabajarOficina(await word(), "", true), b = new Uint8Array(await limpia!.arrayBuffer()), z = await JSZip.loadAsync(b), todo = (await Promise.all(Object.values(z.files).map((f) => f.async("string")))).join("\n");
    expect(dice(l)).toMatchObject({ Autor: "Ana Ejemplo", "Última persona que lo editó": "Luis & Cía", Empresa: "Empresa Ejemplo", Cliente: "Cliente anterior", "Carpeta o archivo de tu equipo": "file:///C:/Users/ana/Clientes/lista.xlsx" }); expect(l.lugar!.lat).toBeCloseTo(-33.437817, 4);
    expect(l.avisos).toEqual(["Tiene 2 cambios sin aceptar: lo borrado todavía se puede leer. Acéptalos en Word antes de mandarlo."]);
    expect(todo).not.toMatch(/Ana Ejemplo|Luis|Empresa Ejemplo|Cliente|Users|rsidR|Francisca/); expect(todo).toContain("Presupuesto año 2026"); expect(todo).toContain('Target="lista.xlsx"'); expect(todo).toContain("https://example.com/a");
    expect(z.file("word/people.xml")).toBeNull(); expect(todo).not.toContain("people.xml");
    const otra = await trabajarOficina(b, "", false); expect(otra.lectura.datos).toEqual([]); expect(otra.lectura.lugar).toBeNull();
});
test("Excel: avisa las hojas ocultas y borra la carpeta donde se guardó", async () => {
    const z = new JSZip(); z.file("[Content_Types].xml", "<Types/>"); z.file("xl/workbook.xml", '<workbook><mc:AlternateContent xmlns:mc="m"><mc:Choice Requires="x15"><x15ac:absPath url="C:\\Users\\ana\\Sueldos\\"/></mc:Choice></mc:AlternateContent><sheets><sheet name="Resumen" sheetId="1"/><sheet name="Sueldos" sheetId="2" state="hidden"/></sheets></workbook>'); z.file("xl/worksheets/sheet1.xml", "<worksheet><sheetData><row><c><v>5</v></c></row></sheetData></worksheet>");
    const r = await trabajarOficina(await z.generateAsync({ type: "uint8array" }), "", true), x = await (await JSZip.loadAsync(await r.limpia!.arrayBuffer())).file("xl/workbook.xml")!.async("string");
    expect(dice(r.lectura)["Carpeta donde se guardó"]).toBe("C:\\Users\\ana\\Sueldos\\"); expect(r.lectura.avisos).toEqual(["Tiene 1 hoja oculta: Sueldos. Se muestran con dos clics."]); expect(x).not.toContain("ana"); expect(x).toContain('name="Sueldos"');
});
test("un Word antiguo o con contraseña se dice, no se limpia a medias", async () => {
    const ole = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]; await expect(trabajarOficina(new Uint8Array(junta(ole, Buffer.alloc(600))), "", true)).rejects.toMatchObject({ falla: "viejo" });
    await expect(trabajarOficina(new Uint8Array(junta(ole, Buffer.alloc(600), Buffer.from("EncryptedPackage", "utf16le"))), "", true)).rejects.toMatchObject({ falla: "clave" });
});

type Pagina = ReturnType<PDFDocument["addPage"]>; type Letra = Awaited<ReturnType<PDFDocument["embedFont"]>>;
async function pdf(dibuja: (d: PDFDocument, p: Pagina, l: Letra) => unknown) { const d = await PDFDocument.create({ updateMetadata: false }), p = d.addPage([400, 300]), l = await d.embedFont(StandardFonts.Helvetica); p.drawText("Texto a la vista", { x: 30, y: 250, size: 14, font: l }); await dibuja(d, p, l); return d.save({ useObjectStreams: false }); }
test("PDF: autor, ficha, notas, foto con lugar y versión anterior no pasan a la copia", async () => {
    const primero = await pdf(async (d, p, l) => {
        d.setAuthor("Ana Ejemplo"); d.setProducer("Programa X"); p.drawImage(await d.embedJpg(foto()).catch(() => d.embedPng(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"))), { x: 200, y: 50, width: 60, height: 45 }); p.drawText("Oferta", { x: 30, y: 100, size: 12, font: l });
        d.catalog.set(PDFName.of("Metadata"), d.context.register(d.context.stream('<rdf:RDF><rdf:Description xmp:CreatorTool="Editor Y"/></rdf:RDF>', { Type: "Metadata", Subtype: "XML" })));
        for (const a of [{ Type: "Annot", Subtype: "Text", Rect: [10, 10, 30, 30], Contents: PDFString.of("ojo"), T: PDFString.of("Luis") }, { Type: "Annot", Subtype: "Link", Rect: [40, 10, 90, 30], A: { S: "URI", URI: PDFString.of("file:///C:/Users/ana/x.xlsx") } }]) p.node.addAnnot(d.context.register(d.context.obj(a)));
    });
    // Una edición guardada al final, como hacen los lectores de PDF: lo anterior sigue dentro.
    const n = primero.length, doble = junta(primero, `\n9000 0 obj\n(resto de otra version)\nendobj\nxref\n0 0\ntrailer\n<</Root ${/\/Root (\d+ \d+ R)/.exec(Buffer.from(primero).toString("latin1"))![1]}>>\nstartxref\n${n}\n%%EOF\n`);
    const { lectura: l, limpia } = await trabajarPdf(new Uint8Array(doble), true), b = new Uint8Array(await limpia!.arrayBuffer()), otra = (await trabajarPdf(b, false)).lectura;
    expect(dice(l)).toMatchObject({ "Versiones anteriores": "1, dentro del archivo", Programa: "Editor Y", "Nombre en las notas": "Luis", "Carpeta o archivo de tu equipo": "file:///C:/Users/ana/x.xlsx" }); expect(l.avisos).toEqual(["Tiene una nota: quien lo abra puede leerlas."]);
    expect(otra.datos).toEqual([]); expect(otra.lugar).toBeNull(); const crudo = await PDFDocument.load(b, { updateMetadata: false }); expect(crudo.getAuthor()).toBeUndefined(); expect(crudo.context.enumerateIndirectObjects().some(([, o]) => String(o).includes("resto de otra"))).toBe(false);
});
test("un rectángulo que no tapa se encuentra, también como nota o girado; un fondo, un destacado o un botón no", async () => {
    const J = await import(createRequire(import.meta.url).resolve("pdfjs-dist/legacy/build/pdf.mjs")) as typeof import("pdfjs-dist");
    const busca = async (b: Uint8Array) => { const p = await (await J.getDocument({ data: b, verbosity: 0 }).promise).getPage(1); return tachadosQueNoTapan(await p.getOperatorList(), J.OPS, { x0: 0, y0: 0, x1: 400, y1: 300 }).map((e) => e.texto); }, negro = rgb(0, 0, 0);
    expect(await busca(await pdf((_, p, font) => { p.drawText("RUT 11.111.111-1 de Ana", { x: 30, y: 200, size: 12, font }); p.drawRectangle({ x: 54, y: 196, width: 80, height: 16, color: negro }); }))).toEqual(["11.111.111-1"]);
    expect(await busca(await pdf((_, p, font) => { p.drawText("Clave ZETA9981 secreta", { x: 30, y: 200, size: 12, font }); p.drawRectangle({ x: 64, y: 196, width: 60, height: 16, color: rgb(1, 1, 1) }); }))).toEqual(["ZETA9981"]);
    expect((await busca(await pdf((_, p, font) => { p.drawText("Monto 987654 pagado", { x: 30, y: 200, size: 12, font, rotate: degrees(30) }); p.drawRectangle({ x: 60, y: 205, width: 60, height: 40, color: negro }); })))[0]).toContain("987654");
    expect((await busca(await pdf((d, p, font) => { p.drawText("Correo ana@ejemplo.cl aqui", { x: 30, y: 200, size: 12, font }); const n = d.context.register(d.context.stream("0 0 0 rg 0 0 100 16 re f", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 100, 16] })); p.node.addAnnot(d.context.register(d.context.obj({ Type: "Annot", Subtype: "Square", Rect: [70, 196, 170, 212], IC: [0, 0, 0], AP: { N: n }, F: 4 }))); })))[0]).toContain("ana@ejemplo.cl");
    expect(await busca(await pdf((_, p, font) => { p.drawRectangle({ x: 20, y: 190, width: 300, height: 30, color: negro }); p.drawText("Sobre un fondo", { x: 30, y: 200, size: 12, font, color: rgb(1, 1, 1) }); }))).toEqual([]);
    expect(await busca(await pdf((_, p, font) => { p.drawText("Destacado", { x: 30, y: 200, size: 12, font }); p.drawRectangle({ x: 20, y: 190, width: 300, height: 30, color: rgb(1, 1, 0), opacity: .4 }); }))).toEqual([]);
    expect(await busca(await pdf((_, p, font) => { const t = { x: 30, y: 200, size: 12, font }; p.drawText("Boton", t); p.drawRectangle({ x: 20, y: 190, width: 100, height: 30, color: negro }); p.drawText("Boton", { ...t, color: rgb(1, 1, 1) }); }))).toEqual([]);
    // Un plumón grueso tapa; uno delgado subraya. Y lo recortado en triángulo no llena su rectángulo.
    const crudo = (...o: string[]) => (_: PDFDocument, p: PDFPage, font: PDFFont) => { p.drawText("Fono 987654321 fijo", { x: 30, y: 200, size: 12, font }); for (const x of o) p.pushOperators(PDFOperator.of(x as never)); };
    expect((await busca(await pdf(crudo("q 14 w 58 204 m 124 204 l S Q")))).join(" ")).toContain("987654321"); expect(await busca(await pdf(crudo("q 1 w 58 198 m 124 198 l S Q")))).toEqual([]);
    expect(await busca(await pdf(crudo("q 20 120 m 20 260 l 60 120 l h W n 0 0 0 rg 20 120 200 140 re f Q")))).toEqual([]); expect((await busca(await pdf(crudo("q 20 190 200 40 re W n 0 0 0 rg 20 120 200 140 re f Q")))).join(" ")).toContain("987654321");
});

const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", rels = (...l: [string, string, string, boolean?][]) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([id, tipo, a, fuera]) => `<Relationship Id="${id}" Type="${tipo.includes("/") ? tipo : `${REL}/${tipo}`}" Target="${a}"${fuera ? ' TargetMode="External"' : ""}/>`).join("")}</Relationships>`;
const paquete = async (partes: Record<string, string | Uint8Array>) => { const z = new JSZip(); for (const [r, t] of Object.entries(partes)) z.file(r, t); return new Uint8Array(await z.generateAsync({ type: "uint8array" })); };
const abre = async (b: Blob) => { const z = await JSZip.loadAsync(await b.arrayBuffer()); return { hay: Object.keys(z.files), lee: async (r: string) => (z.file(r) ? z.file(r)!.async("string") : "") }; };

test("Word: se va lo que nadie nombra y lo que guardan otros programas, y una parte en uso no se toca aunque cambien las mayúsculas", async () => {
    const { lectura, limpia } = await trabajarOficina(await paquete({
        "_rels/.rels": rels(["rId1", "officeDocument", "word/document.xml"], ["rId2", "http://schemas.microsoft.com/office/2020/02/relationships/classificationlabels", "docMetadata/LabelInfo.xml"]), "word/_rels/document.xml.rels": rels(["rId1", "image", "Media/Foto.png"], ["rId2", "customXml", "../customXml/item1.xml"], ["rId3", "http://www.wps.cn/officeDocument/2018/customStorage", "../customStorage/c.xml"]),
        "word/document.xml": '<w:document><w:body><w:sdt><w:sdtPr><w:dataBinding w:xpath="/a"/></w:sdtPr><w:sdtContent><w:p><w:r><w:t>Cliente Uno</w:t></w:r></w:p></w:sdtContent></w:sdt><w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> INCLUDEPICTURE "D:\\\\Secreta</w:instrText></w:r><w:r><w:instrText>Dos\\\\logo.png" \\d </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p><w:permStart w:id="1" w:ed="EMPRESA\\ana"/></w:body></w:document>',
        "word/media/foto.png": "x", "word/.DS_Store": "vecino.docx", "__MACOSX/word/._document.xml": "cuarentena", "customXml/item1.xml": "<a><b>Compartido con Ana</b></a>", "customStorage/c.xml": "<s>cuenta-wps</s>", "docMetadata/LabelInfo.xml": '<l siteId="{ABC}"/>',
    }), "", true), z = await abre(limpia!), x = await z.lee("word/document.xml");
    expect(z.hay.sort()).toEqual(["_rels/.rels", "word/_rels/document.xml.rels", "word/document.xml", "word/media/foto.png"]); expect(x).toContain("Cliente Uno"); expect(x).toContain('INCLUDEPICTURE "logo.png"'); expect(x).not.toMatch(/Secreta|dataBinding|EMPRESA/);
    expect(await z.lee("word/_rels/document.xml.rels")).not.toMatch(/customXml|customStorage/); expect(lectura.datos.map((d) => d.nombre)).toEqual(expect.arrayContaining(["Ficha interna de la empresa", "Dato guardado por otro programa", "Etiqueta de la empresa", "Resto que el documento no usa", "Carpeta o archivo de tu equipo", "Cuenta con permiso para editar"]));
    // Sin relaciones que lleven al documento no se puede saber qué sobra: no se bota nada.
    const suelto = await trabajarOficina(await paquete({ "word/document.xml": "<w:document/>", "word/media/a.bin": "x" }), "", true); expect((await abre(suelto.limpia!)).hay).toContain("word/media/a.bin");
});
test("Excel: el texto de una celda borrada, quien hizo un escenario y la base de datos se van; si una celda no se entiende, los textos no se tocan", async () => {
    const libro = (celdas: string) => paquete({
        "_rels/.rels": rels(["rId1", "officeDocument", "xl/workbook.xml"]), "xl/_rels/workbook.xml.rels": rels(["rId1", "worksheet", "worksheets/sheet1.xml"], ["rId2", "sharedStrings", "sharedStrings.xml"], ["rId3", "connections", "connections.xml"]),
        "xl/workbook.xml": '<workbook><sheets><sheet name="A" r:id="rId1"/></sheets><definedNames><definedName name="Origen" comment="lo puso Ana">\'C:\\Users\\ana\\[p.xlsx]H\'!$A$1</definedName></definedNames></workbook>', "xl/connections.xml": '<connections><connection id="1" name="v"><dbPr connection="Data Source=servidor1;User ID=ana" command="select 1"/></connection></connections>',
        "xl/sharedStrings.xml": "<sst><si><t>Se ve</t></si><si><t>Celda borrada</t></si><si><r><t>Con</t></r><r><t> formato</t></r></si></sst>", "xl/worksheets/sheet1.xml": `<worksheet><sheetData><row>${celdas}</row></sheetData><scenarios><scenario name="Alto" user="Ana" comment="Creado por Ana"/></scenarios></worksheet>`,
    });
    const { lectura, limpia } = await trabajarOficina(await libro('<c r="A1" t="s"><v>0</v></c><c r="B1" s="2" t="s"><f>A1</f><v>2</v></c>'), "", true), z = await abre(limpia!);
    expect(await z.lee("xl/sharedStrings.xml")).toBe("<sst><si><t>Se ve</t></si><si><t/></si><si><r><t>Con</t></r><r><t> formato</t></r></si></sst>"); expect(await z.lee("xl/workbook.xml")).toContain("'[p.xlsx]H'!$A$1"); expect(await z.lee("xl/workbook.xml")).not.toContain("lo puso Ana"); expect(await z.lee("xl/connections.xml")).toContain('connection=""'); expect(await z.lee("xl/connections.xml")).not.toContain("servidor1"); expect(await z.lee("xl/worksheets/sheet1.xml")).toContain('<scenario name="Alto"/>'); expect(lectura.avisos.join(" ")).toMatch(/1 escenario guardado: Alto/);
    const raro = await trabajarOficina(await libro('<c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><raro/><v>2</v></c>'), "", true); expect(await (await abre(raro.limpia!)).lee("xl/sharedStrings.xml")).toContain("Celda borrada");
});
test("quien comenta queda como «Autor» y, al releer, eso no cuenta como un dato", async () => {
    const g = "{3F92B6E6-5A9A-4F3E-A2E9-18B3B9C37D10}", b = await paquete({ "_rels/.rels": rels(["rId1", "officeDocument", "ppt/presentation.xml"]), "ppt/_rels/presentation.xml.rels": rels(["rId1", "http://schemas.microsoft.com/office/2018/10/relationships/authors", "authors.xml"], ["rId2", "http://schemas.microsoft.com/office/2018/10/relationships/comments", "comments/c1.xml"]), "ppt/presentation.xml": "<p:presentation/>", "ppt/authors.xml": `<p188:authorLst><p188:author id="${g}" name="Ana" initials="A" userId="S::ana@ejemplo.cl" providerId="AD"/></p188:authorLst>`, "ppt/comments/c1.xml": `<p188:cmLst><p188:cm id="{1}" authorId="${g}" created="2023-01-01T00:00:00.000"><a:t>Revisar</a:t></p188:cm></p188:cmLst>` });
    const uno = await trabajarOficina(b, "", true), z = await abre(uno.limpia!); expect(uno.lectura.datos.map((d) => d.valor)).toEqual(expect.arrayContaining(["Ana", "S::ana@ejemplo.cl"])); expect(await z.lee("ppt/authors.xml") + await z.lee("ppt/comments/c1.xml")).not.toMatch(/Ana|ejemplo\.cl|3F92B6E6/); expect(await z.lee("ppt/comments/c1.xml")).toContain('authorId="{00000000-0000-4000-8000-000000000001}"'); expect(await z.lee("ppt/comments/c1.xml")).toContain("Revisar");
    expect((await trabajarOficina(new Uint8Array(await uno.limpia!.arrayBuffer()), "", false)).lectura.datos).toEqual([]);
});
test("Word, Excel y PowerPoint: etiquetas internas fuera, y se avisa lo oculto que nombra el Inspector de documentos", async () => {
    const w = await trabajarOficina(await paquete({ "_rels/.rels": rels(["rId1", "officeDocument", "word/document.xml"]), "word/document.xml": '<w:document><w:body><w:p><w:smartTag w:uri="u" w:element="PersonName"><w:smartTagPr><w:attr w:name="ProductID" w:val="ficha 77"/></w:smartTagPr><w:r><w:rPr><w:vanish w:val="1"/><w:rPrChange w:id="1" w:author="Ana"/></w:rPr><w:t>Hola</w:t></w:r></w:smartTag></w:p><w:sdt><w:sdtPr><w:alias w:val="Cliente"/><w:tag w:val="rut_cliente"/></w:sdtPr></w:sdt></w:body></w:document>' }), "", true), x = await (await abre(w.limpia!)).lee("word/document.xml");
    expect(x).toBe('<w:document><w:body><w:p><w:r><w:rPr><w:vanish w:val="1"/><w:rPrChange w:id="1" w:author="Autor"/></w:rPr><w:t>Hola</w:t></w:r></w:p><w:sdt><w:sdtPr><w:alias w:val="Cliente"/></w:sdtPr></w:sdt></w:body></w:document>'); expect(w.lectura.datos.map((d) => d.valor)).toEqual(expect.arrayContaining(["ficha 77", "rut_cliente", "Ana"])); expect(w.lectura.avisos).toEqual(["Tiene 1 cambio de formato sin aceptar.", "Tiene texto oculto: no se ve, pero está."]);
    const e = await trabajarOficina(await paquete({ "_rels/.rels": rels(["rId1", "officeDocument", "xl/workbook.xml"]), "xl/_rels/workbook.xml.rels": rels(["rId1", "worksheet", "worksheets/sheet1.xml"], ["rId2", "http://schemas.microsoft.com/office/2011/relationships/powerPivotData", "model/item.data"]), "xl/workbook.xml": '<workbook><sheets><sheet name="A" r:id="rId1"/></sheets></workbook>', "xl/model/item.data": "x", "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="3" hidden="1"><c r="A3"><v>1</v></c></row></sheetData></worksheet>' }), "", false);
    expect(e.lectura.avisos.join(" ")).toMatch(/filas o columnas ocultas/); expect(e.lectura.avisos.join(" ")).toMatch(/modelo de datos/);
    const forma = (id: number, x0: number, mas = "") => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Forma ${id}"${mas}/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x0}" y="10"/><a:ext cx="100" cy="100"/></a:xfrm></p:spPr></p:sp>`;
    const d = await trabajarOficina(await paquete({ "_rels/.rels": rels(["rId1", "officeDocument", "ppt/presentation.xml"]), "ppt/_rels/presentation.xml.rels": rels(["rId1", "slide", "slides/slide1.xml"]), "ppt/presentation.xml": '<p:presentation><p:sldSz cx="1000" cy="500"/></p:presentation>', "ppt/slides/slide1.xml": `<p:sld><p:cSld><p:spTree>${forma(2, 10)}${forma(3, 950)}${forma(4, 1200)}${forma(5, 20, ' hidden="1"')}</p:spTree></p:cSld></p:sld>` }), "", false);
    expect(d.lectura.avisos).toEqual(["Tiene 1 objeto oculto en las diapositivas: se muestran desde el panel de selección.", "Tiene 1 objeto fuera del borde de la diapositiva: no se ven al presentar, pero están."]);
});
test("PDF: miniaturas, coordenadas de un mapa, hilos de lectura y certificados fuera; el texto alternativo se avisa", async () => {
    const b = await pdf((d, p, font) => {
        p.drawText("Plano", { x: 30, y: 200, size: 12, font }); const o = (x: Record<string, unknown>) => d.context.register(d.context.obj(x as never)), k = d.catalog, S = (t: string) => PDFString.of(t);
        p.node.set(PDFName.of("Thumb"), d.context.register(d.context.stream("x", { Subtype: "Image", Width: 1, Height: 1 }))); p.node.set(PDFName.of("VP"), d.context.obj([{ Type: "Viewport", Measure: { Type: "Measure", Subtype: "GEO", GPTS: [-33.4, -70.6] } }] as never));
        k.set(PDFName.of("Threads"), d.context.obj([o({ Type: "Thread", F: o({ Type: "Bead" }), I: { Author: S("Ana Hilo") } })] as never)); k.set(PDFName.of("DSS"), d.context.obj({ Certs: [] } as never)); k.set(PDFName.of("StructTreeRoot"), o({ Type: "StructTreeRoot", K: o({ S: "Figure", P: o({}), Alt: S("Foto del patio") }) }));
    });
    const { lectura, limpia } = await trabajarPdf(new Uint8Array(b), true), d = await PDFDocument.load(await limpia!.arrayBuffer(), { updateMetadata: false }), p = d.getPage(0).node; expect([p.has(PDFName.of("Thumb")), p.has(PDFName.of("VP")), d.catalog.has(PDFName.of("DSS"))]).toEqual([false, false, false]);
    expect(lectura.datos.map((x) => x.nombre)).toEqual(expect.arrayContaining(["Miniatura", "Coordenadas de un mapa", "Autor", "Certificados de la firma"])); expect(lectura.avisos).toEqual(["Tiene texto alternativo en una imagen u objeto: lo leen los lectores de pantalla y cualquiera que lo busque."]);
    expect((await trabajarPdf(new Uint8Array(await limpia!.arrayBuffer()), false)).lectura.datos).toEqual([]);
});

test("Word: la biblioteca de Zotero o EndNote no viaja con la cita, que queda como texto; los demás campos no se tocan", async () => {
    const campo = (orden: string, texto: string, dentro = "") => `<w:r><w:fldChar w:fldCharType="begin">${dentro}</w:fldChar></w:r><w:r><w:instrText xml:space="preserve">${orden}</w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>${texto}</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
    const p = await paquete({
        "[Content_Types].xml": "<Types/>", "_rels/.rels": rels(["r1", "officeDocument", "word/document.xml"]), "word/_rels/document.xml.rels": rels(["r1", "aFChunk", "pagina.html"]),
        "word/pagina.html": '<html><head><meta name="author" content="Ana Ejemplo"><!-- hecho en casa de Ana --></head><body>Trozo pegado</body></html>',
        "word/document.xml": `<!-- plantilla de Ana --><w:document ${W}><w:body><w:p>${campo("ADDIN ZOTERO_ITEM CSL_CITATION {usuario ana123}", "(Pérez, 2020)")}${campo("ADDIN EN.CITE", "[1]", "<w:fldData>QW5h</w:fldData>")}${campo("PAGE", "7")}<w:altChunk r:id="r1"/></w:p></w:body></w:document>`,
    });
    const { lectura: l, limpia } = await trabajarOficina(p, "", true), z = await abre(limpia!), x = await z.lee("word/document.xml"), h = await z.lee("word/pagina.html");
    expect(l.datos.filter((d) => d.nombre === "Biblioteca de citas").map((d) => d.valor.split(":")[0]).sort()).toEqual(["EndNote", "Zotero"]); expect(x).not.toMatch(/ana123|ZOTERO|EN\.CITE|QW5h|plantilla de Ana/);
    for (const t of ["(Pérez, 2020)", "[1]", ">PAGE<", ">7<"]) expect(x).toContain(t); expect(x.match(/<w:fldChar\b/g)!.length, "solo queda el campo del número de página").toBe(3); expect(h).toContain("Trozo pegado"); expect(h).not.toContain("Ana");
});

test("Excel: lo que la tabla dinámica recordaba de filas borradas se va, y cada hueco conserva su lugar", async () => {
    const p = await paquete({
        "[Content_Types].xml": "<Types/>", "_rels/.rels": rels(["r1", "officeDocument", "xl/workbook.xml"]), "xl/workbook.xml": "<workbook><sheets/></workbook>", "xl/_rels/workbook.xml.rels": rels(["r1", "pivotCacheDefinition", "pivotCache/pivotCacheDefinition1.xml"], ["r2", "xmlMaps", "xmlMaps.xml"]),
        "xl/pivotCache/pivotCacheDefinition1.xml": '<pivotCacheDefinition refreshedBy="Ana"><sharedItems count="3"><s v="Norte"/><s v="Ana despedida" u="1"/><s v="Luis despedido" u="1"/></sharedItems></pivotCacheDefinition>',
        "xl/xmlMaps.xml": '<MapInfo><Map ID="1" Name="cuenta"><DataBinding FileBinding="true"><File>C:\\Users\\ana\\cuenta.xml</File></DataBinding></Map></MapInfo>',
    });
    const { limpia } = await trabajarOficina(p, "", true), z = await abre(limpia!), c = await z.lee("xl/pivotCache/pivotCacheDefinition1.xml"), m = await z.lee("xl/xmlMaps.xml");
    expect(c).not.toMatch(/Ana|Luis/); expect(c.match(/<s\b/g)!.length).toBe(3); expect(new Set([...c.matchAll(/ v="([^"]*)"/g)].map((x) => x[1])).size, "Excel no acepta dos iguales").toBe(3); expect(c).toContain('v="Norte"');
    expect(m).not.toContain("ana"); expect(m).toContain('Name="cuenta"');
});

test("un GIF pierde el comentario y conserva sus cuadros y cuántas veces se repite", async () => {
    const { sinDatosGif } = await import("../../src/lib/tools/metadatos-archivo/restos"), cabeza = junta("GIF89a", [1, 0, 1, 0, 0x80, 0, 0], [0, 0, 0, 255, 255, 255]), repite = junta([0x21, 0xff, 11], "NETSCAPE2.0", [3, 1, 0, 0, 0]), dibujo = junta([0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0], [2, 2, 0x44, 1, 0]);
    const nota = junta([0x21, 0xfe, 14], "hecho por Ana.", [0]), visto: string[] = [], sale = sinDatosGif(junta(cabeza, repite, nota, dibujo, dibujo, [0x3b]), (t) => visto.push(t));
    expect(visto).toEqual(["hecho por Ana."]); expect(Buffer.from(sale!).equals(junta(cabeza, repite, dibujo, dibujo, [0x3b]))).toBe(true); expect(sinDatosGif(junta(cabeza, dibujo, [0x3b]), () => undefined)).toBeNull();
});

test("PDF: lo que un programa agrega por su cuenta se va, y lo que pide la norma queda", async () => {
    const b = await pdf((d, p, l) => {
        p.drawText("Informe", { x: 20, y: 200, font: l, size: 12 }); const c = d.context, suya = c.register(c.obj({ Author: PDFString.of("Ana Ejemplo") }));
        const f = c.stream("", { Type: "XObject", Subtype: "Form", BBox: [0, 0, 1, 1] }); f.dict.set(PDFName.of("PTEX.FileName"), PDFString.of("/home/ana/tesis/figura.pdf")); f.dict.set(PDFName.of("PTEX.InfoDict"), suya); f.dict.set(PDFName.of("OPI"), c.obj({ F: PDFString.of("imprenta-ana") }));
        p.node.set(PDFName.of("Resources"), c.obj({ Font: { F1: l.ref }, XObject: { X1: c.register(f) } })); p.node.set(PDFName.of("NotaInterna"), PDFString.of("revisar con Ana")); d.catalog.set(PDFName.of("Lang"), PDFString.of("es-CL"));
    });
    const { lectura: l, limpia } = await trabajarPdf(b, true), d = await PDFDocument.load(new Uint8Array(await limpia!.arrayBuffer()), { updateMetadata: false }), t = d.context.enumerateIndirectObjects().map(([, o]) => String(o)).join("\n");
    expect(l.datos.filter((x) => x.nombre === "Dato guardado por otro programa").map((x) => x.valor).sort()).toEqual(["/home/ana/tesis/figura.pdf", "Ana Ejemplo", "imprenta-ana", "revisar con Ana"]);
    expect(t).not.toMatch(/PTEX|OPI|[Aa]na|NotaInterna/); expect(t).toContain("/Lang (es-CL)"); expect(t).toContain("/BBox");
});

test("audio y video: capítulos, adjuntos, quién compró y el comentario de cada cuadro", async () => {
    // Capítulos y adjunto en un MP3.
    const c = (id: string, d: Buffer) => junta(id, de32(d.length), [0, 0], d), cuerpo = junta(c("CHAP", junta("c1\0", Buffer.alloc(16), c("TIT2", junta([0], "Saludo de Ana")))), c("GEOB", junta([0], "text/plain\0", "guion.txt\0", "\0", "hola")));
    const m = blob(junta("ID3", [3, 0, 0], [0, 0, cuerpo.length >> 7, cuerpo.length & 127], cuerpo, [0xFF, 0xFB, 0x90, 0x00], SONIDO));
    expect((await leerMedio(m, "mp3")).avisos).toEqual(["Tenía un archivo adjunto («guion.txt»). La copia limpia ya no lo lleva.", "Tenía capítulos o marcas con nombre: Saludo de Ana. La copia limpia ya no los lleva."]); expect((await bytes(await limpiarMedio(m, "mp3"))).toString("latin1")).not.toContain("Ana");
    // Una canción comprada: el nombre va dentro de la descripción del sonido.
    const sonido = caja("mp4a", Buffer.alloc(28), caja("esds", Buffer.alloc(8)), caja("pinf", caja("schi", caja("name", "Ana Ejemplo")))), a = junta(caja("ftyp", "M4A ", [0, 0, 0, 0]), caja("moov", caja("mvhd", Buffer.alloc(100)), caja("trak", caja("tkhd", Buffer.alloc(84)), caja("mdia", caja("hdlr", Buffer.alloc(8), "soun", Buffer.alloc(13)), caja("minf", caja("stbl", caja("stsd", Buffer.alloc(4), de32(1), sonido)))))), caja("mdat", SONIDO));
    expect(dice(await leerMedio(blob(a), "mp4"))["Quién compró el archivo"]).toBe("Ana Ejemplo"); const la = await bytes(await limpiarMedio(blob(a), "mp4")); expect(la.length).toBe(a.length); expect(la.toString("latin1")).not.toContain("Ana"); expect(la.toString("latin1")).toContain("esds");
    // En un AVI de fotos seguidas, cada cuadro trae su comentario: se tapa sin mover nada.
    const nota = "patente AB1234", foto1 = junta([0xFF, 0xD8, 0xFF, 0xFE, 0, nota.length + 2], nota, [0xFF, 0xDA, 0, 2, 9, 8, 7, 0xFF, 0xD9]), movi = junta("movi", trozo("00dc", foto1), trozo("00dc", foto1)), cu = junta("AVI ", trozo("LIST", junta("hdrl", trozo("avih", Buffer.alloc(56)))), trozo("LIST", movi)), avi = junta("RIFF", le32(cu.length), cu);
    expect(dice(await leerMedio(blob(avi), "avi"))["Datos dentro de cada cuadro"]).toBe(nota); const lv = await bytes(await limpiarMedio(blob(avi), "avi")); expect(lv.length).toBe(avi.length); expect(lv.toString("latin1")).not.toContain("AB1234"); expect(lv.includes(Buffer.from([0xFF, 0xDA, 0, 2, 9, 8, 7, 0xFF, 0xD9]))).toBe(true); expect((await leerMedio(blob(lv), "avi")).datos).toEqual([]);
});

test("lo recortado sigue dentro y se dice; la foto original de un retoque se va", async () => {
    const p = await paquete({
        "[Content_Types].xml": "<Types/>", "_rels/.rels": rels(["r1", "officeDocument", "ppt/presentation.xml"]), "ppt/presentation.xml": "<p:presentation/>", "ppt/_rels/presentation.xml.rels": rels(["r1", "slide", "slides/slide1.xml"]),
        "ppt/slides/_rels/slide1.xml.rels": rels(["r1", "image", "../media/a.png"], ["r2", "http://schemas.microsoft.com/office/2007/relationships/hdphoto", "../media/a.wdp"]), "ppt/media/a.png": "x", "ppt/media/a.wdp": "la foto entera, con Ana al lado",
        "ppt/slides/slide1.xml": '<p:sld><p:pic><p:nvPr><p:extLst><p:ext uri="{1}"><p14:media><p14:trim end="4000"/></p14:media></p:ext><p:ext uri="{BB96}"><p14:creationId val="77"/></p:ext></p:extLst></p:nvPr><p:blipFill><a:blip r:embed="r1"><a:extLst><a:ext uri="{BEBA}"><a14:imgProps><a14:imgLayer r:embed="r2"><a14:imgEffect/></a14:imgLayer></a14:imgProps></a:ext></a:extLst></a:blip><a:srcRect l="25000"/></p:blipFill></p:pic></p:sld>',
    });
    const { lectura: l, limpia } = await trabajarOficina(p, "", true), z = await abre(limpia!), x = await z.lee("ppt/slides/slide1.xml");
    expect(l.avisos).toEqual(expect.arrayContaining(["Tiene una imagen recortada: lo recortado sigue dentro y quien lo abra puede verlo.", "Tiene un video o un audio recortado: lo que se cortó sigue dentro."])); expect(z.hay).not.toContain("ppt/media/a.wdp"); expect(z.hay).toContain("ppt/media/a.png"); expect(x).not.toMatch(/imgProps|creationId/); expect(x).toContain('<a:blip r:embed="r1">'); expect(x).toContain("p14:trim");
    // Sin recorte no hay aviso: Office escribe la etiqueta vacía casi siempre.
    const sin = await trabajarOficina(await paquete({ "word/document.xml": '<w:document><a:srcRect/><a:srcRect l="0" r="0"/><a:srcRect l="-9000"/></w:document>' }), "", false); expect(sin.lectura.avisos).toEqual([]);
});

test("PDF: una nota escrita entre las órdenes de dibujo se va, y un signo % dentro de un texto queda", async () => {
    const { sinNotasDeDibujo } = await import("../../src/lib/tools/metadatos-archivo/pdf"), b = (t: string) => new Uint8Array(Buffer.from(t, "latin1")), t = (r: ReturnType<typeof sinNotasDeDibujo>) => Buffer.from(r!.limpia).toString("latin1");
    const r = sinNotasDeDibujo(b("% hecho por Ana\nBT (50 % \\) de (algo) %) Tj ET % fin\rQ")); expect(r!.notas).toEqual([" hecho por Ana", " fin"]); expect(t(r)).toBe("\nBT (50 % \\) de (algo) %) Tj ET \rQ");
    expect(sinNotasDeDibujo(b("BT (100 %) Tj ET"))).toBeNull(); expect(sinNotasDeDibujo(b("BI /W 1 ID %%%% EI Q")), "los bytes de una imagen no son una nota").toBeNull();
    const d = await PDFDocument.create({ updateMetadata: false }), p = d.addPage([200, 200]); p.node.set(PDFName.of("Contents"), d.context.register(d.context.stream("% imprenta de Ana\n0 0 10 10 re f")));
    const { lectura: l, limpia } = await trabajarPdf(await d.save(), true); expect(dice(l)["Nota de quien generó el archivo"]).toBe("imprenta de Ana"); expect((await trabajarPdf(new Uint8Array(await limpia!.arrayBuffer()), false)).lectura.datos).toEqual([]);
});

test("un MKV con datos dentro de cada cuadro queda sin ellos y mide lo mismo", async () => {
    const dato = "patente AB1234", sei = junta([6, 5, 16 + dato.length], Buffer.alloc(16, 9), dato, [0x80]), dibujo = [0x65, 1, 2, 3], cuadro1 = junta(de32(sei.length), sei, de32(dibujo.length), dibujo), bloque1 = junta([0x81, 0, 0, 0x80], cuadro1);
    const b = junta(ebml([0x1A, 0x45, 0xDF, 0xA3], junta([0x42, 0x82, 0x84], "webm")), ebml([0x18, 0x53, 0x80, 0x67], junta(
        ebml([0x16, 0x54, 0xAE, 0x6B], ebml([0xAE], junta([0xD7, 0x81, 1], ebml([0x86], junta("V_MPEG4/ISO/AVC")), ebml([0x63, 0xA2], junta([1, 100, 0, 31, 0xFF, 0xE1]))))),
        ebml([0x1F, 0x43, 0xB6, 0x75], junta(ebml([0xA3], bloque1), ebml([0xA0], ebml([0xA1], bloque1)))))));
    expect(await queMedio(blob(b))).toBe("mkv"); expect(dice(await leerMedio(blob(b), "mkv"))["Datos dentro de cada cuadro"]).toBe(dato);
    const l = await bytes(await limpiarMedio(blob(b), "mkv")); expect(l.length).toBe(b.length); expect(l.toString("latin1")).not.toContain("AB1234"); expect(l.includes(Buffer.from(dibujo))).toBe(true); expect((await leerMedio(blob(l), "mkv")).datos).toEqual([]);
});

/** Un paquete mínimo de Office con las partes que se le den. */
const oficina = (raiz: string, partes: Record<string, string>, ...r: [string, string, string][]) => { const [dir, uno] = raiz.split("/") as [string, string]; return paquete({ "[Content_Types].xml": "<Types/>", "_rels/.rels": rels(["r1", "officeDocument", raiz]), [`${dir}/_rels/${uno}.rels`]: rels(...r), ...partes }); };
const avisos = async (p: Uint8Array) => (await trabajarOficina(p, "", true)).lectura.avisos.join(" ");
test("los comentarios quedan sin quién reaccionó, sin hora y sin la firma que Google escribe en el texto", async () => {
    const w = await oficina("word/document.xml", { "word/document.xml": `<w:document ${W}><w:body><w:p><w:r><w:t>Hola</w:t></w:r></w:p></w:body></w:document>`, "word/commentsExtensible.xml": '<w16cex:commentsExtensible xmlns:w16cex="a" xmlns:cr="b"><w16cex:commentExtensible w16cex:durableId="1" w16cex:dateUtc="2025-01-02T03:04:05Z"><cr:reactions><cr:reaction reactionType="1"><cr:reactionInfo dateUtc="2025-01-23T22:17:05Z"><cr:user userId="S::ana" userProvider="AD" userName="Ana Ejemplo"/></cr:reactionInfo></cr:reaction></cr:reactions></w16cex:commentExtensible></w16cex:commentsExtensible>' }, ["r1", "commentsExtensible", "commentsExtensible.xml"]);
    const a = await trabajarOficina(w, "", true), c = await (await abre(a.limpia!)).lee("word/commentsExtensible.xml"); expect(dice(a.lectura)["Quién reaccionó a un comentario"]).toBe("Ana Ejemplo"); expect(c).not.toMatch(/2025|ana/i); expect(c).toContain('durableId="1"');
    const x = await oficina("xl/workbook.xml", { "xl/workbook.xml": "<workbook><sheets/></workbook>", "xl/comments1.xml": '<comments><authors><author></author></authors><commentList><comment ref="B4" authorId="0"><text><t xml:space="preserve">======\nID#AAAAzQ4mT1Y\nAna Ejemplo    (2023-02-01 15:20:47)\n¿Va (con IVA)?\n------\nID#AAAAzQ4mT2Z\nLuis-Pablo    (2023-02-02 10:00:00)\nSí</t></text></comment></commentList></comments>' }, ["r1", "comments", "comments1.xml"]);
    const t = await (await abre((await trabajarOficina(x, "", true)).limpia!)).lee("xl/comments1.xml"); expect(t).not.toMatch(/ID#|Ana|Luis|2023/); expect(t).toContain("¿Va (con IVA)?"); expect(t).toContain("Sí</t>");
});
test("una tabla dinámica olvida lo que ninguna fila usa, aunque Excel no lo marque; si las filas no se entienden, no se toca", async () => {
    const con = async (filas: string) => { const p = await oficina("xl/workbook.xml", { "xl/workbook.xml": "<workbook><sheets/></workbook>", "xl/pivotCache/pivotCacheDefinition1.xml": '<pivotCacheDefinition><cacheFields count="2"><cacheField name="Turno"><sharedItems count="3"><s v="Día"/><s v="Ana despedida"/><s v="Noche"/></sharedItems></cacheField><cacheField name="Horas"><sharedItems minValue="7"/></cacheField></cacheFields></pivotCacheDefinition>', "xl/pivotCache/pivotCacheRecords1.xml": `<pivotCacheRecords>${filas}</pivotCacheRecords>` }, ["r1", "pivotCacheDefinition", "pivotCache/pivotCacheDefinition1.xml"], ["r2", "pivotCacheRecords", "pivotCache/pivotCacheRecords1.xml"]); return (await abre((await trabajarOficina(p, "", true)).limpia!)).lee("xl/pivotCache/pivotCacheDefinition1.xml"); };
    const bien = await con('<r><x v="0"/><n v="8"/></r><r><x v="2"/><n v="7"/></r>'); expect(bien).not.toContain("Ana"); expect([...bien.matchAll(/<s v="([^"]*)"/g)].map((m) => m[1])).toEqual(["Día", expect.stringContaining("borrado"), "Noche"]);
    expect(await con('<r><x v="0"/></r>'), "falta una columna").toContain("Ana despedida"); expect(await con("")).toContain("Ana despedida");
});
test("se avisa lo que no se ve: cuadro oculto, celda en blanco por su formato, capa apagada, escenario, conexión y letra blanca", async () => {
    const libro = (f: string, celda: string) => oficina("xl/workbook.xml", { "xl/workbook.xml": '<workbook><sheets><sheet name="Hoja 1" r:id="r1"/></sheets></workbook>', "xl/styles.xml": `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="${f}"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>`, "xl/worksheets/sheet1.xml": `<worksheet><sheetData><row r="1">${celda}</row></sheetData></worksheet>`, "xl/drawings/drawing1.xml": '<xdr:wsDr><xdr:sp><xdr:cNvPr id="2" name="x" hidden="1"/></xdr:sp></xdr:wsDr>' }, ["r1", "worksheet", "worksheets/sheet1.xml"], ["r2", "styles", "styles.xml"], ["r3", "drawing", "drawings/drawing1.xml"]);
    const uno = await avisos(await libro(";;;", '<c r="A1" s="1"><v>7</v></c>')); expect(uno).toContain("1 objeto oculto"); expect(uno).toContain("formato que las deja en blanco");
    for (const [f, c] of [["0;-0;;@", '<c r="A1" s="1"><v>7</v></c>'], [";;;", '<c r="A1" s="1"/>'], [";;;", '<c r="A1" s="0"><v>7</v></c>']] as const) expect(await avisos(await libro(f, c)), f + c).not.toContain("en blanco");
    const odf = (c: string, e = "") => paquete({ mimetype: "application/vnd.oasis.opendocument.presentation", "content.xml": `<office:document-content><office:body>${c}</office:body></office:document-content>`, "styles.xml": `<office:document-styles>${e}</office:document-styles>` });
    expect(await avisos(await odf('<draw:frame draw:layer="Apuntes"/><table:scenario table:comment="x"/>', '<draw:layer draw:name="Apuntes" draw:display="none"/><draw:layer draw:name="Vacía" draw:display="none"/>'))).toMatch(/capa oculta: Apuntes\..*escenario guardado/);
    const carta = (t: string) => oficina("word/document.xml", { "word/document.xml": `<w:document ${W}><w:body>${t}</w:body></w:document>` }), blanca = '<w:p><w:r><w:rPr><w:color w:val="FFFFFF"/></w:rPr><w:t>sueldo 900</w:t></w:r></w:p>';
    expect(await avisos(await carta(blanca))).toContain("letra blanca"); expect(await avisos(await carta(`<w:tbl><w:tcPr><w:shd w:val="clear" w:fill="1F3864"/></w:tcPr>${blanca}</w:tbl>`)), "un título blanco sobre azul se ve").not.toContain("letra blanca");
});
test("un video pierde las cajas que agrega el fabricante, sueltas o pegadas al final, y conserva el sonido", async () => {
    const sefd = caja("sefd", "SEFH", "Ana Ejemplo", "SEFT");
    for (const [como, cola] of [["en una caja", sefd], ["pegado sin caja", junta("SEFH Ana Ejemplo SEFT")]] as const) { const b = await bytes(await limpiarMedio(blob(junta(mp4(), cola)), "mp4")); expect(b.includes("Ana Ejemplo"), como).toBe(false); expect(b.includes(SONIDO), como).toBe(true); }
});

/** Un perfil de color con el nombre dado y la curva del rojo. */
const icc = (nombre: string) => {
    const desc = junta("desc", [0, 0, 0, 0], de32(nombre.length + 1), nombre, [0], Buffer.alloc(78)), curva = junta("curv", [0, 0, 0, 0], de32(1), [2, 0x33, 0, 0]), equipo = junta("text", [0, 0, 0, 0], "Serie 998877", [0, 0, 0, 0]), partes: [string, Buffer][] = [["desc", desc], ["rTRC", curva], ["mmod", equipo]];
    let en = 132 + partes.length * 12; const tabla: Buffer[] = []; for (const [q, d] of partes) { tabla.push(junta(q, de32(en), de32(d.length))); en += d.length; }
    const cabeza = Buffer.alloc(128); cabeza.writeUInt32BE(en, 0); cabeza.write("mntr", 12); cabeza.write("RGB XYZ ", 16); cabeza.writeUInt16BE(2025, 24); cabeza.write("acsp", 36); cabeza.fill(7, 84, 100); return junta(cabeza, de32(partes.length), ...tabla, ...partes.map((x) => x[1]));
};
test("el perfil de color pierde el nombre de la pantalla y conserva los colores; uno de fábrica no se toca", () => {
    const visto: string[] = [], b = new Uint8Array(icc("Notebook de Ana")), l = Buffer.from(sinNombreDePantalla(b, (t) => visto.push(t))!); expect(visto).toEqual(["Notebook de Ana"]);
    for (const q of ["Ana", "998877", "mmod"]) expect(l.toString("latin1")).not.toContain(q); expect(l.length).toBe(b.length); expect(l.readUInt32BE(128)).toBe(2); expect(l.includes(junta("curv", [0, 0, 0, 0], de32(1), [2, 0x33]))).toBe(true); expect(l.subarray(84, 100).every((x) => x === 0)).toBe(true); expect(l.readUInt16BE(24)).toBe(2000);
    expect(sinNombreDePantalla(new Uint8Array(icc("sRGB IEC61966-2.1")), () => undefined)).toBeNull(); expect(sinNombreDePantalla(new Uint8Array(l), () => undefined)).toBeNull(); expect(sinNombreDePantalla(b.subarray(0, 170), () => undefined)).toBeNull();
    const j = new Uint8Array(junta(caja("jP  ", [13, 10, 0x87, 10]), caja("ftyp", "jp2 "), caja("xml ", "<x>Ana</x>"), caja("jp2c", SONIDO))), r = Buffer.from(sinFichaJpeg2000(j, () => undefined)!).toString("latin1"); expect(r).not.toContain("Ana"); expect(r).toContain(SONIDO); expect(sinFichaJpeg2000(new Uint8Array(junta(caja("jP  ", [13, 10, 0x87, 10]), caja("jp2c", SONIDO, SONIDO))), () => undefined)).toBeNull();
});

test("un documento antiguo metido dentro de otro queda sin autor ni empresa, y mide lo mismo", () => {
    // Un disco en miniatura: cabecera, tabla de sectores, carpeta y una ficha de ocho sectores.
    const S = 512, nombre = "\x05SummaryInformation", ficha = Buffer.alloc(4096), textos: [number, string][] = [[4, "Ana Ejemplo"], [8, "Luis Ejemplo"]]; ficha.writeUInt16LE(0xfffe, 0); ficha.writeUInt32LE(1, 24); ficha.writeUInt32LE(48, 44); ficha.writeUInt32LE(textos.length, 52);
    textos.forEach(([id, t], i) => { const p = 40 + i * 40; ficha.writeUInt32LE(id, 56 + i * 8); ficha.writeUInt32LE(p, 60 + i * 8); ficha.writeUInt32LE(0x1e, 48 + p); ficha.writeUInt32LE(t.length + 1, 52 + p); ficha.write(t, 56 + p, "latin1"); });
    const cabeza = Buffer.alloc(S); junta([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).copy(cabeza); cabeza.writeUInt16LE(9, 30); cabeza.writeUInt16LE(6, 32); cabeza.writeUInt32LE(1, 44); cabeza.writeUInt32LE(1, 48); cabeza.writeUInt32LE(4096, 56); cabeza.writeUInt32LE(0xfffffffe, 60); cabeza.writeUInt32LE(0xfffffffe, 68); cabeza.fill(0xff, 76); cabeza.writeUInt32LE(0, 76);
    const fat = Buffer.alloc(S, 0xff); fat.writeUInt32LE(0xfffffffd, 0); fat.writeUInt32LE(0xfffffffe, 4); for (let i = 2; i < 10; i++) fat.writeUInt32LE(i === 9 ? 0xfffffffe : i + 1, i * 4);
    const carpeta = Buffer.alloc(S), pone = (i: number, t: string, tipo: number, en: number, largo: number) => { carpeta.write(t, i * 128, "utf16le"); carpeta.writeUInt16LE(t.length * 2 + 2, i * 128 + 64); carpeta[i * 128 + 66] = tipo; carpeta.writeUInt32LE(en, i * 128 + 116); carpeta.writeUInt32LE(largo, i * 128 + 120); }; pone(0, "Root Entry", 5, 0xfffffffe, 0); pone(1, nombre, 2, 2, 4096);
    const b = new Uint8Array(junta(cabeza, fat, carpeta, ficha)), visto: string[] = [], l = sinFichaAntigua(b, (n, v) => visto.push(`${n}: ${v}`))!; expect(visto).toEqual(["Autor: Ana Ejemplo", "Última persona que lo guardó: Luis Ejemplo"]);
    expect(l.length).toBe(b.length); expect(Buffer.from(l).toString("latin1")).not.toContain("Ejemplo"); expect(sinFichaAntigua(l, () => undefined)).toBeNull(); expect(sinFichaAntigua(new Uint8Array(junta(SONIDO)), () => undefined)).toBeNull();
    for (let i = 0; i < 300; i++) { const roto = b.slice(0, 600 + ((i * 97) % (b.length - 600))); roto[(i * 31) % roto.length]! ^= 0xff; sinFichaAntigua(roto, () => undefined); }
});

test("un MKV pierde lo escrito en la cabecera de sus subtítulos y de su sonido, y mide lo mismo", async () => {
    const pista = (n: number, codec: string, propio: Buffer, ...mas: Buffer[]) => ebml([0xAE], junta([0xD7, 0x81, n], ebml([0x86], junta(codec)), ebml([0x63, 0xA2], propio), ...mas)), nota = (marca: string, t: string) => junta(le32(marca.length), marca, le32(1), le32(t.length), t);
    const guion = "[Script Info]\r\n; Hecho por Ana\r\nOriginal Script: Ana Ejemplo\r\nPlayResX: 640\r\n\r\n[Aegisub Project Garbage]\r\nVideo File: /home/ana/boda.mp4\r\n\r\n[V4+ Styles]\r\nStyle: Default,Arial,20\r\n", v1 = junta([1], "vorbis", Buffer.alloc(23, 3)), v2 = junta([3], "vorbis", nota("Xiph", "ARTIST=Ana Ejemplo"), [1]), v3 = junta([5], "vorbis", "libro de codigos");
    const f = nota("ref", "DESCRIPTION=Microfono de Ana"), flac = junta("fLaC", [0, 0, 0, 34], Buffer.alloc(34, 5), [0x84, 0, 0, f.length], f), b = junta(ebml([0x1A, 0x45, 0xDF, 0xA3], junta([0x42, 0x82, 0x84], "webm")), ebml([0x18, 0x53, 0x80, 0x67], junta(ebml([0x16, 0x54, 0xAE, 0x6B], junta(pista(1, "S_TEXT/ASS", junta(guion)), pista(2, "A_VORBIS", junta([2, v1.length, v2.length], v1, v2, v3)), pista(3, "A_FLAC", flac, junta([0xB9, 0x81, 0])))), ebml([0x1F, 0x43, 0xB6, 0x75], junta(SONIDO)))));
    const leido = await leerMedio(blob(b), "mkv"); expect(dice(leido)).toMatchObject({ "Subtítulos, Original Script": "Ana Ejemplo", "Carpeta o archivo de tu equipo": "/home/ana/boda.mp4" }); expect(leido.avisos.join(" ")).toMatch(/subtítulos en una pista aparte.*pista de sonido apagada/);
    const l = await bytes(await limpiarMedio(blob(b), "mkv")), t = l.toString("latin1"); expect(l.length).toBe(b.length); expect(t).not.toMatch(/Ana|\/home/); for (const q of ["PlayResX: 640", "Style: Default,Arial,20", "libro de codigos", SONIDO]) expect(t).toContain(q); expect((await leerMedio(blob(l), "mkv")).datos).toEqual([]);
});

test("un MP4 dice que tiene subtítulos, una pista de sonido apagada y un comienzo recortado", async () => {
    const pista = (quien: string, formato: string, en: number, largo: number, encendida: boolean, desde: number) => caja("trak", caja("tkhd", [0, 0, 0, encendida ? 3 : 2], Buffer.alloc(8), de32(en), Buffer.alloc(68)), caja("edts", caja("elst", de32(0), de32(1), de32(2000), de32(desde), de32(65536))), caja("mdia", caja("mdhd", de32(0), Buffer.alloc(8), de32(1000), de32(2000 + desde), de32(0)), caja("hdlr", Buffer.alloc(8), quien, Buffer.alloc(13)), caja("minf", caja("stbl",
        caja("stsd", de32(0), de32(1), caja(formato, Buffer.alloc(12), [0xFF, 0xFF, 0xFF, 0xFF], Buffer.alloc(28))), caja("stsc", de32(0), de32(1), de32(1), de32(1), de32(1)), caja("stsz", de32(0), de32(0), de32(1), de32(largo)), caja("stco", de32(0), de32(1), de32(en))))));
    const letras = junta([0, 11], "Hola a Ana."), datos = caja("mdat", SONIDO, letras), cabeza = caja("ftyp", "isom", [0, 0, 2, 0], "isommp42"), en = cabeza.length + 8;
    const b = junta(cabeza, datos, caja("moov", caja("mvhd", de32(0), Buffer.alloc(8), de32(1000), de32(2000), Buffer.alloc(80)), pista("soun", "mp4a", en, SONIDO.length, false, 0), pista("vide", "mp4v", en, SONIDO.length, true, 900), pista("text", "text", en + SONIDO.length, letras.length, true, 0)));
    expect((await leerMedio(blob(b), "mp4")).avisos.join(" ")).toMatch(/recortado.*/); const a = (await leerMedio(blob(b), "mp4")).avisos.join(" "); expect(a).toContain("subtítulos en una pista aparte"); expect(a).toContain("pista de sonido apagada");
    // La posición de las letras no es un dato de nadie: se queda.
    const l = await bytes(await limpiarMedio(blob(b), "mp4")), k = l.lastIndexOf("text"); expect(l.subarray(k + 16, k + 20).equals(Buffer.alloc(4, 0xFF))).toBe(true);
});

test("OpenDocument: avisa el texto oculto solo si está en uso, lo que quedó fuera de la lámina y la planilla de adentro", async () => {
    const odf = (que: string, cuerpo: string, mas: Record<string, string> = {}) => paquete({ mimetype: `application/vnd.oasis.opendocument.${que}`, "content.xml": `<office:document-content><office:automatic-styles><style:style style:name="V" style:family="text"/><style:style style:name="T1" style:family="text"><style:text-properties text:display="none"/></style:style></office:automatic-styles><office:body>${cuerpo}</office:body></office:document-content>`, "styles.xml": '<office:document-styles><style:page-layout-properties fo:page-width="28cm" fo:page-height="15.75cm"/></office:document-styles>', "META-INF/manifest.xml": "<manifest:manifest/>", ...mas }), abierto = async (b: Uint8Array) => { const r = await trabajarOficina(b, "", true); return { avisos: r.lectura.avisos.join(" "), datos: dice(r.lectura), texto: await (await abre(r.limpia!)).lee("content.xml") }; };
    expect((await abierto(await odf("text", '<office:text><text:p text:style-name="V">Hola</text:p></office:text>'))).avisos).toBe(""); expect((await abierto(await odf("text", '<office:text><text:p><text:span text:style-name="T1">secreto</text:span></text:p></office:text>'))).avisos).toContain("texto oculto");
    const marco = (x: number) => `<draw:frame svg:x="${x}cm" svg:y="2cm" svg:width="12cm" svg:height="3cm"/>`; expect((await abierto(await odf("presentation", `<office:presentation><draw:page>${marco(1)}${marco(-15)}</draw:page></office:presentation>`))).avisos).toContain("1 objeto fuera del borde"); expect((await abierto(await odf("presentation", `<office:presentation><draw:page>${marco(-2)}</draw:page></office:presentation>`))).avisos).toBe("");
    expect((await abierto(await odf("text", "<office:text/>", { "Object 1/content.xml": "<office:spreadsheet/>" }))).avisos).toContain("otro documento incrustado"); expect((await abierto(await odf("text", "<office:text/>", { "Object 1/content.xml": "<office:chart/>" }))).avisos).toBe("");
    // Sin fecha, LibreOffice vuelve a mostrar lo que se había borrado.
    const c = await abierto(await odf("text", "<office:text><text:tracked-changes><text:changed-region><text:deletion><office:change-info><dc:creator>Ana</dc:creator><dc:date>2026-02-24T06:47:12</dc:date></office:change-info></text:deletion></text:changed-region></text:tracked-changes></office:text>")); expect(c.texto).toContain("<dc:creator>Autor</dc:creator><dc:date>2000-01-01T00:00:00</dc:date>");
    const e = await abierto(await odf("spreadsheet", '<office:spreadsheet><table:scenario table:comment="Creado por Ana, el 3 de marzo"/></office:spreadsheet>')); expect(e.datos["Comentario de un escenario"]).toContain("Ana"); expect(e.texto).not.toContain("Ana");
});

test("PDF: para quién es una capa no pasa a la copia, y se dice si trae el documento editable", async () => {
    const b = await pdf((d) => { d.catalog.set(PDFName.of("OCProperties"), d.context.obj({ OCGs: [d.context.register(d.context.obj({ Type: "OCG", Name: PDFString.of("Planos"), Usage: { User: { Type: "Ind", Name: PDFString.of("Ana Ejemplo") } } }))], D: {} })); }), { lectura, limpia } = await trabajarPdf(b, true);
    expect(dice(lectura)["Para quién es una capa"]).toBe("Ana Ejemplo"); expect((await bytes(limpia!)).toString("latin1")).not.toContain("Ana Ejemplo");
    const con = Buffer.from(b).toString("latin1").replace(/\/Root /, "/AdditionalStreams [/application#2Fvnd.oasis.opendocument.text 5 0 R] /Root "); expect((await trabajarPdf(new Uint8Array(Buffer.from(con, "latin1")), false)).lectura.avisos.join(" ")).toContain("documento editable");
});
