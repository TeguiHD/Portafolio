import type { Tarjeta } from "./calendario";
import type { Mazo } from "./mazo";

/** La copia en un archivo: todo lo guardado, con el calendario de cada tarjeta. */
const FORMATO = "devnico-repaso", MAX = 20_000;
export interface Copia { mazos: Mazo[]; tarjetas: Tarjeta[] }
export const aTexto = (c: Copia) => JSON.stringify({ formato: FORMATO, version: 1, ...c });

const texto = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const numero = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const fecha = (v: unknown) => { const d = typeof v === "string" ? new Date(v) : null; return d && Number.isFinite(d.getTime()) ? d : null; };
const ESTADOS = ["new", "learning", "review", "relearning"];

/** Un archivo puede venir de cualquier parte: solo entra lo que calza, campo por campo. null si no es una copia de aquí. */
export function deTexto(t: string): Copia | null {
    let d: { formato?: unknown; mazos?: unknown; tarjetas?: unknown }; try { d = JSON.parse(t); } catch { return null; }
    if (d?.formato !== FORMATO || !Array.isArray(d.mazos) || !Array.isArray(d.tarjetas) || d.tarjetas.length > MAX || d.mazos.length > 500) return null;
    const mazos: Mazo[] = [], hay = new Set<string>();
    for (const m of d.mazos as Partial<Mazo>[]) if (m && texto(m.id, 64) && texto(m.nombre, 120) && numero(m.creado)) { hay.add(m.id); mazos.push({ id: m.id, nombre: m.nombre, creado: m.creado!, ...(texto(m.prueba, 10) && /^\d{4}-\d\d-\d\d$/.test(m.prueba) ? { prueba: m.prueba } : {}) }); }
    const tarjetas: Tarjeta[] = [];
    for (const x of d.tarjetas as (Partial<Tarjeta> & { cuando?: Record<string, unknown> })[]) {
        const c = x?.cuando as Record<string, unknown> | undefined, vence = fecha(c?.dueAt), vista = c?.lastReviewAt === null ? null : fecha(c?.lastReviewAt);
        if (!x || !c || !texto(x.id, 64) || !texto(x.mazo, 64) || !hay.has(x.mazo) || !texto(x.frase, 2000) || !Number.isInteger(x.de) || !Number.isInteger(x.a) || !(x.de! >= 0 && x.a! > x.de! && x.a! <= x.frase.length)) continue;
        if (!vence || (c.lastReviewAt !== null && !vista) || !ESTADOS.includes(String(c.scheduleStatus)) || !["stability", "stabilityFast", "difficulty", "state", "reps", "lapses", "scheduledDays", "learningStep"].every((k) => numero(c[k])) || !texto(c.cardId, 64)) continue;
        const cuando = { stability: c.stability, stabilityFast: c.stabilityFast, difficulty: c.difficulty, state: c.state, scheduleStatus: c.scheduleStatus, dueAt: vence, lastReviewAt: vista, cardId: c.cardId, reps: c.reps, lapses: c.lapses, scheduledDays: c.scheduledDays, learningStep: c.learningStep } as Tarjeta["cuando"];
        tarjetas.push({ id: x.id, mazo: x.mazo, orden: numero(x.orden) ? x.orden! : tarjetas.length, frase: x.frase, de: x.de!, a: x.a!, cuando, ...(texto(x.estreno, 10) ? { estreno: x.estreno } : {}) });
    }
    return { mazos, tarjetas };
}

/** Para Anki: una línea por tarjeta, con el hueco como lo escribe Anki (Cloze). */
export function paraAnki(m: Mazo, l: readonly Tarjeta[]): string {
    const limpia = (t: string) => t.replace(/[\t\n\r]+/g, " ").replace(/\{\{/g, "{ {").replace(/\}\}/g, "} }").replace(/::/g, ": :");
    return ["#separator:tab", "#html:false", "#notetype:Cloze", `#deck:${limpia(m.nombre)}`, ...l.map((t) => `${limpia(t.frase.slice(0, t.de))}{{c1::${limpia(t.frase.slice(t.de, t.a))}}}${limpia(t.frase.slice(t.a))}`)].join("\n") + "\n";
}
