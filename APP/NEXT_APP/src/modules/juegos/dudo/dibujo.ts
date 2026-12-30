import { nitidez } from "../comun/nitidez";
import { matriz, programa, uno, type Pose, type Programa, type V3 } from "../comun/tresd";
import { ALTO, BOCA, cacho, dado, DADO, FONDO, M, mesa } from "./modelo";
import { suma, type Canto, type Pinta } from "./motor";

/**
 * La mesa del dudo en 3D con WebGL 2 a mano: los cachos de cuero, los dados de cada uno y, al centro, el canto hecho con dados
 * de madera. Solo se dibuja cuando algo se mueve. La cámara se acomoda sola para que todo quepa en el hueco que dejan los
 * controles, del reloj al televisor.
 */
export const COLORES = ["#17b8a6", "#f2683c", "#4c8dff", "#e557a8", "#e8b021", "#9b6bea"] as const;
const PANOS: Record<string, string> = { base: "#1d4a63", navidad: "#7d1f2b", "anio-nuevo": "#26346f", "fiestas-patrias": "#1c4a98", halloween: "#47306d", pascua: "#2c7168", "san-valentin": "#8d3150" };
const lin = (h: string): V3 => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as V3;
const MAX = 72, POR = 16, TAU = Math.PI * 2;

const CABEZA = `#version 300 es
precision highp float; precision highp int; uniform mat4 uVP; uniform vec3 uOjo; uniform float uDia;
`;
const VS = `${CABEZA}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aQue; layout(location=3) in vec3 aX; layout(location=4) in vec3 aY; layout(location=5) in vec3 aZ; layout(location=6) in vec3 aDonde; layout(location=7) in vec4 aExtra;
out vec3 vP; out vec3 vN; out vec3 vL; flat out int vM; flat out vec4 vE;
void main(){ mat3 g = mat3(aX, aY, aZ); vM = int(aQue.x + .5); vE = aExtra; vL = aPos; vP = g * aPos * aExtra.w + aDonde; vN = g * aNor; gl_Position = uVP * vec4(vP, 1.); }`;
const FS_SOMBRA = `${CABEZA} void main(){}`;
const FS = `${CABEZA}
in vec3 vP; in vec3 vN; in vec3 vL; flat in int vM; flat in vec4 vE; out vec4 sale;
uniform mat4 uLuz; uniform vec3 uFoco, uPano, uColor[6]; uniform vec2 uMantel; uniform vec4 uApoyo[6], uTurno; uniform highp sampler2DShadow uMapa; uniform float uPaso;
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
float nube(vec2 p){ return ruido(p) * .5 + ruido(p * 2.03 + 7.1) * .25 + ruido(p * 4.01 + 3.7) * .15 + ruido(p * 8.1) * .1; }
vec3 revelar(vec3 c){ c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
const vec2 P[8] = vec2[8](vec2(-.33, -.93), vec2(.52, -.78), vec2(.95, -.12), vec2(.31, -.21), vec2(-.72, -.28), vec2(-.42, .48), vec2(.18, .86), vec2(.78, .56));
float sombra(vec3 p, vec3 n){
  vec4 q = uLuz * vec4(p + n * .012, 1.); vec3 s = q.xyz / q.w * .5 + .5; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1.) return 1.;
  float a = azar(gl_FragCoord.xy * .37) * 6.283; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)) * uPaso; float t = 0.;
  for (int i = 0; i < 8; i++) t += texture(uMapa, vec3(s.xy + m * P[i], s.z - .0009)); return t * .125;
}
/* Los puntos de una cara, según su número. Las caras opuestas suman siete. */
float puntos(vec2 u, int n){
  float d = 9.; if (n == 1 || n == 3 || n == 5) d = length(u); vec2 a = abs(u);
  if (n == 2 || n == 3) d = min(d, min(length(u - .5), length(u + .5))); if (n > 3) d = min(d, length(a - .5)); if (n == 6) d = min(d, length(vec2(a.x - .5, u.y)));
  return d;
}
float caja(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec3 n = normalize(vN), v = normalize(uOjo - vP), c = vec3(.5), luzPropia = vec3(0.); float brillo = .1, tapado = 1., filo = 40.;
  if (vM == ${M.mesa}) {
    // Tablas barnizadas y, al medio, un mantel de lana con sus listas.
    float tabla = floor(vP.y / 1.34), u = fract(vP.y / 1.34); vec2 w = vec2(vP.x * .55 + tabla * 7.3, vP.y);
    float veta = ruido(w * vec2(1.6, 26.)) * .5 + ruido(w * vec2(4., 74.)) * .3 + ruido(w * vec2(9., 190.)) * .2, nudo = nube(w * vec2(.7, 2.2) + tabla);
    c = mix(vec3(.105, .046, .02), vec3(.31, .155, .07), veta * .65 + nudo * .4) * (.86 + .22 * azar(vec2(tabla, 3.))); float junta = smoothstep(.012, .003, min(u, 1. - u)); c *= 1. - .75 * junta; brillo = .3 * (1. - junta); filo = 34.;
    float d = caja(vP.xy, uMantel, .16), e = fwidth(d) + .002; float hilo = .5 + .5 * sin(vP.x * 150.) * sin(vP.y * 150.), dentro = smoothstep(e, -e, d);
    if (dentro > 0.) {
      vec3 lana = uPano * mix(1., .62, uDia) * (.72 + .5 * nube(vP.xy * 5.)) * (.8 + .3 * hilo * smoothstep(.02, .004, e)); float x = uMantel.x - abs(vP.x);
      float lista = smoothstep(.02, .012, abs(x - .22) - .028) + smoothstep(.02, .012, abs(x - .34) - .012) + smoothstep(.02, .012, abs(x - .1) - .012); lana = mix(lana, vec3(.62, .52, .36) * (.8 + .3 * hilo), clamp(lista, 0., 1.) * .8);
      c = mix(c, lana, dentro); brillo *= 1. - dentro;
    }
    c *= 1. - .5 * exp(-max(d, 0.) * 26.) * (1. - dentro);
    for (int i = 0; i < 6; i++) { vec4 a = uApoyo[i]; if (a.w <= 0.) continue; float q = length(vP.xy - a.xy) - a.z; tapado *= 1. - a.w * .62 * exp(-max(q, 0.) * 7.5); }
    if (uTurno.w > 0.) { float q = length(vP.xy - uTurno.xy), g = fwidth(q); vec3 k = uColor[int(uTurno.z + .5)]; luzPropia = k * uTurno.w * (smoothstep(.022 + g, .012, abs(q - ${(BOCA + 0.2).toFixed(2)})) * 1.7 + .55 * exp(-pow((q - ${(BOCA + 0.1).toFixed(2)}) * 4.4, 2.))); }
  } else if (vM == ${M.dado}) {
    vec3 a = abs(vL); int cara; vec2 u; if (a.z >= a.x && a.z >= a.y) { cara = vL.z > 0. ? 1 : 6; u = vL.xy; } else if (a.x >= a.y) { cara = vL.x > 0. ? 3 : 4; u = vL.yz; } else { cara = vL.y > 0. ? 2 : 5; u = vL.xz; }
    if (cara == 6) u = u.yx; u /= ${DADO.toFixed(4)}; float r = cara == 1 ? .29 : .185, d = puntos(u, cara), e = fwidth(d) * .9 + .01, p = smoothstep(r + e, r - e, d), hondo = p * smoothstep(r, r * .2, d);
    vec3 hueso = mix(vec3(.70, .63, .49), vec3(.80, .74, .62), nube(vL.xy * 14. + vL.z * 9.)), tinta = cara == 1 ? vec3(.50, .035, .03) : vec3(.016, .02, .045);
    if (vE.z > .5) { hueso = mix(vec3(.10, .043, .018), vec3(.21, .098, .044), ruido(vec2(vL.x * 16., vL.y * 90. + vL.z * 60.))); tinta = cara == 1 ? vec3(.95, .42, .30) : vec3(.86, .78, .60); }
    vec3 oro = vec3(1., .60, .13); hueso = mix(hueso, vE.z > .5 ? oro * .82 : mix(hueso, oro, .55), vE.y); if (vE.z > .5) tinta = mix(tinta, vec3(.09, .035, .01), vE.y);
    c = mix(hueso, tinta * (1. + .5 * hondo), p); c *= mix(1., .36, vE.x); brillo = .24 * (1. - p); filo = 60.; luzPropia = oro * vE.y * .13 * (1. - p);
  } else {
    float ang = atan(vL.y, vL.x), z = vL.z; vec3 k = uColor[int(vE.x + .5)]; bool tapa = vM == ${M.cuero} && z > ${(ALTO - 0.03).toFixed(2)}; vec2 w = tapa ? vL.xy + 3. : vec2(ang * .5, z);
    if (vM == ${M.forro}) { c = k * .20 * (.7 + .6 * ruido(vec2(ang * 40., z * 60.))); brillo = 0.; tapado = mix(.75, .25, smoothstep(0., .8, z)); }
    else {
      float poro = ruido(w * 96.) * .6 + ruido(w * 210.) * .4, viejo = nube(w * vec2(9., 7.) + vE.x * 5.); c = mix(vec3(.16, .063, .024), vec3(.35, .155, .062), viejo) * (.72 + .5 * poro);
      vec2 g = vec2(ruido(w * 96. + vec2(.6, 0.)) - ruido(w * 96. - vec2(.6, 0.)), ruido(w * 96. + vec2(0., .6)) - ruido(w * 96. - vec2(0., .6))); n = normalize(n + (tapa ? vec3(g, 0.) : vec3(-sin(ang), cos(ang), 0.) * g.x + vec3(0., 0., 1.) * g.y) * .16);
      float franja = smoothstep(.012, .0, abs(z - .60) - .155), orilla = abs(abs(z - .60) - .185); c = mix(c, k * (.55 + .4 * poro), franja * .92);
      float puntada = step(fract(ang * 9.55), .62); if (tapa) { franja = 0.; orilla = abs(length(vL.xy) - .27); c *= .82; } c = mix(c, vec3(.78, .66, .45), smoothstep(.012, .006, orilla) * puntada); if (vM == ${M.canto}) { c = mix(vec3(.10, .038, .015), vec3(.2, .085, .035), viejo); c = mix(c, vec3(.78, .66, .45), smoothstep(.01, .004, abs(z - .072)) * puntada); }
      brillo = .42; filo = 26.; luzPropia = k * vE.y * franja * .5; c *= mix(1., .45, vE.z); tapado = mix(.55, 1., smoothstep(0., .3, vP.z));
    }
  }
  vec3 d = uFoco - vP; float q = dot(d, d); d /= sqrt(q); float nl = max(dot(n, d), 0.), s = nl > 0. ? sombra(vP, n) : 0.;
  // De noche cuelga una lámpara sobre la mesa; de día entra el sol por una ventana de cuatro vidrios.
  vec2 suelo = vP.xy - d.xy / d.z * vP.z, vn = mat2(.94, -.34, .34, .94) * (suelo + vec2(.2, -.1)); vec2 vidrio = abs(vn) - vec2(2.55, 2.2); float marco = smoothstep(.10, -.16, max(max(vidrio.x, vidrio.y), .07 - min(abs(vn.x), abs(vn.y))));
  float cono = smoothstep(5.4, 1.2, length(vP.xy)); vec3 tono = mix(vec3(1., .72, .42), vec3(1., .86, .66), uDia); float fuerza = mix(74. / (4. + q * 1.05) * (.16 + .84 * cono), 2.5 * mix(.10, 1., marco), uDia);
  vec3 luz = tono * nl * s * fuerza + mix(vec3(.10, .11, .17), vec3(.62, .68, .80), uDia) * (.6 + .4 * n.z) * tapado + mix(vec3(.12, .06, .03), vec3(.18, .13, .09), uDia) * max(-n.z, 0.);
  vec3 color = c * luz + luzPropia;
  if (brillo > 0.) { vec3 h = normalize(d + v), r = reflect(-v, n); float fr = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.); color += tono * pow(max(dot(n, h), 0.), filo) * nl * s * brillo * mix(1.5, .8, uDia) + mix(vec3(.05, .06, .10), vec3(.55, .62, .75), uDia) * max(r.z, 0.) * fr * brillo * tapado; }
  if (vM == ${M.mesa}) color *= mix(smoothstep(8.5, 2.2, length(vP.xy)) * .92 + .08, 1. - .35 * smoothstep(3., 8., length(vP.xy)), uDia);
  sale = vec4(revelar(color), 1.);
}`;

/** Cómo está un puesto en este instante. */
export interface Puesto {
    /** Sus dados, si se pueden ver; null: siguen tapados. */
    mano: readonly number[] | null;
    /** 0: el cacho tapa los dados. 1: levantado, a un lado. */
    alza: number;
    /** Segundos desde que empezó a revolver, o null. */
    revuelve: number | null;
    /** Ya no juega. */
    fuera: boolean;
}
export interface Cuadro {
    puestos: Puesto[];
    /** Quién mira: su puesto queda adelante. */
    yo: number;
    turno: number | null;
    /** El canto que está en la mesa y hace cuánto se dijo (ms). */
    canto: Canto | null; dicho: number;
    obliga: boolean;
    /** Al contar: cuántos dados que sirven van marcados; null: todavía no se cuenta. */
    cuenta: number | null; hay: number;
    /** Una cámara más de cerca (la tarjeta). */
    desde?: Pose;
}
export const REVUELVE = 1.15;
const suave = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
type M3 = [V3, V3, V3];
const GIRO_CARA: Record<number, M3> = {
    1: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 6: [[1, 0, 0], [0, -1, 0], [0, 0, -1]], 3: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], 4: [[0, 0, -1], [0, 1, 0], [1, 0, 0]], 2: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], 5: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
};
/** Girar un vector alrededor de un eje unitario. */
const girar = (p: V3, e: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a), k = (e[0] * p[0] + e[1] * p[1] + e[2] * p[2]) * (1 - c); return [p[0] * c + (e[1] * p[2] - e[2] * p[1]) * s + e[0] * k, p[1] * c + (e[2] * p[0] - e[0] * p[2]) * s + e[1] * k, p[2] * c + (e[0] * p[1] - e[1] * p[0]) * s + e[2] * k]; };

export class Dibujo {
    private readonly gl: WebGL2RenderingContext; private readonly prog: { solido: Programa; sombra: Programa }; private readonly lado: number;
    private readonly pieza: Record<"mesa" | "cacho" | "dado", { vao: WebGLVertexArrayObject; n: number }>; private readonly porCosa: WebGLBuffer; private readonly mapa: WebGLFramebuffer;
    private W = 2; private H = 2; private calidad = 1; private alta = false; private libre = { arriba: 0, abajo: 0 }; private pose: Pose | null = null; private vp: Float32Array = new Float32Array(16);
    private dia = 0; private pano: V3 = lin(PANOS.base!); private foco: V3 = [0, 0, 5]; private luz: Float32Array = new Float32Array(16); private n = 4;
    /** De qué tamaño es el óvalo donde se sientan. */
    private rx = 2.7; private ry = 1.75;

    constructor(readonly lienzo: HTMLCanvasElement, private readonly quieto: boolean) {
        const gl = lienzo.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
        if (!gl) throw new Error("sin WebGL 2");
        this.gl = gl; this.lado = matchMedia("(pointer: coarse)").matches ? 1024 : 2048; this.prog = { solido: programa(gl, VS, FS), sombra: programa(gl, VS, FS_SOMBRA) };
        this.porCosa = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.porCosa); gl.bufferData(gl.ARRAY_BUFFER, MAX * POR * 4, gl.DYNAMIC_DRAW);
        const armar = (d: Float32Array) => {
            const vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
            for (const [i, n, desde] of [[0, 3, 0], [1, 3, 3], [2, 2, 6]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, desde * 4); }
            gl.bindBuffer(gl.ARRAY_BUFFER, this.porCosa); for (const [i, n] of [[3, 3], [4, 3], [5, 3], [6, 3], [7, 4]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, POR * 4, (i - 3) * 12); gl.vertexAttribDivisor(i, 1); }
            gl.bindVertexArray(null); return { vao, n: d.length / 8 };
        };
        this.pieza = { mesa: armar(mesa()), cacho: armar(cacho()), dado: armar(dado()) };
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.lado, this.lado);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.mapa = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.mapa); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    ambiente(noche: boolean, temporada: string | null) {
        this.dia = noche ? 0 : 1; this.pano = lin(PANOS[temporada ?? "base"] ?? PANOS.base!); this.foco = noche ? [0.3, 0.9, 5.6] : [-9.5, 6.5, 13];
        this.luz = matriz({ ojo: this.foco, mira: [0, 0, 0], arriba: [0, 1, 0.01], tan: noche ? 0.86 : 0.24, ox: 0, oy: 0 }, 1, noche ? 2.6 : 9, noche ? 9 : 24);
    }
    /** `libre`: lo que ocupan los controles arriba y abajo; la mesa se acomoda en lo que queda. */
    medir(ancho: number, alto: number, libre: { arriba: number; abajo: number }, puestos: number) {
        const hueco = Math.max(60, alto - libre.arriba - libre.abajo); this.W = ancho; this.H = alto; this.libre = libre; this.n = puestos; this.alta = hueco > ancho * 0.98;
        [this.rx, this.ry] = this.alta ? [1.5, 2.15] : hueco > ancho * 0.62 ? [2.25, 1.8] : [2.8, 1.62]; if (puestos < 3 && !this.alta) this.rx = Math.min(this.rx, 2.3); this.encuadrar();
    }
    /** Cambiar de tamaño borra el lienzo, y se vería un cuadro negro: se hace solo al empezar a pintar. */
    private resolver() {
        const dpr = nitidez(this.W, this.H) * this.calidad, w = Math.max(2, Math.round(this.W * dpr)), h = Math.max(2, Math.round(this.H * dpr));
        if (this.lienzo.width !== w || this.lienzo.height !== h) { this.lienzo.width = w; this.lienzo.height = h; }
    }
    aliviar(): boolean { if (this.calidad < 0.5) return false; this.calidad *= 0.8; return true; }

    /** Dónde se sienta cada uno: `i` cuenta desde quien mira, hacia su izquierda. */
    private asiento(i: number): V3 {
        if (i === 0) return [0, -this.ry - 0.25, 0];
        const k = this.n - 1, abre = k === 1 ? 0 : k === 2 ? 52 : k === 3 ? 84 : k === 4 ? 92 : 100, a = ((90 + abre - (k === 1 ? 0 : (2 * abre * (i - 1)) / (k - 1))) * Math.PI) / 180;
        return [Math.cos(a) * this.rx, Math.sin(a) * this.ry + (k === 1 ? -0.1 : 0.12), 0];
    }
    /** La cámara más cercana con la que cabe todo. */
    private encuadrar() {
        const { W, H } = this, asp = W / H, puntos: V3[] = [[-0.98, -this.ry - 0.72, 0], [0.98, -this.ry - 0.72, 0]];
        for (let i = 0; i < this.n; i++) { const [x, y] = this.asiento(i); for (const s of [-1, 1]) puntos.push([x + s * (i ? 0.78 : 0.6), y, 0], [x + s * 0.5, y, ALTO + (i ? 0.42 : 0)]); }
        const incl = this.alta ? 1.08 : 0.86, hacia: V3 = [0, -Math.cos(incl), Math.sin(incl)], arriba = 1 - (2 * (this.libre.arriba + 6)) / H, abajo = -1 + (2 * (this.libre.abajo + 6)) / H, tan = 0.3;
        const con = (d: number) => {
            const p: Pose = { ojo: [hacia[0] * d, hacia[1] * d, hacia[2] * d], mira: [0, 0, 0], arriba: [0, 0, 1], tan, ox: 0, oy: 0 }, m = matriz(p, asp, 0.5, 60); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
            for (const q of puntos) { const w = m[3]! * q[0] + m[7]! * q[1] + m[11]! * q[2] + m[15]!, x = (m[0]! * q[0] + m[4]! * q[1] + m[8]! * q[2] + m[12]!) / w, y = (m[1]! * q[0] + m[5]! * q[1] + m[9]! * q[2] + m[13]!) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
            return { p, cabe: x1 - x0 < 1.96 && y1 - y0 < arriba - abajo, oy: (arriba + abajo) / 2 - (y0 + y1) / 2 };
        };
        let a = 5, b = 60; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (con(m).cabe) b = m; else a = m; }
        const r = con(b); this.pose = { ...r.p, oy: r.oy };
    }
    /** Dónde queda en la pantalla un puesto: el centro de su cacho, a cierta altura. */
    enPantalla(puesto: number, yo: number, z: number, corre = 0): { x: number; y: number } {
        const [x, y] = this.asiento((puesto - yo + this.n) % this.n), m = matriz(this.pose!, this.W / this.H, 0.5, 60), p = [x, y + corre, z] as const, w = m[3]! * p[0] + m[7]! * p[1] + m[11]! * p[2] + m[15]!;
        return { x: (((m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!) / w) * 0.5 + 0.5) * this.W, y: (0.5 - ((m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!) / w) * 0.5) * this.H };
    }

    /** El cacho de un puesto: quieto sobre los dados, revolviendo, o levantado y tendido a un lado. */
    private cacho(i: number, p: Puesto, en: V3): { giro: M3; donde: V3 } {
        const base: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], poner = (eje: V3, a: number): M3 => base.map((c) => girar(c, eje, a)) as M3;
        if (p.revuelve !== null && p.revuelve < REVUELVE && !this.quieto) {
            // Se da vuelta, se agita y cae boca abajo con un golpe.
            const t = p.revuelve / REVUELVE, sube = suave(t / 0.2), baja = suave((t - 0.8) / 0.2) ** 2, alto = sube * (1 - baja), w = p.revuelve * 34 + i * 1.7, agita = alto * suave((t - 0.12) / 0.12);
            const vuelta = Math.PI * 0.82 * suave(t / 0.22) * (1 - suave((t - 0.72) / 0.22)); return { giro: poner(uno([1, 0.25 * Math.sin(w * 0.5), 0]), vuelta + agita * 0.16 * Math.sin(w * 1.1)), donde: [en[0] + agita * 0.13 * Math.sin(w), en[1] + agita * 0.1 * Math.cos(w * 0.83), alto * 1.05 + agita * 0.16 * Math.sin(w * 1.31)] };
        }
        const k = suave(p.alza); if (k <= 0) return { giro: base, donde: en };
        const l = Math.hypot(en[0], en[1]) || 1, derecha = en[0] >= -0.01 ? 1 : -1, u: V3 = i === 0 ? (this.alta ? uno([0.22, 1, 0]) : uno([1, 0.3, 0])) : uno([en[0] / l + derecha * 0.4, Math.max(0.3, en[1] / l), 0]), lejos = i === 0 ? 1.42 : 0.86, a = k * (Math.PI / 2 + Math.atan((BOCA - FONDO) / ALTO));
        return { giro: poner([-u[1], u[0], 0], a), donde: [en[0] + (i === 0 ? lejos : u[0] * lejos) * k, en[1] + (i === 0 ? (this.alta ? 0.3 : 0.05) : u[1] * lejos) * k, BOCA * k + Math.sin(Math.PI * k) * 0.55] };
    }

    pintar(c: Cuadro) {
        const gl = this.gl; if (gl.isContextLost() || !this.pose) return; this.resolver();
        const p = c.desde ?? this.pose, cachos: number[] = [], dados: number[] = [], apoyo = new Float32Array(24), pinta = c.canto?.pinta ?? null; let orden = 0;
        const cosa = (l: number[], g: M3, d: V3, e: [number, number, number, number]) => l.push(...g[0], ...g[1], ...g[2], ...d, ...e);
        const unDado = (cara: number, x: number, y: number, z: number, vira: number, e: [number, number, number, number]) => { const s = Math.sin(vira), k = Math.cos(vira); cosa(dados, GIRO_CARA[cara]!.map((v) => [v[0] * k - v[1] * s, v[0] * s + v[1] * k, v[2]] as V3) as M3, [x, y, z + DADO * e[3]], e); };
        for (let j = 0; j < this.n; j++) {
            const i = (c.yo + j) % this.n, q = c.puestos[i]; if (!q) continue; const en = this.asiento(j), { giro, donde } = this.cacho(j, q, en);
            cosa(cachos, giro, donde, [i % 6, c.turno === i ? 1 : 0, q.fuera ? 1 : 0, 1]); apoyo.set([donde[0], donde[1], BOCA, Math.max(0, 1 - donde[2] * 2.2) * (q.alza > 0.5 ? 0.4 : 1)], j * 4);
            if (!q.mano || q.alza < 0.03 || (q.revuelve !== null && q.revuelve < REVUELVE)) continue;
            // Bajo el cacho están amontonados; al destaparlos quedan en fila, de menor a mayor.
            const k = suave(q.alza * 1.4 - 0.4), m = q.mano, paso = j === 0 ? 0.37 : 0.3, al = j && this.alta && Math.abs(en[0]) > 0.6 ? 3 : 5, corre = j ? -Math.sign(en[0]) * Math.min(this.alta ? 0.12 : 0.34, Math.abs(en[0]) * 0.4) : 0, sirve = (d: number) => pinta !== null && suma(d, pinta as Pinta, c.obliga);
            m.forEach((d, h) => {
                const a = (TAU * h) / Math.max(3, m.length) + i * 1.3, r = m.length === 1 ? 0 : 0.25, piso = Math.floor(h / al), van = Math.min(al, m.length - piso * al), x = en[0] + Math.cos(a) * r + (corre + ((h % al) - (van - 1) / 2) * paso - Math.cos(a) * r) * k, y = en[1] + Math.sin(a) * r + (-0.12 - piso * paso - Math.sin(a) * r) * k, si = c.cuenta !== null && sirve(d), marca = si && orden < c.cuenta! ? 1 : 0;
                if (si) orden++; unDado(d, x, y, marca * 0.05, Math.sin(i * 12.9 + h * 78.2) * (0.5 - 0.4 * k), [c.cuenta !== null && !si ? 1 : 0, marca, 0, j === 0 ? 1.12 : 1]);
            });
        }
        if (c.canto) {
            // El canto, con dados de madera al centro. Al contar se van dorando; si había más de lo cantado, aparecen los que sobran.
            const pide = c.canto.cantidad, n = Math.max(pide, Math.min(c.cuenta ?? 0, c.hay)), ancho = this.alta ? (n > 16 ? 5 : 4) : n > 16 ? 10 : n > 7 ? Math.ceil(n / 2) : 7, filas = Math.ceil(n / ancho), paso = n > 16 ? 0.31 : 0.35;
            for (let k = 0; k < n; k++) { const f = Math.floor(k / ancho), en = Math.min(ancho, n - f * ancho), t = this.quieto ? 1 : k < pide ? Math.min(1, Math.max(0, (c.dicho - k * 26) / 200)) : 1, s = t <= 0 ? 0 : 1 + Math.sin(t * Math.PI) * 0.16 - (1 - t) ** 2; if (s > 0) unDado(c.canto.pinta, ((k % ancho) - (en - 1) / 2) * paso, ((filas - 1) / 2 - f) * paso + 0.05, 0.004, Math.sin(k * 41.3) * 0.05, [0, c.cuenta !== null && k < c.cuenta ? 1 : 0, 1, s * 1.06]); }
        }
        const nc = cachos.length / POR, nd = Math.min(MAX - nc - 1, dados.length / POR), todo = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, ...cachos, ...dados.slice(0, nd * POR)]);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.porCosa); gl.bufferSubData(gl.ARRAY_BUFFER, 0, todo);
        const lote = (q: keyof Dibujo["pieza"], desde: number, cuantos: number) => { if (!cuantos) return; const z = this.pieza[q]; gl.bindVertexArray(z.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.porCosa); for (const [i, n] of [[3, 3], [4, 3], [5, 3], [6, 3], [7, 4]] as const) gl.vertexAttribPointer(i, n, gl.FLOAT, false, POR * 4, (desde * POR + (i - 3) * 3) * 4); gl.drawArraysInstanced(gl.TRIANGLES, 0, z.n, cuantos); };
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.mapa); gl.viewport(0, 0, this.lado, this.lado); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
        let u = this.prog.sombra.u; gl.useProgram(this.prog.sombra.p); gl.uniformMatrix4fv(u("uVP"), false, this.luz); lote("cacho", 1, nc); lote("dado", 1 + nc, nd); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.lienzo.width, this.lienzo.height); gl.clearColor(0.05, 0.04, 0.05, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        this.vp = matriz(p, this.W / this.H, 0.5, 60); u = this.prog.solido.u; gl.useProgram(this.prog.solido.p); gl.uniformMatrix4fv(u("uVP"), false, this.vp); gl.uniform3fv(u("uOjo"), p.ojo); gl.uniform1f(u("uDia"), this.dia); gl.uniformMatrix4fv(u("uLuz"), false, this.luz); gl.uniform3fv(u("uFoco"), this.foco); gl.uniform3fv(u("uPano"), this.pano);
        gl.uniform3fv(u("uColor"), COLORES.flatMap(lin)); gl.uniform2f(u("uMantel"), this.alta ? 0.86 : 1.62, this.alta ? 1.2 : 0.88); gl.uniform4fv(u("uApoyo"), apoyo); gl.uniform1f(u("uPaso"), (this.dia ? 2.2 : 2.6) / 1024); gl.uniform1i(u("uMapa"), 0);
        const t = c.turno === null ? null : this.asiento((c.turno - c.yo + this.n) % this.n); gl.uniform4f(u("uTurno"), t?.[0] ?? 0, t?.[1] ?? 0, (c.turno ?? 0) % 6, t ? 1 : 0);
        lote("mesa", 0, 1); lote("cacho", 1, nc); lote("dado", 1 + nc, nd); gl.bindVertexArray(null);
    }
}
