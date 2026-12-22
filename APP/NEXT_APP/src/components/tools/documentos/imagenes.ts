import type { ImagenPdf } from "@/lib/tools/pdf/documento";

/**
 * Prepara una imagen para meterla en un PDF. Un JPEG derecho entra tal cual, sin perder calidad; el resto pasa por un
 * canvas, que además aplica el giro que anotan los teléfonos (en un PDF ese dato se ignora y la foto quedaría acostada).
 */
export async function prepararImagen(archivo: File, { giro = 0, maxLado = 3000 }: { giro?: number; maxLado?: number } = {}): Promise<ImagenPdf> {
    const bytes = new Uint8Array(await archivo.arrayBuffer()), jpg = bytes[0] === 0xff && bytes[1] === 0xd8, png = bytes[0] === 0x89 && bytes[1] === 0x50;
    const mapa = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    try {
        const chica = Math.max(mapa.width, mapa.height) <= maxLado;
        if (!giro && chica && jpg && !(await giraPorExif(bytes))) return { bytes, tipo: "jpg" };
        const e = Math.min(1, maxLado / Math.max(mapa.width, mapa.height)), w = Math.round(mapa.width * e), h = Math.round(mapa.height * e), acostada = giro % 180 !== 0;
        const c = Object.assign(document.createElement("canvas"), { width: acostada ? h : w, height: acostada ? w : h }), g = c.getContext("2d")!;
        // Los PNG con transparencia se guardan como PNG; las fotos, en JPEG.
        const transparente = png || archivo.type === "image/webp" || archivo.type === "image/gif" ? tieneTransparencia(mapa) : false;
        if (!transparente) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
        g.translate(c.width / 2, c.height / 2); g.rotate((giro * Math.PI) / 180); g.drawImage(mapa, -w / 2, -h / 2, w, h);
        const plano = png && w * h < 4e6, tipo = transparente || plano ? "png" : "jpg";
        const blob = await new Promise<Blob>((si, no) => c.toBlob((b) => (b ? si(b) : no(new Error("canvas"))), tipo === "png" ? "image/png" : "image/jpeg", 0.92));
        return { bytes: new Uint8Array(await blob.arrayBuffer()), tipo };
    } finally { mapa.close(); }
}

function tieneTransparencia(m: ImageBitmap): boolean {
    const c = new OffscreenCanvas(64, 64), g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(m, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data;
    for (let i = 3; i < d.length; i += 4) if (d[i]! < 250) return true;
    return false;
}

/** ¿Trae anotado un giro (Orientation distinto de 1)? Se busca la etiqueta 0x0112 en el primer segmento EXIF. */
async function giraPorExif(b: Uint8Array): Promise<boolean> {
    const v = new DataView(b.buffer, b.byteOffset, Math.min(b.length, 70_000));
    for (let i = 2; i + 12 < v.byteLength;) {
        if (v.getUint8(i) !== 0xff) return false;
        const m = v.getUint8(i + 1), largo = v.getUint16(i + 2);
        if (m === 0xe1 && v.getUint32(i + 4) === 0x45786966) {
            const t = i + 10, le = v.getUint16(t) === 0x4949, ifd = t + v.getUint32(t + 4, le);
            if (ifd + 2 > v.byteLength) return false;
            const n = v.getUint16(ifd, le);
            for (let k = 0; k < n && ifd + 14 + k * 12 <= v.byteLength; k++) if (v.getUint16(ifd + 2 + k * 12, le) === 0x0112) return v.getUint16(ifd + 10 + k * 12, le) > 1;
            return false;
        }
        if (m === 0xda) return false;
        i += 2 + largo;
    }
    return false;
}

/** Una imagen suelta convertida en un PDF de una página, para juntarla con otros. */
export async function fotoAPdf(archivo: File): Promise<File> {
    const { imagenesAPdf } = await import("@/lib/tools/pdf/documento");
    return new File([await imagenesAPdf([await prepararImagen(archivo)], { hoja: "carta", margen: 10 }) as BlobPart], archivo.name, { type: "application/pdf" });
}
