import { expect, test } from "@playwright/test";
import { exifDeEjemplo } from "../../src/lib/tools/foto-ejemplo";
import { leerFoto, limpiarFoto, loQueDice } from "../../src/lib/tools/metadatos-foto";

const bytes = (...partes: (string | number[] | Uint8Array)[]) => {
    const b = Buffer.concat(partes.map((p) => (typeof p === "string" ? Buffer.from(p, "utf8") : Buffer.from(p))));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const dato = (l: ReturnType<typeof leerFoto>, nombre: string) => l.datos.find((d) => d.nombre === nombre)?.valor;
/** Una foto mínima: SOI, los segmentos, y desde SOS hasta EOI. */
const FIN = [0xFF, 0xDA, 0, 2, 1, 2, 3, 0xFF, 0xD9];
const segmento = (marca: number, cuerpo: string | number[]) => { const c = Buffer.from(cuerpo as string); return Buffer.concat([Buffer.from([0xFF, marca, (c.length + 2) >> 8, (c.length + 2) & 255]), c]); };
const jpeg = (...segmentos: (Buffer | Uint8Array)[]) => bytes([0xFF, 0xD8], ...segmentos, FIN);
const bloque = (tipo: string, cuerpo: string | number[] | Uint8Array) => { const c = Buffer.from(cuerpo as string), n = Buffer.alloc(4); n.writeUInt32BE(c.length); return Buffer.concat([n, Buffer.from(tipo), c, Buffer.alloc(4)]); };
const png = (...bloques: Buffer[]) => bytes([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], bloque("IHDR", Buffer.alloc(13)), ...bloques, bloque("IDAT", [1, 2, 3]), bloque("IEND", []));
const webp = (...trozos: [string, string | Uint8Array][]) => {
    const cuerpo = Buffer.concat([["VP8X", new Uint8Array([0x0C, 0, 0, 0, 0, 0, 0, 0, 0, 0])] as [string, Uint8Array], ...trozos].map(([tipo, c]) => { const d = Buffer.from(c as string), n = Buffer.alloc(4); n.writeUInt32LE(d.length); return Buffer.concat([Buffer.from(tipo), n, d, Buffer.alloc(d.length % 2)]); }));
    const n = Buffer.alloc(4); n.writeUInt32LE(cuerpo.length + 4);
    return bytes("RIFF", n, "WEBP", cuerpo);
};
const IA = "<rdf:Description Iptc4xmpExt:DigitalSourceType=\"http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia\"/>";

test("la foto de ejemplo dice dónde, quién, cuándo y con qué", () => {
    const l = leerFoto(jpeg(exifDeEjemplo()));
    expect(l.gps!.latitude).toBeCloseTo(-33.437817, 5);
    expect(l.gps!.longitude).toBeCloseTo(-70.650478, 5);
    expect(l.gps!.altitude).toBe(570);
    expect([dato(l, "Marca"), dato(l, "Modelo"), dato(l, "Autor"), dato(l, "Tomada")]).toEqual(["Marca de ejemplo", "Celular X", "Francisca Ejemplo", "18-09-2026 16:42:10"]);
    expect([dato(l, "Exposición"), dato(l, "Apertura"), dato(l, "ISO"), dato(l, "Distancia focal")]).toEqual(["1/250 s", "f/1,8", "64", "26 mm"]);
    expect(loQueDice(l)).toEqual(["Dónde se tomó, con precisión de metros (a 570 m de altitud).", "Un nombre: Francisca Ejemplo.", "Cuándo se tomó: 18-09-2026 16:42:10.", "Con qué equipo: Marca de ejemplo Celular X."]);
});

test("las tildes de los nombres no se pierden, en UTF-8 ni en Latin-1", () => {
    const exif = exifDeEjemplo(), n = Buffer.from(exif).indexOf("Francisca Ejemplo");
    expect(dato(leerFoto(jpeg(exif)), "Programa")).toBe("Cámara 4.2");
    const antigua = exifDeEjemplo(); antigua.set(Buffer.from("José Ñandú\0", "latin1"), n);
    expect(dato(leerFoto(jpeg(antigua)), "Autor")).toBe("José Ñandú");
});

test("la copia limpia no trae nada y conserva la imagen", () => {
    const original = jpeg(exifDeEjemplo(), segmento(0xE1, `http://ns.adobe.com/xap/1.0/\0${IA}`), segmento(0xFE, "hecho por mí"), segmento(0xDB, [1, 2, 3])), { limpia } = limpiarFoto(original);
    expect(Buffer.from(limpia)).toEqual(Buffer.from(jpeg(segmento(0xDB, [1, 2, 3]))));
    expect(leerFoto(limpia).datos).toEqual([]);
});

test("PNG: textos, EXIF, la petición de la IA y las credenciales se leen y se quitan", () => {
    const original = png(bloque("eXIf", exifDeEjemplo().slice(10)), bloque("tEXt", "parameters\0un gato con sombrero"), bloque("iTXt", "Autor\0\0\0es\0Autor\0Ñandú"), bloque("caBX", "jumb c2pa"), bloque("iCCP", "perfil")), l = leerFoto(original);
    expect(l.gps).not.toBeNull();
    expect(l.ia).toBe("Trae escrita la petición con que se generó con IA.");
    expect(l.credenciales).toBe(true);
    expect(dato(l, "Texto «Autor»")).toBe("Ñandú");
    expect(Buffer.from(limpiarFoto(original).limpia)).toEqual(Buffer.from(png(bloque("iCCP", "perfil"))));
});

test("WebP: EXIF con y sin prefijo, y XMP con ubicación y marca de IA", () => {
    const tiff = exifDeEjemplo().slice(10);
    expect(dato(leerFoto(webp(["EXIF", tiff])), "Modelo")).toBe("Celular X");
    expect(dato(leerFoto(webp(["EXIF", exifDeEjemplo().slice(4)])), "Modelo")).toBe("Celular X");
    const original = webp(["VP8 ", "imagen"], ["XMP ", `${IA}<exif:GPSLatitude>33,26.934S</exif:GPSLatitude><exif:GPSLongitude>70,39.5W</exif:GPSLongitude>`]), l = leerFoto(original);
    expect(l.ia).toBe("Está marcada como creada con IA.");
    expect(l.gps!.latitude).toBeCloseTo(-33.4489, 4);
    const { limpia } = limpiarFoto(original);
    expect(Buffer.from(limpia).includes("XMP ")).toBe(false);
    expect(new Uint8Array(limpia)[20]! & 0x0C).toBe(0); // VP8X ya no anuncia EXIF ni XMP
});

test("IPTC: el autor y la ciudad que dejan los programas de prensa", () => {
    const campo = (n: number, t: string) => [0x1C, 2, n, 0, Buffer.byteLength(t), ...Buffer.from(t)];
    const l = leerFoto(jpeg(segmento(0xED, [...Buffer.from("Photoshop 3.0\0" + "8BIM\x04\x04\0\0\0\0\0\0", "latin1"), ...campo(80, "Ana Soto"), ...campo(90, "Valdivia")])));
    expect([dato(l, "Autor (IPTC)"), dato(l, "Ciudad (IPTC)")]).toEqual(["Ana Soto", "Valdivia"]);
});

test("un archivo cortado o armado para molestar no cuelga ni entrega una copia con datos", () => {
    const foto = Buffer.from(jpeg(exifDeEjemplo())), corta = foto.subarray(0, foto.length - FIN.length);
    const buf = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    expect(() => limpiarFoto(buf(corta))).toThrow();
    expect(() => limpiarFoto(bytes([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], [0xFF, 0xFF, 0xFF, 0xFF], "tEXt"))).toThrow();
    // Un IFD que se apunta a sí mismo: antes daba vueltas hasta la profundidad máxima.
    const circular = segmento(0xE1, [...Buffer.from("Exif\0\0"), 0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x69, 0x87, 4, 0, 1, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0]);
    expect(leerFoto(jpeg(circular)).datos).toEqual([]);
    // Cada byte del EXIF cambiado, uno por uno: nunca una excepción fuera de control ni una cadena enorme.
    for (let i = 6; i < exifDeEjemplo().length; i++) {
        const malo = exifDeEjemplo(); malo[i] = 0xFF;
        for (const d of leerFoto(jpeg(malo)).datos) expect(d.valor.length).toBeLessThan(600);
    }
});

test("0,0 no es un lugar: hay teléfonos que lo escriben cuando no tienen señal", () => {
    const sin = exifDeEjemplo(), v = new DataView(sin.buffer);
    let puestos = 0;
    for (let i = 0; i < sin.length - 8; i++) for (const n of [33, 26, 1614, 70, 39, 172]) if (v.getUint32(i, true) === n && [1, 100].includes(v.getUint32(i + 4, true))) { v.setUint32(i, 0, true); puestos++; }
    expect(puestos).toBeGreaterThanOrEqual(6);
    expect(leerFoto(jpeg(sin)).gps).toBeNull();
});
