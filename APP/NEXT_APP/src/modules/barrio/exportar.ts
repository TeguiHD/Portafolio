import { glb } from "../taller3d/glb";
import { Pose, type Malla } from "./kit";

const lineal = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

/**
 * Una maqueta del barrio como archivo GLB, con las piezas en reposo y los colores de la hora que se está viendo. La luz, las
 * sombras y los movimientos no van: los calcula la página.
 */
export function maquetaGlb(m: Malla, { noche = false, nombre = "Maqueta" } = {}): Uint8Array<ArrayBuffer> {
    const color = noche ? m.luna : m.dia, posiciones = new Float32Array(m.n * 3), normales = new Float32Array(m.n * 3), colores = new Float32Array(m.n * 3), indices = new Uint32Array(m.n);
    const poses = new Map(m.piezas.map((p) => { const q = new Pose(); p.mueve?.(q, 0, 0); return [p.indice, q.m] as const; })), quieta = new Pose().m;
    for (let i = 0; i < m.n; i++) {
        const a = poses.get(m.datos[i * 4 + 3]) ?? quieta, [x, y, z] = m.posiciones.subarray(i * 3, i * 3 + 3), [u, v, w] = m.normales.subarray(i * 4, i * 4 + 3);
        for (let k = 0; k < 3; k++) {
            posiciones[i * 3 + k] = a[k * 4] * x + a[k * 4 + 1] * y + a[k * 4 + 2] * z + a[k * 4 + 3];
            normales[i * 3 + k] = a[k * 4] * u + a[k * 4 + 1] * v + a[k * 4 + 2] * w;
            colores[i * 3 + k] = lineal(color[i * 4 + k]);
        }
        indices[i] = i;
    }
    // La página dibuja las dos caras; en glTF el frente va en sentido antihorario.
    for (let i = 0; i < m.n; i += 3) {
        const p = (j: number, k: number) => posiciones[(i + j) * 3 + k], d = (j: number, k: number) => p(j, k) - p(0, k);
        const cara = [d(1, 1) * d(2, 2) - d(1, 2) * d(2, 1), d(1, 2) * d(2, 0) - d(1, 0) * d(2, 2), d(1, 0) * d(2, 1) - d(1, 1) * d(2, 0)];
        if (cara[0] * normales[i * 3] + cara[1] * normales[i * 3 + 1] + cara[2] * normales[i * 3 + 2] < 0) { indices[i + 1] = i + 2; indices[i + 2] = i + 1; }
    }
    return glb({ posiciones, normales, colores, indices }, { nombre });
}
