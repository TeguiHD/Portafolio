/** Del mundo entero a los cuadros que baja un teléfono. Lo corre el recolector (scripts/mundo/focos.mts), nunca la página. */
import type { Minuto } from "./comun";
import { NIVELES, SATELITES, type Celdas, type Sueltos } from "./cuadros";
import type { Focos } from "./focos";

export interface Resumen {
    hecho: Minuto; desde: Minuto;
    /** Focos contados en cada nivel, y los que se apartaron: de confianza baja y de fuentes de calor conocidas (quemas de gas, volcanes). */
    total: number; bajas: number; fijas: number;
    /** Hora del más nuevo de cada satélite, en el orden de SATELITES. null: no hay nada de ese satélite en el período. */
    visto: (Minuto | null)[];
    niveles: Map<string, Celdas | Sueltos>[];
}

/** Resume los focos de las últimas 24 horas. Las celdas cuentan los de confianza media, alta o sin clase; los de baja van solo en el nivel foco por foco, marcados. */
export function resumir(f: Focos, ahora: Minuto, horas = 24): Resumen {
    const desde = ahora - horas * 60, visto: (Minuto | null)[] = SATELITES.map(() => null), sirve: number[] = []; let bajas = 0, fijas = 0, total = 0;
    for (let i = 0; i < f.n; i++) { const t = f.t[i]!; if (t <= desde || t > ahora + 10) continue; const s = f.sat[i]!; if (visto[s] === null || t > visto[s]!) visto[s] = t; if (f.fija[i]) { fijas++; continue; } if (f.conf[i] === 1) bajas++; else total++; sirve.push(i); }
    // Todo en enteros de cienmilésima de grado: con decimales, un foco justo en el borde cae a veces en la celda de al lado.
    const y0 = 90e5, x0 = 180e5, vuelta = 360e5, niveles = NIVELES.map(({ paso, lado }) => {
        const L = lado * 1e5, P = Math.round(paso * 1e5), cols = 360 / lado, filas = Math.max(1, 180 / lado), alto = lado === 360 ? 180e5 : L, en = new Map<string, number[]>(), Y = (i: number) => Math.min(180e5 - 1, f.la[i]! + y0), X = (i: number) => (f.lo[i]! + x0) % vuelta;
        for (const i of sirve) { if (paso && f.conf[i] === 1) continue; const k = `${Math.min(filas - 1, Math.floor(Y(i) / alto))}-${Math.min(cols - 1, Math.floor(X(i) / L))}`, l = en.get(k); if (l) l.push(i); else en.set(k, [i]); }
        const sale = new Map<string, Celdas | Sueltos>();
        for (const [k, l] of en) {
            const [a, b] = k.split("-").map(Number) as [number, number];
            if (paso) {
                const ancho = Math.round(lado / paso), m = new Map<number, [n: number, p: number, t: number, s: number]>();
                for (const i of l) { const c = Math.floor((Y(i) - a * alto) / P) * ancho + Math.floor((X(i) - b * L) / P), v = m.get(c), p = f.frp[i]!, t = f.t[i]!; if (!v) m.set(c, [1, p, t, f.sat[i]!]); else { v[0]++; if (p > v[1]) v[1] = p; if (t > v[2]) { v[2] = t; v[3] = f.sat[i]!; } } }
                const o: Celdas = { c: [], n: [], p: [], e: [], s: [] }; let previa = 0;
                for (const [c, [n, p, t, s]] of [...m].sort((q, r) => q[0] - r[0])) { o.c.push(c - previa); previa = c; o.n.push(n); o.p.push(Math.round(p / 100)); o.e.push(Math.max(0, Math.round((ahora - t) / 10))); o.s.push(s); }
                sale.set(k, o);
            } else {
                const o: Sueltos = { pasadas: [], la: [], lo: [], i: [], p: [], q: [] }, cual = new Map<number, number>(), puntos = l.map((i) => [Math.round((Y(i) - a * alto) / 100), Math.round((X(i) - b * L) / 100), i] as const).sort((q, r) => q[0] - r[0] || q[1] - r[1]); let previa = 0;
                for (const [y, x, i] of puntos) { const g = f.t[i]! * 16 + f.sat[i]!; let j = cual.get(g); if (j === undefined) { cual.set(g, j = o.pasadas.length); o.pasadas.push([f.t[i]!, f.sat[i]!]); } o.la.push(y - previa); previa = y; o.lo.push(x); o.i.push(j); o.p.push(Math.round(f.frp[i]! / 100)); o.q.push(f.conf[i]!); }
                sale.set(k, o);
            }
        }
        return sale;
    });
    return { hecho: ahora, desde, total, bajas, fijas, visto, niveles };
}
