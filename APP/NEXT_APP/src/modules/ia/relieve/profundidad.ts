/**
 * «Relieve», la parte sin modelo: el tamaño de la vista, el mapa de profundidad preparado para moverse sin desgarros y el
 * vaivén automático. El mapa viene de Depth Anything V2: 0 es lo más lejano y 255 lo más cercano.
 */

/** La foto a lo más `max` píxeles por lado, con su proporción (el modelo usa su propio tamaño, 518). */
export function medidaVista(ancho: number, alto: number, max = 1280) {
    const e = Math.min(1, max / Math.max(ancho, alto));
    return { ancho: Math.round(ancho * e), alto: Math.round(alto * e) };
}

/**
 * El modelo devuelve la profundidad relativa a su máximo, así que una escena suele usar solo parte del rango. Esto lleva del
 * percentil 1 al 99 a 0–255 (lo que queda fuera se recorta), para que el relieve y los colores usen todo el rango.
 */
export function estirar(d: Uint8Array): Uint8Array {
    const hist = new Uint32Array(256);
    for (const v of d) hist[v]++;
    const corte = (fraccion: number) => {
        const meta = fraccion * d.length;
        let acc = 0;
        for (let v = 0; v < 256; v++) if ((acc += hist[v]) >= meta) return v;
        return 255;
    };
    const bajo = corte(0.01), alto = corte(0.99);
    if (alto <= bajo) return d.slice();
    const tabla = new Uint8Array(256);
    for (let v = 0; v < 256; v++) tabla[v] = Math.round(Math.min(1, Math.max(0, (v - bajo) / (alto - bajo))) * 255);
    return d.map((v) => tabla[v]);
}

/** Un pase separable (horizontal y vertical) de máximo o de promedio en una ventana de 2r + 1. */
function pasar(d: Uint8Array, w: number, h: number, r: number, modo: "max" | "media"): Uint8Array {
    const tmp = new Uint8Array(d.length), out = new Uint8Array(d.length);
    const linea = (leer: (i: number) => number, escribir: (i: number, v: number) => void, n: number) => {
        for (let i = 0; i < n; i++) {
            let acc = 0, cuenta = 0;
            for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) {
                const v = leer(k);
                if (modo === "max") { if (v > acc) acc = v; } else { acc += v; cuenta++; }
            }
            escribir(i, modo === "max" ? acc : Math.round(acc / cuenta));
        }
    };
    for (let y = 0; y < h; y++) linea((x) => d[y * w + x], (x, v) => { tmp[y * w + x] = v; }, w);
    for (let x = 0; x < w; x++) linea((y) => tmp[y * w + x], (y, v) => { out[y * w + x] = v; }, h);
    return out;
}

/**
 * Lo cercano se ensancha un poco (2r) y el borde se suaviza (r): al mover la vista, el contorno de lo que está adelante
 * arrastra un poco de su propio color en vez de desgarrar el fondo. Devuelve un mapa nuevo.
 */
export function prepararProfundidad(d: Uint8Array, ancho: number, alto: number, r = 3): Uint8Array {
    return pasar(pasar(d, ancho, alto, 2 * r, "max"), ancho, alto, r, "media");
}

/** Un vaivén lento en ocho (−1 a 1 en cada eje) para cuando nadie mueve el puntero. */
export function movimientoAuto(t: number): [number, number] {
    return [0.9 * Math.sin(t * 0.55), 0.5 * Math.sin(t * 0.8 + 1)];
}
