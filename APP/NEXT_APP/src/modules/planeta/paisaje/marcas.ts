/** Lo que cambió y el cuadro que se miró, como líneas sobre una foto de satélite. */
import type { Esquina, Punto } from "../fotos/paquete";
import { aUtm, deUtm } from "../utm";
import { casillas, cuadroDe, leeCuadro, PASO, segura, teselasDe, type Cuadro, type Tesela } from "./celdas";
import { contornos, curva } from "./contorno";

/** De la cuadrícula de celdas a los píxeles de la foto. La foto puede venir del huso de al lado: ahí la cuadrícula queda un poco girada. */
const lleva = (Q: Cuadro, { huso, x, y }: Esquina) => (c: number, f: number): [number, number] => {
    let e = Q.x + c * PASO, n = Q.y - f * PASO;
    if (Q.huso !== huso) { const p = deUtm(e, n, Q.huso, true), q = aUtm(p.lat, p.lon, huso, true); e = q.x; n = q.y; }
    return [(e - x) / 10, (y - n) / 10];
};
/** Las cuatro esquinas del cuadro de 2 km que decide lo que se dice, desde la de arriba a la izquierda y en el sentido del reloj. */
export function miradoEn(foto: Esquina, p: Punto): [number, number][] {
    const Q = cuadroDe(p.lat, p.lon), n = 2 * Q.radio + 1, a = lleva(Q, foto);
    return [a(0, 0), a(n, 0), a(n, n), a(0, n)];
}

/** Una celda más que la foto por cada lado, para que ninguna línea se corte antes del borde. */
const RADIO = 17, LADO = 2 * RADIO + 1;
export async function marcasEn(foto: Esquina, lado: number, trae: (t: readonly string[]) => Promise<ReadonlyMap<string, Tesela | null>>): Promise<string> {
    const medio = (lado / 2) * 10, g = deUtm(foto.x + medio, foto.y - medio, foto.huso, true), Q = cuadroDe(g.lat, g.lon, RADIO), l = casillas(Q), celdas = leeCuadro(l, await trae(teselasDe(l)));
    return contornos(LADO, LADO, (c, f) => segura(celdas[f * LADO + c]!)).map((v) => curva(v, lleva(Q, foto))).join("");
}
