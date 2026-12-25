import { azarCon, barajar } from "@/modules/juegos/comun/azar";
import { COMUNAS, type Comuna } from "../calibracion/datos";
import { OPCIONES, TANDA } from "./cuentas";

export * from "./cuentas";

/** Las preguntas de /investigacion/adivinar: cinco comunas, una correcta que sale de los datos del censo. */
export type Tema = "habitantes" | "sur" | "km2";
export interface Pregunta { tema: Tema; opciones: Comuna[]; /** Índice de la correcta. */ es: number }
export const ENUNCIADO: Record<Tema, string> = { habitantes: "¿Cuál tiene más habitantes?", sur: "¿Cuál queda más al sur?", km2: "¿Cuál es más grande en superficie?" };
const valor = (tema: Tema, c: Comuna) => (tema === "sur" ? -c.latitud : c[tema]);

/** Ni obvia ni un empate: la primera le gana a la segunda por un margen que se puede saber, pero no regalado. */
function sirve(tema: Tema, v: number[]): boolean {
    const o = [...v].sort((a, b) => b - a);
    if (new Set(o).size !== o.length) return false;
    return tema === "sur" ? o[0]! - o[1]! > 0.3 && o[0]! - o[1]! < 4 : o[0]! / o[1]! > 1.15 && o[0]! / o[1]! < 4;
}

export function armar(semilla: number, cuantas = TANDA): Pregunta[] {
    const azar = azarCon(semilla), usadas = new Set<string>();
    const conocidas = [...COMUNAS].sort((p, q) => q.habitantes - p.habitantes).slice(0, 200);
    const temas = barajar(Array.from({ length: cuantas }, (_, i): Tema => (["habitantes", "sur", "km2"] as const)[i % 3]), azar);
    return temas.map((tema) => {
        for (;;) {
            const libres = conocidas.filter((c) => !usadas.has(c.nombre)), opciones = barajar([...libres], azar).slice(0, OPCIONES), v = opciones.map((c) => valor(tema, c));
            if (!sirve(tema, v)) continue;
            for (const c of opciones) usadas.add(c.nombre);
            return { tema, opciones, es: v.indexOf(Math.max(...v)) };
        }
    });
}

/** `dichas`: el índice elegido o null si pasó; `correctas`: el de la correcta en cada pregunta. */
export function contar(dichas: readonly (number | null)[], correctas: readonly number[]) {
    let bien = 0, mal = 0, pasa = 0;
    dichas.forEach((d, i) => { if (d === null) pasa++; else if (d === correctas[i]) bien++; else mal++; });
    return { bien, mal, pasa };
}
