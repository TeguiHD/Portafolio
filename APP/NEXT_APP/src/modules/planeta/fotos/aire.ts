/** Qué hay en el aire sobre un lugar, mirado a 60 metros por píxel. La clasificación de la Agencia Espacial Europea no ve la bruma, el humo ni las nubes chicas. */

/** El lado de la ventana en píxeles de 60 m: los mismos 5,1 km de la foto. */
export const LADO_AIRE = 85;
/** Espesor del polvo, el humo y la bruma (AOT), que la Agencia calcula para corregir el color: 0,1 es un día limpio. Cuando no lo puede calcular pone 0,2. */
export function espesor(v: Uint16Array): number { return Uint16Array.from(v).sort()[v.length >> 1]! / 1000; }

export interface Aire { /** Cuánto más clara se ve casi toda la foto que en los días limpios del mismo lugar: 0,5 es la mitad más. */ velo: number; /** Celdas de 60 m más claras que en todas las otras fechas, sin contar las sueltas. */ manchas: number }
/** Cuánto más clara que en cualquier otra fecha tiene que verse una celda para llamar la atención, en diezmilésimas de luz reflejada; y el lado del vecindario con que se compara, de un kilómetro. */
const CLARO = 300, BARRIO = 17;
/**
 * Compara entre ellas las fechas de un lugar en la banda azul, que es la que más nota el aire. La bruma aclara todo, y más lo oscuro; una nube chica o una
 * columna de humo aclara un pedazo. Un techo recién pintado también: por eso las manchas no descartan una foto, solo hacen preferir otra.
 */
export function compara(fechas: readonly Uint16Array[]): Aire[] {
    // Con menos de tres fechas no se sabe cuál es la distinta.
    if (fechas.length < 3) return fechas.map(() => ({ velo: 0, manchas: 0 }));
    const T = fechas[0]!.length, L = Math.sqrt(T), limpio = new Float32Array(T), primera = new Uint16Array(T), segunda = new Uint16Array(T), fila = new Uint16Array(fechas.length);
    for (let i = 0; i < T; i++) { for (let k = 0; k < fechas.length; k++) fila[k] = fechas[k]![i]!; fila.sort(); limpio[i] = fila[fila.length >> 2]!; primera[i] = fila[fila.length - 1]!; segunda[i] = fila[fila.length - 2]!; }
    // Las mismas tres hojas de borrador para todas: son miles de cuentas por foto, y hacerlas con listas nuevas juntaba 200 MB de basura por pedido.
    const de = new Float32Array(T), orden = new Float32Array(T), claras = new Uint8Array(T), medio = (n: number, q: number): number => orden.subarray(0, n).sort()[Math.floor(n * q)]!;
    return fechas.map((f) => {
        for (let i = 0; i < T; i++) orden[i] = (f[i]! - limpio[i]!) / (limpio[i]! + 200);
        const velo = medio(T, 0.25); let manchas = 0;
        for (let i = 0; i < T; i++) orden[i] = de[i] = f[i]! - (f[i] === primera[i] ? segunda[i]! : primera[i]!);
        const todo = medio(T, 0.5);
        // Un lago cambia de brillo entero de un día a otro: cada celda se compara con toda la foto y también con su barrio.
        for (let y = 0; y < L; y += BARRIO) for (let x = 0; x < L; x += BARRIO) {
            const abajo = Math.min(L, y + BARRIO), derecha = Math.min(L, x + BARRIO); let n = 0;
            for (let j = y; j < abajo; j++) for (let i = x; i < derecha; i++) orden[n++] = de[j * L + i]!;
            const base = Math.max(todo, medio(n, 0.5)) + CLARO; for (let j = y; j < abajo; j++) for (let i = x; i < derecha; i++) claras[j * L + i] = de[j * L + i]! > base ? 1 : 0;
        }
        for (let y = 1; y < L - 1; y++) for (let x = 1; x < L - 1; x++) {
            let k = 0; for (let j = (y - 1) * L + x; j <= (y + 1) * L + x; j += L) k += claras[j - 1]! + claras[j]! + claras[j + 1]!;
            if (k > 4) manchas++;
        }
        return { velo, manchas };
    });
}
