/**
 * Qué datos trae una foto y cómo quitarlos sin volver a codificarla. Trabaja sobre los bytes de JPEG, PNG y WebP: EXIF
 * (cámara, fecha, GPS), XMP e IPTC (autoría), los textos de un PNG y las marcas de procedencia (C2PA) o de imagen hecha
 * con IA. Un archivo puede venir armado para molestar: cada lectura revisa los límites y ningún IFD se lee dos veces.
 */

import { datosDeHeif, esHeif } from "./heif";

export type GrupoDato = "quien" | "cuando" | "equipo" | "toma" | "archivo";
export interface DatoFoto { nombre: string; valor: string; grupo: GrupoDato }
interface GpsCoordinates { latitude: number; longitude: number; altitude?: number }
export interface LecturaFoto {
    datos: DatoFoto[];
    gps: GpsCoordinates | null;
    /** Lo que dice que la imagen se hizo con IA, si lo dice. */
    ia: string | null;
    /** Trae credenciales de contenido (C2PA): quién la hizo y con qué, firmado. */
    credenciales: boolean;
    orientacion: number;
}

/** Etiquetas EXIF que se muestran. */
const ETIQUETAS: Record<number, [nombre: string, grupo: GrupoDato]> = {
    0x010F: ["Marca", "equipo"], 0x0110: ["Modelo", "equipo"], 0x0131: ["Programa", "equipo"], 0xA431: ["N.º de serie de la cámara", "equipo"], 0xA435: ["N.º de serie del lente", "equipo"], 0xA433: ["Marca del lente", "equipo"], 0xA434: ["Lente", "equipo"],
    0x013B: ["Autor", "quien"], 0x8298: ["Derechos", "quien"], 0xA430: ["Dueño de la cámara", "quien"], 0x010E: ["Descripción", "quien"],
    0x9003: ["Tomada", "cuando"], 0x9004: ["Digitalizada", "cuando"], 0x0132: ["Modificada", "cuando"], 0x9011: ["Zona horaria", "cuando"],
    0x829A: ["Exposición", "toma"], 0x829D: ["Apertura", "toma"], 0x8827: ["ISO", "toma"], 0x920A: ["Distancia focal", "toma"], 0xA405: ["Focal equivalente en 35 mm", "toma"],
    0x0112: ["Orientación", "archivo"], 0xA420: ["Identificador único", "archivo"],
};
const GPS_TAGS: Record<number, string> = { 0x0001: "GPSLatitudeRef", 0x0002: "GPSLatitude", 0x0003: "GPSLongitudeRef", 0x0004: "GPSLongitude", 0x0005: "GPSAltitudeRef", 0x0006: "GPSAltitude" };

/** Exposición como la escribe una cámara: «1/250 s» (al redondear a dos decimales salía «0»). */
function leerExposicion(view: DataView, dataOffset: number, isLittleEndian: boolean, maxOffset: number): string | null {
    if (dataOffset + 8 > view.byteLength || dataOffset + 8 > maxOffset) return null;
    const num = view.getUint32(dataOffset, isLittleEndian);
    const den = view.getUint32(dataOffset + 4, isLittleEndian);
    if (!num || !den) return null;
    const segundos = num / den;
    return segundos >= 1 ? `${Math.round(segundos * 10) / 10} s` : `1/${Math.round(den / num)} s`;
}

const ORIENTACIONES: Record<number, string> = {
    1: "Normal",
    2: "Espejada",
    3: "Girada 180°",
    4: "Espejada en vertical",
    5: "Espejada y girada 90°",
    6: "Girada 90° a la derecha",
    7: "Espejada y girada 90°",
    8: "Girada 90° a la izquierda",
};

function readTagValue(
    view: DataView,
    type: number,
    count: number,
    valueOffset: number,
    tiffBase: number,
    isLittleEndian: boolean,
    maxOffset: number
): string | number | null {
    const getUint16 = (off: number) => view.getUint16(off, isLittleEndian);
    const getUint32 = (off: number) => view.getUint32(off, isLittleEndian);

    const typeSizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8, 12: 8 };
    const typeSize = typeSizes[type] || 1;
    const totalSize = typeSize * count;

    // Si no cabe en 4 bytes, ahí va la posición del dato y no el dato.
    let dataOffset = valueOffset;
    if (totalSize > 4) {
        dataOffset = tiffBase + getUint32(valueOffset);
        if (dataOffset + totalSize > view.byteLength || dataOffset + totalSize > maxOffset) return null;
    }

    switch (type) {
        case 2: {
            // El formato dice ASCII, pero los equipos guardan tildes: casi siempre en UTF-8 y los antiguos en Latin-1.
            const bytes: number[] = [];
            for (let i = 0; i < Math.min(count, 1000) && dataOffset + i < view.byteLength; i++) {
                const byte = view.getUint8(dataOffset + i);
                if (byte === 0) break;
                if (byte >= 32 && byte !== 127) bytes.push(byte);
            }
            const crudo = new Uint8Array(bytes);
            try { return new TextDecoder("utf-8", { fatal: true }).decode(crudo); } catch { return new TextDecoder("windows-1252").decode(crudo); }
        }
        case 3:
            return getUint16(dataOffset);
        case 4:
            return getUint32(dataOffset);
        case 5: {
            if (dataOffset + 8 > view.byteLength) return null;
            const num = getUint32(dataOffset);
            const den = getUint32(dataOffset + 4);
            if (den === 0) return null;
            return Math.round((num / den) * 100) / 100;
        }
        case 10: {
            if (dataOffset + 8 > view.byteLength) return null;
            const sNum = view.getInt32(dataOffset, isLittleEndian);
            const sDen = view.getInt32(dataOffset + 4, isLittleEndian);
            if (sDen === 0) return null;
            return Math.round((sNum / sDen) * 100) / 100;
        }
        default:
            return null;
    }
}

function extractGPS(view: DataView, tiffBase: number, maxOffset: number): GpsCoordinates | null {
    const byteOrder = view.getUint16(tiffBase);
    const isLittleEndian = byteOrder === 0x4949;
    const getUint16 = (off: number) => view.getUint16(off, isLittleEndian);
    const getUint32 = (off: number) => view.getUint32(off, isLittleEndian);

    const ifd0Offset = tiffBase + getUint32(tiffBase + 4);
    if (ifd0Offset + 2 > view.byteLength) return null;

    const entryCount = getUint16(ifd0Offset);
    let gpsIFDOffset = -1;

    for (let i = 0; i < Math.min(entryCount, 500); i++) {
        const entryOffset = ifd0Offset + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) break;

        if (getUint16(entryOffset) === 0x8825) {
            gpsIFDOffset = tiffBase + getUint32(entryOffset + 8);
            break;
        }
    }

    if (gpsIFDOffset < 0 || gpsIFDOffset + 2 > view.byteLength) return null;

    const gpsEntryCount = getUint16(gpsIFDOffset);
    const gpsData: Record<string, number | string | number[]> = {};

    for (let i = 0; i < Math.min(gpsEntryCount, 100); i++) {
        const entryOffset = gpsIFDOffset + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength || entryOffset + 12 > maxOffset) break;

        const tag = getUint16(entryOffset);
        const type = getUint16(entryOffset + 2);
        const count = getUint32(entryOffset + 4);
        const valueOffset = entryOffset + 8;

        const tagName = GPS_TAGS[tag];
        if (!tagName) continue;

        try {
            if (type === 2) {
                const char = view.getUint8(valueOffset);
                if (char >= 32 && char <= 126) {
                    gpsData[tagName] = String.fromCharCode(char);
                }
            } else if (type === 5 && count === 3) {
                const dataOff = tiffBase + getUint32(valueOffset);
                if (dataOff + 24 > view.byteLength) continue;
                const values: number[] = [];
                for (let j = 0; j < 3; j++) {
                    const num = getUint32(dataOff + j * 8);
                    const den = getUint32(dataOff + j * 8 + 4);
                    values.push(den === 0 ? 0 : num / den);
                }
                gpsData[tagName] = values;
            } else if (type === 5 && count === 1) {
                const dataOff = tiffBase + getUint32(valueOffset);
                if (dataOff + 8 > view.byteLength) continue;
                const num = getUint32(dataOff);
                const den = getUint32(dataOff + 4);
                gpsData[tagName] = den === 0 ? 0 : num / den;
            } else if (type === 1) {
                gpsData[tagName] = view.getUint8(valueOffset);
            }
        } catch {
            // Una etiqueta mal armada se salta.
        }
    }

    // Grados, minutos y segundos a decimal.
    if (Array.isArray(gpsData.GPSLatitude) && Array.isArray(gpsData.GPSLongitude)) {
        const decimal = ([g = 0, m = 0, s = 0]: number[]) => g + m / 60 + s / 3600;
        const lat = decimal(gpsData.GPSLatitude), lon = decimal(gpsData.GPSLongitude);
        // Hay teléfonos que escriben 0,0 cuando no tenían señal: no es un lugar.
        if ((lat === 0 && lon === 0) || lat > 90 || lon > 180) return null;

        const latSign = gpsData.GPSLatitudeRef === "S" ? -1 : 1;
        const lonSign = gpsData.GPSLongitudeRef === "W" ? -1 : 1;

        return {
            latitude: lat * latSign,
            longitude: lon * lonSign,
            altitude: typeof gpsData.GPSAltitude === "number" ? gpsData.GPSAltitude * (gpsData.GPSAltitudeRef === 1 ? -1 : 1) : undefined,
        };
    }

    return null;
}

/** Da a cada valor la forma en que se lee: «f/1,8», «26 mm», «22-12-2026 18:30:05». */
function comoSeLee(tag: number, valor: string | number): string {
    if (tag === 0x0112) return ORIENTACIONES[Number(valor)] ?? String(valor);
    if (tag === 0x829D) return `f/${String(valor).replace(".", ",")}`;
    if (tag === 0x920A || tag === 0xA405) return `${String(valor).replace(".", ",")} mm`;
    const f = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(String(valor));
    return f ? `${f[3]}-${f[2]}-${f[1]} ${f[4]}` : String(valor);
}

function leerIFD(view: DataView, base: number, ifd: number, fin: number, visitados: Set<number>, salida: LecturaFoto): void {
    if (ifd + 2 > view.byteLength || ifd + 2 > fin || visitados.has(ifd)) return;
    visitados.add(ifd);
    const little = view.getUint16(base) === 0x4949, entradas = view.getUint16(ifd, little);
    if (entradas > 500) return;
    for (let i = 0; i < entradas; i++) {
        const o = ifd + 2 + i * 12;
        if (o + 12 > view.byteLength || o + 12 > fin) break;
        const tag = view.getUint16(o, little), tipo = view.getUint16(o + 2, little), cuantos = view.getUint32(o + 4, little);
        if (tag === 0x8769) { leerIFD(view, base, base + view.getUint32(o + 8, little), fin, visitados, salida); continue; }
        const etiqueta = ETIQUETAS[tag];
        if (!etiqueta) continue;
        try {
            const v = tag === 0x829A && tipo === 5 ? leerExposicion(view, base + view.getUint32(o + 8, little), little, fin) : readTagValue(view, tipo, cuantos, o + 8, base, little, fin);
            if (v === null || String(v).trim() === "") continue;
            if (tag === 0x0112) { salida.orientacion = Number(v) || 1; if (salida.orientacion === 1) continue; }
            salida.datos.push({ nombre: etiqueta[0], valor: comoSeLee(tag, v), grupo: etiqueta[1] });
        } catch { /* una etiqueta mal armada se salta */ }
    }
}

/** El bloque TIFF que lleva el EXIF, esté dentro de un JPEG, un PNG (eXIf) o un WebP (EXIF). */
function leerTiff(view: DataView, base: number, fin: number, salida: LecturaFoto): void {
    if (base + 8 > fin || base + 8 > view.byteLength) return;
    const orden = view.getUint16(base);
    if (orden !== 0x4949 && orden !== 0x4D4D) return;
    leerIFD(view, base, base + view.getUint32(base + 4, orden === 0x4949), fin, new Set(), salida);
    try { salida.gps ??= extractGPS(view, base, fin); } catch { /* GPS mal armado */ }
}

const latin = (view: DataView, desde: number, hasta: number) => {
    let t = "";
    for (let i = desde; i < Math.min(hasta, view.byteLength); i++) t += String.fromCharCode(view.getUint8(i));
    return t;
};
const utf8 = (view: DataView, desde: number, hasta: number) => new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset + desde, Math.max(0, Math.min(hasta, view.byteLength) - desde)));

/** Tipos de origen digital del IPTC que corresponden a IA. */
const ORIGEN_IA = /digitalsourcetype\/(trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|algorithmicMedia)/;
const DE_IA = { trainedAlgorithmicMedia: "Está marcada como creada con IA.", compositeWithTrainedAlgorithmicMedia: "Está marcada como una composición con partes hechas con IA.", algorithmicMedia: "Está marcada como generada por un programa." } as const;
function buscarIA(texto: string, salida: LecturaFoto): void {
    const m = ORIGEN_IA.exec(texto);
    if (m) salida.ia ??= DE_IA[m[1] as keyof typeof DE_IA];
}

const XMP: [RegExp, string, GrupoDato][] = [
    [/<dc:creator>[\s\S]*?<rdf:li[^>]*>([^<]+)</, "Autor (XMP)", "quien"], [/<dc:rights>[\s\S]*?<rdf:li[^>]*>([^<]+)</, "Derechos (XMP)", "quien"], [/photoshop:Credit(?:="|>)([^"<]+)/, "Crédito", "quien"],
    [/mwg-rs:Name(?:="|>)([^"<]+)/, "Persona reconocida en la foto", "quien"], [/MPReg:PersonDisplayName(?:="|>)([^"<]+)/, "Persona etiquetada en la foto", "quien"], [/Iptc4xmpExt:PersonInImage>[\s\S]*?<rdf:li[^>]*>([^<]+)</, "Persona en la foto", "quien"],
    [/stRef:filePath(?:="|>)([^"<]+)/, "Carpeta o archivo del original", "quien"], [/stEvt:softwareAgent(?:="|>)([^"<]+)/, "Programa con que se retocó", "equipo"], [/stEvt:when(?:="|>)([^"<]+)/, "Retocada", "cuando"],
    [/photoshop:City(?:="|>)([^"<]+)/, "Ciudad", "quien"], [/xmp:CreatorTool(?:="|>)([^"<]+)/, "Programa (XMP)", "equipo"], [/xmpMM:DocumentID(?:="|>)([^"<]+)/, "Identificador del documento", "archivo"],
];
function leerXmp(texto: string, salida: LecturaFoto): void {
    for (const [re, nombre, grupo] of XMP) { const v = re.exec(texto)?.[1]?.trim(); if (v) salida.datos.push({ nombre, valor: v.slice(0, 200), grupo }); }
    // Los minutos van con decimales: «33,26.934S».
    const grados = (t: string | undefined) => { const m = /^(\d+),(\d+(?:\.\d+)?)([NSEW])$/.exec(t ?? ""); return m ? (Number(m[1]) + Number(m[2]) / 60) * (/[SW]/.test(m[3]!) ? -1 : 1) : null; };
    const lat = grados(/exif:GPSLatitude(?:="|>)([^"<]+)/.exec(texto)?.[1]), lon = grados(/exif:GPSLongitude(?:="|>)([^"<]+)/.exec(texto)?.[1]);
    if (lat !== null && lon !== null) salida.gps ??= { latitude: lat, longitude: lon };
    buscarIA(texto, salida);
}

/** ¿El segmento empieza (tras marca y largo) con este identificador? */
function tieneId(view: DataView, offset: number, id: string): boolean {
    return offset + 4 + id.length <= view.byteLength && latin(view, offset + 4, offset + 4 + id.length) === id;
}

function leerJpeg(view: DataView, salida: LecturaFoto): void {
    let o = 2;
    while (o + 4 <= view.byteLength) {
        const marca = view.getUint16(o);
        if (marca === 0xFFFF) { o++; continue; }
        if (marca === 0xFFDA || (marca & 0xFF00) !== 0xFF00) break; // desde SOS empieza la imagen
        const fin = Math.min(o + 2 + view.getUint16(o + 2), view.byteLength);
        if (fin <= o + 2) break;
        if (marca === 0xFFE1 && tieneId(view, o, "Exif")) leerTiff(view, o + 10, fin, salida);
        else if (marca === 0xFFE1 && tieneId(view, o, "http://ns.adobe.com/xap/1.0/")) leerXmp(utf8(view, o + 33, fin), salida);
        else if (marca === 0xFFEB) { const t = latin(view, o + 4, fin); if (t.includes("c2pa") || t.includes("jumb")) salida.credenciales = true; buscarIA(t, salida); }
        else if (marca === 0xFFFE) { const t = utf8(view, o + 4, fin).trim(); if (t) salida.datos.push({ nombre: "Comentario", valor: t.slice(0, 200), grupo: "archivo" }); }
        else if (marca === 0xFFED && tieneId(view, o, "Photoshop 3.0")) leerIptc(view, o + 18, fin, salida);
        o = fin;
    }
}

/** IPTC: los campos van sueltos como 1C 02 <campo> <largo> <texto>. */
const IPTC: Record<number, string> = { 80: "Autor (IPTC)", 90: "Ciudad (IPTC)", 110: "Crédito (IPTC)", 116: "Derechos (IPTC)", 120: "Descripción (IPTC)" };
function leerIptc(view: DataView, desde: number, fin: number, salida: LecturaFoto): void {
    for (let i = desde; i + 5 <= fin; i++) {
        if (view.getUint8(i) !== 0x1C || view.getUint8(i + 1) !== 2) continue;
        const nombre = IPTC[view.getUint8(i + 2)], largo = view.getUint16(i + 3);
        if (!nombre || largo > 2000 || i + 5 + largo > fin) continue;
        const v = utf8(view, i + 5, i + 5 + largo).trim();
        if (v) salida.datos.push({ nombre, valor: v.slice(0, 200), grupo: "quien" });
        i += 4 + largo;
    }
}

/** Los programas de IA que corren en el PC dejan la petición escrita en el PNG con estos nombres. */
const TEXTO_IA = new Set(["parameters", "prompt", "workflow", "sd-metadata", "dream", "invokeai_metadata"]);
function* bloquesPng(view: DataView): Generator<{ tipo: string; desde: number; datos: number; fin: number }> {
    if (view.byteLength < 8 || view.getUint32(0) !== 0x89504E47 || view.getUint32(4) !== 0x0D0A1A0A) throw new Error("No es un PNG");
    for (let o = 8; ;) {
        const fin = o + 12 + (o + 8 <= view.byteLength ? view.getUint32(o) : Infinity);
        if (fin > view.byteLength) throw new Error("PNG cortado"); // mejor avisar que entregar una copia con sus datos
        const tipo = latin(view, o + 4, o + 8);
        yield { tipo, desde: o, datos: o + 8, fin };
        if (tipo === "IEND") return;
        o = fin;
    }
}
function leerPng(view: DataView, salida: LecturaFoto): void {
    for (const { tipo, datos, fin } of bloquesPng(view)) {
        const hasta = fin - 4;
        if (tipo === "eXIf") leerTiff(view, datos, hasta, salida);
        else if (tipo === "caBX") { salida.credenciales = true; buscarIA(latin(view, datos, hasta), salida); }
        else if (tipo === "tIME" && hasta - datos >= 7) { const d = (n: number) => String(view.getUint8(datos + n)).padStart(2, "0"); salida.datos.push({ nombre: "Modificada", valor: `${d(3)}-${d(2)}-${view.getUint16(datos)} ${d(4)}:${d(5)}:${d(6)}`, grupo: "cuando" }); }
        else if (tipo === "tEXt" || tipo === "iTXt" || tipo === "zTXt") {
            let corte = datos;
            while (corte < hasta && view.getUint8(corte) !== 0) corte++;
            const clave = latin(view, datos, corte), comprimido = tipo === "zTXt" || (tipo === "iTXt" && view.getUint8(corte + 1) === 1);
            let inicio = corte + 1;
            if (tipo === "iTXt") { inicio = corte + 3; for (let nulos = 0; nulos < 2 && inicio < hasta; inicio++) if (view.getUint8(inicio) === 0) nulos++; }
            const texto = comprimido ? "" : tipo === "tEXt" ? latin(view, inicio, hasta) : utf8(view, inicio, hasta);
            if (clave === "XML:com.adobe.xmp") { leerXmp(texto, salida); continue; }
            if (TEXTO_IA.has(clave.toLowerCase())) salida.ia ??= "Trae escrita la petición con que se generó con IA.";
            if (clave) salida.datos.push({ nombre: `Texto «${clave.slice(0, 40)}»`, valor: comprimido ? "(comprimido)" : texto.slice(0, 200), grupo: "archivo" });
        }
    }
}
function leerWebp(view: DataView, salida: LecturaFoto): void {
    if (view.byteLength < 12 || latin(view, 0, 4) !== "RIFF" || latin(view, 8, 12) !== "WEBP") throw new Error("No es un WebP");
    for (let o = 12; o + 8 <= view.byteLength;) {
        const tipo = latin(view, o, o + 4), largo = view.getUint32(o + 4, true), fin = Math.min(o + 8 + largo, view.byteLength);
        if (tipo === "EXIF") leerTiff(view, o + 8 + (latin(view, o + 8, o + 12) === "Exif" ? 6 : 0), fin, salida);
        else if (tipo === "XMP ") leerXmp(utf8(view, o + 8, fin), salida);
        else if (tipo === "C2PA") { salida.credenciales = true; buscarIA(latin(view, o + 8, fin), salida); }
        o += 8 + largo + (largo % 2);
    }
}

/** HEIC (iPhone) y AVIF. Su orientación va aparte del EXIF y el navegador ya la aplica. */
function leerHeif(view: DataView, salida: LecturaFoto): void {
    const { exif, xmp } = datosDeHeif(view);
    if (exif) leerTiff(view, exif.desde, exif.fin, salida);
    if (xmp) leerXmp(utf8(view, xmp.desde, xmp.fin), salida);
}

export function leerFoto(buffer: ArrayBuffer): LecturaFoto {
    const view = new DataView(buffer), salida: LecturaFoto = { datos: [], gps: null, ia: null, credenciales: false, orientacion: 1 };
    if (view.byteLength < 12) return salida;
    if (view.getUint16(0) === 0xFFD8) leerJpeg(view, salida);
    else if (view.getUint32(0) === 0x89504E47) leerPng(view, salida);
    else if (esHeif(view)) leerHeif(view, salida);
    else leerWebp(view, salida);
    return salida;
}

/** Lo mismo en palabras, de lo más delicado a lo menos. */
export function loQueDice(l: LecturaFoto): string[] {
    const de = (...nombres: string[]) => l.datos.find((d) => nombres.includes(d.nombre))?.valor, dichos: string[] = [];
    if (l.gps) dichos.push(`Dónde se tomó, con precisión de metros${l.gps.altitude !== undefined ? ` (a ${Math.round(l.gps.altitude)} m de altitud)` : ""}.`);
    const autor = de("Dueño de la cámara", "Autor", "Autor (XMP)", "Autor (IPTC)"), fecha = de("Tomada", "Digitalizada"), marca = de("Marca"), modelo = de("Modelo");
    if (autor) dichos.push(`Un nombre: ${autor}.`);
    if (fecha) dichos.push(`Cuándo se tomó: ${fecha}.`);
    if (marca || modelo) dichos.push(`Con qué equipo: ${marca && modelo && !modelo.toLowerCase().startsWith(marca.toLowerCase()) ? `${marca} ${modelo}` : modelo ?? marca}.`);
    if (l.datos.some((d) => d.nombre.startsWith("N.º de serie"))) dichos.push("El número de serie del equipo, que une todas las fotos que hizo.");
    if (l.ia) dichos.push(l.ia);
    if (l.credenciales) dichos.push("Trae credenciales de contenido (C2PA): con qué se hizo o se editó, firmado.");
    return dichos;
}

/* ---------- Limpiar ---------- */

/** APP1 mínimo con una sola etiqueta EXIF, la orientación (TIFF «MM», IFD0 de una entrada SHORT). */
function segmentoOrientacion(orientacion: number): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(36);
    const vista = new DataView(bytes.buffer);
    vista.setUint16(0, 0xFFE1);
    vista.setUint16(2, 34);
    bytes.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4); // «Exif\0\0»
    bytes.set([0x4D, 0x4D, 0x00, 0x2A], 10);
    vista.setUint32(14, 8);
    vista.setUint16(18, 1);
    vista.setUint16(20, 0x0112);
    vista.setUint16(22, 3);
    vista.setUint32(24, 1);
    vista.setUint16(28, orientacion);
    vista.setUint32(32, 0);
    return bytes;
}

/**
 * Dónde termina la foto: justo después del EOI (FFD9). Recorre los segmentos que vienen desde el primer SOS (en un JPEG
 * progresivo hay tablas y más barridos entre medio) y, dentro de cada barrido, salta los bytes de relleno (FF00) y las
 * marcas de reinicio (RST0–7), que son lo único con FF que puede aparecer ahí. Sin EOI, la foto llega hasta el final.
 * Lo que algunos celulares pegan después (el video de una foto en movimiento, otras imágenes) no es parte de la foto y
 * puede traer su propia ubicación: no se copia.
 */
function finDeLaFoto(view: DataView, sos: number): number {
    let i = sos;
    while (i + 1 < view.byteLength) {
        const marca = view.getUint16(i);
        if (marca === 0xFFD9) return i + 2;
        if (marca === 0xFFFF) { i++; continue; } // FF de relleno entre segmentos
        if ((marca & 0xFF00) !== 0xFF00 || i + 3 >= view.byteLength) return view.byteLength;
        i += 2 + view.getUint16(i + 2);
        if (marca !== 0xFFDA) continue;
        while (i + 1 < view.byteLength) {
            if (view.getUint8(i) !== 0xFF) { i++; continue; }
            const b = view.getUint8(i + 1);
            if (b === 0x00 || (b >= 0xD0 && b <= 0xD7)) { i += 2; continue; }
            if (b === 0xFF) { i++; continue; } // FF de relleno antes de una marca
            break; // una marca: la lee la vuelta de afuera
        }
    }
    return view.byteLength;
}

/**
 * Los APPn y comentarios que se quedan: solo los técnicos, que no dicen nada de quien sacó la foto y hacen falta para
 * mostrarla bien: APP0 JFIF, APP2 con el perfil de color y APP14 de Adobe (cómo leer los colores en CMYK). El resto se
 * quita: EXIF y XMP (APP1), IPTC (APP13), MPF (APP2, anuncia imágenes pegadas al final), lo que cada marca guarda en
 * otros APPn (Samsung en APP4: sensor e identificador único; C2PA en APP11: autor y lugar) y los comentarios (COM).
 */
function seQuedaEnLaCopia(view: DataView, offset: number, marker: number): boolean {
    if (marker === 0xFFFE) return false;
    if (marker < 0xFFE0 || marker > 0xFFEF) return true; // tablas y cabecera de la imagen
    if (marker === 0xFFE0) return tieneId(view, offset, "JFIF\0") || tieneId(view, offset, "JFXX\0");
    if (marker === 0xFFE2) return tieneId(view, offset, "ICC_PROFILE\0");
    if (marker === 0xFFEE) return tieneId(view, offset, "Adobe");
    return false;
}

function unir(partes: (ArrayBuffer | Uint8Array)[]): ArrayBuffer {
    const salida = new Uint8Array(partes.reduce((n, p) => n + p.byteLength, 0));
    let o = 0;
    for (const p of partes) { salida.set(p instanceof Uint8Array ? p : new Uint8Array(p), o); o += p.byteLength; }
    return salida.buffer;
}

/** JPEG sin EXIF, XMP, IPTC ni comentarios. La orientación se vuelve a escribir sola: sin ella, una foto vertical se ve acostada. */
function limpiarJpeg(buffer: ArrayBuffer, orientacion: number): ArrayBuffer {
    const view = new DataView(buffer), partes: ArrayBuffer[] = [buffer.slice(0, 2)];
    let o = 2, imagen = false;
    while (o + 4 <= view.byteLength) {
        const marca = view.getUint16(o);
        if (marca === 0xFFFF) { o++; continue; } // FF de relleno entre segmentos
        if ((marca & 0xFF00) !== 0xFF00) break;
        if (marca === 0xFFDA) { partes.push(buffer.slice(o, finDeLaFoto(view, o))); imagen = true; break; } // hasta su EOI; lo pegado después no
        const fin = o + 2 + view.getUint16(o + 2);
        if (seQuedaEnLaCopia(view, o, marca)) partes.push(buffer.slice(o, fin));
        o = fin;
    }
    if (!imagen) throw new Error("JPEG cortado");
    if (orientacion >= 2 && orientacion <= 8) {
        // Tras SOI, o tras el APP0 (JFIF) si lo hay, que debe ir primero.
        const primero = new Uint8Array(partes[1]!);
        partes.splice(primero[0] === 0xFF && primero[1] === 0xE0 ? 2 : 1, 0, segmentoOrientacion(orientacion).buffer);
    }
    return unir(partes);
}

/** iCCP se queda: es el perfil de color, y sin él una captura en Display P3 se ve con otros colores. */
const PNG_FUERA = new Set(["tEXt", "iTXt", "zTXt", "eXIf", "tIME", "pHYs", "caBX"]);
function limpiarPng(buffer: ArrayBuffer): ArrayBuffer {
    const partes: ArrayBuffer[] = [buffer.slice(0, 8)];
    for (const b of bloquesPng(new DataView(buffer))) if (!PNG_FUERA.has(b.tipo)) partes.push(buffer.slice(b.desde, b.fin));
    return unir(partes);
}

/**
 * WebP: quita los bloques EXIF, XMP y C2PA del contenedor RIFF sin tocar la imagen (antes se recomprimía con el lienzo).
 */
function limpiarWebp(buffer: ArrayBuffer): ArrayBuffer {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const fourcc = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
    if (bytes.length < 12 || fourcc(0) !== "RIFF" || fourcc(8) !== "WEBP") throw new Error("No es un WebP");
    const fin = Math.min(bytes.length, 8 + view.getUint32(4, true));
    const partes: Uint8Array[] = [];
    let offset = 12;
    while (offset + 8 <= fin) {
        const tipo = fourcc(offset);
        const tamano = view.getUint32(offset + 4, true);
        const siguiente = offset + 8 + tamano + (tamano % 2);
        if (siguiente > fin + 1) throw new Error("WebP cortado"); // mejor avisar que entregar una copia con sus datos
        if (tipo !== "EXIF" && tipo !== "XMP " && tipo !== "C2PA") {
            const parte = bytes.slice(offset, Math.min(siguiente, fin));
            // VP8X anuncia qué bloques trae: se apagan las banderas de EXIF (0x08) y XMP (0x04).
            if (tipo === "VP8X" && parte.length > 8) parte[8] &= ~(0x08 | 0x04);
            partes.push(parte);
        }
        offset = siguiente;
    }
    const total = 12 + partes.reduce((suma, parte) => suma + parte.length, 0);
    const salida = new Uint8Array(total);
    salida.set(bytes.subarray(0, 12));
    new DataView(salida.buffer).setUint32(4, total - 8, true);
    let pos = 12;
    for (const parte of partes) { salida.set(parte, pos); pos += parte.length; }
    return salida.buffer;
}

/** La copia sin datos, y la comprobación: se vuelve a leer y no puede quedar nada, salvo la orientación. */
export function limpiarFoto(buffer: ArrayBuffer): { limpia: ArrayBuffer; conservaOrientacion: boolean } {
    const firma = new DataView(buffer).getUint32(0), { orientacion } = leerFoto(buffer);
    const esJpeg = firma >>> 16 === 0xFFD8, limpia = esJpeg ? limpiarJpeg(buffer, orientacion) : firma === 0x89504E47 ? limpiarPng(buffer) : limpiarWebp(buffer);
    const queda = leerFoto(limpia);
    if (queda.gps || queda.ia || queda.credenciales || queda.datos.some((d) => d.nombre !== "Orientación")) throw new Error("La copia todavía trae datos");
    return { limpia, conservaOrientacion: esJpeg && orientacion > 1 };
}
