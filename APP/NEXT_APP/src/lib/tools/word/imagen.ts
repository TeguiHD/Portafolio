import { convierteSolo, heicAJpg } from "@/lib/tools/heic";
import { BYTES_CABECERA, formatoPorBytes } from "@/lib/tools/firmas-imagen";

const LADO = 2400, PESO = 9 * 1024 * 1024;

/** Deja una imagen lista para un Word: JPG o PNG, derecha y de un tamaño razonable. Word no abre WebP, HEIC ni AVIF en todas sus versiones. */
export async function paraWord(f: File): Promise<File> {
    const tipo = formatoPorBytes(new Uint8Array(await f.slice(0, BYTES_CABECERA).arrayBuffer()));
    if (!tipo) throw new Error("image must be a PNG or JPEG");
    const foto = tipo === "image/heic" && !convierteSolo() ? await heicAJpg(f) : f, mapa = await createImageBitmap(foto, { imageOrientation: "from-image" });
    try {
        const chica = Math.max(mapa.width, mapa.height) <= LADO && f.size <= PESO;
        // Un JPG de cámara guarda su giro aparte y Word lo respeta a medias: se vuelve a dibujar ya derecho.
        if (chica && tipo === "image/png") return f;
        const k = Math.min(1, LADO / Math.max(mapa.width, mapa.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(mapa.width * k)); c.height = Math.max(1, Math.round(mapa.height * k));
        const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(mapa, 0, 0, c.width, c.height);
        const conFondo = tipo !== "image/jpeg" && tipo !== "image/heic", sale = conFondo ? "image/png" : "image/jpeg";
        const b = await new Promise<Blob | null>((si) => c.toBlob(si, sale, 0.9)); c.width = c.height = 0;
        if (!b) throw new Error("image could not be decoded");
        return new File([b], f.name.replace(/\.[^.]+$/, "") + (conFondo ? ".png" : ".jpg"), { type: sale });
    } finally { mapa.close(); }
}
