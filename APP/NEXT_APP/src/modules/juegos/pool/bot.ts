import { copiar, hastaQuieta, lugarLibre, MX, MY, pegar, R, SAQUE_X, TRONERAS, type Bola, type Mesa, type Suceso, type Tiro } from "./motor";
import { cerrarTiro, legales, resumir, type Juego } from "./reglas";

/**
 * El bot de pool. Busca a qué tronera puede meter cada bola, juega cada idea en una copia de la mesa con la misma física y se
 * queda con la que mejor termina. El nivel le mueve la mano: apunta igual de bien, pero le pega con más o menos error.
 */
export type NivelBot = "facil" | "medio" | "dificil";
const NIVEL: Record<NivelBot, { error: number; fuerza: number; ideas: number; variantes: number; elige: number }> = {
    facil: { error: 0.024, fuerza: 0.14, ideas: 6, variantes: 1, elige: 3 }, medio: { error: 0.0085, fuerza: 0.07, ideas: 14, variantes: 2, elige: 1 }, dificil: { error: 0.0014, fuerza: 0.025, ideas: 26, variantes: 3, elige: 1 },
};
export interface Jugada { tiro: Tiro; /** Dónde deja la blanca, si la tiene en la mano. */ blanca: [number, number] | null }
interface Idea { dx: number; dy: number; v: number; alto: number; facil: number; blanca: [number, number] | null }

/** ¿Pasa una bola de A a B sin rozar a otra? */
function libre(m: Mesa, ax: number, ay: number, bx: number, by: number, sin: readonly number[], ancho = 2 * R): boolean {
    const dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / l, uy = dy / l;
    return m.bolas.every((b) => { if (b.fuera || sin.includes(b.n)) return true; const h = (b.x - ax) * ux + (b.y - ay) * uy; if (h < 0 || h > l) return true; return Math.abs((b.x - ax) * uy - (b.y - ay) * ux) > ancho * 0.995; });
}
/** Por dónde entra una bola en esa tronera, y con cuánta holgura según de dónde viene (0 a 1). */
function boca(t: number, b: Bola): { x: number; y: number; holgura: number } {
    const q = TRONERAS[t], medio = t % 3 === 1, x = medio ? 0 : Math.sign(q.x) * (MX - 0.012), y = medio ? Math.sign(q.y) * (MY + 0.012) : Math.sign(q.y) * (MY - 0.012);
    const dx = x - b.x, dy = y - b.y, l = Math.sqrt(dx * dx + dy * dy) || 1, k = medio ? Math.abs(dy) / l : (Math.abs(dx) / l + Math.abs(dy) / l) / Math.SQRT2;
    return { x, y, holgura: medio ? Math.max(0, (k - 0.5) * 2) : Math.max(0.1, (k - 0.6) * 2.5) };
}
/** Tiros directos desde donde está la blanca (o desde `desde`). */
function directos(j: Juego, cx: number, cy: number, blanca: [number, number] | null): Idea[] {
    const l: Idea[] = [];
    for (const n of legales(j)) {
        const b = j.mesa.bolas.find((q) => q.n === n)!;
        for (let t = 0; t < 6; t++) {
            const p = boca(t, b); if (p.holgura <= 0.02) continue;
            const ex = p.x - b.x, ey = p.y - b.y, e = Math.sqrt(ex * ex + ey * ey); if (e < 1e-6) continue;
            const ux = ex / e, uy = ey / e, gx = b.x - ux * 2 * R, gy = b.y - uy * 2 * R, dx = gx - cx, dy = gy - cy, d = Math.sqrt(dx * dx + dy * dy); if (d < 1e-4) continue;
            const corte = (dx * ux + dy * uy) / d; if (corte < 0.2) continue;
            if (!libre(j.mesa, b.x, b.y, p.x, p.y, [0, n]) || !libre(j.mesa, cx, cy, gx, gy, [0, n])) continue;
            const facil = (corte * corte * p.holgura) / (0.25 + e * d * 0.9 + 0.25 * (e + d));
            l.push({ dx: dx / d, dy: dy / d, v: Math.min(5.2, Math.max(0.9, Math.sqrt(1.1 + (d + e / (corte * corte)) * 1.5))), alto: 0, facil, blanca });
        }
    }
    return l.sort((a, b) => b.facil - a.facil);
}
function probar(j: Juego, i: Idea): number {
    const m = copiar(j.mesa); if (i.blanca) { m.bolas[0].x = i.blanca[0]; m.bolas[0].y = i.blanca[1]; }
    const s: Suceso[] = []; pegar(m, { dx: i.dx, dy: i.dy, v: i.v, lado: 0, alto: i.alto }); hastaQuieta(m, s);
    const { juego, parte } = cerrarTiro(j, m, resumir(s)), yo = j.turno;
    if (juego.gana !== null) return juego.gana === yo ? 1000 : -1000;
    let p = parte.falta ? -90 : parte.sigue ? 60 : 0;
    // Lo que sigue: qué tan fácil le queda a quien tira.
    const b = juego.mesa.bolas[0], mejor = parte.falta ? 1 : (directos(juego, b.x, b.y, null)[0]?.facil ?? 0);
    p += (juego.turno === yo ? 1 : -1) * Math.min(1, mejor) * 28;
    return p + Math.min(1, i.facil) * 14;
}
/** Uniforme de −1 a 1 con más peso al centro. */
const temblor = (azar: () => number) => (azar() + azar() + azar()) / 1.5 - 1;

/** Piensa de a poco: cada vuelta prueba una idea y suelta el hilo. Devuelve la jugada al terminar. */
export function* pensar(j: Juego, nivel: NivelBot, azar: () => number): Generator<void, Jugada, void> {
    const k = NIVEL[nivel];
    const manchar = (i: Idea): Jugada => {
        const a = temblor(azar) * k.error, dx = i.dx - a * i.dy, dy = i.dy + a * i.dx, l = Math.sqrt(dx * dx + dy * dy);
        return { tiro: { dx: dx / l, dy: dy / l, v: Math.max(0.5, i.v * (1 + temblor(azar) * k.fuerza)), lado: 0, alto: i.alto }, blanca: i.blanca };
    };
    if (j.saque) {
        const y = (azar() - 0.5) * 0.3, x = SAQUE_X - 0.05, b = j.mesa.bolas.reduce((m, q) => (q.n && q.x < m.x ? q : m), { x: Infinity, y: 0 } as Bola), dx = b.x - x, dy = b.y - y, l = Math.sqrt(dx * dx + dy * dy);
        return { tiro: { dx: dx / l, dy: dy / l, v: 9.1 + azar() * 1.2, lado: 0, alto: 0.15 }, blanca: [x, y] };
    }
    const c = j.mesa.bolas[0]; let ideas: Idea[] = [];
    if (j.mano) { // Se la pone detrás de cada bola, en línea con la tronera.
        for (const n of legales(j)) for (let t = 0; t < 6; t++) {
            const b = j.mesa.bolas.find((q) => q.n === n)!, p = boca(t, b), ex = b.x - p.x, ey = b.y - p.y, e = Math.sqrt(ex * ex + ey * ey) || 1;
            for (const lejos of [0.3, 0.17]) {
                const x = b.x + (ex / e) * (2 * R + lejos), y = b.y + (ey / e) * (2 * R + lejos); if (Math.abs(x) > MX - R || Math.abs(y) > MY - R) continue;
                const l = lugarLibre(j.mesa, x, y); if ((l[0] - x) ** 2 + (l[1] - y) ** 2 > 0.0025) continue;
                ideas.push(...directos({ ...j }, l[0], l[1], l).slice(0, 1)); break;
            }
        }
        ideas.sort((a, b) => b.facil - a.facil);
    }
    if (!ideas.length) ideas = directos(j, c.x, c.y, null);
    ideas = ideas.slice(0, k.ideas);
    const variantes = ideas.slice(0, nivel === "facil" ? 3 : 8).flatMap((i) => [{ ...i, v: i.v * 1.45 }, { ...i, alto: -0.7, v: i.v * 1.2 }].slice(0, k.variantes - 1));
    const notas: { i: Idea; nota: number }[] = [];
    for (const i of [...ideas, ...variantes]) { notas.push({ i, nota: probar(j, i) }); yield; }
    // Sin tiro claro: se barre la mesa buscando al menos tocar una de las suyas, también con banda.
    if (!notas.some((n) => n.nota > 0)) for (let a = 0, x = 1, y = 0; a < (nivel === "facil" ? 40 : 90); a++) {
        const cos = nivel === "facil" ? 0.98768834 : 0.99756405, sen = nivel === "facil" ? 0.15643447 : 0.06975647; [x, y] = [x * cos - y * sen, x * sen + y * cos];
        const i: Idea = { dx: x, dy: y, v: 2.4, alto: 0, facil: 0, blanca: null }; notas.push({ i, nota: probar(j, i) }); yield;
    }
    notas.sort((a, b) => b.nota - a.nota);
    return manchar(notas[Math.floor(azar() * Math.min(k.elige, notas.length))].i);
}
export function pensarDeUna(j: Juego, nivel: NivelBot, azar: () => number): Jugada { const g = pensar(j, nivel, azar); for (;;) { const r = g.next(); if (r.done) return r.value; } }
