import { AdelantoDe, enteros, FilaDe } from "../comun/adelanto";
import { copiar, paso, QUIETO, type Cuerpo, type Entrada, type Estado, type Fase, type Suceso } from "./motor";

/**
 * Lo que viaja en un partido por enlace (cómo se adelanta y se corrige: ../comun/adelanto.ts). Todo lo que llega se valida:
 * viene de otro navegador.
 */
const FASES: Fase[] = ["saque", "juego", "gol", "fin"];
const K = 64;
const q = (v: number) => Math.round(v * K);
const boton = (e: Entrada) => (e.patea ? 1 : 0) + (e.pica ? 2 : 0);
const entradaDe = (x: number, y: number, b: number): Entrada => ({ x: Math.max(-100, Math.min(100, x)), y: Math.max(-100, Math.min(100, y)), patea: !!(b & 1), pica: !!(b & 2) });

const LARGO_FOTO = 10 + 4 + 4 * 8 + 5 + 4 * 3 + 4;
export interface Foto { estado: Estado; entradas: Entrada[]; acuses: number[] }
/** `acuses[p]`: hasta qué entrada de cada puesto está contada en esta foto. */
export function empacar(e: Estado, entradas: readonly Entrada[], acuses: readonly number[]): string {
    const c = (o: Cuerpo) => [q(o.x), q(o.y), q(o.vx), q(o.vy)], a = e.auto;
    return `F${JSON.stringify([e.t, FASES.indexOf(e.fase), e.espera, e.reloj, e.oro ? 1 : 0, e.goles[0], e.goles[1], e.proximoAuto, e.toco, e.antes, ...c(e.balon),
        ...e.jugadores.flatMap((j) => [...c(j), q(j.mx), q(j.my), j.carga, j.pique]), a ? 1 : 0, a?.desde ?? 0, a?.carril ?? 0, a?.dir ?? 1, a ? q(a.x) : 0,
        ...[0, 1, 2, 3].flatMap((i) => { const n = entradas[i] ?? QUIETO; return [n.x, n.y, boton(n)]; }), ...[0, 1, 2, 3].map((i) => acuses[i] ?? 0)])}`;
}
export function desempacar(t: string): Foto | null {
    if (t[0] !== "F") return null;
    const a = enteros(t.slice(1), LARGO_FOTO);
    if (!a || !FASES[a[1]] || a.some((x) => Math.abs(x) > 1e9)) return null;
    const c = (i: number): Cuerpo => ({ x: a[i] / K, y: a[i + 1] / K, vx: a[i + 2] / K, vy: a[i + 3] / K });
    const u = 14 + 32, n = u + 5;
    return {
        estado: { t: a[0], fase: FASES[a[1]], espera: a[2], reloj: a[3], oro: !!a[4], goles: [a[5], a[6]], proximoAuto: a[7], toco: a[8], antes: a[9], balon: c(10), azar: 1,
            jugadores: [0, 1, 2, 3].map((i) => { const k = 14 + i * 8; return { ...c(k), mx: a[k + 4] / K, my: a[k + 5] / K, carga: a[k + 6], pique: a[k + 7] }; }),
            auto: a[u] ? { desde: a[u + 1], carril: a[u + 2] ? 1 : 0, dir: a[u + 3] < 0 ? -1 : 1, x: a[u + 4] / K } : null },
        entradas: [0, 1, 2, 3].map((i) => entradaDe(a[n + i * 3], a[n + i * 3 + 1], a[n + i * 3 + 2])), acuses: a.slice(n + 12),
    };
}

/** Las últimas entradas van juntas: si un mensaje se pierde, el siguiente las trae. */
const REPETIDAS = 6;
export function empacarEntradas(ultima: number, lista: readonly Entrada[]): string {
    const l = lista.slice(-REPETIDAS), relleno = Array.from({ length: REPETIDAS - l.length }, () => QUIETO);
    return `E${JSON.stringify([ultima, ...[...relleno, ...l].flatMap((e) => [e.x, e.y, boton(e)])])}`;
}
export function desempacarEntradas(t: string): { ultima: number; lista: Entrada[] } | null {
    if (t[0] !== "E") return null;
    const a = enteros(t.slice(1), 1 + REPETIDAS * 3);
    return a && a[0] >= 0 && a[0] < 1e9 ? { ultima: a[0], lista: Array.from({ length: REPETIDAS }, (_, i) => entradaDe(a[1 + i * 3], a[2 + i * 3], a[3 + i * 3])) } : null;
}

export class Fila extends FilaDe<Entrada> { constructor() { super(QUIETO); } }
export class Adelanto extends AdelantoDe<Estado, Entrada, Suceso> {
    constructor(yo: number) {
        super(yo, { quieta: QUIETO, puestos: 4, copiar, paso, seAdelanta: (e) => e.fase === "juego" || e.fase === "saque", corta: (x) => x.que === "gol" || x.que === "fin", cuerpos: (e) => [e.balon, ...e.jugadores], salto: 140 });
    }
}
