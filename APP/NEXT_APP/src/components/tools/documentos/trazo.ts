/** El trazo de una firma: más grueso cuando la mano va lento, más fino cuando va rápido, como un lápiz de tinta. */
export interface Punto { x: number; y: number; t: number }

export function dibujarTrazo(g: CanvasRenderingContext2D, p: readonly Punto[], base: number) {
    if (p.length < 3) { const q = p.at(-1); if (q) { g.beginPath(); g.arc(q.x, q.y, base * 0.62, 0, 7); g.fill(); } return; }
    let grosor = base;
    for (let i = 1; i < p.length - 1; i++) {
        const a = p[i - 1]!, b = p[i]!, c = p[i + 1]!, v = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, b.t - a.t);
        grosor += (Math.max(base * 0.42, base * 1.25 - v * base * 0.32) - grosor) * 0.28;
        g.lineWidth = grosor; g.beginPath(); g.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); g.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2); g.stroke();
    }
}

/** Recorta lo vacío alrededor. Null si no hay nada dibujado. */
export function recortar(c: HTMLCanvasElement, orilla = 6): HTMLCanvasElement | null {
    const { data, width, height } = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]! > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1 + 2 * orilla, h = y1 - y0 + 1 + 2 * orilla, s = Object.assign(document.createElement("canvas"), { width: w, height: h });
    s.getContext("2d")!.drawImage(c, x0 - orilla, y0 - orilla, w, h, 0, 0, w, h);
    return s;
}

/** Una foto de la firma en papel: el papel queda transparente y la tinta, del color elegido. Compara cada punto con la luz de su zona, así una sombra no molesta. */
export async function firmaDeFoto(archivo: File, tinta: string): Promise<HTMLCanvasElement | null> {
    const m = await createImageBitmap(archivo, { imageOrientation: "from-image" }), e = Math.min(1, 1400 / Math.max(m.width, m.height)), w = Math.round(m.width * e), h = Math.round(m.height * e);
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(m, 0, 0, w, h);
    // El papel de cada zona: la misma foto muy achicada y vuelta a agrandar.
    const f = Object.assign(document.createElement("canvas"), { width: Math.max(2, Math.round(w / 48)), height: Math.max(2, Math.round(h / 48)) }), q = f.getContext("2d")!, grande = Object.assign(document.createElement("canvas"), { width: w, height: h }), k = grande.getContext("2d", { willReadFrequently: true })!;
    q.imageSmoothingQuality = "high"; q.drawImage(m, 0, 0, f.width, f.height); k.imageSmoothingQuality = "high"; k.drawImage(f, 0, 0, w, h); m.close();
    const d = g.getImageData(0, 0, w, h), papel = k.getImageData(0, 0, w, h).data, [r, v, a] = [1, 3, 5].map((i) => parseInt(tinta.slice(i, i + 2), 16)), luz = (x: Uint8ClampedArray, i: number) => x[i]! * 0.3 + x[i + 1]! * 0.59 + x[i + 2]! * 0.11;
    for (let i = 0; i < d.data.length; i += 4) {
        const falta = (luz(papel, i) - luz(d.data, i)) / Math.max(40, luz(papel, i));
        d.data[i] = r!; d.data[i + 1] = v!; d.data[i + 2] = a!; d.data[i + 3] = Math.max(0, Math.min(255, (falta - 0.16) * 900));
    }
    g.putImageData(d, 0, 0);
    return recortar(c);
}

/** Un texto escrito como sello (el nombre o la fecha). */
export async function textoComoSello(texto: string, tinta: string, manuscrita: boolean): Promise<HTMLCanvasElement | null> {
    const c = document.createElement("canvas"), g = c.getContext("2d")!, letra = manuscrita ? `italic 500 120px "Snell Roundhand", "Segoe Script", "Apple Chancery", "Dancing Script", "URW Chancery L", cursive` : `500 90px Archivo, Helvetica, Arial, sans-serif`;
    g.font = letra; c.width = Math.ceil(g.measureText(texto).width) + 80; c.height = 240;
    g.font = letra; g.fillStyle = tinta; g.textBaseline = "middle"; g.fillText(texto, 40, 120);
    return recortar(c);
}
