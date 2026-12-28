/**
 * Las caídas del servidor como casos. Que algo se levante solo no lo arregla: cada caída queda abierta hasta que una persona escriba
 * por qué pasó y qué cambió para que no se repita. Sin base ni archivos: se prueba solo.
 */
import { conMayuscula, duracion, nombrePieza, type Reinicio } from "@/lib/estado-servidor";

export type Que = Reinicio["que"] | "sin medir";
export interface Caso { id?: string; pieza: string; que: Que; inicio: Date; ultima: Date; veces: number; mal: number | null; vuelve: number | null; cerrada: boolean }
export interface Hueco { desde: Date; hasta: Date }

/** Lo mismo que vuelve a caerse antes de una hora es el mismo caso. */
const JUNTAS = 3_600_000;
/** La máquina se guarda cada cinco minutos y una publicación deja un hueco de diez: con veinte ya no hubo quien midiera. */
export const HUECO = 20 * 60_000;
const MINIMO = 10;
export const LARGO_NOTA = 2000;
const PESO: Record<Que, number> = { "se cerró y volvió": 0, reinicio: 1, "espera a la base": 2, "volvió a la versión anterior": 3, "no vuelve": 4, "sin medir": 5 };

/** Suma lo nuevo a los casos que ya hay. Se puede repetir con la misma lista: lo ya contado no cuenta dos veces. */
export function sumar(casos: readonly Caso[], reinicios: readonly Reinicio[], huecos: readonly Hueco[] = []): { nuevos: Caso[]; cambiados: Caso[] } {
    const nuevos: Caso[] = [], cambiados = new Set<Caso>(), todos = casos.map((c) => ({ ...c }));
    for (const r of [...reinicios].sort((a, b) => a.fecha.getTime() - b.fecha.getTime())) {
        // «Espera a la base» lo anota el sitio, pero la que falló fue la base.
        const pieza = r.que === "espera a la base" ? "portfolio-db" : r.pieza, t = r.fecha.getTime(), suyos = todos.filter((c) => c.pieza === pieza);
        if (suyos.some((c) => c.inicio.getTime() <= t && t <= c.ultima.getTime())) continue;
        const sigue = suyos.find((c) => !c.cerrada && t > c.ultima.getTime() && t - c.ultima.getTime() < JUNTAS);
        if (sigue) {
            Object.assign(sigue, { ultima: r.fecha, veces: sigue.veces + (r.que === "no vuelve" || r.que === "volvió a la versión anterior" ? 0 : 1), que: PESO[r.que] >= PESO[sigue.que] ? r.que : sigue.que, mal: r.mal ?? sigue.mal, vuelve: r.vuelve });
            if (sigue.id) cambiados.add(sigue);
        } else { const c: Caso = { pieza, que: r.que, inicio: r.fecha, ultima: r.fecha, veces: 1, mal: r.mal, vuelve: r.vuelve, cerrada: false }; todos.push(c); nuevos.push(c); }
    }
    for (const h of huecos) {
        const [a, b] = [h.desde.getTime(), h.hasta.getTime()];
        // Si ya hay un caso de entonces, el hueco es parte de él.
        if (b - a < HUECO || todos.some((c) => c.ultima.getTime() >= a - JUNTAS && c.inicio.getTime() <= b)) continue;
        const c: Caso = { pieza: "servidor", que: "sin medir", inicio: h.desde, ultima: h.hasta, veces: 1, mal: null, vuelve: Math.round((b - a) / 1000), cerrada: false }; todos.push(c); nuevos.push(c);
    }
    return { nuevos, cambiados: [...cambiados] };
}

type Dicho = Pick<Caso, "pieza" | "que" | "veces" | "mal" | "vuelve">;
/** Qué se cayó, en una frase corta. */
export function tituloCaida(c: Dicho): string {
    if (c.que === "sin medir") return "El servidor entero dejó de funcionar";
    return `${conMayuscula(nombrePieza(c.pieza))} ${c.que === "se cerró y volvió" ? "se cerró" : "dejó de responder"}`;
}
/** Cómo volvió, o que no volvió. */
export function vueltaCaida(c: Dicho): string {
    if (c.que === "sin medir") return `Estuvo ${duracion((c.vuelve ?? 0) * 1000)} sin medirse`;
    if (c.que === "no vuelve") return "No volvió con tres reinicios en una hora";
    if (c.que === "volvió a la versión anterior") return `Reiniciar no bastó. Funciona con la versión anterior${c.vuelve === null ? "" : `, que volvió en ${c.vuelve} s`}`;
    if (c.que === "espera a la base") return "No tiene reinicio automático: lo decide una persona";
    if (c.veces > 1) return `Pasó ${c.veces} veces con menos de una hora entre una y otra`;
    if (c.que === "se cerró y volvió") return "Volvió sin ayuda";
    return `Reinicio automático${c.mal ? ` a los ${c.mal} s` : ""}${c.vuelve === null ? ". No se vio volver" : `. Volvió en ${c.vuelve} s`}`;
}

/** Lo que se escribe para cerrar un caso. Las dos cosas: saber la causa sin cambiar nada deja la puerta abierta a que se repita. */
export function revisarNota(causa: string, prevencion: string): { causa: string; prevencion: string } | { error: string } {
    const [c, p] = [causa.trim(), prevencion.trim()];
    if (c.length < MINIMO) return { error: "Escribe por qué pasó. Si no se sabe, qué revisaste y qué descartaste." };
    if (p.length < MINIMO) return { error: "Escribe qué cambiaste para que no se repita o para enterarte antes." };
    if (c.length > LARGO_NOTA || p.length > LARGO_NOTA) return { error: `Cada texto admite hasta ${LARGO_NOTA.toLocaleString("es-CL")} caracteres.` };
    return { causa: c, prevencion: p };
}
