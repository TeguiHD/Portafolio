/** El pronóstico en una malla: leer un punto y encontrar los extremos dentro de Chile. Sin nada del navegador, para poder probarlo. */
import type { CabeceraTiempo, Capa } from "../tipos";

export type Contorno = readonly (readonly (readonly [lo: number, la: number])[])[];
export type Malla = Pick<CabeceraTiempo, "lat0" | "lon0" | "paso" | "nx" | "ny">;
export interface Campo { malla: Malla; escala: number; canales: 1 | 2; valores: Int8Array | Int16Array }

export function abreCampo(malla: Malla, capa: Capa, b: ArrayBuffer): Campo {
    const n = malla.nx * malla.ny * capa.canales, valores = capa.octetos === 1 ? new Int8Array(b) : new Int16Array(b);
    if (valores.length !== n) throw new RangeError(`la malla de ${capa.k} trae ${valores.length} valores y se esperaban ${n}`);
    return { malla, escala: capa.escala, canales: capa.canales, valores };
}

/** Valor en un punto, mezclando los cuatro nodos que lo rodean. Null fuera de la malla. */
export function lee({ malla: m, escala, valores }: Campo, la: number, lo: number, canal = 0): number | null {
    const y = (m.lat0 - la) / m.paso, x = (lo - m.lon0) / m.paso;
    if (!(x >= 0 && y >= 0 && x <= m.nx - 1 && y <= m.ny - 1)) return null;
    const i = Math.min(m.nx - 2, Math.floor(x)), j = Math.min(m.ny - 2, Math.floor(y)), a = x - i, b = y - j, base = canal * m.nx * m.ny;
    const v = (di: number, dj: number) => valores[base + (j + dj) * m.nx + i + di]!;
    return escala * ((v(0, 0) * (1 - a) + v(1, 0) * a) * (1 - b) + (v(0, 1) * (1 - a) + v(1, 1) * a) * b);
}

export function dentro(contorno: Contorno, la: number, lo: number): boolean {
    let si = false;
    for (const a of contorno) for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
        const [xi, yi] = a[i]!, [xj, yj] = a[j]!;
        if (yi > la !== yj > la && lo < ((xj - xi) * (la - yi)) / (yj - yi) + xi) si = !si;
    }
    return si;
}

/**
 * Los nodos de la malla que caen en Chile: el mar y los vecinos no cuentan para decir dónde hace más calor. Va fila por fila, con los
 * cruces del contorno en esa latitud: preguntar nodo por nodo dejaba pegada la página un par de segundos.
 */
export function nodosDeChile(m: Malla, contorno: Contorno): { i: number; la: number; lo: number }[] {
    const cruces: number[][] = Array.from({ length: m.ny }, () => []), salida = [];
    for (const a of contorno) for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
        const [xi, yi] = a[i]!, [xj, yj] = a[j]!;
        if (yi === yj) continue;
        const alta = Math.max(yi, yj), baja = Math.min(yi, yj);
        for (let y = Math.max(0, Math.ceil((m.lat0 - alta) / m.paso)); y < m.ny; y++) {
            const la = m.lat0 - y * m.paso;
            if (la < baja) break;
            if (yi > la !== yj > la) cruces[y]!.push(((xj - xi) * (la - yi)) / (yj - yi) + xi);
        }
    }
    for (let y = 0; y < m.ny; y++) {
        const c = cruces[y]!.sort((a, b) => a - b);
        for (let k = 0; k + 1 < c.length; k += 2) for (let x = Math.max(0, Math.ceil((c[k]! - m.lon0) / m.paso)); x < m.nx && m.lon0 + x * m.paso < c[k + 1]!; x++) salida.push({ i: y * m.nx + x, la: m.lat0 - y * m.paso, lo: m.lon0 + x * m.paso });
    }
    return salida;
}
