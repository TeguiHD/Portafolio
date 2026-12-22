/** Una foto de ejemplo con los datos que suele guardar un celular: se arma en el navegador, sin traer ninguna foto real. */

type Valor = string | number | [number, number][];
/** Un IFD de TIFF (little-endian): las entradas y, después, los valores que no caben en 4 bytes. */
function ifd(entradas: [tag: number, tipo: 1 | 2 | 3 | 4 | 5, valor: Valor][], inicio: number): Uint8Array {
    const cabeza = 2 + entradas.length * 12 + 4, fuera: number[] = [], b = new DataView(new ArrayBuffer(cabeza));
    b.setUint16(0, entradas.length, true);
    entradas.forEach(([tag, tipo, valor], i) => {
        const o = 2 + i * 12, datos = typeof valor === "string" ? [...new TextEncoder().encode(`${valor}\0`)]
            : typeof valor === "number" ? [valor & 255, (valor >> 8) & 255, (valor >> 16) & 255, valor >>> 24]
                : valor.flat().flatMap((n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24]);
        b.setUint16(o, tag, true); b.setUint16(o + 2, tipo, true);
        b.setUint32(o + 4, typeof valor === "string" ? datos.length : typeof valor === "number" ? 1 : valor.length, true);
        if (datos.length <= 4) datos.forEach((d, k) => b.setUint8(o + 8 + k, d));
        else { b.setUint32(o + 8, inicio + cabeza + fuera.length, true); fuera.push(...datos); if (fuera.length % 2) fuera.push(0); }
    });
    return new Uint8Array([...new Uint8Array(b.buffer), ...fuera]);
}

/** El segmento APP1 con el EXIF del ejemplo: la Plaza de Armas de Santiago, un nombre inventado y una fecha. */
export function exifDeEjemplo(): Uint8Array {
    const base = (exif: number, gps: number) => ifd([
        [0x010F, 2, "Marca de ejemplo"], [0x0110, 2, "Celular X"], [0x0131, 2, "Cámara 4.2"], [0x013B, 2, "Francisca Ejemplo"], [0x8769, 4, exif], [0x8825, 4, gps],
    ], 8);
    const largo = base(0, 0).length, toma = ifd([
        [0x829A, 5, [[1, 250]]], [0x829D, 5, [[18, 10]]], [0x8827, 3, 64], [0x9003, 2, "2026:09:18 16:42:10"], [0x920A, 5, [[26, 1]]],
    ], 8 + largo), lugar = ifd([
        [1, 2, "S"], [2, 5, [[33, 1], [26, 1], [1614, 100]]], [3, 2, "W"], [4, 5, [[70, 1], [39, 1], [172, 100]]], [5, 1, 0], [6, 5, [[570, 1]]],
    ], 8 + largo + toma.length);
    const tiff = [0x49, 0x49, 42, 0, 8, 0, 0, 0, ...base(8 + largo, 8 + largo + toma.length), ...toma, ...lugar], cuerpo = [...new TextEncoder().encode("Exif\0\0"), ...tiff];
    return new Uint8Array([0xFF, 0xE1, (cuerpo.length + 2) >> 8, (cuerpo.length + 2) & 255, ...cuerpo]);
}

/** Un cerro al atardecer, dibujado. */
function paisaje(tipo: "image/jpeg" | "image/png"): Promise<Blob> {
    const lienzo = document.createElement("canvas"), c = lienzo.getContext("2d");
    lienzo.width = 960; lienzo.height = 600;
    if (!c) throw new Error("Sin lienzo");
    const cielo = c.createLinearGradient(0, 0, 0, 600);
    cielo.addColorStop(0, "#24405c"); cielo.addColorStop(.55, "#e9a06f"); cielo.addColorStop(1, "#f6d9a8");
    c.fillStyle = cielo; c.fillRect(0, 0, 960, 600);
    c.fillStyle = "#fbe7c0"; c.beginPath(); c.arc(690, 300, 46, 0, 7); c.fill();
    for (const [color, puntos] of [["#5b5a72", [0, 400, 150, 270, 260, 350, 420, 210, 610, 380, 760, 290, 960, 410]], ["#2f3a4c", [0, 480, 210, 390, 400, 470, 590, 400, 780, 480, 960, 430]]] as [string, number[]][]) {
        c.fillStyle = color; c.beginPath(); c.moveTo(0, 600);
        for (let i = 0; i < puntos.length; i += 2) c.lineTo(puntos[i]!, puntos[i + 1]!);
        c.lineTo(960, 600); c.fill();
    }
    return new Promise<Blob>((listo, falla) => lienzo.toBlob((b) => (b ? listo(b) : falla(new Error("No se pudo dibujar"))), tipo, .85));
}

export const imagenDeEjemplo = async () => new File([await paisaje("image/png")], "imagen-de-ejemplo.png", { type: "image/png" });

/** El mismo dibujo como JPEG de celular, con el EXIF del ejemplo tras el SOI. */
export async function fotoDeEjemplo(): Promise<File> {
    const jpeg = await paisaje("image/jpeg");
    return new File([jpeg.slice(0, 2), exifDeEjemplo() as BlobPart, jpeg.slice(2)], "foto-de-ejemplo.jpg", { type: "image/jpeg" });
}
