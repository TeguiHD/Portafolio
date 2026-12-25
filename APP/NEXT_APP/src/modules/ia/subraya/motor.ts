import { RUTAS_IA } from "@/lib/ia";
import { DIMENSION } from "./buscar";

type Mensaje = { tipo: "progreso"; cargado: number; total: number } | { tipo: "listo" } | { tipo: "numeros"; id: number; datos: Float32Array } | { tipo: "error"; id?: number; mensaje: string };

/** Los hilos que leen: uno para una pregunta, hasta tres para un documento largo. El primero baja los modelos; los demás los sacan del caché del navegador. */
export class Motor {
    private hilos: Worker[] = [];
    private numero = 0;
    private cerrado = false;
    /** Avisa solo lo bajado: el motor viaja comprimido y sin su largo, así que el total que suma el Worker queda corto. */
    constructor(private alBajar: (cargado: number) => void) {}

    get abierto() { return this.hilos.length > 0; }
    static cuantos(textos: number) {
        const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory, n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
        return Math.max(1, Math.min(mem !== undefined && mem <= 4 ? 1 : n, Math.ceil(textos / 5)));
    }
    private pedir(w: Worker, m: object, espera: "listo" | "numeros"): Promise<Mensaje> {
        const id = ++this.numero;
        return new Promise((ok, mal) => {
            const quitar = () => { w.removeEventListener("message", oir); w.removeEventListener("error", caer); };
            const oir = (e: MessageEvent<Mensaje>) => { const r = e.data; if (r.tipo === "error" && (r.id === id || r.id === undefined)) { quitar(); mal(new Error(r.mensaje)); } else if (r.tipo === espera && (r.tipo !== "numeros" || r.id === id)) { quitar(); ok(r); } };
            const caer = () => { quitar(); mal(new Error("sin modelo")); };
            w.addEventListener("message", oir); w.addEventListener("error", caer); w.postMessage({ ...m, id });
        });
    }
    private async abrir(n: number): Promise<Worker[]> {
        const nuevo = async (primero: boolean) => {
            const w = new Worker(RUTAS_IA.workerSubraya, { type: "module" }), oir = (e: MessageEvent<Mensaje>) => { if (e.data.tipo === "progreso") this.alBajar(e.data.cargado); };
            if (primero) w.addEventListener("message", oir);
            try { await this.pedir(w, { tipo: "cargar" }, "listo"); } catch (e) { w.terminate(); throw e; } finally { w.removeEventListener("message", oir); }
            if (this.cerrado) { w.terminate(); throw new Error("cerrado"); }
            this.hilos.push(w);
        };
        if (!this.hilos.length) await nuevo(true);
        // Si no alcanza la memoria para otro hilo, se sigue con los que hay.
        if (this.hilos.length < n) await Promise.allSettled(Array.from({ length: n - this.hilos.length }, () => nuevo(false)));
        return this.hilos.slice(0, n);
    }
    /** Reparte los textos entre los hilos y junta lo que devuelven, `por` números cada uno. Si `sigue` dice que no, devuelve null. */
    private async repartir(textos: readonly string[], por: number, m: object, tanda: number, alAvanzar?: (hechos: number) => void, sigue: () => boolean = () => true): Promise<Float32Array | null> {
        const hilos = await this.abrir(Motor.cuantos(textos.length)), sale = new Float32Array(textos.length * por);
        let va = 0, hechos = 0;
        await Promise.all(hilos.map(async (w) => {
            while (va < textos.length && sigue()) {
                const de = va; va += tanda;
                const r = await this.pedir(w, { ...m, textos: textos.slice(de, de + tanda) }, "numeros") as Extract<Mensaje, { tipo: "numeros" }>;
                sale.set(r.datos, de * por); hechos += r.datos.length / por; alAvanzar?.(hechos);
            }
        }));
        return hechos === textos.length ? sale : null;
    }
    /** Las huellas de los textos, en su orden. */
    leer(textos: readonly string[], clase: "passage" | "query", alAvanzar?: (hechos: number) => void, sigue?: () => boolean) { return this.repartir(textos, DIMENSION, { tipo: "leer", clase }, 4, alAvanzar, sigue); }
    /** Qué tan bien responde cada texto a la pregunta. */
    releer(pregunta: string, textos: readonly string[], sigue?: () => boolean) { return this.repartir(textos, 1, { tipo: "releer", pregunta }, 2, undefined, sigue); }
    cerrar() { this.cerrado = true; for (const w of this.hilos) w.terminate(); this.hilos = []; }
}
