import type { Anotado } from "./guardado";
import { cuenta } from "./oido";

/**
 * La bitácora de «Oído»: junta los ratos en que se estuvo escuchando con lo que sonó, para ver una noche entera de una mirada.
 * Sin los ratos, una hora en silencio y una hora con el micrófono apagado se verían igual.
 */
export interface Rato { /** Milisegundos. */ de: number; a: number }
export interface Jornada {
    de: number; a: number; sucesos: Anotado[];
    /** En qué momentos, entre medio, no se estuvo escuchando. */
    cortes: Rato[];
    /** Milisegundos escuchados, o null si lo anotado es de antes de que se guardaran los ratos. */
    escuchado: number | null;
}
/** Entre dos ratos, hasta esto es el mismo rato (el navegador se demoró) y desde esto ya es otra jornada. */
const MISMO = 60_000, OTRA = 3 * 3_600_000, MAX_RATOS = 200;

export function alargar(l: Rato[], de: number, a: number): Rato[] { const otros = l.at(-1)?.de === de ? l.slice(0, -1) : l; return [...otros, { de, a }].slice(-MAX_RATOS); }
export const sanearRatos = (x: unknown): Rato[] => Array.isArray(x) ? x.filter((r): r is Rato => Number.isFinite(r?.de) && Number.isFinite(r?.a) && r.a >= r.de).map(({ de, a }) => ({ de, a })).slice(-MAX_RATOS) : [];

/** De la más nueva a la más vieja. */
export function jornadas(ratos: Rato[], sucesos: Anotado[]): Jornada[] {
    const piezas = [...ratos.map((r) => ({ ...r, s: null as Anotado | null })), ...sucesos.map((s) => ({ de: s.t, a: s.t + s.dura * 1000, s }))].sort((x, y) => x.de - y.de), sale: Jornada[] = [];
    let oidos: Rato[] = [];
    const cerrar = () => {
        const j = sale.at(-1); if (!j || !oidos.length) return;
        j.escuchado = oidos.reduce((n, r) => n + r.a - r.de, 0); j.cortes = oidos.slice(1).flatMap((r, i) => (r.de - oidos[i]!.a > MISMO ? [{ de: oidos[i]!.a, a: r.de }] : []));
        // Lo que tarda menos de un minuto en volver no es un corte: cuenta como escuchado.
        j.escuchado += oidos.slice(1).reduce((n, r, i) => { const v = r.de - oidos[i]!.a; return n + (v > 0 && v <= MISMO ? v : 0); }, 0);
    };
    for (const p of piezas) {
        let j = sale.at(-1);
        if (!j || p.de - j.a >= OTRA) { cerrar(); oidos = []; j = { de: p.de, a: p.a, sucesos: [], cortes: [], escuchado: null }; sale.push(j); }
        j.a = Math.max(j.a, p.a);
        if (p.s) j.sucesos.push(p.s); else { const u = oidos.at(-1); if (u && p.de <= u.a) u.a = Math.max(u.a, p.a); else oidos.push({ de: p.de, a: p.a }); }
    }
    cerrar();
    return sale.reverse();
}

/** Un pedazo de la línea, de 0 a 1. */
export interface Tramo { de: number; a: number; n: number }
export interface Fila { clave: string; nombre: string; n: number; tramos: Tramo[] }
/** Lo que quedaría a menos de esto en la línea (unos 3 píxeles) se dibuja junto. */
const JUNTO = 0.005;
export function filas(j: Jornada): Fila[] {
    const largo = Math.max(1, j.a - j.de), en = (t: number) => Math.min(1, Math.max(0, (t - j.de) / largo));
    return cuenta(j.sucesos).map((f) => {
        const tramos: Tramo[] = [];
        for (const s of j.sucesos.filter((x) => x.clave === f.clave).sort((x, y) => x.t - y.t)) {
            const de = Math.min(en(s.t), 1 - 1e-6), a = Math.max(en(s.t + s.dura * 1000), de + 1e-6), u = tramos.at(-1);
            if (u && de - u.a < JUNTO) { u.a = Math.max(u.a, a); u.n++; } else tramos.push({ de, a, n: 1 });
        }
        return { ...f, tramos };
    });
}
/** Dónde cae cada corte en la línea. */
export const huecos = (j: Jornada): Tramo[] => { const largo = Math.max(1, j.a - j.de); return j.cortes.map((c) => ({ de: (c.de - j.de) / largo, a: (c.a - j.de) / largo, n: 1 })); };

const CADA = [5, 10, 15, 30, 60, 120, 180, 240, 360].map((m) => m * 60_000);
const reloj = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Las horas redondas que caben bajo la línea, seis a lo más. */
export function horas(j: Jornada): { x: number; texto: string }[] {
    const largo = j.a - j.de, cada = CADA.find((c) => largo / c <= 5) ?? CADA.at(-1)!, d = new Date(j.de), sale: { x: number; texto: string }[] = [];
    d.setHours(0, 0, 0, 0); const base = d.getTime();
    for (let t = base + Math.ceil((j.de - base) / cada) * cada; t <= j.a && sale.length < 6; t += cada) sale.push({ x: (t - j.de) / Math.max(1, largo), texto: reloj.format(t) });
    return sale.length ? sale : [{ x: 0, texto: reloj.format(j.de) }];
}
const largo = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long" });
export function nombreJornada(j: Jornada, ahora: Date): string {
    const de = new Date(j.de), medianoche = new Date(ahora); medianoche.setHours(0, 0, 0, 0); const ayer = new Date(medianoche); ayer.setDate(ayer.getDate() - 1);
    const dia = largo.format(de).replace(",", ""), cuando = j.de >= medianoche.getTime() ? "Hoy" : j.de < ayer.getTime() ? dia[0]!.toUpperCase() + dia.slice(1) : de.getHours() >= 18 ? "Anoche" : "Ayer";
    return `${cuando}, de ${reloj.format(de)} a ${reloj.format(j.a)}`;
}
