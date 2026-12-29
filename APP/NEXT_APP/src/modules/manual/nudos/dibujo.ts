import type { Nudo, PasoNudo, Punto } from "./datos";

/**
 * Dibuja un nudo en SVG desde cualquier lado. La misma función hace el dibujo quieto, que va dentro del HTML, y cada cuadro del movimiento: lo que se
 * mueve no puede contar algo distinto de lo que se imprime.
 */
interface Lugar { x: number; y: number; z: number }
/** Una cuerda sin los quiebres de los puntos con que se escribió: un lugar cada 1/16 de punto. */
export type Lisa = readonly Lugar[];
export interface Cruce { a: number; b: number; ta: number; tb: number; arriba: "a" | "b"; aire: number }
/** Unidades del dibujo por cada una del nudo, y cuántos lugares guarda una cuerda entre dos puntos. */
const E = 100, N = 16, r = (v: number) => Math.round(v * E), entre = (a: number, b: number, f: number) => a + (b - a) * f;

export function alisar(p: readonly Punto[], angulo = 0): Lisa {
    const fina: Punto[] = [], cs = Math.cos(angulo), sn = Math.sin(angulo), M = (p.length - 1) * N;
    for (let k = 0; k <= M; k++) {
        const i = Math.min(Math.floor(k / N), p.length - 2), u = k / N - i, a = p[Math.max(i - 1, 0)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(i + 2, p.length - 1)]!;
        const f = (e: 0 | 1 | 2) => (2 * u ** 3 - 3 * u * u + 1) * b[e] + ((u ** 3 - 2 * u * u + u) * (c[e] - a[e])) / 2 + (3 * u * u - 2 * u ** 3) * c[e] + ((u ** 3 - u * u) * (d[e] - b[e])) / 2;
        fina.push([f(0), f(1), f(2)]);
    }
    return fina.map((_, i) => {
        let x = 0, y = 0, z = 0, s = 0; const v = Math.min(12, i, M - i);
        for (let k = -v; k <= v; k++) { const w = 1 + Math.cos((Math.PI * k) / (v + 1)), f = fina[i + k]!; x += f[0] * w; y += f[1] * w; z += f[2] * w; s += w; }
        return { x: (x * cs + z * sn) / s, y: y / s, z: (z * cs - x * sn) / s };
    });
}
const fin = (l: Lisa) => (l.length - 1) / N, dentro = (l: Lisa, t: number) => Math.min(Math.max(t, 0), fin(l));
function en(l: Lisa, t: number): Lugar { const k = dentro(l, t) * N, i = Math.min(Math.floor(k), l.length - 2), a = l[i]!, b = l[i + 1]!, f = k - i; return { x: entre(a.x, b.x, f), y: entre(a.y, b.y, f), z: entre(a.z, b.z, f) }; }
/** Hacia dónde va la cuerda en ese punto. */
function hacia(l: Lisa, t: number): { x: number; y: number } { const a = dentro(l, t - 0.12), b = dentro(l, t + 0.12), p = en(l, a), q = en(l, b); return { x: (q.x - p.x) / (b - a), y: (q.y - p.y) / (b - a) }; }

/** Dónde se cruzan las cuerdas vistas de frente, en qué parte de cada una y cuál va arriba. */
export function cruces(cuerdas: readonly Lisa[]): Cruce[] {
    const l: Cruce[] = [], P = 4;
    cuerdas.forEach((A, a) => cuerdas.forEach((B, b) => {
        if (b < a) return;
        for (let i = 0; i + P < A.length; i += P) for (let j = a === b ? i + 2 * P : 0; j + P < B.length; j += P) {
            const p = A[i]!, q = A[i + P]!, s = B[j]!, t = B[j + P]!;
            if (Math.max(p.x, q.x) < Math.min(s.x, t.x) || Math.max(s.x, t.x) < Math.min(p.x, q.x) || Math.max(p.y, q.y) < Math.min(s.y, t.y) || Math.max(s.y, t.y) < Math.min(p.y, q.y)) continue;
            const d = (q.x - p.x) * (t.y - s.y) - (q.y - p.y) * (t.x - s.x); if (!d) continue;
            const u = ((s.x - p.x) * (t.y - s.y) - (s.y - p.y) * (t.x - s.x)) / d, v = ((s.x - p.x) * (q.y - p.y) - (s.y - p.y) * (q.x - p.x)) / d; if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
            const za = entre(p.z, q.z, u), zb = entre(s.z, t.z, v); l.push({ a, b, ta: (i + u * P) / N, tb: (j + v * P) / N, arriba: za > zb ? "a" : "b", aire: Math.abs(za - zb) });
        }
    }));
    return l;
}

/** El trozo entre dos puntos, en curvas que salen y llegan en la dirección exacta de la cuerda: un trozo corto no se tuerce. */
function trazo(l: Lisa, a: number, b: number): string {
    const n = Math.max(1, Math.round((b - a) / 0.55)), h = (b - a) / n; let p = en(l, a), v = hacia(l, a), x = r(p.x), y = r(-p.y), s = `M${x} ${y}c`;
    for (let i = 1; i <= n; i++) {
        const q = en(l, a + i * h), w = hacia(l, a + i * h), k = [p.x + (v.x * h) / 3, p.y + (v.y * h) / 3, q.x - (w.x * h) / 3, q.y - (w.y * h) / 3, q.x, q.y].map((c, e) => r(e % 2 ? -c : c));
        s += `${i > 1 ? " " : ""}${k.map((c, e) => c - (e % 2 ? y : x)).join(" ")}`; x = k[4]!; y = k[5]!; p = q; v = w;
    }
    return s.replace(/ -/g, "-");
}
/** Hasta dónde se llega recorriendo ese largo por la cuerda, tal como se ve. */
function avanza(l: Lisa, t: number, largo: number): number {
    const d = Math.sign(largo) / N; let falta = Math.abs(largo), p = en(l, t);
    for (let u = t + d; u >= 0 && u <= fin(l); u += d) { const q = en(l, u), m = Math.hypot(q.x - p.x, q.y - p.y); if (m >= falta) return u - d + (d * falta) / m; falta -= m; p = q; t = u; }
    return t;
}

export function dibujar(n: Nudo, paso: PasoNudo, angulo = 0): string {
    const l = paso.cuerdas.map((p) => alisar(p, angulo)), s: string[] = [], [cm, m0, m1] = paso.mueve, tope = (c: number, t: number) => Math.min(Math.max(t, 0), paso.hasta[c]!);
    const va = (clase: string, c: number, a: number, b: number, ancho: number) => { if (b - a > 1e-3) s.push(`<path class="${clase}" d="${trazo(l[c]!, a, b)}" stroke-width="${r(ancho)}"/>`); };
    // El contorno primero y el color encima, un poco más largo para tapar la punta del contorno. Lo que se mueve en este paso va en otro color.
    const cuerda = (c: number, a: number, b: number) => {
        const w = n.cuerdas[c]!.ancho - 2 * n.linea, x = tope(c, a - 0.05), y = tope(c, b + 0.05), p = c === cm ? Math.min(Math.max(m0, x), y) : y, q = c === cm ? Math.max(Math.min(m1, y), x) : y;
        va("o", c, a, b, n.cuerdas[c]!.ancho); va("c", c, x, p, w); va("n", c, p, q, w); va("c", c, q, y, w);
    };
    const X = cruces(l).filter((q) => q.ta <= paso.hasta[q.a]! && q.tb <= paso.hasta[q.b]!), detras = (c: number, t: number) => en(l[c]!, t).z < 0;
    // Hasta la mitad del camino al cruce vecino: lo que se vuelve a pintar en uno no tapa al otro.
    const lugares = l.map((_, c) => X.flatMap((q) => [...(q.a === c ? [q.ta] : []), ...(q.b === c ? [q.tb] : [])]).sort((a, b) => a - b)), vecino = (c: number, t: number, lado: 1 | -1) => { const L = lugares[c]!, o = L[L.indexOf(t) + lado]; return o === undefined ? t + lado * 9 : (t + o) / 2; };
    const capa = (cual: boolean | null) => {
        l.forEach((p, c) => {
            const T = paso.hasta[c]!; if (cual === null) { cuerda(c, 0, T); return; }
            // Lo de adelante monta un poco sobre lo de atrás: sin eso se nota dónde se cortó.
            for (let a = 0, t = 0; a < T; a = t) { const x = detras(c, a + 0.01); do t += 1 / N; while (t < T && detras(c, t) === x); t = Math.min(t, T); if (x === cual) cuerda(c, tope(c, x ? a : a - 0.35), tope(c, x ? t : t + 0.35)); if (p.length < 2) return; }
        });
        for (const q of X) {
            const [c, t, u, tu] = q.arriba === "a" ? [q.a, q.ta, q.b, q.tb] : [q.b, q.tb, q.a, q.ta]; if (cual !== null && detras(c, t) !== cual) continue;
            // De la hebra de arriba se vuelve a pintar el ancho de la de abajo, y más mientras más de lado se cruzan.
            const v = hacia(l[c]!, t), w = hacia(l[u]!, tu), seno = Math.abs(v.x * w.y - v.y * w.x) / (Math.hypot(v.x, v.y) * Math.hypot(w.x, w.y) || 1), medio = (n.cuerdas[u]!.ancho / 2 + 0.06) / Math.max(0.5, seno);
            cuerda(c, tope(c, Math.max(avanza(l[c]!, t, -medio), vecino(c, t, -1))), tope(c, Math.min(avanza(l[c]!, t, medio), vecino(c, t, 1))));
        }
    };
    const madera = (d: string) => s.push(`<path class="p" d="${d}" stroke-width="${r(n.linea)}"/>`);
    if (n.palo) { const [, y, , h] = n.caja; capa(true); madera(`M${-E} ${r(-y - h - 0.5)}h${2 * E}v${r(h + 1)}h${-2 * E}z`); capa(false); }
    else if (n.redondo) {
        // La estaca vista desde su punta. Al girar se le ve el costado: una mitad queda detrás de la cuerda y la otra, delante.
        const { x, y, r: R } = n.redondo, cs = Math.cos(angulo), sn = Math.sin(angulo), L = 0.55, tapa = (z: number) => s.push(`<ellipse class="p" cx="${r(x * cs + z * sn)}" cy="${r(-y)}" rx="${r(R * Math.abs(cs))}" ry="${r(R)}" stroke-width="${r(n.linea)}"/>`);
        const costado = (a: number, b: number) => { const p = r(x * cs + a * sn), w = r((b - a) * sn); s.push(`<path class="f" d="M${p} ${r(-y - R)}h${w}v${r(2 * R)}h${-w}z"/>`); madera(`M${p} ${r(-y - R)}h${w}m0 ${r(2 * R)}h${-w}`); };
        if (Math.abs(sn) < 0.02) { tapa(0); capa(null); } else { tapa(-L); costado(-L, 0); capa(null); costado(0, L); tapa(L); }
    } else capa(null);
    for (const c of n.puntas) { const t = paso.hasta[c]!; va("t", c, avanza(l[c]!, t, -0.32), t, n.cuerdas[c]!.ancho); }
    return s.join("");
}
export const caja = ({ caja: [x, y, w, h] }: Nudo) => `${r(x)} ${r(-(y + h))} ${r(w)} ${r(h)}`;
/** Un momento entre dos pasos. Si la cuerda cambia de forma se mezclan las dos; si no, solo avanza la punta. */
export function intermedio(de: PasoNudo, a: PasoNudo, f: number): PasoNudo {
    const [m] = a.mueve, V = a.vuelve, va = (p: PasoNudo, h: number): PasoNudo => ({ cuerdas: p.cuerdas, hasta: p.hasta.map((x, c) => (c === m ? h : x)), mueve: a.mueve });
    if (V !== undefined) { const ida = de.hasta[m]! - V, g = ida / (ida + a.hasta[m]! - V); return f < g ? va(de, entre(de.hasta[m]!, V, f / g)) : va(a, entre(V, a.hasta[m]!, (f - g) / (1 - g))); }
    return {
        cuerdas: a.cuerdas.map((l, c) => { const p = de.cuerdas[c]!; return p === l ? l : l.map((q, i): Punto => { const o = p[i] ?? q; return [entre(o[0], q[0], f), entre(o[1], q[1], f), entre(o[2], q[2], f)]; }); }),
        hasta: a.hasta.map((h, c) => entre(de.hasta[c]!, h, f)), mueve: a.mueve,
    };
}
