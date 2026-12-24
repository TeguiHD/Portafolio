import { AdelantoDe, enteros, FilaDe } from "../comun/adelanto";
import { copiar, equipoDe, paso, QUIETO, TOTAL, type Entrada, type Estado, type Fase, type Suceso } from "./motor";

/** Lo que viaja en una guerra de agua por enlace (cómo se adelanta y se corrige: ../comun/adelanto.ts). Todo lo que llega se valida. */
const FASES: Fase[] = ["saque", "juego", "fin"], K = 256, q = (v: number) => Math.round(v * K), GLOBOS = 8, POR = 16, NUMEROS = 14 + TOTAL * POR + GLOBOS * 7 + TOTAL * 5 + TOTAL;
const boton = (e: Entrada) => (e.riega ? 1 : 0) + (e.lanza ? 2 : 0), corto = (v: number) => Math.max(-100, Math.min(100, v)), entradaDe = (x: number, y: number, mx: number, my: number, b: number): Entrada => ({ x: corto(x), y: corto(y), mx: corto(mx), my: corto(my), riega: !!(b & 1), lanza: !!(b & 2) });
const campos = (e: Entrada) => [e.x, e.y, e.mx, e.my, boton(e)];
export interface Foto { estado: Estado; entradas: Entrada[]; acuses: number[] }
/** `acuses[p]`: hasta qué entrada de cada puesto está contada en esta foto. */
export function empacar(e: Estado, entradas: readonly Entrada[], acuses: readonly number[]): string {
    const g = Array.from({ length: GLOBOS }, (_, i) => e.globos[i]).flatMap((x) => (x ? [x.de + 1, q(x.x), q(x.y), q(x.hx), q(x.hy), x.t, x.dura] : [0, 0, 0, 0, 0, 0, 0]));
    return `F${JSON.stringify([e.t, FASES.indexOf(e.fase), e.espera, e.reloj, e.oro ? 1 : 0, e.puntos[0], e.puntos[1], e.balde ? 1 : 0, q(e.balde?.x ?? 0), q(e.balde?.y ?? 0), e.balde?.en ?? 0, e.proximo, e.azar >>> 16, e.azar & 65535,
        ...e.jugadores.flatMap((j) => [q(j.x), q(j.y), q(j.vx * 16), q(j.vy * 16), q(j.mira), q(j.mojado), q(j.agua), j.globos, j.carga, j.fuera, j.inmune, Math.min(j.seco, 999), q(j.chorro), j.aprieta ? 1 : 0, j.suma, j.por]), ...g,
        ...Array.from({ length: TOTAL }, (_, i) => campos(entradas[i] ?? QUIETO)).flat(), ...Array.from({ length: TOTAL }, (_, i) => acuses[i] ?? 0)])}`;
}
export function desempacar(t: string): Foto | null {
    if (t[0] !== "F" || t.length > 4096) return null; const a = enteros(t.slice(1), NUMEROS); if (!a || !FASES[a[1]!] || a.some((x) => Math.abs(x) > 1e9)) return null;
    const jugadores = Array.from({ length: TOTAL }, (_, i) => { const k = 14 + i * POR, n = (o: number) => a[k + o]! / K; return { x: n(0), y: n(1), vx: n(2) / 16, vy: n(3) / 16, mira: n(4), mojado: n(5), agua: n(6), globos: a[k + 7]!, carga: a[k + 8]!, fuera: a[k + 9]!, inmune: a[k + 10]!, seco: a[k + 11]!, chorro: n(12), aprieta: !!a[k + 13], suma: a[k + 14]!, por: a[k + 15]! }; });
    if (jugadores.some((j) => Math.abs(j.x) > 9 || Math.abs(j.y) > 9 || Math.abs(j.mira) > 4 || j.mojado < 0 || j.mojado > 100 || j.agua < 0 || j.agua > 100 || j.chorro < 0 || j.chorro > 9 || j.globos < 0 || j.globos > 9 || j.fuera < 0 || j.inmune < 0 || j.por < -1 || j.por >= TOTAL)) return null;
    const u = 14 + TOTAL * POR, globos = Array.from({ length: GLOBOS }, (_, i) => a.slice(u + i * 7, u + i * 7 + 7)).filter((g) => g[0]! > 0).map((g) => ({ de: g[0]! - 1, x: g[1]! / K, y: g[2]! / K, hx: g[3]! / K, hy: g[4]! / K, t: g[5]!, dura: g[6]! })), n = u + GLOBOS * 7;
    if (globos.some((g) => g.de >= TOTAL || g.dura < 1 || g.t < 0)) return null;
    return { estado: { t: a[0]!, fase: FASES[a[1]!]!, espera: a[2]!, reloj: a[3]!, oro: !!a[4], puntos: [a[5]!, a[6]!], balde: a[7] ? { x: a[8]! / K, y: a[9]! / K, en: a[10]! } : null, proximo: a[11]!, azar: (a[12]! * 65536 + (a[13]! & 65535)) >>> 0, jugadores, globos },
        entradas: Array.from({ length: TOTAL }, (_, i) => entradaDe(a[n + i * 5]!, a[n + i * 5 + 1]!, a[n + i * 5 + 2]!, a[n + i * 5 + 3]!, a[n + i * 5 + 4]!)), acuses: a.slice(n + TOTAL * 5) };
}
/** Las últimas entradas van juntas: si un mensaje se pierde, el siguiente las trae. */
const REPETIDAS = 6;
export const empacarEntradas = (ultima: number, lista: readonly Entrada[]): string => { const l = lista.slice(-REPETIDAS); return `E${JSON.stringify([ultima, ...[...Array.from({ length: REPETIDAS - l.length }, () => QUIETO), ...l].flatMap(campos)])}`; };
export function desempacarEntradas(t: string): { ultima: number; lista: Entrada[] } | null {
    if (t[0] !== "E") return null; const a = enteros(t.slice(1), 1 + REPETIDAS * 5);
    return a && a[0]! >= 0 && a[0]! < 1e9 ? { ultima: a[0]!, lista: Array.from({ length: REPETIDAS }, (_, i) => entradaDe(a[1 + i * 5]!, a[2 + i * 5]!, a[3 + i * 5]!, a[4 + i * 5]!, a[5 + i * 5]!)) } : null;
}
export class Fila extends FilaDe<Entrada> { constructor() { super(QUIETO); } }
export class Adelanto extends AdelantoDe<Estado, Entrada, Suceso> {
    constructor(yo: number) { super(yo, { quieta: QUIETO, puestos: TOTAL, copiar, paso, seAdelanta: (e) => e.fase !== "fin", corta: (x) => x.que === "remojon" || x.que === "fin", cuerpos: (e) => e.jugadores, salto: 1.8 }); }
}
/** Lo que pasó entre dos fotos: los remojones y el final los decide quien lleva el partido, y aquí se reconocen. */
export function entreFotos(a: Estado | null, b: Estado): Suceso[] {
    if (!a || b.t < a.t) return b.fase === "saque" ? [] : [{ que: "empieza" }]; const s: Suceso[] = [];
    if (a.fase === "saque" && b.fase !== "saque") s.push({ que: "empieza" });
    b.jugadores.forEach((j, i) => { if (j.fuera > a.jugadores[i]!.fuera) s.push({ que: "remojon", quien: i, por: b.jugadores.findIndex((r, k) => equipoDe(k) !== equipoDe(i) && r.suma > a.jugadores[k]!.suma) }); });
    if (b.balde && !a.balde) s.push({ que: "aviso", x: b.balde.x, y: b.balde.y }); if (b.oro && !a.oro) s.push({ que: "oro" });
    if (b.fase === "fin" && a.fase !== "fin") s.push({ que: "fin", gana: b.puntos[0] > b.puntos[1] ? 0 : 1 }); return s;
}
