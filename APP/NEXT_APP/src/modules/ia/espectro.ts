/**
 * El espectrograma de un audio: cuánta energía hay en cada frecuencia (de abajo hacia arriba) a lo largo del tiempo
 * (de izquierda a derecha). Lo usan los casos de audio para mostrar qué se oyó y cuándo. Sin DOM salvo `pintar`.
 */
export interface Espectro { columnas: number; filas: number; /** 0 a 1, columna por columna, de la frecuencia baja a la alta. */ datos: Float32Array; segundos: number }

/** FFT de raíz 2 en el lugar (re, im del mismo largo, potencia de 2). */
export function fft(re: Float32Array, im: Float32Array) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
        let b = n >> 1;
        for (; j & b; b >>= 1) j ^= b;
        j ^= b;
        if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let largo = 2; largo <= n; largo <<= 1) {
        const a = (-2 * Math.PI) / largo, wr = Math.cos(a), wi = Math.sin(a);
        for (let i = 0; i < n; i += largo) {
            let cr = 1, ci = 0;
            for (let k = 0; k < largo / 2; k++) {
                const p = i + k, q = p + largo / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
                re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
                const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
            }
        }
    }
}

/**
 * `columnas` cortes parejos a lo largo del audio, cada uno con una ventana de `tam` muestras (Hann); de 0 a `hastaHz`.
 * La energía se pasa a decibeles y se estira entre el piso y el techo del propio audio, así se ve igual de fuerte o de bajo.
 * En un audio largo cada columna son muchos cortes: con `cortes` se queda con lo más alto de varios, para que un canto corto no se pierda.
 */
export function espectrograma(audio: Float32Array, hz: number, columnas = 600, tam = 512, hastaHz = 12000, cortes = 1): Espectro {
    const filas = Math.min(tam / 2, Math.round((hastaHz / hz) * tam)), datos = new Float32Array(columnas * filas).fill(-100);
    const re = new Float32Array(tam), im = new Float32Array(tam), hann = Float32Array.from({ length: tam }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / tam));
    const paso = Math.max(1, (audio.length - tam) / Math.max(1, columnas - 1));
    for (let k = 0; k < columnas * cortes; k++) {
        const c = Math.floor(k / cortes), de = Math.floor((k / cortes) * paso);
        for (let i = 0; i < tam; i++) { re[i] = (audio[de + i] ?? 0) * hann[i]; im[i] = 0; }
        fft(re, im);
        for (let f = 0; f < filas; f++) datos[c * filas + f] = Math.max(datos[c * filas + f], 10 * Math.log10(re[f] * re[f] + im[f] * im[f] + 1e-10));
    }
    const orden = Float32Array.from(datos).sort(), piso = orden[Math.floor(orden.length * 0.2)], techo = orden[Math.floor(orden.length * 0.995)];
    for (let i = 0; i < datos.length; i++) datos[i] = Math.min(1, Math.max(0, (datos[i] - piso) / Math.max(1, techo - piso)));
    return { columnas, filas, datos, segundos: audio.length / hz };
}

/** Lo pinta en un canvas: el fondo del color `fondo` y la energía con `tinta`, más opaca donde suena más. */
export function pintar(canvas: HTMLCanvasElement, e: Espectro, fondo: string, tinta: string) {
    canvas.width = e.columnas; canvas.height = e.filas;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    const color = (css: string) => { ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); return ctx.getImageData(0, 0, 1, 1).data; };
    const [r0, g0, b0] = color(fondo), [r1, g1, b1] = color(tinta), im = ctx.createImageData(e.columnas, e.filas);
    for (let c = 0; c < e.columnas; c++) for (let f = 0; f < e.filas; f++) {
        const v = e.datos[c * e.filas + f] ** 1.4, k = ((e.filas - 1 - f) * e.columnas + c) * 4;
        im.data[k] = r0 + (r1 - r0) * v; im.data[k + 1] = g0 + (g1 - g0) * v; im.data[k + 2] = b0 + (b1 - b0) * v; im.data[k + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
}
