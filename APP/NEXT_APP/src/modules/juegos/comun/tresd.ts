/**
 * Lo que comparten los juegos en 3D hechos a mano con WebGL 2: vectores, la cámara y los programas. En metros, con z hacia arriba.
 */
export type V3 = [number, number, number];
export const resta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], punto = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uno = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Una cámara: `tan` es la tangente de medio ángulo vertical; `ox` y `oy` corren la imagen para dejar lugar a los controles. */
export interface Pose { ojo: V3; mira: V3; arriba: V3; tan: number; ox: number; oy: number }
export const mezclar = (a: Pose, b: Pose, k: number): Pose => { const v = (x: V3, y: V3): V3 => [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]; return { ojo: v(a.ojo, b.ojo), mira: v(a.mira, b.mira), arriba: uno(v(a.arriba, b.arriba)), tan: a.tan + (b.tan - a.tan) * k, ox: a.ox + (b.ox - a.ox) * k, oy: a.oy + (b.oy - a.oy) * k }; };
/** Los ejes de la cámara: derecha, arriba y hacia atrás. */
export const base = (p: Pose): { x: V3; y: V3; z: V3 } => { const z = uno(resta(p.ojo, p.mira)), x = uno(cruz(p.arriba, z)); return { x, y: cruz(z, x), z }; };
/** Proyección y vista en una sola matriz, por columnas. */
export function matriz(p: Pose, asp: number, cerca: number, lejos: number): Float32Array {
    const b = base(p), A = -(lejos + cerca) / (lejos - cerca), B = (-2 * lejos * cerca) / (lejos - cerca), sx = 1 / (p.tan * asp), sy = 1 / p.tan, t = [-punto(b.x, p.ojo), -punto(b.y, p.ojo), -punto(b.z, p.ojo)], m = new Float32Array(16);
    for (let c = 0; c < 4; c++) { const [x, y, z] = c < 3 ? [b.x[c], b.y[c], b.z[c]] : t, w = c < 3 ? -b.z[c] : -t[2]; m[c * 4] = x * sx + p.ox * w; m[c * 4 + 1] = y * sy + p.oy * w; m[c * 4 + 2] = z * A + (c === 3 ? B : 0); m[c * 4 + 3] = w; }
    return m;
}

/** Si el navegador pierde la tarjeta de video suele devolverla solo en un instante: ahí se dibuja de nuevo. El error se dice recién si no volvió. */
export function vigilarGrafica(c: HTMLCanvasElement, volver: () => void, rendirse: () => void): () => void {
    let t: ReturnType<typeof setTimeout> | undefined;
    const perdido = (e: Event) => { e.preventDefault(); clearTimeout(t); t = setTimeout(rendirse, 1500); }, vuelto = () => { clearTimeout(t); volver(); };
    c.addEventListener("webglcontextlost", perdido); c.addEventListener("webglcontextrestored", vuelto);
    return () => { clearTimeout(t); c.removeEventListener("webglcontextlost", perdido); c.removeEventListener("webglcontextrestored", vuelto); };
}

export interface Programa { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }
/** Compila un programa. Si se perdió la tarjeta de video a medio camino no lanza: de eso avisa el evento webglcontextlost. */
export function programa(gl: WebGL2RenderingContext, vs: string, fs: string): Programa {
    const p = gl.createProgram()!;
    for (const [tipo, fuente] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(tipo)!; gl.shaderSource(s, fuente); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`sombreador: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`programa: ${gl.getProgramInfoLog(p)}`);
    const donde = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n: string) => { if (!donde.has(n)) donde.set(n, gl.getUniformLocation(p, n)); return donde.get(n)!; } };
}
