/**
 * Datos ocultos de un PDF: autor, programa, fechas, la ficha XMP, versiones anteriores que siguen dentro, nombres en las notas y fotos con ubicación.
 * El archivo se arma de nuevo solo con lo que se ve: lo que quedó de versiones anteriores no pasa a la copia.
 */
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, PDFStream, PDFString, type PDFObject } from "@cantoo/pdf-lib";
import { leerFoto, limpiarFoto } from "../metadatos-foto";
import { sinFichaAntigua } from "./antiguo";
import { sinFichaJpeg2000, sinNombreDePantalla } from "./perfil";
import { soloNombre } from "./restos";
import { NoSePuede, VACIA, type Dato, type Lectura } from "./tipos";

const n = PDFName.of, latin = new TextDecoder("latin1");
const texto = (o: PDFObject | undefined): string => { try { return o instanceof PDFString || o instanceof PDFHexString ? o.decodeText() : o instanceof PDFName ? o.decodeText() : ""; } catch { return ""; } };
const limpio = (t: string) => t.replace(/\p{Cc}+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 300);
const pon = (l: Lectura, nombre: string, valor: string, grupo: Dato["grupo"]) => { const v = limpio(valor); if (v && l.datos.length < 200 && !l.datos.some((d) => d.nombre === nombre && d.valor === v)) l.datos.push({ nombre, valor: v, grupo }); };
const avisa = (l: Lectura, t: string) => { if (!l.avisos.includes(t) && l.avisos.length < 40) l.avisos.push(t); };
const fecha = (t: string) => { const m = /^D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?/.exec(t); return m ? `${m[1]}-${m[2] ?? "01"}-${m[3] ?? "01"}${m[4] ? ` ${m[4]}:${m[5] ?? "00"}` : ""}` : t; };
const FICHA: Record<string, [string, Dato["grupo"]]> = { Author: ["Autor", "quien"], Creator: ["Programa", "equipo"], Producer: ["Programa que hizo el PDF", "equipo"], CreationDate: ["Creado", "cuando"], ModDate: ["Modificado", "cuando"], Title: ["Título", "archivo"], Subject: ["Asunto", "archivo"], Keywords: ["Palabras clave", "archivo"], Company: ["Empresa", "quien"] };
/** Las claves que la norma (ISO 32000-2) da a cada pieza que se ve. Lo demás lo puso un programa. */
const juego = (t: string) => new Set(t.split(" ")), SUYAS = {
    raiz: juego("Type Version Extensions Pages PageLabels Names Dests ViewerPreferences PageLayout PageMode Outlines Threads OpenAction AA URI AcroForm Metadata StructTreeRoot MarkInfo Lang OutputIntents OCProperties Perms Legal Requirements Collection NeedsRendering DSS AF DPartRoot"),
    pagina: juego("Type Parent Resources MediaBox CropBox BleedBox TrimBox ArtBox BoxColorInfo Contents Rotate Group Thumb B Dur Trans Annots AA Metadata StructParents Tabs TemplateInstantiated PresSteps UserUnit VP AF OutputIntents DPart Hid"),
    imagen: juego("Type Subtype Width Height ColorSpace BitsPerComponent Intent ImageMask Mask Decode Interpolate Alternates SMask SMaskInData Name StructParent Metadata OC AF Measure PtData Matte Length Filter DecodeParms DL F FFilter FDecodeParms"),
    figura: juego("Type Subtype FormType BBox Matrix Resources Group Ref Metadata StructParent StructParents OC Name AF Measure PtData Length Filter DecodeParms DL F FFilter FDecodeParms"),
};
/** Claves de la norma cuyo valor es un texto. Un texto en cualquier otra es de un programa. */
const CON_TEXTO = juego("A AC ActualText Alt Attestation Author Base BaseVersion C CA CharSet CheckSum Contents ContactInfo CreationDate Creator CT D DA Desc Dest DOS DS DV E F FlashVars FontFamily GCS IN ICCVersion ID Info JS Keywords Lang Location M Mac ModDate Msg N Name NM NS O OutputCondition OutputConditionIdentifier OverlayText P Phoneme Producer ProfileCS ProfileName PS R RC RD Reason Registry RegistryName RT RV S SS State StateModel Subject Subj Summary T TI Title TM TU U UF Unix URI URL V WKT XN Ordering Cert Lookup Style Panose Prefix Text Opt Off");
const RUTA = /^(?:file:|[a-z]:[\\/]|\\\\|\/(?:home|users|mnt|media|volumes|[a-z])\/)/i;
/** Una carpeta escrita dentro de un programa o una acción. */
const RUTAS = /(["'(])((?:file:\/\/|[a-z]:(?:\\|\/)|\\\\|\/(?:home|users|[a-z])\/)[^"')\n]*[\\/])([^"')\\/\n]*)(?=["')])/gi;

/** Un adjunto trae sus propios datos: se limpia igual que si viniera suelto. */
async function adjunto(o: PDFRawStream, pone: (b: Uint8Array) => void, l: Lectura, hondo: number) {
    if (hondo > 1) return; try {
        const b = o.dict.has(n("Filter")) ? decodePDFRawStream(o).decode() : o.getContents(); let d: { lectura: Lectura; limpia: Blob | null } | null = null;
        if (b[0] === 0x25 && b[1] === 0x50) d = await trabajarPdf(b, true, hondo + 1);
        else if (b[0] === 0x50 && b[1] === 0x4b) { const m = await import("./oficina"); if (await m.abrirOficina(b)) d = await m.trabajarOficina(b, "", true, hondo + 1); }
        else if ((b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50)) { const buf = b.slice().buffer, x = leerFoto(buf); d = { lectura: { datos: x.datos, lugar: x.gps ? { lat: x.gps.latitude, lon: x.gps.longitude } : null, avisos: [] }, limpia: x.datos.length || x.gps || x.ia || x.credenciales ? new Blob([limpiarFoto(buf).limpia]) : null }; }
        else { avisa(l, "Trae un adjunto que no se revisó por dentro."); const q = sinFichaAntigua(b, (k, v, g) => pon(l, `${k}, en un adjunto`, v, g)); if (q) pone(q); return; }
        if (!d) { avisa(l, "Trae un adjunto que no se revisó por dentro."); return; }
        for (const x of d.lectura.datos) pon(l, `${x.nombre}, en un adjunto`, x.valor, x.grupo); l.lugar ??= d.lectura.lugar; if (d.limpia && (d.lectura.datos.length || d.lectura.lugar)) pone(new Uint8Array(await d.limpia.arrayBuffer()));
    } catch { avisa(l, "Trae un adjunto que no se pudo revisar por dentro."); }
}
export async function trabajarPdf(b: Uint8Array, limpiar: boolean, hondo = 0): Promise<{ lectura: Lectura; limpia: Blob | null }> {
    const l = VACIA(); let doc: PDFDocument;
    try { doc = await PDFDocument.load(b, { ignoreEncryption: true, updateMetadata: false }); } catch { throw new NoSePuede("danado"); }
    if (doc.isEncrypted) try { doc = await PDFDocument.load(b, { password: "", updateMetadata: false }); } catch { throw new NoSePuede("clave"); }
    const c = doc.context, ver = (o: PDFObject | undefined) => (o instanceof PDFRef ? c.lookup(o) : o), raiz = ver(c.trailerInfo.Root); if (!(raiz instanceof PDFDict)) throw new NoSePuede("danado");
    try { if (!doc.getPageCount()) throw 0; } catch { throw new NoSePuede("danado"); }

    const info = ver(c.trailerInfo.Info); if (info instanceof PDFDict) for (const [k, v] of info.entries()) { const nombre = k.decodeText(), [q, g] = FICHA[nombre] ?? [nombre, "archivo" as const]; pon(l, q, /Date$/.test(nombre) ? fecha(texto(ver(v))) : texto(ver(v)), g); }
    delete c.trailerInfo.Info; delete c.trailerInfo.ID;
    const crudo = latin.decode(b), fines = crudo.match(/startxref\s+\d+\s+%%EOF/g)?.length ?? 0, viejas = fines - 1 - (/\/Linearized\s/.test(crudo.slice(0, 2048)) ? 1 : 0); if (viejas > 0) pon(l, "Versiones anteriores", `${viejas}, dentro del archivo`, "archivo");

    // LibreOffice puede guardar dentro del PDF el documento con que se hizo. Lo nombra solo al final del archivo, así que no pasa a la copia.
    if (/\/AdditionalStreams\s*\[/.test(crudo.slice(-4096))) avisa(l, "Trae adjunto el documento editable con que se hizo, con todo lo que tenía.");

    let notas = 0, firmas = 0, alternativos = 0, programa = false; const adjuntos = new Map<string, PDFRef>(); const xmp = new Set<PDFObject>(), pide: PDFObject[] = [];
    const revisa = (d: PDFDict, imagen: PDFRawStream | null, ref: PDFRef | null) => {
        const m = ver(d.get(n("Metadata"))); if (m instanceof PDFStream && !xmp.has(m)) { xmp.add(m); if (m instanceof PDFRawStream && !m.dict.has(n("Filter"))) ficha(new TextDecoder().decode(m.getContents()), l); else pon(l, "Ficha XMP", "del programa que lo hizo", "archivo"); }
        for (const k of ["Metadata", "PieceInfo", "LastModified"]) d.delete(n(k));
        // Lo que un programa agrega por su cuenta no está en la norma y no cambia lo que se ve: LaTeX guarda la carpeta y el autor de cada figura; una imprenta, su servidor.
        if (texto(ver(d.get(n("O")))) === "UserProperties") { const lista = ver(d.get(n("P"))); if (lista instanceof PDFArray) { for (const o of lista.asArray()) { const q = ver(o); if (q instanceof PDFDict) pon(l, "Dato guardado por otro programa", `${texto(ver(q.get(n("N"))))}: ${texto(ver(q.get(n("V")))) || texto(ver(q.get(n("F"))))}`, "archivo"); } if (lista.size()) d.set(n("P"), c.obj([])); } }
        const clase = texto(ver(d.get(n("Type")))), sub = texto(ver(d.get(n("Subtype")))), norma = d === raiz ? SUYAS.raiz : clase === "Page" ? SUYAS.pagina : sub === "Image" && d.has(n("Width")) ? SUYAS.imagen : sub === "Form" && d.has(n("BBox")) ? SUYAS.figura : null;
        for (const [k, v] of d.entries()) { const nombre = k.decodeText(), q = ver(v); if (!/^PTEX\./.test(nombre) && nombre !== "OPI" && !(norma && !norma.has(nombre)) && !(q instanceof PDFString || q instanceof PDFHexString ? !CON_TEXTO.has(nombre) && clase !== "CollectionItem" : false)) continue;
            const dichos: string[] = [], saca = (o: PDFObject | undefined, hondo: number): void => { const z = ver(o); if (z instanceof PDFString || z instanceof PDFHexString) dichos.push(texto(z)); else if (hondo < 3 && z instanceof PDFDict && !(z instanceof PDFStream)) for (const [, y] of z.entries()) saca(y, hondo + 1); }; saca(v, 0); pon(l, "Dato guardado por otro programa", dichos.map(limpio).filter(Boolean).join(" ").slice(0, 300) || nombre, "archivo"); d.delete(k); }
        // Una miniatura guardada puede mostrar la página como era antes.
        if (d.has(n("Thumb")) && texto(ver(d.get(n("Type")))) === "Page") { pon(l, "Miniatura", "una imagen de cada página", "archivo"); d.delete(n("Thumb")); }
        // Un mapa o un plano puede llevar sus coordenadas: se ve igual sin ellas.
        for (const k of ["VP", "LGIDict"]) { const q = ver(d.get(n(k))); if (q && (k === "LGIDict" || geo(q, ver))) { pon(l, "Coordenadas de un mapa", "Acrobat muestra a qué lugar corresponde cada punto", "archivo"); d.delete(n(k)); } } if (texto(ver(d.get(n("Subtype")))) === "Image" && geo(d, ver)) { pon(l, "Coordenadas de un mapa", "Acrobat muestra a qué lugar corresponde cada punto", "archivo"); d.delete(n("Measure")); d.delete(n("PtData")); }
        // Los hilos de lectura llevan su propia ficha de autor.
        const hilo = ver(d.get(n("I"))); if (hilo instanceof PDFDict && d.has(n("F")) && !d.has(n("Rect")) && !d.has(n("Subtype"))) { for (const [k2, v2] of hilo.entries()) { const [q, g] = FICHA[k2.decodeText()] ?? [k2.decodeText(), "archivo" as const]; pon(l, q, texto(ver(v2)), g); } d.delete(n("I")); }
        if ((texto(ver(d.get(n("Type")))) === "StructElem" || (d.has(n("S")) && d.has(n("P")))) && texto(ver(d.get(n("Alt")))) && !RUTA.test(texto(ver(d.get(n("Alt")))))) alternativos++;
        const tipo = texto(ver(d.get(n("Subtype"))));
        if (d.has(n("Rect")) && tipo && tipo !== "Widget") { const q = texto(ver(d.get(n("T")))); if (q) pon(l, "Nombre en las notas", q, "quien"); if (!["Link", "Popup"].includes(tipo)) { if (texto(ver(d.get(n("Contents"))))) notas++; } for (const k of ["T", "M", "CreationDate", "NM"]) d.delete(n(k)); const rico = texto(ver(d.get(n("RC")))); if (/xfa:APIVersion="/.test(rico)) { pon(l, "Programa de una nota", /xfa:APIVersion="([^"]*)"/.exec(rico)?.[1] ?? "", "equipo"); d.set(n("RC"), PDFHexString.fromText(rico.replace(/\sxfa:APIVersion="[^"]*"/g, ""))); } }
        const alt = texto(ver(d.get(n("Alt")))); if (RUTA.test(alt)) { pon(l, "Carpeta o archivo de tu equipo", alt, "quien"); d.delete(n("Alt")); }
        const a = texto(ver(d.get(n("S")))), uri = texto(ver(d.get(n("URI")))), f = ver(d.get(n("F"))), arch = f instanceof PDFDict ? texto(ver(f.get(n("UF")))) || texto(ver(f.get(n("F")))) : texto(f);
        const local = a === "URI" ? uri : ["Launch", "GoToR", "ImportData", "SubmitForm"].includes(a) ? arch : "";
        // Queda solo el nombre del archivo: el enlace sirve igual si los dos van juntos.
        if (((a === "Launch" || a === "GoToR") && /[\\/]/.test(local)) || (RUTA.test(local) && !(a === "URI" && /^\/[a-z]\//i.test(local)))) { let q = local; try { q = decodeURIComponent(local); } catch { /* se muestra como viene */ } pon(l, "Carpeta o archivo de tu equipo", q, "quien"); const nombre = PDFHexString.fromText(q.split(/[\\/]/).filter(Boolean).pop() ?? ""); if (a === "URI") d.set(n("URI"), PDFString.of(encodeURI(nombre.decodeText()))); else { d.set(n("F"), nombre); d.delete(n("Win")); } }
        // Un marcador del índice: se ve al costado, pero a veces lleva el nombre del archivo de trabajo.
        const marca = d.has(n("Parent")) && (d.has(n("Dest")) || d.has(n("A"))) && !d.has(n("Rect")) ? limpio(texto(ver(d.get(n("Title"))))) : ""; if (/\.(?:indd|ai|psd|docx?|xlsx?|pptx?|odt|pdf)$/i.test(marca)) avisa(l, `Un marcador lleva el nombre del archivo original: «${marca.slice(0, 80)}».`);
        if (tipo === "Redact") avisa(l, "Tiene partes marcadas para tachar que nunca se tacharon: el texto sigue entero.");
        if (d.has(n("FT")) && Number(String(ver(d.get(n("F"))) ?? 0)) & 2) { const q = texto(ver(d.get(n("V")))); if (q) avisa(l, `Tiene un campo oculto con un valor: «${limpio(q).slice(0, 80)}».`); }
        if (a === "JavaScript") {
            programa = true; const js = ver(d.get(n("JS"))), t = js instanceof PDFRawStream ? latin.decode(decodePDFRawStream(js).decode()) : texto(js);
            const bien = t.replace(RUTAS, (_, c1: string, dir: string, nombre: string) => { pon(l, "Carpeta o archivo de tu equipo", dir + nombre, "quien"); return c1 + nombre; }); if (bien !== t) d.set(n("JS"), PDFHexString.fromText(bien));
        }
        // Quién hizo cada capa.
        const uso = ver(d.get(n("Usage"))), hizo = uso instanceof PDFDict ? ver(uso.get(n("CreatorInfo"))) : null; if (hizo instanceof PDFDict) { pon(l, "Quién hizo una capa", texto(ver(hizo.get(n("Creator")))), "quien"); (uso as PDFDict).delete(n("CreatorInfo")); }
        const suyo = uso instanceof PDFDict ? ver(uso.get(n("User"))) : null; if (suyo instanceof PDFDict) { const q = ver(suyo.get(n("Name"))); pon(l, "Para quién es una capa", (q instanceof PDFArray ? q.asArray().map((x) => texto(ver(x))) : [texto(q)]).join(", "), "quien"); (uso as PDFDict).delete(n("User")); }
        // Una figura traída de otro PDF recuerda de dónde.
        const otro = ver(d.get(n("Ref"))); if (otro instanceof PDFDict) for (const k of ["F", "UF"]) { const f2 = ver(otro.get(n(k))), q = f2 instanceof PDFDict ? f2 : otro; for (const k2 of ["F", "UF"]) { const r = texto(ver(q.get(n(k2)))); if (RUTA.test(r)) { pon(l, "Carpeta o archivo de tu equipo", r, "quien"); q.set(n(k2), PDFHexString.fromText(soloNombre(r))); } } }
        if (d.has(n("FT")) && d.has(n("DV"))) { const era = texto(ver(d.get(n("DV")))), es = texto(ver(d.get(n("V")))); if (era && era !== es && era !== "Off") { pon(l, "Valor anterior de un campo", era, "quien"); d.delete(n("DV")); } }
        if (texto(ver(d.get(n("Type")))) === "Filespec" || d.has(n("EF"))) {
            const q = texto(ver(d.get(n("Desc")))); if (q) { pon(l, "Descripción de un adjunto", q, "archivo"); d.delete(n("Desc")); }
            for (const k of ["F", "UF"]) { const r = texto(ver(d.get(n(k)))); if (RUTA.test(r)) { pon(l, "Carpeta o archivo de tu equipo", r, "quien"); d.set(n(k), PDFHexString.fromText(soloNombre(r))); } }
            const ef = ver(d.get(n("EF"))); if (ef instanceof PDFDict) for (const [, x] of ef.entries()) if (x instanceof PDFRef) adjuntos.set(String(x), x);
        }
        if (d.has(n("EF"))) avisa(l, `Trae un archivo adjunto: ${limpio(texto(ver(d.get(n("UF")))) || texto(ver(d.get(n("F")))) || "sin nombre")}. Quien lo abra puede sacarlo.`);
        if (texto(ver(d.get(n("Type")))) === "EmbeddedFile") d.delete(n("Params"));
        if (texto(ver(d.get(n("FT")))) === "Sig") { const v = ver(d.get(n("V"))); if (v instanceof PDFDict) { firmas++; pon(l, "Firmado por", texto(ver(v.get(n("Name")))), "quien"); pon(l, "Lugar de la firma", texto(ver(v.get(n("Location")))), "quien"); } d.delete(n("V")); }
        // El perfil de color de la pantalla donde se hizo lleva su nombre.
        if (imagen && ref && d.has(n("N")) && !d.has(n("Type")) && ["", "FlateDecode"].includes(texto(ver(d.get(n("Filter"))))) && !d.has(n("DecodeParms"))) try { const q = sinNombreDePantalla(d.has(n("Filter")) ? decodePDFRawStream(imagen).decode() : imagen.getContents(), (t) => pon(l, "Nombre de la pantalla", t, "equipo")); if (q) { const nuevo = c.flateStream(q); for (const [k, v] of d.entries()) if (!["Length", "Filter"].includes(k.decodeText())) nuevo.dict.set(k, v); c.assign(ref, nuevo); } } catch { /* si no se entiende, queda como estaba */ }
        if (imagen && ref && tipo === "Image") {
            if (ver(d.get(n("Filter"))) === n("JPXDecode")) try { const q = sinFichaJpeg2000(imagen.getContents(), () => pon(l, "Ficha dentro de una foto", "del programa o de la cámara", "archivo")); if (q) c.assign(ref, PDFRawStream.of(d, q)); } catch { avisa(l, "Trae una imagen que no se pudo revisar."); }
            const filtro = ver(d.get(n("Filter"))), filtros = filtro instanceof PDFArray ? filtro.asArray().map(ver) : [filtro], jpg = filtros.at(-1) === n("DCTDecode");
            if (jpg) try {
                // A veces la foto va comprimida otra vez por fuera.
                let dentro = imagen.getContents(); if (filtros.length > 1) { const q = d.clone(c); q.set(n("Filter"), c.obj(filtros.slice(0, -1) as PDFObject[])); q.delete(n("DecodeParms")); dentro = decodePDFRawStream(PDFRawStream.of(q, dentro)).decode(); }
                const buf = dentro.slice().buffer, x = leerFoto(buf); const otra = limpiarFoto(buf).limpia; if (otra.byteLength < buf.byteLength - 40 || x.datos.length || x.gps || x.credenciales || x.ia) { if (!x.datos.length && !x.gps) pon(l, "Ficha dentro de una foto", "del programa o de la cámara", "archivo"); if (x.gps) l.lugar ??= { lat: x.gps.latitude, lon: x.gps.longitude }; for (const q of x.datos) if (q.grupo !== "archivo" && q.grupo !== "toma") pon(l, `${q.nombre}, en una foto`, q.valor, q.grupo); if (filtros.length > 1) { d.set(n("Filter"), n("DCTDecode")); d.delete(n("DecodeParms")); } c.assign(ref, PDFRawStream.of(d, new Uint8Array(otra))); } } catch { avisa(l, "Trae una imagen que no se pudo revisar."); }
        }
    };
    // Todo lo que se alcanza desde el documento. Lo demás son restos.
    const vivos = new Set<string>(), hechos = new Set<PDFObject>(); pide.push(raiz); vivos.add(String(c.trailerInfo.Root));
    raiz.delete(n("Perms"));
    // Los certificados de quien firmó, y de qué páginas web se armó el documento.
    if (raiz.has(n("DSS"))) { pon(l, "Certificados de la firma", "con el nombre de quien firmó", "quien"); raiz.delete(n("DSS")); } if (raiz.has(n("SpiderInfo"))) { pon(l, "Páginas web de donde salió", "guardadas por Acrobat", "archivo"); raiz.delete(n("SpiderInfo")); const nombres = ver(raiz.get(n("Names"))); if (nombres instanceof PDFDict) for (const k of ["IDS", "URLS"]) nombres.delete(n(k)); }
    const uri = ver(raiz.get(n("URI"))); if (uri instanceof PDFDict && uri.has(n("Base"))) { pon(l, "Dirección base de los enlaces", texto(ver(uri.get(n("Base")))), "quien"); raiz.delete(n("URI")); }
    const ocp = ver(raiz.get(n("OCProperties"))); if (ocp instanceof PDFDict) { const cs = ver(ocp.get(n("Configs"))); for (const q of [ver(ocp.get(n("D"))), ...(cs instanceof PDFArray ? cs.asArray().map(ver) : [])]) if (q instanceof PDFDict && q.has(n("Creator"))) { pon(l, "Quién hizo una capa", texto(ver(q.get(n("Creator")))), "quien"); q.delete(n("Creator")); } }
    // La ficha doble de un formulario (XFA) trae a su autor. Si el PDF solo se ve con ella, no se puede sacar.
    const form = ver(raiz.get(n("AcroForm"))); if (form instanceof PDFDict && form.has(n("XFA"))) { const campos = ver(form.get(n("Fields"))); if (campos instanceof PDFArray && campos.size() && !raiz.has(n("NeedsRendering"))) { pon(l, "Segunda copia del formulario", "de Adobe LiveCycle, con su autor", "archivo"); form.delete(n("XFA")); } else avisa(l, "Es un formulario de Adobe LiveCycle: su ficha interna no se revisó."); }
    const dibujos = new Set<string>();
    while (pide.length) {
        const crudoO = pide.pop()!; let o: PDFObject | undefined = crudoO, ref: PDFRef | null = null;
        if (o instanceof PDFRef) { if (vivos.has(String(o))) continue; vivos.add(String(o)); ref = o; o = c.lookup(o); } if (!o || hechos.has(o)) continue; hechos.add(o);
        const d = o instanceof PDFDict ? o : o instanceof PDFStream ? o.dict : null;
        // Las órdenes que dibujan una página o una figura.
        if (o instanceof PDFRawStream && ref && (dibujos.has(String(ref)) || texto(ver(o.dict.get(n("Subtype")))) === "Form") && ["", "FlateDecode"].includes(texto(ver(o.dict.get(n("Filter"))))) && !o.dict.has(n("DecodeParms"))) try { const q = sinNotasDeDibujo(o.dict.has(n("Filter")) ? decodePDFRawStream(o).decode() : o.getContents()); if (q) { for (const t of q.notas) pon(l, "Nota de quien generó el archivo", t, "archivo"); const nuevo = c.flateStream(q.limpia); for (const [k, v] of o.dict.entries()) if (!["Length", "Filter"].includes(k.decodeText())) nuevo.dict.set(k, v); c.assign(ref, nuevo); o = nuevo; hechos.add(o); } } catch { /* si no se entiende, queda como estaba */ }
        if (d && texto(ver(d.get(n("Type")))) === "Page") { const q = d.get(n("Contents")), r = ver(q); if (q instanceof PDFRef && !(r instanceof PDFArray)) dibujos.add(String(q)); if (r instanceof PDFArray) for (const v of r.asArray()) dibujos.add(String(v)); }
        if (d) { revisa(o instanceof PDFStream ? o.dict : d, o instanceof PDFRawStream ? o : null, ref); for (const [, v] of d.entries()) if (v instanceof PDFRef || v instanceof PDFDict || v instanceof PDFArray || v instanceof PDFStream) pide.push(v); }
        else if (o instanceof PDFArray) for (const v of o.asArray()) if (v instanceof PDFRef || v instanceof PDFDict || v instanceof PDFArray) pide.push(v);
    }
    for (const ref of adjuntos.values()) { const o = c.lookup(ref); if (o instanceof PDFRawStream) await adjunto(o, (b2) => c.assign(ref, c.flateStream(b2, { Type: "EmbeddedFile" })), l, hondo); }
    for (const [ref] of c.enumerateIndirectObjects()) if (!vivos.has(String(ref))) c.delete(ref);
    if (alternativos) avisa(l, `Tiene texto alternativo en ${alternativos === 1 ? "una imagen u objeto" : `${alternativos} imágenes u objetos`}: lo leen los lectores de pantalla y cualquiera que lo busque.`);
    if (notas) avisa(l, `Tiene ${notas === 1 ? "una nota" : `${notas} notas`}: quien lo abra puede leerlas.`); if (firmas) avisa(l, "Tiene firma electrónica: la copia limpia pierde la firma. Si importa que sea válida, manda el original."); if (programa) avisa(l, "Trae un programa que se ejecuta al abrirlo: no se revisó.");
    const capas = ver(raiz.get(n("OCProperties"))), porOmision = capas instanceof PDFDict ? ver(capas.get(n("D"))) : null, apagadas = porOmision instanceof PDFDict ? ver(porOmision.get(n("OFF"))) : null; if ((apagadas instanceof PDFArray && apagadas.size()) || (porOmision instanceof PDFDict && texto(ver(porOmision.get(n("BaseState")))) === "OFF")) avisa(l, "Tiene capas ocultas: no se ven, pero se pueden prender.");
    return { lectura: l, limpia: limpiar ? new Blob([new Uint8Array(await doc.save({ useObjectStreams: true, updateFieldAppearances: false, addDefaultPage: false }))], { type: "application/pdf" }) : null };
}
/** Las órdenes de dibujo admiten notas («% …») que nadie ve. Se salta los textos entre paréntesis; ante una imagen metida ahí mismo no sigue, porque sus bytes pueden parecer cualquier cosa. */
export function sinNotasDeDibujo(b: Uint8Array): { limpia: Uint8Array; notas: string[] } | null {
    if (!b.includes(37)) return null; const sale = new Uint8Array(b.length), notas: string[] = []; let k = 0, hondo = 0;
    for (let i = 0; i < b.length; i++) {
        const x = b[i]!; if (hondo) { sale[k++] = x; if (x === 92 && i + 1 < b.length) sale[k++] = b[++i]!; else if (x === 40) hondo++; else if (x === 41) hondo--; continue; }
        if (x === 73 && b[i + 1] === 68 && b[i + 2]! <= 32 && (i === 0 || b[i - 1]! <= 32)) { sale.set(b.subarray(i), k); k += b.length - i; break; }
        if (x === 37) { let j = i; while (j < b.length && b[j] !== 10 && b[j] !== 13) j++; notas.push(latin.decode(b.subarray(i + 1, j))); i = j - 1; continue; }
        if (x === 40) hondo++; sale[k++] = x;
    }
    return notas.length ? { limpia: sale.slice(0, k), notas } : null;
}
const geo = (o: PDFObject, ver: (x: PDFObject | undefined) => PDFObject | undefined): boolean => (o instanceof PDFArray ? o.asArray().some((x) => { const q = ver(x); return q ? geo(q, ver) : false; }) : o instanceof PDFDict && (o.has(n("PtData")) || (() => { const m = ver(o.get(n("Measure"))); return m instanceof PDFDict && String(ver(m.get(n("Subtype")))) === "/GEO"; })()));
function ficha(x: string, l: Lectura) {
    const v = (e: string) => new RegExp(`<${e}[^>]*>\\s*(?:<rdf:(?:Seq|Alt|Bag)>\\s*<rdf:li[^>]*>)?([^<]+)`).exec(x)?.[1] ?? new RegExp(`\\b${e}="([^"]+)"`).exec(x)?.[1] ?? "";
    for (const [e, q, g] of [["dc:creator", "Autor", "quien"], ["xmp:CreatorTool", "Programa", "equipo"], ["pdf:Producer", "Programa que hizo el PDF", "equipo"], ["dc:title", "Título", "archivo"], ["xmp:CreateDate", "Creado", "cuando"], ["xmp:ModifyDate", "Modificado", "cuando"]] as const) pon(l, q, g === "cuando" ? v(e).slice(0, 16).replace("T", " ") : v(e), g);
    if (/xmpMM:History/.test(x)) pon(l, "Historia de cambios", "programas y fechas en que se guardó", "cuando"); if (!l.datos.length) pon(l, "Ficha XMP", "del programa que lo hizo", "archivo");
}
