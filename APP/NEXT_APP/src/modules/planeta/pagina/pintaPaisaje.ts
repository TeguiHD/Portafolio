/** Las manchas de lo que cambió, sobre el mapa. Cada archivo se convierte una vez en una sola figura y después solo se corre y se agranda. */
import type { Lienzo, Pintura } from "@/modules/mapa/pagina/lienzo";
import { cercaDe, proyecta, VUELTA_M } from "@/modules/mapa/mercator";
import { casillas, cuadroDe, esquinaDe, LADO, lee, PASO, segura, type Tesela } from "../paisaje/celdas";
import { contornos, curva } from "../paisaje/contorno";
import { trae } from "../paisaje/trae";
import { deUtm } from "../utm";

/** Más lejos que esto no se dibuja: serían decenas de archivos. */
export const DESDE = 10;
/** Cada cuántas celdas se calcula de verdad dónde cae un punto; entre medio se reparte. El error queda bajo un metro. */
const CADA = 32;
interface Figura { x: number; y: number; p: Path2D }

function figura(tesela: string, t: Tesela): Figura {
    const { huso, x, y } = esquinaDe(tesela)!, G = LADO / CADA, red: [number, number][] = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const g = deUtm(x + i * CADA * PASO, y - j * CADA * PASO, huso, true), [a, b] = proyecta(g.lat, g.lon); red.push([a * VUELTA_M, b * VUELTA_M]); }
    const [ox, oy] = red[0]!, lleva = (cx: number, cy: number): [number, number] => {
        const i = Math.min(G - 1, Math.floor(cx / CADA)), j = Math.min(G - 1, Math.floor(cy / CADA)), u = cx / CADA - i, v = cy / CADA - j, q = (di: number, dj: number) => red[(j + dj) * (G + 1) + i + di]!;
        const [a, b, c, d] = [q(0, 0), q(1, 0), q(0, 1), q(1, 1)], mezcla = (k: 0 | 1) => a[k] * (1 - u) * (1 - v) + b[k] * u * (1 - v) + c[k] * (1 - u) * v + d[k] * u * v;
        return [mezcla(0) - ox, mezcla(1) - oy];
    };
    return { x: ox, y: oy, p: new Path2D(contornos(LADO, LADO, (a, b) => segura(lee(t, b * LADO + a))).map((v) => curva(v, lleva)).join("")) };
}
/** Los archivos que tocan lo que se ve. */
function aLaVista(m: Lienzo): string[] {
    const s = new Set<string>();
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const [la, lo] = m.aMundo((m.w * i) / 4, (m.h * j) / 4); if (la < -17 && la > -56 && lo > -77 && lo < -66) s.add(casillas(cuadroDe(la, lo, 0))[0]!.tesela); }
    return [...s];
}
/** `avisa` pide otro dibujo cuando llega un archivo. */
export function pintaPaisaje(avisa: () => void): Pintura {
    const hechas = new Map<string, Figura | null>();
    return {
        bajo(c, m) {
            if (m.z < DESDE) return;
            c.fillStyle = getComputedStyle(m.lienzo).getPropertyValue("--pl-despues").trim(); c.globalAlpha = 0.5;
            const k = m.escala / VUELTA_M, base = c.getTransform();
            for (const t of aLaVista(m)) {
                const f = hechas.get(t);
                if (f === undefined) { hechas.set(t, null); trae(t).then((x) => { if (x) { hechas.set(t, figura(t, x)); avisa(); } }, () => { hechas.delete(t); }); continue; }
                if (!f) continue;
                const x = (cercaDe(f.x / VUELTA_M, m.x) - m.x) * m.escala + m.w / 2, y = (f.y / VUELTA_M - m.y) * m.escala + m.h / 2;
                c.setTransform(base); c.transform(k, 0, 0, k, x, y); c.fill(f.p, "nonzero");
            }
            c.setTransform(base);
        },
    };
}
/** El año de lo que cambió en un punto, si el archivo ya está abierto. 0 si no cambió o no se sabe. */
export async function anioEn(la: number, lo: number): Promise<number> { const q = casillas(cuadroDe(la, lo, 0))[0]!; const x = lee(await trae(q.tesela), q.i); return segura(x) ? x.anio : 0; }
