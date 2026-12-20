/** Lo que se mide de algo escrito a mano: forma, tiempos y presión. Sin DOM. */
export interface Muestra { x: number; y: number; /** ms */ t: number; /** 0 a 1; null si el dispositivo no la informa. */ p: number | null }
export type Trazo = Muestra[];
export interface Medidas { trazos: number; /** ms de principio a fin. */ duracion: number; /** ms con el lápiz levantado. */ enElAire: number; largo: number; presion: number | null }

const distancia = (a: Muestra, b: Muestra) => Math.hypot(a.x - b.x, a.y - b.y);
export function medir(trazos: Trazo[]): Medidas {
    const t = trazos.filter((x) => x.length);
    if (!t.length) return { trazos: 0, duracion: 0, enElAire: 0, largo: 0, presion: null };
    const presiones = t.flat().flatMap((m) => (m.p === null ? [] : [m.p]));
    return {
        trazos: t.length,
        duracion: t[t.length - 1].at(-1)!.t - t[0][0].t,
        enElAire: t.slice(1).reduce((s, x, i) => s + x[0].t - t[i].at(-1)!.t, 0),
        largo: t.reduce((s, x) => s + x.slice(1).reduce((r, m, i) => r + distancia(x[i], m), 0), 0),
        presion: presiones.length ? presiones.reduce((a, b) => a + b, 0) / presiones.length : null,
    };
}

/** La tinta en `n` puntos a distancias iguales, centrada y con su lado mayor de tamaño 1. */
function forma(trazos: Trazo[], n = 96): [number, number][] {
    const tramos = trazos.flatMap((x) => x.slice(1).map((m, i) => [x[i], m, distancia(x[i], m)] as const)).filter((s) => s[2] > 0);
    const largo = tramos.reduce((s, x) => s + x[2], 0);
    if (!largo) return [];
    const puntos: [number, number][] = [];
    let k = 0, antes = 0;
    for (let i = 0; i < n; i++) {
        const d = (largo * i) / (n - 1);
        while (k < tramos.length - 1 && antes + tramos[k][2] < d) antes += tramos[k++][2];
        const [a, b, l] = tramos[k], f = Math.min(1, (d - antes) / l);
        puntos.push([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]);
    }
    const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], lado = Math.max(x1 - x0, y1 - y0);
    return puntos.map(([x, y]) => [(x - (x0 + x1) / 2) / lado, (y - (y0 + y1) / 2) / lado]);
}
/** Cuánto se parecen dos escrituras. Forma: separación media, en fracciones del tamaño. Ritmo: diferencia relativa de duración. */
export function comparar(a: Trazo[], b: Trazo[]): { forma: number; ritmo: number } {
    const p = forma(a), q = forma(b), da = medir(a).duracion, db = medir(b).duracion;
    return {
        forma: p.length && q.length ? p.reduce((s, [x, y], i) => s + Math.hypot(x - q[i][0], y - q[i][1]), 0) / p.length : 1,
        ritmo: da ? Math.abs(db - da) / da : 1,
    };
}
