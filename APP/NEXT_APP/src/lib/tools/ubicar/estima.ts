"use client";

import { RUTAS_IA } from "@/lib/ia";
import { porPais, ubica, type Candidato, type Respuesta } from "./region";
import { REGLA } from "./regla";

export interface Zona extends Respuesta { /** Códigos de dos letras, del más probable al menos. */ paises: string[] }
/** Lo que baja la primera vez, en MB: el modelo, los lugares y el motor. */
export const PESO_MB = 239;

type Llega = { tipo: "progreso"; cargado: number; total: number } | { tipo: "listo" } | { tipo: "visto"; id: number; lugares: Float32Array; paises: string } | { tipo: "error"; id?: number; mensaje: string };

/** Un Worker que vive mientras la página esté abierta: la segunda foto ya no espera al modelo. */
export function estimador() {
    let w: Worker | null = null, n = 0;
    return {
        mira: (foto: Blob, alBajar: (mb: number, listo: boolean) => void, senal: AbortSignal): Promise<Zona> => new Promise((bien, mal) => {
            const id = ++n, hilo = w ??= new Worker(RUTAS_IA.workerLugar, { type: "module" });
            const fin = () => { hilo.removeEventListener("message", llega); hilo.removeEventListener("error", cae); senal.removeEventListener("abort", corta); };
            const cae = () => { fin(); hilo.terminate(); if (w === hilo) w = null; mal(new Error("el hilo se cerró")); };
            const corta = () => { fin(); mal(new DOMException("cortado", "AbortError")); };
            const llega = (e: MessageEvent<Llega>) => {
                const m = e.data;
                if (m.tipo === "progreso") alBajar(m.cargado / 1e6, m.cargado / 1e6 > PESO_MB - 2);
                else if (m.tipo === "error" && (m.id === undefined || m.id === id)) { fin(); mal(new Error(m.mensaje)); }
                else if (m.tipo === "visto" && m.id === id) {
                    fin();
                    const c: Candidato[] = Array.from({ length: m.lugares.length / 3 }, (_, i) => ({ la: m.lugares[3 * i]!, lo: m.lugares[3 * i + 1]!, s: m.lugares[3 * i + 2]! }));
                    bien({ ...ubica(c, REGLA), paises: porPais(c, (i) => m.paises.slice(2 * i, 2 * i + 2).trim(), REGLA.T).map((p) => p.pais) });
                }
            };
            hilo.addEventListener("message", llega); hilo.addEventListener("error", cae); senal.addEventListener("abort", corta);
            hilo.postMessage({ tipo: "mirar", id, foto });
        }),
        cierra: () => { w?.terminate(); w = null; },
    };
}
