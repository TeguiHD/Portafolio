/** El borde de lo que cambió, como líneas cerradas, para dibujarlo sobre las fotos y el mapa. En celdas, desde la esquina de arriba a la izquierda. */
export type Vuelta = [x: number, y: number][];

/** Este, sur, oeste y norte. */
const PASOS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** `dentro(x, y)` dice si esa celda cambió. Dos celdas que solo se tocan por la esquina quedan en vueltas distintas. Los hoyos giran al revés. */
export function contornos(ancho: number, alto: number, dentro: (x: number, y: number) => boolean): Vuelta[] {
    const A = ancho + 1, lados = new Uint8Array(A * (alto + 1) * 4), hechos = new Uint8Array(lados.length), hay = (x: number, y: number) => x >= 0 && y >= 0 && x < ancho && y < alto && dentro(x, y);
    // Cada lado se recorre con su celda a la derecha.
    for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
        if (!hay(x, y)) continue;
        if (!hay(x, y - 1)) lados[(y * A + x) * 4] = 1;
        if (!hay(x + 1, y)) lados[(y * A + x + 1) * 4 + 1] = 1;
        if (!hay(x, y + 1)) lados[((y + 1) * A + x + 1) * 4 + 2] = 1;
        if (!hay(x - 1, y)) lados[((y + 1) * A + x) * 4 + 3] = 1;
    }
    const sale: Vuelta[] = [];
    for (let inicio = 0; inicio < lados.length; inicio++) {
        if (!lados[inicio] || hechos[inicio]) continue;
        const v: Vuelta = [];
        let k = inicio, antes = -1;
        do {
            hechos[k] = 1;
            const d = k & 3, p = k >> 2, q = p + PASOS[d]![0] + PASOS[d]![1] * A;
            if (d !== antes) v.push([p % A, Math.floor(p / A)]);
            antes = d;
            // Primero a la derecha: donde dos celdas se tocan por la esquina, cada una sigue con su vuelta.
            k = q * 4 + [(d + 1) & 3, d, (d + 3) & 3].find((g) => lados[q * 4 + g])!;
        } while (k !== inicio);
        // Si se partió en medio de un lado derecho, ese punto no es una esquina.
        if (antes === (inicio & 3)) v.shift();
        sale.push(v);
    }
    return sale;
}

/** Las esquinas redondeadas: una curva que pasa por la mitad de cada lado. `a` lleva un punto de la cuadrícula a donde se dibuja. */
export function curva(v: Vuelta, a: (x: number, y: number) => readonly [number, number]): string {
    const p = v.map(([x, y]) => a(x, y)), n = p.length, t = (x: number) => String(Math.round(x * 10) / 10);
    const medio = (i: number): string => { const q = p[i % n]!, r = p[(i + 1) % n]!; return `${t((q[0] + r[0]) / 2)} ${t((q[1] + r[1]) / 2)}`; };
    return `M${medio(0)}${p.map((_, i) => { const e = p[(i + 1) % n]!; return `Q${t(e[0])} ${t(e[1])} ${medio(i + 1)}`; }).join("")}Z`;
}
