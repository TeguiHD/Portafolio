import type { Caja } from "./censura";

/** Busca caras en su propio hilo (public/ia/caras.worker.js). La primera vez baja unos 14 MB, casi todo el motor; la foto no sale del equipo. */
const RUTA = "/ia/caras.worker.js?v=a3afc1b4", ESPERA_MS = 90_000, OCIO_MS = 30_000;
/** La foto se mira dos veces: chica, para las caras grandes, y más grande, para las del fondo. */
const LADOS = [640, 1600];

let hilo: Worker | null = null, ocio: number | undefined, numero = 0;
const cerrar = () => { hilo?.terminate(); hilo = null; };

function vista(foto: CanvasImageSource, ancho: number, alto: number, lado: number) {
    const escala = Math.min(lado / Math.max(ancho, alto), 2), w = Math.max(1, Math.round(ancho * escala)), h = Math.max(1, Math.round(alto * escala)), lienzo = document.createElement("canvas");
    lienzo.width = Math.ceil(w / 32) * 32; lienzo.height = Math.ceil(h / 32) * 32;
    const g = lienzo.getContext("2d", { willReadFrequently: true }); if (!g) throw new Error("sin lienzo");
    g.fillStyle = "#000"; g.fillRect(0, 0, lienzo.width, lienzo.height); g.drawImage(foto, 0, 0, w, h);
    const r = { ancho: lienzo.width, alto: lienzo.height, escala, pixeles: g.getImageData(0, 0, lienzo.width, lienzo.height).data };
    lienzo.width = lienzo.height = 0; return r;
}

export async function buscarCaras(foto: CanvasImageSource, ancho: number, alto: number): Promise<Caja[]> {
    window.clearTimeout(ocio);
    const lados = LADOS.filter((l, i) => !i || Math.max(ancho, alto) > LADOS[0]!), vistas = lados.map((l) => vista(foto, ancho, alto, Math.min(l, Math.max(ancho, alto, LADOS[0]!))));
    const w = (hilo ??= new Worker(RUTA, { type: "module" })), id = ++numero;
    try {
        return await new Promise<Caja[]>((ok, mal) => {
            const reloj = window.setTimeout(() => { cerrar(); mal(new Error("tardó demasiado")); }, ESPERA_MS);
            const listo = (hacer: () => void) => { window.clearTimeout(reloj); w.removeEventListener("message", oir); w.removeEventListener("error", falla); hacer(); };
            const oir = (e: MessageEvent<{ id: number; caras?: Caja[]; mal?: string }>) => { if (e.data.id === id) listo(() => (e.data.caras ? ok(e.data.caras) : mal(new Error(e.data.mal)))); };
            const falla = () => { cerrar(); listo(() => mal(new Error("no partió"))); };
            w.addEventListener("message", oir); w.addEventListener("error", falla); w.postMessage({ id, vistas }, vistas.map((v) => v.pixeles.buffer));
        });
    } finally { window.clearTimeout(ocio); ocio = window.setTimeout(cerrar, OCIO_MS); }
}
