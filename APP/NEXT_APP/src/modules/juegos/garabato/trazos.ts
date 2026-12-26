/**
 * El dibujo como una lista de pasos cortos: empezar un trazo, seguirlo, deshacer o borrar todo. Nunca se cambia lo ya escrito: solo se
 * agrega, y así quien se atrasa pide desde donde quedó. La hoja mide 1024 × 768. Sin DOM.
 */
export const ANCHO = 1024, ALTO = 768, TOPE = 6000;
export const COLORES = ["#1d2433", "#7b8494", "#d6322c", "#f08a24", "#f4c430", "#3b9a4b", "#2f74d0", "#8a4fbf", "#e77aa8", "#8a5a34", "#ffffff"] as const;
export const NOMBRES_COLOR = ["Negro", "Gris", "Rojo", "Naranjo", "Amarillo", "Verde", "Azul", "Morado", "Rosado", "Café", "Goma"] as const;
export const GROSORES = [6, 16, 38] as const;
const B = "0123456789abcdefghijklmnopqrstuv", dos = (n: number) => B[n >> 5]! + B[n & 31]!;
const en = (v: number, max: number) => Math.max(0, Math.min(max - 1, Math.round(v)));
const punto = (x: number, y: number) => dos(en(x, ANCHO)) + dos(en(y, ALTO));
export const empieza = (color: number, grosor: number, x: number, y: number) => `N${B[color]}${grosor}${punto(x, y)}`;
export const continua = (x: number, y: number) => punto(x, y);
export const DESHACE = "Z", BORRA = "X";

const PASO = /N[0-9a][0-2][0-9a-v]{4}|Z|X|[0-9a-v]{4}/g;
/** De texto corrido a pasos; null si trae algo que no corresponde. */
export function partir(t: string): string[] | null { const p = t.match(PASO) ?? []; return p.join("") === t ? p : null; }
export interface Trazo { color: number; grosor: number; /** x, y, x, y… */ puntos: number[] }
const num = (a: string, b: string) => B.indexOf(a) * 32 + B.indexOf(b);
/** Los trazos que quedan a la vista después de esos pasos. */
export function trazosDe(pasos: readonly string[]): Trazo[] {
    let l: Trazo[] = []; const borradas: Trazo[][] = [];
    for (const p of pasos) {
        if (p === BORRA) { if (l.length) { borradas.push(l); l = []; } }
        // Deshacer justo después de borrar todo lo trae de vuelta.
        else if (p === DESHACE) { if (l.length) l = l.slice(0, -1); else l = borradas.pop() ?? []; }
        else if (p[0] === "N") l = [...l, { color: B.indexOf(p[1]!), grosor: Number(p[2]), puntos: [num(p[3]!, p[4]!), num(p[5]!, p[6]!)] }];
        else l.at(-1)?.puntos.push(num(p[0]!, p[1]!), num(p[2]!, p[3]!));
    }
    return l;
}
export function pintar(g: CanvasRenderingContext2D, trazos: readonly Trazo[]) {
    g.lineCap = g.lineJoin = "round";
    for (const { color, grosor, puntos: q } of trazos) {
        g.strokeStyle = g.fillStyle = COLORES[color] ?? COLORES[0]; g.lineWidth = GROSORES[grosor] ?? GROSORES[0]; g.beginPath();
        if (q.length < 4) { g.arc(q[0]!, q[1]!, g.lineWidth / 2, 0, 7); g.fill(); continue; }
        // Por los puntos medios: la línea queda redonda aunque lleguen pocos.
        g.moveTo(q[0]!, q[1]!); for (let i = 2; i < q.length - 2; i += 2) g.quadraticCurveTo(q[i]!, q[i + 1]!, (q[i]! + q[i + 2]!) / 2, (q[i + 1]! + q[i + 3]!) / 2); g.lineTo(q.at(-2)!, q.at(-1)!); g.stroke();
    }
}
