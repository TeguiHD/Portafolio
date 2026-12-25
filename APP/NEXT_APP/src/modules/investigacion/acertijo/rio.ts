/**
 * El cruce del río de «The Illusion of Thinking» (Apple, 2025): N actores y sus N agentes deben pasar a la otra orilla en
 * un bote para k personas. Un actor no puede quedar con un agente ajeno si el suyo no está: ni en las orillas ni en el bote,
 * y el bote no cruza vacío.
 *
 * Cada persona es un bit: 0..N-1 los actores y N..2N-1 sus agentes, en el mismo orden. `lado` marca con 1 a quien ya está
 * en la otra orilla y `bote` dice en qué orilla está el bote (0, la de partida). Sin DOM: lo usan la página, sus pruebas y
 * scripts/estudio-acertijo, que arma la tabla.
 */
export interface Estado { lado: number; bote: 0 | 1 }
export interface Resultado { pasos: number[] | null; estados: number }
export const MAX_PAREJAS = 15;
export const LLEGADA = (n: number) => (1 << (2 * n)) - 1;
export const inicial = (): Estado => ({ lado: 0, bote: 0 });

const cuenta = (x: number) => { let c = 0; while (x) { x &= x - 1; c++; } return c; };

/** Un grupo es seguro si no tiene agentes o si cada actor del grupo tiene ahí a su agente. */
export function grupoValido(g: number, n: number): boolean {
    const actores = g & ((1 << n) - 1), agentes = g >>> n;
    return agentes === 0 || (actores & ~agentes) === 0;
}

/** Cruza el grupo `g` desde la orilla donde está el bote. `motivo` dice por qué no se puede, para la página. */
export function cruzar(e: Estado, g: number, n: number, k: number): { ok: true; estado: Estado } | { ok: false; motivo: "vacio" | "cupo" | "orilla" | "bote" | "queda" | "llega" } {
    const todos = LLEGADA(n), aca = e.bote === 0 ? todos & ~e.lado : e.lado;
    if (g === 0) return { ok: false, motivo: "vacio" };
    if (cuenta(g) > k) return { ok: false, motivo: "cupo" };
    if ((g & ~aca) !== 0) return { ok: false, motivo: "orilla" };
    if (!grupoValido(g, n)) return { ok: false, motivo: "bote" };
    if (!grupoValido(aca & ~g, n)) return { ok: false, motivo: "queda" };
    if (!grupoValido((todos & ~aca) | g, n)) return { ok: false, motivo: "llega" };
    return { ok: true, estado: { lado: e.lado ^ g, bote: e.bote === 0 ? 1 : 0 } };
}

/** Los grupos de 1 a k personas que se pueden armar con los bits de `aca`. */
function grupos(aca: number, k: number): number[] {
    const bits: number[] = []; for (let i = 0; i < 31; i++) if (aca & (1 << i)) bits.push(1 << i);
    const sale: number[] = [], arma = (desde: number, g: number, c: number) => { if (c) sale.push(g); if (c === k) return; for (let i = desde; i < bits.length; i++) arma(i + 1, g | bits[i], c + 1); };
    arma(0, 0, 0); return sale;
}

/**
 * Búsqueda a lo ancho: prueba todos los cruces posibles desde cada estado alcanzado, así que el primer camino que llega es
 * el más corto, y si se agotan los estados sin llegar queda demostrado que no hay solución. `estados` es cuántos alcanzó.
 */
export function resolver(n: number, k: number): Resultado {
    // Cada persona es un bit de un entero de 32: hasta 15 parejas.
    if (n < 1 || n > MAX_PAREJAS) throw new RangeError(`De 1 a ${MAX_PAREJAS} parejas`);
    const todos = LLEGADA(n), clave = (l: number, b: number) => l * 2 + b, previo = new Map<number, [number, number]>([[0, [-1, 0]]]);
    let frente = [0];
    while (frente.length) {
        const sigue: number[] = [];
        for (const c of frente) {
            const lado = c >>> 1, bote = (c & 1) as 0 | 1, aca = bote === 0 ? todos & ~lado : lado;
            for (const g of grupos(aca, k)) {
                const r = cruzar({ lado, bote }, g, n, k); if (!r.ok) continue;
                const s = clave(r.estado.lado, r.estado.bote); if (previo.has(s)) continue;
                previo.set(s, [c, g]); sigue.push(s);
                if (r.estado.lado === todos) {
                    const pasos: number[] = []; let x = s;
                    while (x !== 0) { const [p, gg] = previo.get(x)!; pasos.push(gg); x = p; }
                    return { pasos: pasos.reverse(), estados: previo.size };
                }
            }
        }
        frente = sigue;
    }
    return { pasos: null, estados: previo.size };
}
