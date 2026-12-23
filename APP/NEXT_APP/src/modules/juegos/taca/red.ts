import { AdelantoDe, enteros, FilaDe } from "../comun/adelanto";
import { copiar, paso, QUIETO, type Entrada, type Estado, type EstadoBarra, type Fase, type Modo, type Suceso } from "./motor";

/** Lo que viaja en un taca-taca por enlace (cómo se adelanta y se corrige: ../comun/adelanto.ts). Todo lo que llega se valida. */
const FASES: Fase[] = ["saque", "juego", "gol", "fin"];
const K = 64;
const q = (v: number) => Math.round(v * K);
const entradaDe = (y: number, patea: number): Entrada => ({ y: Math.max(-100, Math.min(100, y)), patea: !!patea });

/** Cabeza (12), bola (4), ocho barras de cinco, entradas (4) y acuses (2). */
const LARGO_FOTO = 12 + 4 + 8 * 5 + 4 + 2;
export interface Foto { estado: Estado; entradas: Entrada[]; acuses: number[] }
export function empacar(e: Estado, entradas: readonly Entrada[], acuses: readonly number[]): string {
    const b = e.bola;
    return `F${JSON.stringify([e.t, FASES.indexOf(e.fase), e.espera, e.goles[0], e.goles[1], e.toco, e.saca, e.quieta, e.carga[0], e.carga[1], e.mano[0], e.mano[1], q(b.x), q(b.y), q(b.vx), q(b.vy),
        ...e.barras.flatMap((o) => [q(o.y), q(o.vy), q(o.g), q(o.vg), o.modo * 2 + +o.dio]), ...[0, 1].flatMap((i) => { const n = entradas[i] ?? QUIETO; return [n.y, +n.patea]; }), acuses[0] ?? 0, acuses[1] ?? 0])}`;
}
export function desempacar(t: string): Foto | null {
    if (t[0] !== "F") return null;
    const a = enteros(t.slice(1), LARGO_FOTO);
    if (!a || !FASES[a[1]] || a.some((x) => Math.abs(x) > 1e9) || [a[10], a[11]].some((i) => i < 0 || i > 7)) return null;
    const barras: EstadoBarra[] = [];
    for (let k = 16; k < 56; k += 5) { const m = a[k + 4]; if (m < 0 || m > 7) return null; barras.push({ y: a[k] / K, vy: a[k + 1] / K, g: Math.max(-74, Math.min(74, a[k + 2] / K)), vg: a[k + 3] / K, modo: (m >> 1) as Modo, dio: !!(m & 1) }); }
    return {
        estado: { t: a[0], fase: FASES[a[1]], espera: a[2], goles: [a[3], a[4]], toco: a[5] < 0 ? -1 : a[5] ? 1 : 0, saca: a[6] ? 1 : 0, quieta: a[7], carga: [a[8], a[9]], mano: [a[10], a[11]], bola: { x: a[12] / K, y: a[13] / K, vx: a[14] / K, vy: a[15] / K }, barras, azar: 1 },
        entradas: [entradaDe(a[56], a[57]), entradaDe(a[58], a[59])], acuses: a.slice(60),
    };
}

/** Las últimas entradas van juntas: si un mensaje se pierde, el siguiente las trae. */
const REPETIDAS = 6;
export function empacarEntradas(ultima: number, lista: readonly Entrada[]): string {
    const l = lista.slice(-REPETIDAS), relleno = Array.from({ length: REPETIDAS - l.length }, () => QUIETO);
    return `E${JSON.stringify([ultima, ...[...relleno, ...l].flatMap((e) => [e.y, +e.patea])])}`;
}
export function desempacarEntradas(t: string): { ultima: number; lista: Entrada[] } | null {
    if (t[0] !== "E") return null;
    const a = enteros(t.slice(1), 1 + REPETIDAS * 2);
    return a && a[0] >= 0 && a[0] < 1e9 ? { ultima: a[0], lista: Array.from({ length: REPETIDAS }, (_, i) => entradaDe(a[1 + i * 2], a[2 + i * 2])) } : null;
}

export class Fila extends FilaDe<Entrada> { constructor() { super(QUIETO); } }
export class Adelanto extends AdelantoDe<Estado, Entrada, Suceso> {
    constructor(yo: number) {
        super(yo, { quieta: QUIETO, puestos: 2, copiar, paso, seAdelanta: (e) => e.fase === "juego", corta: (x) => x.que === "gol" || x.que === "fin", cuerpos: (e) => [e.bola, ...e.barras.map((b) => ({ x: 0, y: b.y }))], salto: 190 });
    }
}
