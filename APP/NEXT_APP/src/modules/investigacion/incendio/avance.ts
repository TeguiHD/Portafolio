import type { Escena } from "./escenas";

/** El mismo avance del estudio, en el navegador y con un viento parejo: el frente va al 10 % del viento (Cruz y Alexander, 2019) y se abre en elipse (Alexander, 1985). Sin cerros: por eso no da exactamente lo del modelo. */
const HORAS = 3, CELDA_KM = 0.25;
export function forma(kmh: number): { cabeza: number; e: number } { const lb = 1 + 0.0012 * kmh ** 2.154; return { cabeza: 0.1 * kmh, e: Math.sqrt(1 - 1 / (lb * lb)) }; }

/** Las celdas dentro de un trazo de escenas.json (M absoluto, h y v relativos), por la regla de par e impar. */
export function celdas(d: string, lado: number): Uint8Array {
    const cruza = new Uint8Array(lado * lado + lado), t = new Uint8Array(lado * lado); let x = 0, y = 0, x0 = 0, y0 = 0;
    const baja = (de: number, a: number) => { for (let f = Math.min(de, a); f < Math.max(de, a); f++) cruza[f * lado + x]! ^= 1; };
    for (const [, c, a, b] of d.matchAll(/([Mhvz])(-?\d+)?(?: (-?\d+))?/g)) { if (c === "M") { x = x0 = Number(a); y = y0 = Number(b); } else if (c === "h") x += Number(a); else if (c === "v") { baja(y, y + Number(a)); y += Number(a); } else { baja(y, y0); x = x0; y = y0; } }
    for (let f = 0; f < lado; f++) { let si = 0; for (let k = 0; k < lado; k++) { si ^= cruza[f * lado + k]!; t[f * lado + k] = si; } } return t;
}
/** El contorno de un conjunto de celdas, como un trazo. */
export function contorno(t: Uint8Array, lado: number): string {
    const en = (x: number, y: number) => x >= 0 && y >= 0 && x < lado && y < lado && t[y * lado + x] === 1, W = lado + 1, van = new Map<number, number[]>(), pon = (a: number, b: number) => { const l = van.get(a); if (l) l.push(b); else van.set(a, [b]); };
    for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (t[y * lado + x]) { const k = y * W + x; if (!en(x, y - 1)) pon(k, k + 1); if (!en(x + 1, y)) pon(k + 1, k + 1 + W); if (!en(x, y + 1)) pon(k + 1 + W, k + W); if (!en(x - 1, y)) pon(k + W, k); }
    let d = ""; for (const [ini, l] of van) while (l.length) { d += `M${ini % W} ${Math.floor(ini / W)}`; let p = ini, q = l.pop()!, paso = q - p, largo = 1; const pone = () => { d += Math.abs(paso) === 1 ? `h${paso * largo}` : `v${Math.sign(paso) * largo}`; }; while (q !== ini) { p = q; q = van.get(p)!.pop()!; if (q - p === paso) largo++; else { pone(); paso = q - p; largo = 1; } } pone(); d += "z"; } return d;
}
export interface Mapa { lado: number; antes: Uint8Array; nuevo: Uint8Array; mar: Uint8Array }
export const mapaDe = (e: Escena): Mapa => ({ lado: e.lado, antes: celdas(e.antes, e.lado), nuevo: celdas(e.nuevo, e.lado), mar: celdas(e.mar, e.lado) });
/** Lo que alcanzaría en tres horas con ese viento, y qué tan bien calza con lo que de verdad se quemó. `hacia`: grados desde el norte. */
export function conViento({ lado, antes, nuevo, mar }: Mapa, kmh: number, hacia: number): { d: string; acierto: number; sobra: number | null } {
    const { cabeza, e } = forma(kmh), t = new Uint8Array(lado * lado), g = (hacia * Math.PI) / 180, ux = Math.sin(g), uy = -Math.cos(g), tope = (cabeza * HORAS) / CELDA_KM, R = Math.ceil(tope), filas: [dy: number, a: number, b: number][] = [];
    // La elipse, fila por fila, con el fuego en su foco.
    for (let dy = -R; dy <= R; dy++) { let a = Infinity, b = -Infinity; for (let dx = -R; dx <= R; dx++) { const r = Math.hypot(dx, dy); if (r === 0 || r * (1 - (e * (dx * ux + dy * uy)) / r) <= tope * (1 - e)) { a = Math.min(a, dx); b = Math.max(b, dx); } } if (a <= b) filas.push([dy, a, b]); }
    for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
        const k = y * lado + x; if (!antes[k] || (x > 0 && x < lado - 1 && y > 0 && y < lado - 1 && antes[k - 1] && antes[k + 1] && antes[k - lado] && antes[k + lado])) continue;
        for (const [dy, a, b] of filas) { const f = y + dy; if (f >= 0 && f < lado) t.fill(1, f * lado + Math.max(0, x + a), f * lado + Math.min(lado, x + b + 1)); }
    }
    let marcado = 0, bien = 0, total = 0; for (let k = 0; k < t.length; k++) { if (antes[k] || mar[k]) t[k] = 0; if (t[k]) { marcado++; if (nuevo[k]) bien++; } if (nuevo[k]) total++; }
    return { d: contorno(t, lado), acierto: total ? Math.round((100 * bien) / total) : 0, sobra: marcado ? Math.round((100 * (marcado - bien)) / marcado) : null };
}
