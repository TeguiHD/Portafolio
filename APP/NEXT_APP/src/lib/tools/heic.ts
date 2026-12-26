import { esP3 } from "./heif";

/**
 * Las fotos HEIC (iPhone, algunos Samsung) pasan a JPG para trabajarlas: Safari las abre solo; a los demás navegadores les
 * falta, y entonces se baja libheif (0,5 MB, una sola vez) y corre en su propio hilo. La foto no sale del equipo.
 */
const RUTA = "/ia/heic.worker.js?v=3e773ba6", ESPERA_MS = 60_000, OCIO_MS = 20_000;
/** Más allá, un lienzo de teléfono sale en blanco. */
const PIXELES_NATIVO = 16_000_000;

/** En iPhone y iPad el selector de fotos entrega JPG por su cuenta (con su ubicación) si la página no dice que acepta HEIC. */
export const convierteSolo = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

async function conElNavegador(archivo: File, calidad: number): Promise<Blob | null> {
    let mapa: ImageBitmap; try { mapa = await createImageBitmap(archivo); } catch { return null; }
    const k = Math.min(1, Math.sqrt(PIXELES_NATIVO / (mapa.width * mapa.height))), lienzo = document.createElement("canvas");
    lienzo.width = Math.round(mapa.width * k); lienzo.height = Math.round(mapa.height * k);
    lienzo.getContext("2d")?.drawImage(mapa, 0, 0, lienzo.width, lienzo.height); mapa.close();
    return new Promise((ok) => lienzo.toBlob(ok, "image/jpeg", calidad));
}

let hilo: Worker | null = null, ocio: number | undefined, numero = 0;
const cerrar = () => { hilo?.terminate(); hilo = null; };
async function conLibheif(archivo: File, calidad: number): Promise<Blob> {
    window.clearTimeout(ocio);
    const bytes = await archivo.arrayBuffer(), p3 = esP3(new DataView(bytes)), w = (hilo ??= new Worker(RUTA)), id = ++numero;
    try {
        return await new Promise<Blob>((ok, mal) => {
            const reloj = window.setTimeout(() => { cerrar(); mal(new Error("tardó demasiado")); }, ESPERA_MS);
            const listo = (hacer: () => void) => { window.clearTimeout(reloj); w.removeEventListener("message", oir); w.removeEventListener("error", falla); hacer(); };
            const oir = (e: MessageEvent<{ id: number; jpg?: Blob; mal?: string }>) => { if (e.data.id === id) listo(() => (e.data.jpg ? ok(e.data.jpg) : mal(new Error(e.data.mal)))); };
            const falla = () => { cerrar(); listo(() => mal(new Error("no se pudo cargar el decodificador"))); };
            w.addEventListener("message", oir); w.addEventListener("error", falla); w.postMessage({ id, bytes, p3, calidad }, [bytes]);
        });
    } finally { window.clearTimeout(ocio); ocio = window.setTimeout(cerrar, OCIO_MS); }
}

export async function heicAJpg(archivo: File, calidad = .95): Promise<File> {
    const jpg = (await conElNavegador(archivo, calidad)) ?? (await conLibheif(archivo, calidad));
    return new File([jpg], `${archivo.name.replace(/\.hei[cf]$/i, "") || "foto"}.jpg`, { type: "image/jpeg", lastModified: archivo.lastModified });
}
