import { azarCon, barajar } from "@/modules/juegos/comun/azar";
import { COMUNAS, type Comuna } from "./datos";

/** Las preguntas de «¿Sabes cuánto sabes?» y sus cuentas. La respuesta correcta sale de los datos, no de una lista escrita a mano. */
export type Tema = "habitantes" | "sur" | "km2";
export interface Pregunta { tema: Tema; a: Comuna; b: Comuna; /** Cuál es la correcta. */ es: "a" | "b" }
export interface Respuesta { /** Lo que dijo estar de seguro, entre 0,5 y 1. */ seguro: number; bien: boolean; /** Qué se preguntó y qué dijo; falta en las guardadas antes del 25-12-2026. */ que?: { cuando: string; tema: Tema; a: string; b: string; elige: "a" | "b" } }
export const TANDA = 20, SEGURIDADES = [0.5, 0.6, 0.7, 0.8, 0.9, 1] as const;
export const ENUNCIADO: Record<Tema, string> = { habitantes: "¿Cuál tiene más habitantes?", sur: "¿Cuál queda más al sur?", km2: "¿Cuál es más grande en superficie?" };

/** Qué tan lejos están: ni empate técnico (el censo tiene ya unos años) ni una obviedad. */
function sirve(tema: Tema, a: Comuna, b: Comuna): boolean {
    if (a.region === b.region && tema === "sur") return Math.abs(a.latitud - b.latitud) > 0.25;
    if (tema === "sur") { const d = Math.abs(a.latitud - b.latitud); return d > 0.4 && d < 5; }
    const x = tema === "habitantes" ? a.habitantes / b.habitantes : a.km2 / b.km2, r = Math.max(x, 1 / x); return r > 1.35 && r < 9;
}
export function armar(semilla: number, cuantas = TANDA): Pregunta[] {
    const azar = azarCon(semilla), temas = barajar(Array.from({ length: cuantas }, (_, i): Tema => (["habitantes", "sur", "km2"] as const)[i % 3]), azar), usadas = new Set<string>();
    // Las más pobladas se conocen de nombre: las preguntas salen de las 200 primeras.
    const conocidas = [...COMUNAS].sort((p, q) => q.habitantes - p.habitantes).slice(0, 200), una = () => conocidas[Math.floor(azar() * conocidas.length)];
    return temas.map((tema) => {
        for (;;) {
            const a = una(), b = una(); if (a === b || usadas.has(a.nombre) || usadas.has(b.nombre) || !sirve(tema, a, b)) continue;
            usadas.add(a.nombre).add(b.nombre); const v = (c: Comuna) => (tema === "sur" ? -c.latitud : c[tema]);
            return { tema, a, b, es: v(a) > v(b) ? "a" : "b" };
        }
    });
}

export interface Tramo { seguro: number; n: number; bien: number }
export interface Cuenta { n: number; /** Promedio de lo que dijo. */ seguridad: number; acierto: number; /** Positivo: le sobra confianza. */ exceso: number; /** 0 es perfecto y 0,25 es decir siempre 50 %. */ brier: number; tramos: Tramo[]; /** Cuánto puede moverse el acierto solo por azar, con 95 %. */ margen: number }
export function contar(r: readonly Respuesta[]): Cuenta {
    const n = r.length, suma = (f: (x: Respuesta) => number) => r.reduce((s, x) => s + f(x), 0) / Math.max(1, n), seguridad = suma((x) => x.seguro), acierto = suma((x) => +x.bien);
    return {
        n, seguridad, acierto, exceso: seguridad - acierto, brier: suma((x) => (x.seguro - +x.bien) ** 2),
        tramos: SEGURIDADES.map((s) => { const d = r.filter((x) => Math.abs(x.seguro - s) < 0.01); return { seguro: s, n: d.length, bien: d.filter((x) => x.bien).length }; }),
        // Intervalo de Wilson: con pocas respuestas, el de libro da cero cuando se acierta todo.
        margen: n ? (1.96 * Math.sqrt((acierto * (1 - acierto)) / n + 1.96 ** 2 / (4 * n * n))) / (1 + 1.96 ** 2 / n) : 1,
    };
}
export function veredicto(c: Cuenta): string {
    const p = Math.round(Math.abs(c.exceso) * 100);
    if (Math.abs(c.exceso) <= Math.min(0.06, c.margen)) return "Sabes bastante bien cuánto sabes";
    const cuanto = `${p} ${p === 1 ? "punto" : "puntos"}`, claro = Math.abs(c.exceso) > c.margen;
    return c.exceso > 0 ? `Te sobra confianza: ${cuanto}${claro ? "" : ", aunque puede ser azar"}` : `Sabes más de lo que crees: ${cuanto}${claro ? "" : ", aunque puede ser azar"}`;
}
const num = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 0 });
export function valor(tema: Tema, c: Comuna): string {
    if (tema === "sur") return `${Math.abs(c.latitud).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}° sur`;
    return tema === "habitantes" ? `${num(c.habitantes)} habitantes` : `${num(c.km2)} km²`;
}

/** Las respuestas en filas para una planilla, una por pregunta. */
export function enFilas(r: readonly Respuesta[]): string[][] {
    return [["cuando", "pregunta", "opcion_a", "opcion_b", "eligio", "seguridad", "acerto"],
        ...r.map(({ seguro, bien, que }) => [que?.cuando ?? "", que ? ENUNCIADO[que.tema] : "", que?.a ?? "", que?.b ?? "", que ? que[que.elige] : "", String(seguro).replace(".", ","), bien ? "1" : "0"])];
}
