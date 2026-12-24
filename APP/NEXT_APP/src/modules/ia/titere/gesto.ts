/**
 * «Títere», la parte sin modelo: lo que MediaPipe mide en la cara (52 gestos de 0 a 1 y la matriz de la cabeza) pasa a los
 * pocos movimientos que tiene un personaje. El personaje es un espejo: lo que hace la izquierda de la persona se ve a la
 * izquierda de la pantalla. Aquí i y d son la izquierda y la derecha del personaje, que mira de frente.
 */
export interface Gesto {
    /** La cabeza, en radianes: abajo (+), hacia la derecha de la pantalla (+) y ladeada. */
    giro: [number, number, number];
    /** 0 cerrada, 1 abierta. */
    boca: number;
    /** −1 mueca triste, 1 sonrisa. */
    sonrisa: number;
    /** Labios hacia afuera, como en una «u». */
    trompa: number;
    /** 0 abierto, 1 cerrado. */
    ojoI: number; ojoD: number;
    /** A la derecha de la pantalla y hacia arriba. */
    mirada: [number, number];
    /** −1 fruncidas, 1 levantadas. */
    cejas: number;
    cachetes: number;
}
export const REPOSO: Gesto = { giro: [0, 0, 0], boca: 0, sonrisa: 0, trompa: 0, ojoI: 0, ojoD: 0, mirada: [0, 0], cejas: 0, cachetes: 0 };

export interface Medido { categoryName: string; score: number }
const tope = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Estira de [de, a] a [0, 1]: la gente rara vez llega al 1 del modelo, y en reposo casi nunca está en 0. */
const estirar = (v: number, de: number, a: number) => tope((v - de) / (a - de));

/** Los giros de la cabeza (abajo, lado y ladeo), ya en espejo. `m` viene por columnas, como la entrega MediaPipe. */
export function girosDe(m: ArrayLike<number>): [number, number, number] {
    const abajo = Math.asin(tope(-m[9], -1, 1)), lado = Math.atan2(m[8], m[10]), ladeo = Math.atan2(m[1], m[5]);
    return [abajo, -lado, -ladeo];
}

export function gestoDe(medidos: readonly Medido[], matriz: ArrayLike<number> | null, cero: readonly [number, number, number] = [0, 0, 0]): Gesto {
    const de = new Map(medidos.map((x) => [x.categoryName, x.score])), v = (n: string) => de.get(n) ?? 0, par = (n: string) => (v(`${n}Left`) + v(`${n}Right`)) / 2;
    const g = matriz ? girosDe(matriz) : cero, limite = [0.55, 0.8, 0.5];
    const feliz = estirar(par("mouthSmile"), 0.08, 0.72), triste = estirar(par("mouthFrown"), 0.06, 0.5);
    const arriba = estirar((v("browInnerUp") + v("browOuterUpLeft") + v("browOuterUpRight")) / 3, 0.08, 0.62), abajo = estirar(par("browDown"), 0.12, 0.62);
    // Las miradas vienen por ojo: hacia adentro en uno es hacia afuera en el otro.
    const derecha = (v("eyeLookInLeft") + v("eyeLookOutRight")) / 2 - (v("eyeLookOutLeft") + v("eyeLookInRight")) / 2, alto = par("eyeLookUp") - par("eyeLookDown");
    return {
        giro: [0, 1, 2].map((i) => tope(g[i] - cero[i], -limite[i], limite[i])) as [number, number, number],
        boca: estirar(v("jawOpen"), 0.03, 0.6), sonrisa: feliz - triste, trompa: estirar(Math.max(v("mouthPucker"), v("mouthFunnel")), 0.25, 0.85),
        // La izquierda de la persona queda a la izquierda de la pantalla: es el ojo derecho del personaje, que la mira.
        ojoD: estirar(v("eyeBlinkLeft"), 0.22, 0.62), ojoI: estirar(v("eyeBlinkRight"), 0.22, 0.62),
        mirada: [tope(derecha * 1.7, -1, 1), tope(alto * 1.7, -1, 1)], cejas: arriba - abajo, cachetes: estirar(v("cheekPuff"), 0.15, 0.6),
    };
}

/** Un paso desde `a` hacia `b` en `dt` segundos. La cabeza va con peso; los párpados y la boca, casi de inmediato. */
export function acercar(a: Gesto, b: Gesto, dt: number): Gesto {
    const paso = (x: number, y: number, k: number) => x + (y - x) * (1 - Math.exp(-dt * k));
    return {
        giro: a.giro.map((x, i) => paso(x, b.giro[i], 13)) as [number, number, number], mirada: a.mirada.map((x, i) => paso(x, b.mirada[i], 18)) as [number, number],
        boca: paso(a.boca, b.boca, 26), sonrisa: paso(a.sonrisa, b.sonrisa, 14), trompa: paso(a.trompa, b.trompa, 16), ojoI: paso(a.ojoI, b.ojoI, 38), ojoD: paso(a.ojoD, b.ojoD, 38),
        cejas: paso(a.cejas, b.cejas, 16), cachetes: paso(a.cachetes, b.cachetes, 14),
    };
}

/** Un parpadeo cada tanto, sin ritmo parejo: 0 abierto, 1 cerrado. */
export function parpadeo(t: number): number {
    const n = Math.floor(t / 3.4), en = n * 3.4 + 0.6 + (((n * 7919) % 97) / 97) * 2.2, d = Math.abs(t - en - 0.07); return tope(1.25 - d / 0.075);
}
/** Lo que hace el personaje mientras nadie lo maneja: sigue el puntero (−1 a 1 en cada eje) y parpadea. */
export function gestoDelPuntero(x: number, y: number, t: number): Gesto {
    const p = parpadeo(t); return { ...REPOSO, giro: [-y * 0.2, x * 0.34, Math.sin(t * 0.7) * 0.03], mirada: [x, y], ojoI: p, ojoD: p, sonrisa: 0.25, cejas: tope(y, 0, 1) * 0.4 };
}
/** Una muestra de todo lo que sabe hacer, en 14 segundos que se repiten. */
export function gestoDeMuestra(t: number): Gesto {
    const u = t % 14, en = (a: number, b: number) => { const k = tope((u - a) / 0.35) * tope((b - u) / 0.35); return k * k * (3 - 2 * k); };
    const habla = en(0.6, 5) * tope(0.5 + 0.5 * Math.sin(u * 11.3) * Math.sin(u * 4.1 + 1) + 0.2 * Math.sin(u * 23)), p = parpadeo(t), guino = en(8.6, 9.6);
    return {
        giro: [Math.sin(u * 1.9) * 0.07 - en(5.2, 6.8) * 0.16, Math.sin(u * 0.9) * 0.24 + en(10, 11.4) * 0.35 - en(11.4, 12.8) * 0.35, Math.sin(u * 1.3) * 0.08 + guino * 0.2],
        boca: tope(habla + en(5.2, 6.8) * 0.95), sonrisa: tope(0.2 + en(7, 10), 0, 1) - en(12.4, 13.8) * 0.9, trompa: en(3.4, 4.2) * 0.8, ojoI: Math.max(p, guino), ojoD: p,
        mirada: [Math.sin(u * 0.9) * 0.5 + en(10, 11.4) - en(11.4, 12.8), en(5.2, 6.8) * 0.6], cejas: en(5.2, 6.8) + Math.sin(u * 2.3) * 0.15 - en(12.4, 13.8) * 0.8, cachetes: en(7.4, 8.2) * 0.9,
    };
}
/** Cuánto abre la boca una voz con ese volumen (raíz del promedio de los cuadrados). */
export const deVolumen = (v: number) => Math.round(Math.sqrt(estirar(v, 0.012, 0.14)) * 100) / 100;
