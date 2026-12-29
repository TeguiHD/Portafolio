/** Dónde va cada nombre: en el mar, a la altura de su punto y sin pisarse, o junto al punto cuando se mira de cerca. Sin nada del navegador. */
import type { Caja } from "./lienzo";

/** Alturas con `sep` entre una y la siguiente, lo más cerca posible de las pedidas (regresión isotónica). `y` viene de menor a mayor. */
function reparte(y: readonly number[], sep: number, arriba: number, abajo: number): number[] {
    const bloques: { suma: number; n: number }[] = [];
    y.forEach((v, i) => {
        bloques.push({ suma: v - i * sep, n: 1 });
        for (let a = bloques.at(-2), b = bloques.at(-1)!; a && a.suma / a.n > b.suma / b.n; a = bloques.at(-2), b = bloques.at(-1)!) { bloques.splice(-2, 2, { suma: a.suma + b.suma, n: a.n + b.n }); }
    });
    const tope = abajo - (y.length - 1) * sep;
    return bloques.flatMap(({ suma, n }) => Array<number>(n).fill(Math.max(arriba, Math.min(tope, suma / n)))).map((v, i) => v + i * sep);
}

/**
 * A qué altura va cada uno. Entran de a uno, del más importante (`p`) al menos: si con el siguiente alguno quedaría a más de `tope` de su lugar, ese
 * siguiente no se escribe (null). Su punto sigue en el mapa.
 */
export function acomoda(l: readonly { y: number; p: number }[], sep: number, arriba: number, abajo: number, tope: number): (number | null)[] {
    let dentro: number[] = [], alturas: number[] = [];
    if (abajo < arriba) return l.map(() => null);
    const max = Math.floor((abajo - arriba) / sep) + 1;
    for (const i of l.map((_, k) => k).sort((a, b) => l[b]!.p - l[a]!.p || a - b)) {
        if (dentro.length >= max) break;
        const prueba = [...dentro, i].sort((a, b) => l[a]!.y - l[b]!.y || a - b), y = reparte(prueba.map((k) => l[k]!.y), sep, arriba, abajo);
        if (y.every((v, k) => Math.abs(v - l[prueba[k]!]!.y) <= tope)) { dentro = prueba; alturas = y; }
    }
    const salen: (number | null)[] = l.map(() => null);
    dentro.forEach((i, k) => { salen[i] = alturas[k]!; });
    return salen;
}

const pisa = (a: Caja, b: Caja) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/** La caja de cada nombre, a la derecha de su punto o, si no cabe, a la izquierda, abajo o arriba. Null si no hay dónde o si el punto no se ve. */
export function junto(l: readonly { x: number; y: number; /** Radio de la marca. */ r: number; ancho: number; p: number }[], alto: number, w: number, h: number, ocupadas: readonly Caja[] = []): (Caja | null)[] {
    const salen: (Caja | null)[] = l.map(() => null), puestas: Caja[] = [...ocupadas], m = alto / 2;
    for (const i of l.map((_, k) => k).sort((a, b) => l[b]!.p - l[a]!.p || a - b)) {
        const { x, y, r, ancho } = l[i]!, d = r + 5;
        if (x < 0 || y < 0 || x > w || y > h) continue;
        const caja = ([[x + d, y - m], [x - d - ancho, y - m], [x - ancho / 2, y + d], [x - ancho / 2, y - d - alto]] as const).map(([a, b]): Caja => [a, b, a + ancho, b + alto]).find((c) => c[0] >= 4 && c[1] >= 4 && c[2] <= w - 4 && c[3] <= h - 4 && !puestas.some((q) => pisa(c, q)));
        if (caja) { salen[i] = caja; puestas.push(caja); }
    }
    return salen;
}
