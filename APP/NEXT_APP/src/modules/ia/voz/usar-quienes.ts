import { RUTAS_IA } from "@/lib/ia";
import { escuchar, type Modelos, type Pedazo } from "./quienes";

type Mensaje =
    | { tipo: "progreso"; cargado: number; total: number }
    | { tipo: "listo" }
    | { tipo: "salida"; id: number; datos: Float32Array }
    | { tipo: "error"; id?: number; mensaje: string };

/** Abre el Worker de las voces, escucha el audio y lo cierra: se usa una vez por grabación. `senal` lo corta a la mitad. */
export async function escucharVoces(audio: Float32Array, senal: AbortSignal, alBajar: (bytes: number) => void, alAvanzar: (x: number) => void): Promise<Pedazo[]> {
    const w = new Worker(RUTAS_IA.workerQuienes, { type: "module" }), esperan = new Map<number, { ok: (d: Float32Array) => void; mal: (e: Error) => void }>();
    let siguiente = 0, caer: (e: Error) => void = () => {};
    const caida = new Promise<never>((_, mal) => { caer = (e) => { mal(e); esperan.forEach((x) => x.mal(e)); esperan.clear(); }; });
    caida.catch(() => {});
    const cortar = () => caer(new DOMException("cortado", "AbortError"));
    senal.addEventListener("abort", cortar);
    w.addEventListener("error", () => caer(new Error("no se pudo cargar")));
    try {
        await Promise.race([caida, new Promise<void>((ok, mal) => {
            w.addEventListener("message", ({ data: m }: MessageEvent<Mensaje>) => {
                if (m.tipo === "progreso") alBajar(m.cargado);
                else if (m.tipo === "listo") ok();
                else if (m.tipo === "salida") { esperan.get(m.id)?.ok(m.datos); esperan.delete(m.id); }
                else if (m.tipo === "error") { const e = new Error(m.mensaje); if (m.id === undefined) mal(e); else { esperan.get(m.id)?.mal(e); esperan.delete(m.id); } }
            });
            w.postMessage({ tipo: "cargar" });
        })]);
        const pedir = (m: object, pasar: Transferable[]) => new Promise<Float32Array>((ok, mal) => { if (senal.aborted) return mal(new DOMException("cortado", "AbortError")); const id = siguiente++; esperan.set(id, { ok, mal }); w.postMessage({ ...m, id }, pasar); });
        const modelos: Modelos = {
            segmentar: (a) => pedir({ tipo: "segmentar", audio: a }, [a.buffer]),
            huella: (bandas, cuadros) => pedir({ tipo: "huella", bandas, cuadros }, [bandas.buffer]),
        };
        return await escuchar(audio, modelos, alAvanzar);
    } finally {
        senal.removeEventListener("abort", cortar);
        w.terminate();
    }
}
