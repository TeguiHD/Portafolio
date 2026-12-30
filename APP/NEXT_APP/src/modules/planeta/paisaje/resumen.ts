/** De las celdas de un lugar a lo que se dice: si cambió, entre qué años y dónde. Qué cambió no se dice: en el examen no llegó a la meta. */
import { deUtm } from "../utm";
import { casillas, cuadroDe, leeCuadro, MINIMO, PASO, segura, type Celda, type Cuadro, type Tesela } from "./celdas";

/** Las manchas de cuatro o más celdas que se tocan, por un lado o por la esquina, entre las que pasan `vale`. */
export function manchas(celdas: readonly Celda[], vale: (q: Celda) => boolean = segura): Celda[][] {
    const quedan = new Map(celdas.filter(vale).map((q) => [q.f * 4096 + q.c, q] as const)), sale: Celda[][] = [];
    for (const [k, primera] of [...quedan]) {
        if (!quedan.delete(k)) continue;
        const l = [primera];
        for (let i = 0; i < l.length; i++) for (let f = -1; f < 2; f++) for (let c = -1; c < 2; c++) {
            const v = (l[i]!.f + f) * 4096 + l[i]!.c + c, q = quedan.get(v);
            if (q) { quedan.delete(v); l.push(q); }
        }
        if (l.length >= MINIMO) sale.push(l);
    }
    return sale;
}

export interface Dicho { /** null: no hay datos. «quizas»: hay señales, pero no la certeza con que se dibuja. */ cambio: "si" | "quizas" | "no" | null; /** Entre qué años se nota. El año puede errar en uno. */ de: number; a: number; /** Un cuarto o más de lo marcado es campo de cultivo: ahí se equivoca más. */ campo: boolean }
/** La regla con que se examinó: una mancha con cuatro celdas de 0,6 o más. */
const DUDOSA = 0.6;
/** Los años del grueso de lo que cambió: una celda suelta de otro año no los corre. */
function lapso(l: readonly Celda[]): { de: number; a: number } { const y = l.map((q) => q.anio).sort((a, b) => a - b), n = y.length; return { de: y[Math.floor(n * 0.1)]!, a: y[Math.min(n - 1, Math.floor(n * 0.9))]! }; }
export function dice(celdas: readonly Celda[]): Dicho {
    const nada = { de: 0, a: 0, campo: false };
    // Con la mitad del cuadro en el mar todavía se puede decir; con casi todo sin dato, no.
    if (celdas.filter((q) => q.anio >= 0).length * 5 < celdas.length) return { cambio: null, ...nada };
    const l = manchas(celdas).flat(), de = (x: readonly Celda[]) => ({ ...lapso(x), campo: x.filter((q) => q.campo).length * 4 >= x.length });
    if (l.length) return { cambio: "si", ...de(l) };
    const d = manchas(celdas, (q) => q.anio > 0).filter((x) => x.filter((q) => q.seguro >= DUDOSA - 1e-9).length >= MINIMO).flat();
    // En ciudad la duda no informa: sale en la mitad de los barrios donde ninguna fuente registra un cambio.
    return d.length && d.filter((q) => q.ciudad).length * 2 < d.length ? { cambio: "quizas", ...de(d) } : { cambio: "no", ...nada };
}
export const cuando = ({ de, a }: Pick<Dicho, "de" | "a">): string => (de === a ? `cerca de ${de}` : `entre ${de} y ${a}`);
/** Lo mismo, en una columna. */
export const anios = ({ de, a }: Pick<Dicho, "de" | "a">): string => (de === a ? String(de) : `${de} a ${a}`);

export interface Cercano { lat: number; lon: number; km: number; /** «al norte». */ hacia: string; de: number; a: number }
const RUMBOS = ["al norte", "al noreste", "al este", "al sureste", "al sur", "al suroeste", "al oeste", "al noroeste"];
/** Hasta dónde se busca, cuánto se separan entre sí y cuántas celdas de 169 tienen que haber cambiado. */
const ALCANCE = 94, SEPARA = 19, BASTANTE = 25, LADO_CUADRO = 13;
export const cuadroGrande = (lat: number, lon: number): Cuadro => cuadroDe(lat, lon, ALCANCE);

/**
 * Los lugares de 2 km que más cambiaron a 15 km o menos, sin repetir la misma mancha y sin campos de cultivo. El centro es un punto ya redondeado:
 * con dos decimales se puede compartir y pedir sus fotos.
 */
export function cercanos(lat: number, lon: number, abiertas: ReadonlyMap<string, Tesela | null>, cuantos = 5): Cercano[] {
    const Q = cuadroGrande(lat, lon), n = 2 * ALCANCE + 1, celdas = leeCuadro(casillas(Q), abiertas), buenas = manchas(celdas).filter((l) => l.filter((q) => q.campo).length * 5 < l.length);
    const de = new Int32Array(n * n).fill(-1), suma = new Uint32Array((n + 1) * (n + 1));
    buenas.forEach((l, k) => { for (const q of l) de[(q.f + ALCANCE) * n + q.c + ALCANCE] = k; });
    for (let j = 0; j < n; j++) for (let i = 0, fila = 0; i < n; i++) { if (de[j * n + i]! >= 0) fila++; suma[(j + 1) * (n + 1) + i + 1] = suma[j * (n + 1) + i + 1]! + fila; }
    const medio = LADO_CUADRO >> 1, lista: { n: number; f: number; c: number; d: number }[] = [];
    for (let f = medio - ALCANCE; f <= ALCANCE - medio; f++) for (let c = medio - ALCANCE; c <= ALCANCE - medio; c++) {
        const d = Math.hypot(f, c); if (d > ALCANCE || d < LADO_CUADRO || de[(f + ALCANCE) * n + c + ALCANCE]! < 0) continue;
        const y = f + ALCANCE - medio, x = c + ALCANCE - medio, S = (a: number, b: number) => suma[a * (n + 1) + b]!, k = S(y + LADO_CUADRO, x + LADO_CUADRO) - S(y, x + LADO_CUADRO) - S(y + LADO_CUADRO, x) + S(y, x);
        if (k >= BASTANTE) lista.push({ n: k, f, c, d });
    }
    // Entre dos que cambiaron casi lo mismo, el que está más cerca.
    lista.sort((a, b) => Math.round(b.n / 12) - Math.round(a.n / 12) || a.d - b.d);
    const sale: Cercano[] = [], puestos: { f: number; c: number }[] = [], usadas = new Set<number>();
    for (const q of lista) {
        const k = de[(q.f + ALCANCE) * n + q.c + ALCANCE]!;
        if (usadas.has(k) || puestos.some((p) => Math.hypot(p.f - q.f, p.c - q.c) < SEPARA)) continue;
        const g = deUtm(Q.x + (q.c + ALCANCE + 0.5) * PASO, Q.y - (q.f + ALCANCE + 0.5) * PASO, Q.huso, true), suyas = buenas[k]!.filter((x) => Math.abs(x.f - q.f) <= medio && Math.abs(x.c - q.c) <= medio);
        usadas.add(k); puestos.push(q); sale.push({ lat: Math.round(g.lat * 100) / 100, lon: Math.round(g.lon * 100) / 100, km: (q.d * PASO) / 1000, hacia: RUMBOS[Math.round((Math.atan2(q.c, -q.f) * 4) / Math.PI + 8) % 8]!, ...lapso(suyas) });
        if (sale.length === cuantos) break;
    }
    return sale;
}

/** Todo lo marcado cerca de un punto, con el centro de cada cuadro: lo que se baja en CSV. */
export function marcados(lat: number, lon: number, abiertas: ReadonlyMap<string, Tesela | null>): { lat: number; lon: number; anio: number; seguro: number; km: number }[] {
    const Q = cuadroGrande(lat, lon);
    return leeCuadro(casillas(Q), abiertas).filter((q) => segura(q) && Math.hypot(q.f, q.c) <= ALCANCE).map((q) => {
        const g = deUtm(Q.x + (q.c + ALCANCE + 0.5) * PASO, Q.y - (q.f + ALCANCE + 0.5) * PASO, Q.huso, true);
        return { lat: g.lat, lon: g.lon, anio: q.anio, seguro: q.seguro, km: (Math.hypot(q.f, q.c) * PASO) / 1000 };
    });
}
/** Hasta dónde llega esa lista, en km. */
export const RADIO_KM = 15;
