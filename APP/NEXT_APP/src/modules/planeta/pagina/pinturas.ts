/** Lo que /planeta dibuja sobre el mismo mapa de /mapa: cuánto cambió cada cuadro del planeta y los terremotos de las dos épocas. */
import { desproyecta, type Lienzo, type Pintura } from "@/modules/mapa/pagina/lienzo";
import { tono, type Rampa } from "@/modules/mapa/pagina/pinturas";
import type { Mapa, Periodo, Sismo } from "../lector/lector";

export type ConMapa = "temperatura" | "lluvia";
/** Frío y seco a un lado, calor y agua al otro. Donde no cambió casi no hay color, y se ve el mapa. */
export const CAMBIOS: Record<ConMapa, { rampa: Rampa; tope: number; marcas: [string, string, string] }> = {
    temperatura: { rampa: [[-3, 33, 92, 168, 0.8], [-1, 74, 144, 220, 0.52], [0, 170, 176, 186, 0.06], [1, 238, 138, 82, 0.56], [2, 214, 72, 52, 0.7], [3.500, 150, 16, 44, 0.82]], tope: 3, marcas: ["3 °C más frío", "igual", "3 °C más calor"] },
    lluvia: { rampa: [[-50, 134, 74, 14, 0.82], [-15, 206, 144, 66, 0.52], [0, 170, 176, 186, 0.05], [15, 54, 170, 156, 0.52], [50, 2, 98, 92, 0.82]], tope: 50, marcas: ["50 % menos lluvia", "igual", "50 % más"] },
};
export const degradado = (r: Rampa, tope: number): string => `linear-gradient(90deg, ${[-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((k) => { const [a, b, c, o] = tono(r, k * tope); return `rgb(${Math.round(a)} ${Math.round(b)} ${Math.round(c)} / ${o.toFixed(2)})`; }).join(", ")})`;

const ALTO = 512;
/** Los cuadros van por latitud y el mapa estira hacia los polos: cada fila se ubica donde le toca. Sin dato, sin color. */
export function pintaCambio(m: Mapa, rampa: Rampa): Pintura {
    const W = m.columnas, hoja = document.createElement("canvas");
    hoja.width = W; hoja.height = ALTO;
    const c2 = hoja.getContext("2d")!, img = c2.createImageData(W, ALTO);
    for (let j = 0, k = 0; j < ALTO; j++) {
        const y = (90 - desproyecta(0, (j + 0.5) / ALTO)[0]) / m.paso - 0.5, f = Math.max(0, Math.min(m.filas - 2, Math.floor(y))), t = Math.max(0, Math.min(1, y - f));
        for (let i = 0; i < W; i++, k += 4) {
            const a = m.v[f * W + i]!, b = m.v[(f + 1) * W + i]!, v = a === a && b === b ? a + (b - a) * t : t < 0.5 ? a : b;
            if (v !== v) continue;
            const [r, g, az, o] = tono(rampa, v);
            img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = az; img.data[k + 3] = o * 255;
        }
    }
    c2.putImageData(img, 0, 0);
    return {
        bajo(c, l) {
            const e = l.escala, x0 = l.w / 2 - l.x * e, y = l.h / 2 - l.y * e;
            c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
            for (let v = Math.floor(-x0 / e); x0 + v * e < l.w; v++) { const a = Math.round(x0 + v * e), b = Math.round(x0 + (v + 1) * e); c.drawImage(hoja, a, y, b - a, e); }
        },
    };
}

/** Los de antes en un color y los de después en el otro, los mismos de los dibujos por año. El área crece con la magnitud. */
export function pintaTerremotos(l: readonly Sismo[], [antes, despues]: [Periodo, Periodo], desde: number): Pintura {
    const en = (p: Periodo) => l.filter((s) => s.magnitud >= desde && s.anio >= p.de && s.anio <= p.a).sort((a, b) => b.magnitud - a.magnitud), epocas = [["--pl-antes", en(antes)], ["--pl-despues", en(despues)]] as const;
    return {
        alto(c, m: Lienzo) {
            const s = getComputedStyle(m.lienzo), chico = m.z < 3 ? 0.62 : 1;
            for (const [k, sismos] of epocas) {
                c.fillStyle = c.strokeStyle = s.getPropertyValue(k).trim(); c.lineWidth = 1.5;
                for (const q of sismos) {
                    const [x, y] = m.aPantalla(q.lat, q.lon), r = (3 + (q.magnitud - 5) * 3.2) * chico;
                    if (x < -r || y < -r || x > m.w + r || y > m.h + r) continue;
                    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.globalAlpha = 0.28; c.fill(); c.globalAlpha = 1; c.stroke();
                }
            }
        },
    };
}
