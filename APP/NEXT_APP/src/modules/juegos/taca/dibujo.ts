import { nitidez } from "../comun/nitidez";
import { base, matriz, programa, punto, resta, type Pose, type Programa, type V3 } from "../comun/tresd";
import type { Temporada } from "@/modules/temporadas/calendario";
import { BOLA, cuentaEn, EJE, FONDO_MESA, M, mesa, mono, moviles } from "./modelo";
import { BARRAS, CARGA_LLENA, GOLES_GANA, ladoDe, MX, MY, PIERNA, R, type Equipo, type Estado, type Suceso } from "./motor";

/**
 * La mesa de taca-taca en 3D con WebGL 2 a mano: un foco sobre la mesa que da sombras de verdad, plástico y cromo que lo
 * reflejan, y partículas en los goles. La cámara está donde se pararía quien juega: del lado de sus manillas.
 */
const EQUIPO = ["#12a594", "#ef5a2f"] as const;
/** La pintura del mueble cambia con la temporada, como el resto del sitio; la cancha siempre es verde. */
const MUEBLE: Record<string, string> = { base: "#1d3a63", navidad: "#8e1f2f", "anio-nuevo": "#22306b", "fiestas-patrias": "#1b4a97", halloween: "#4b2f74", pascua: "#2f7f78", "san-valentin": "#9c2f55" };
const lin = (h: string): V3 => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as V3;
const mm = (v: number) => v / 1000;
/** Los monos de cada barra para el sombreador, de a cinco (un 9 es un puesto vacío): el barniz de la cancha los refleja. */
const HOMBRES = BARRAS.flatMap((b) => Array.from({ length: 5 }, (_, i) => (b.monos[i] === undefined ? 9 : mm(b.monos[i]!)).toFixed(4)));

const CABEZA = `#version 300 es
precision highp float; precision highp int; uniform mat4 uVP; uniform vec3 uOjo; uniform float uDia;
`;
const MOVER = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aQue; layout(location=3) in vec2 aMono;
uniform vec4 uBarra[8]; uniform vec3 uBola; uniform mat3 uGiro; uniform float uCuenta[${GOLES_GANA * 2}]; uniform float uEsMono;
out vec3 vP; out vec3 vN; out vec3 vL; flat out int vM; flat out float vE;
void mover(){
  vec3 p = aPos, n = aNor; int k = int(aQue.y + .5); vM = int(aQue.x + .5); vE = 0.; vL = aPos;
  if (uEsMono > .5) { k = int(aMono.x + .5); if (uBarra[k].w < 0.) { p.xy = -p.xy; n.xy = -n.xy; } }
  if (k < 8) {
    // La barra gira sobre su eje: el pie se corre lo que dice el motor y de paso sube.
    float s = uBarra[k].z, c = sqrt(max(0., 1. - s * s)); vE = uBarra[k].w < 0. ? 1. : 0.;
    p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); n = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
    p += vec3(uBarra[k].x, uBarra[k].y + (uEsMono > .5 ? aMono.y : 0.), ${EJE.toFixed(4)});
  } else if (k == ${BOLA}) { vL = p / ${mm(R).toFixed(4)}; p = uGiro * p + uBola; n = uGiro * n; }
  else if (k > 9) { p.y += uCuenta[k - 10]; vE = k - 10 < ${GOLES_GANA} ? 0. : 1.; }
  else if (vM == ${M.aro}) vE = p.x > 0. ? 1. : 0.;
  vP = p; vN = n;
}`;
const VS = `${CABEZA}${MOVER}
void main(){ mover(); gl_Position = uVP * vec4(vP, 1.); }`;
const FS_SOMBRA = `${CABEZA} void main(){}`;
const FS = `${CABEZA}
in vec3 vP; in vec3 vN; in vec3 vL; flat in int vM; flat in float vE; out vec4 sale;
uniform mat4 uLuz; uniform vec4 uBarra[8]; uniform vec3 uFoco, uEquipo[2], uMueble; uniform highp sampler2DShadow uMapa; uniform float uPaso;
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
vec3 revelar(vec3 c){ c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
/* Lo que se refleja en lo pulido: la sala, más clara arriba, y el panel de luz. */
vec3 sala(vec3 r, float nitido){
  vec3 c = mix(mix(vec3(.012, .017, .03), vec3(.34, .33, .31), uDia), mix(vec3(.05, .062, .1), vec3(.86, .88, .9), uDia), smoothstep(-.35, .9, r.z));
  c += mix(vec3(.05, .028, .012), vec3(.1, .08, .06), uDia) * exp(-pow((r.z - .06) * 7., 2.));
  if (r.z > .04) { vec2 q = abs(r.xy / r.z - vec2(-.1, -.22)) - vec2(.62, .2); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); c += vec3(1., .95, .86) * smoothstep(.16 / nitido, -.05, d) * mix(3.4, 2.6, uDia); }
  return c;
}
float cae(vec3 p){ vec3 d = uFoco - p; return 3.1 / (.55 + dot(d, d) * .62); }
/* Lo que ve una barra cromada: arriba el techo, abajo la cancha, la madera o el piso. El contraste entre los dos es lo que la hace ver de metal. */
vec3 cromo(vec3 p, vec3 r){
  if (r.z > 0.) { float k = smoothstep(.05, 1., r.z); return mix(mix(vec3(.006, .008, .014), vec3(.1, .1, .1), uDia), mix(vec3(.1, .12, .17), vec3(.78, .82, .86), uDia), k * k); }
  vec2 h = p.xy + r.xy * (p.z / max(-r.z, .04)), a = abs(h) - vec2(${mm(MX).toFixed(3)}, ${mm(MY).toFixed(3)}); float fuera = max(a.x - .14, a.y - .036);
  vec3 c = mix(vec3(.2, .09, .035), vec3(.03, .17, .068), smoothstep(.004, -.004, max(a.x, a.y))) * cae(vec3(h, 0.)); return mix(c, mix(vec3(.012, .009, .008), vec3(.3, .25, .2), uDia), smoothstep(-.004, .004, fuera)) * .72;
}
/* La cancha es una tabla barnizada: cada mono se ve parado de cabeza bajo sus pies. Solo se mira la barra más cercana. */
const float HOMBRES[40] = float[40](${HOMBRES.join(", ")});
vec4 parados(vec2 p, vec3 r){
  int k = int(clamp(floor((p.x + .6) / .15), 0., 7.)); vec4 b = uBarra[k], s = vec4(0.); float rr = max(dot(r.xy, r.xy), 1e-4); vec3 eq = uEquipo[b.w < 0. ? 1 : 0];
  for (int i = 0; i < 5; i++) {
    vec2 w = vec2(b.x, b.y + HOMBRES[k * 5 + i]) - p; float t = dot(w, r.xy) / rr, z = r.z * t - ${EJE.toFixed(4)}; if (t <= 0. || z > .066) continue;
    // Borroso, como en una tabla con años de uso: el color del equipo manda y el pantalón apenas aclara. La barra girada inclina también el reflejo.
    w.x -= z * b.z; vec3 c = mix(mix(eq, vec3(.62), .55 * smoothstep(.017, .004, abs(z + .032))), vec3(.05, .032, .022), smoothstep(.024, .05, z));
    s = mix(s, vec4(c, 1.), smoothstep(.02, .002, abs(w.x * r.y - w.y * r.x) / sqrt(rr)) * smoothstep(.16, .0, t));
  }
  return s;
}
const vec2 P[8] = vec2[8](vec2(-.33, -.93), vec2(.52, -.78), vec2(.95, -.12), vec2(.31, -.21), vec2(-.72, -.28), vec2(-.42, .48), vec2(.18, .86), vec2(.78, .56));
float sombra(vec3 p, vec3 n){
  vec4 q = uLuz * vec4(p + n * .0022, 1.); vec3 s = q.xyz / q.w * .5 + .5; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1.) return 1.;
  float a = azar(gl_FragCoord.xy * .37) * 6.283; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)) * uPaso; float t = 0.;
  for (int i = 0; i < 8; i++) t += texture(uMapa, vec3(s.xy + m * P[i], s.z - .0006)); return t * .125;
}
float raya(float d, float w){ float e = fwidth(d) + .2; return smoothstep(w + e, w - e, abs(d)); }
float marco(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
void main(){
  vec3 n = normalize(vN), v = normalize(uOjo - vP), c = vec3(.5), eq = uEquipo[int(vE + .5)]; float brillo = .35, nitido = 1., metal = 0., tapado = 1.;
  if (vM == ${M.polera}) { c = eq; float f = smoothstep(.0012, .0006, abs(abs(vL.y) - .0062)) * step(-.0125, vL.z) * step(vL.z, .0262); c = mix(c, vec3(.86), f * .85); }
  else if (vM == ${M.short}) c = vec3(.78, .78, .74);
  else if (vM == ${M.piel}) { c = vec3(.62, .33, .19); brillo = .22; float ojo = smoothstep(.0021, .0014, length(vec2(abs(vL.y) - .0043, vL.z - .0512))) * step(.006, vL.x); c = mix(c, vec3(.02), ojo); }
  else if (vM == ${M.pelo}) { c = vec3(.022, .014, .01); brillo = .3; }
  else if (vM == ${M.zapato}) { c = vec3(.02); brillo = .5; }
  else if (vM == ${M.cromo}) { c = vec3(.62, .64, .67); metal = 1.; brillo = 1.; nitido = 1.6; }
  else if (vM == ${M.manilla}) { c = vec3(.025, .026, .03); brillo = .5; }
  else if (vM == ${M.goma}) { c = vec3(.018, .019, .022); brillo = .14; }
  else if (vM == ${M.aro} || vM == ${M.cuenta}) { c = eq; brillo = .7; }
  else if (vM == ${M.bola}) { c = vec3(.93, .86, .66); float t = abs(vL.z), e = fwidth(vL.z) + .01; c = mix(c, vec3(.75, .13, .06), smoothstep(.2 + e, .2 - e, t)); brillo = .6; }
  else if (vM == ${M.cancha}) {
    vec2 p = vP.xy * 1000.; float franja = step(.5, fract((p.x + 600.) / 150.));
    c = mix(vec3(.028, .155, .062), vec3(.036, .185, .076), franja) * (.93 + .14 * ruido(p * .11));
    vec2 a = vec2(abs(p.x), p.y); float l = raya(marco(p, vec2(584., 324.)), 2.2); l = max(l, raya(p.x, 2.2) * step(a.y, 324.) * step(-324., p.y)); l = max(l, raya(length(p) - 96., 2.2)); l = max(l, smoothstep(9., 7.5, length(p)));
    l = max(l, raya(marco(a - vec2(584., 0.), vec2(168., 205.)), 2.2) * step(a.x, 585.)); l = max(l, raya(length(a - vec2(478., 0.)) - 104., 2.2) * step(a.x, 416.)); l = max(l, smoothstep(7., 5.5, length(a - vec2(478., 0.))));
    c = mix(c, vec3(.72, .78, .7), l * .82 * step(a.x, 586.)); if (a.x > ${MX}.) c *= .25;
    vec4 e = parados(vP.xy, reflect(-v, n)); c = mix(c, e.rgb * .75, e.a * .24);
    brillo = .3; nitido = .55; tapado = mix(.55, 1., smoothstep(0., 34., ${MY}. - abs(p.y))) * mix(.6, 1., smoothstep(0., 34., abs(abs(p.x) - ${MX}.)));
  } else if (vM == ${M.muro}) { c = vec3(.72, .7, .64); brillo = .2; tapado = mix(.55, 1., smoothstep(0., .03, vP.z)); }
  else if (vM == ${M.madera}) {
    bool arriba = n.z > .6; vec2 w = abs(vP.y) > .34 ? vP.xy : vP.yx; float beta = ruido(w * vec2(7., 120.)) * .6 + ruido(w * vec2(19., 320.)) * .4;
    c = arriba ? mix(vec3(.2, .082, .034), vec3(.34, .16, .07), beta) : uMueble * (.92 + .1 * beta); brillo = arriba ? .45 : .35;
    if (!arriba) { float z = vP.z; c = mix(c, vec3(.8, .72, .55), raya((z + .012) * 1000., 1.6) * .8); c = mix(c, vec3(.8, .72, .55), raya((z + .146) * 1000., 1.6) * .8); }
  } else if (vM == ${M.hueco}) { c = vec3(.012); brillo = 0.; }
  else if (vM == ${M.pata}) { c = uMueble * .6; brillo = .2; }
  else if (vM == ${M.piso}) {
    float t = floor(vP.y / .19), l = ruido(vec2(vP.x * 3.1 + t * 7.3, vP.y * 64.)) * .55 + ruido(vec2(vP.x * 9. + t * 3.1, vP.y * 210.)) * .45; vec2 j = abs(fract(vec2(vP.x * .55 + azar(vec2(t, 3.)), vP.y / .19)) - .5);
    c = mix(vec3(.05, .032, .022), vec3(.34, .24, .16), uDia) * (.72 + .5 * l) * (.86 + .28 * azar(vec2(t, 9.))); c *= mix(.5, 1., smoothstep(.5, .485, j.y)); vec2 f = max(abs(vP.xy) - vec2(.62, .32), 0.); c *= mix(.2, 1., smoothstep(-.05, .8, length(f)));
    vec3 fondo = mix(vec3(.0065, .009, .016), vec3(.42, .37, .31), uDia); float q = 1.6 / (.7 + dot(vP - uFoco, vP - uFoco) * .8); sale = vec4(revelar(mix(c * (q + mix(.25, 1.35, uDia)), fondo, smoothstep(1., 3.2, length(vP.xy * vec2(.62, 1.))))), 1.); return;
  }
  vec3 d = uFoco - vP; float q = dot(d, d); d /= sqrt(q); float nl = max(dot(n, d), 0.), s = nl > 0. ? sombra(vP, n) : 0.;
  // El foco cuelga sobre el centro: hacia las esquinas y afuera de la mesa cae, más de noche que de día. Después, el rebote de la cancha y la sala.
  float cono = mix(smoothstep(.62, .97, d.z), 1., .45 + .4 * uDia); vec3 luz = vec3(1., .95, .87) * nl * s * cono * 3.5 / (.55 + q * .62);
  luz += mix(vec3(.10, .125, .19), vec3(.62, .64, .66), uDia) * (.62 + .38 * n.z) * tapado; luz += vec3(.03, .09, .04) * max(-n.z, 0.) * (.5 + uDia) + vec3(.09, .07, .05) * max(dot(n, vec3(.2, .92, .3)), 0.);
  vec3 r = reflect(-v, n); float fr = pow(1. - max(dot(n, v), 0.), 5.); vec3 e = metal > .5 ? cromo(vP, r) : sala(r, nitido), h = normalize(d + v);
  vec3 color = metal > .5 ? c * e * 1.35 + luz * c * .06 : c * luz + e * (.035 + .9 * fr) * brillo * mix(.35, 1., s) * tapado;
  // El brillo del foco. En una barra pulida al torno es una raya fina a todo el largo; en lo demás, un punto.
  if (metal > .5) { float a = max(dot(normalize(h.xz + vec2(0., 1e-4)), n.xz), 0.); color += vec3(1., .96, .9) * (pow(a, 260.) * 2.6 + pow(a, 28.) * .22) * (.3 + .7 * s) * cono; }
  else color += vec3(1., .95, .87) * pow(max(dot(n, h), 0.), mix(26., 190., brillo)) * s * brillo * nl * .35;
  sale = vec4(revelar(color * mix(1., .86, uDia)), 1.);
}`;
/* Sombras de contacto, la estela y las luces de la cancha: triángulos con color, que se apagan hacia el borde. */
const VS_TINTA = `${CABEZA}
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUV; layout(location=2) in vec4 aCol; out vec2 vU; out vec4 vC; void main(){ vU = aUV; vC = aCol; gl_Position = uVP * vec4(aPos, 1.); }`;
const FS_TINTA = `${CABEZA}
in vec2 vU; in vec4 vC; out vec4 sale; void main(){ float a = 1. - min(1., dot(vU, vU)); a = a * a * (3. - 2. * a); sale = vC * a; }`;
const VS_CHISPA = `${CABEZA}
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aCol; uniform float uAlto; out vec4 vC; void main(){ vC = aCol; gl_Position = uVP * vec4(aPos.xyz, 1.); gl_PointSize = clamp(aPos.w * uAlto / gl_Position.w, 1.5, 40.); }`;
const FS_CHISPA = `${CABEZA}
in vec4 vC; out vec4 sale; void main(){ float d = length(gl_PointCoord - .5) * 2.; sale = vC * smoothstep(1., .72, d); }`;

const FOCO: V3 = [-0.16, -0.3, 1.32];

interface Chispa { x: number; y: number; z: number; vx: number; vy: number; vz: number; vida: number; dura: number; porte: number; c: V3 }
export interface Vista {
    /** Qué equipos juegan desde este equipo: su barra en la mano se marca en la cancha. */
    mios: readonly Equipo[];
    /** Parte del próximo paso que ya pasó (0 a 1): en pantallas de 120 cuadros el movimiento sigue siendo parejo. */
    resto: number; dt: number;
    /** Lo que falta por corregir de cada cuerpo, por enlace. */
    corrido?: readonly { x: number; y: number }[];
}

export class Dibujo {
    private readonly gl: WebGL2RenderingContext; private readonly lado: number;
    private readonly prog: Record<"solido" | "sombra" | "tinta" | "chispa", Programa>;
    private readonly vao: Record<"mesa" | "movil" | "mono" | "tinta" | "chispa", WebGLVertexArrayObject>; private readonly nMesa: number; private readonly nMovil: number; private readonly nMono: number;
    private readonly mapa: WebGLFramebuffer; private readonly luz: Float32Array; private readonly porTinta: WebGLBuffer; private readonly porChispa: WebGLBuffer;
    private W = 2; private H = 2; private calidad = 1; private alta = false; private girada = false; private general: Pose | null = null; private pose: Pose | null = null;
    private dia = 0; private mueble: V3 = lin(MUEBLE.base);
    private giro = [1, 0, 0, 0, 1, 0, 0, 0, 1]; private antes = { x: 0, y: 0 }; private estela: { x: number; y: number; v: number }[] = []; private chispas: Chispa[] = [];
    private cuentas = Array.from({ length: GOLES_GANA * 2 }, (_, k) => cuentaEn(k, [0, 0])); private golpe = 0; private fiesta: { x: number; t: number } | null = null; private cae = 0;

    constructor(readonly lienzo: HTMLCanvasElement, private readonly quieto: boolean) {
        const gl = lienzo.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
        if (!gl) throw new Error("sin WebGL 2");
        this.gl = gl; this.lado = matchMedia("(pointer: coarse)").matches ? 1024 : 2048;
        const prog = (vs: string, fs: string) => programa(gl, vs, fs);
        this.prog = { solido: prog(VS, FS), sombra: prog(VS, FS_SOMBRA), tinta: prog(VS_TINTA, FS_TINTA), chispa: prog(VS_CHISPA, FS_CHISPA) };
        const buf = (d: Float32Array | number, uso: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); if (typeof d === "number") gl.bufferData(gl.ARRAY_BUFFER, d, uso); else gl.bufferData(gl.ARRAY_BUFFER, d, uso); return b; };
        const vao = (f: () => void) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
        const attr = (i: number, n: number, paso: number, desde: number, cada = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, paso * 4, desde * 4); if (cada) gl.vertexAttribDivisor(i, cada); };
        const pieza = (d: Float32Array) => () => { buf(d); attr(0, 3, 8, 0); attr(1, 3, 8, 3); attr(2, 2, 8, 6); };
        const a = mesa(), b = moviles(), c = mono(); this.nMesa = a.length / 8; this.nMovil = b.length / 8; this.nMono = c.length / 8;
        let tinta!: WebGLBuffer, chispa!: WebGLBuffer;
        this.vao = {
            mesa: vao(pieza(a)), movil: vao(pieza(b)),
            mono: vao(() => { pieza(c)(); buf(new Float32Array(BARRAS.flatMap((f, i) => f.monos.flatMap((m) => [i, mm(m)])))); attr(3, 2, 2, 0, 1); }),
            tinta: vao(() => { tinta = buf(9 * 4 * 6 * 80, gl.DYNAMIC_DRAW); attr(0, 3, 9, 0); attr(1, 2, 9, 3); attr(2, 4, 9, 5); }),
            chispa: vao(() => { chispa = buf(8 * 4 * 420, gl.DYNAMIC_DRAW); attr(0, 4, 8, 0); attr(1, 4, 8, 4); }),
        };
        this.porTinta = tinta; this.porChispa = chispa;
        // El mapa de sombras del foco.
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.lado, this.lado);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.mapa = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.mapa); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.luz = matriz({ ojo: FOCO, mira: [0, 0, 0], arriba: [0, 1, 0], tan: 0.44, ox: 0, oy: 0 }, 1.5, 0.6, 2.4);
    }
    ambiente(noche: boolean, temporada: Temporada | string | null) { this.dia = noche ? 0 : 1; this.mueble = lin(MUEBLE[temporada ?? "base"] ?? MUEBLE.base); }
    /** `alta`: el teléfono parado, con la mesa a lo largo. `girada`: se mira desde el lado del equipo 1. */
    medir(ancho: number, alto: number, alta: boolean, girada: boolean) { this.W = ancho; this.H = alto; this.alta = alta; this.girada = girada; this.general = this.pose = null; }
    /** Cambiar de tamaño borra el lienzo, y se vería un cuadro negro: se hace solo al empezar a pintar. */
    private resolver() {
        const dpr = nitidez(this.W, this.H) * this.calidad, w = Math.max(2, Math.round(this.W * dpr)), h = Math.max(2, Math.round(this.H * dpr));
        if (this.lienzo.width !== w || this.lienzo.height !== h) { this.lienzo.width = w; this.lienzo.height = h; }
    }
    /** Si el equipo no alcanza, se baja la resolución antes que los cuadros. Devuelve si todavía quedaba de dónde bajar. */
    aliviar(): boolean { if (this.calidad < 0.5) return false; this.calidad *= 0.8; return true; }

    /** La mesa entera, tan cerca como quepa. */
    private encuadre(): Pose {
        if (this.general) return this.general;
        const s = this.girada ? -1 : 1, elev = this.alta ? 1.16 : 1.08, tan = 0.34, c = Math.cos(elev), z = Math.sin(elev), hacia: V3 = this.alta ? [-s * c, 0, z] : [0, -s * c, z], arriba: V3 = this.alta ? [s, 0, 0] : [0, s, 0], X = mm(MX) + FONDO_MESA + 0.01, Y = mm(MY);
        // En el teléfono parado las manillas quedan a los costados: se dejan asomar apenas para que la cancha sea más grande.
        const caja: V3[] = []; for (const x of [-X, X]) for (const y of this.alta ? [-Y - 0.05, Y + 0.05] : [-Y - 0.07 - (s > 0 ? 0.09 : 0), Y + 0.07 + (s < 0 ? 0.09 : 0)]) for (const h of [0.1, -0.05]) caja.push([x, y, h]);
        let cerca = 0.8, lejos = 9, pose!: Pose;
        for (let i = 0; i < 24; i++) {
            const d = (cerca + lejos) / 2; pose = { ojo: [hacia[0] * d, hacia[1] * d, hacia[2] * d], mira: [0, 0, 0], arriba, tan, ox: 0, oy: 0 };
            const b = base(pose), l = [Infinity, -Infinity, Infinity, -Infinity];
            for (const q of caja) { const v = resta(q, pose.ojo), w = -punto(v, b.z), x = punto(v, b.x) / (w * tan * (this.W / this.H)), y = punto(v, b.y) / (w * tan); l[0] = Math.min(l[0], x); l[1] = Math.max(l[1], x); l[2] = Math.min(l[2], y); l[3] = Math.max(l[3], y); }
            if ((l[1] - l[0]) / 2 > 0.985 || (l[3] - l[2]) / 2 > 0.93) cerca = d; else lejos = d;
            pose.ox = -(l[0] + l[1]) / 2; pose.oy = -(l[2] + l[3]) / 2 - 0.03;
        }
        return (this.general = pose);
    }
    /** De la pantalla (píxeles del lienzo) a la cancha, en las medidas del motor. */
    haciaMesa(px: number, py: number): [number, number] {
        const p = this.encuadre(), b = base(p), x = ((px / this.W) * 2 - 1 - p.ox) * p.tan * (this.W / this.H), y = (1 - (py / this.H) * 2 - p.oy) * p.tan, d: V3 = [b.x[0] * x + b.y[0] * y - b.z[0], b.x[1] * x + b.y[1] * y - b.z[1], b.x[2] * x + b.y[2] * y - b.z[2]], t = d[2] < -1e-3 ? -p.ojo[2] / d[2] : 20;
        return [(p.ojo[0] + d[0] * t) * 1000, (p.ojo[1] + d[1] * t) * 1000];
    }

    suceso(s: Suceso) {
        if (this.quieto) return;
        if (s.que === "golpe" && s.fuerza > 0.35) { this.golpe = Math.max(this.golpe, s.fuerza); this.soltar(6 + Math.round(s.fuerza * 10), [mm(s.x), mm(s.y), 0.012], [ladoDe(s.equipo) * 0.35, 0, 0.12], 0.3, 0.42, [[0.8, 0.78, 0.68]], 0.0034); }
        if (s.que === "gol") { const n = ladoDe(s.equipo); this.fiesta = { x: n, t: 0 }; this.soltar(230, [n * mm(MX), mm(s.y), 0.06], [-n * 0.55, 0, 1.15], 0.85, 1.7, [lin(EQUIPO[s.equipo]), [1, 0.86, 0.5], [0.95, 0.95, 0.9]], 0.0085); }
    }
    private soltar(cuantas: number, d: V3, v: V3, abre: number, dura: number, colores: V3[], porte: number) {
        const z = () => (Math.random() - 0.5) * 2;
        for (let i = 0; i < cuantas && this.chispas.length < 400; i++) this.chispas.push({ x: d[0], y: d[1] + z() * 0.03, z: d[2], vx: v[0] * (0.4 + Math.random()) + z() * abre * 0.5, vy: v[1] + z() * abre, vz: v[2] * (0.35 + Math.random() * 0.9), vida: 0, dura: dura * (0.55 + Math.random() * 0.6), porte: porte * (0.6 + Math.random() * 0.8), c: colores[i % colores.length] });
    }
    /** Mesa nueva: nada en el aire y las cuentas al principio. */
    reponer() { this.chispas = []; this.estela = []; this.fiesta = null; this.golpe = 0; this.cuentas = this.cuentas.map((_, k) => cuentaEn(k, [0, 0])); }

    pintar(e: Estado, v: Vista) {
        const gl = this.gl; if (gl.isContextLost()) return; this.resolver();
        const { dt } = v, sigue = e.fase === "juego" || e.fase === "gol" ? v.resto : 0, k0 = v.corrido?.[0];
        const bx = mm(e.bola.x + e.bola.vx * sigue + (k0?.x ?? 0)), by = mm(e.bola.y + e.bola.vy * sigue + (k0?.y ?? 0));
        // Al sacar, la bola cae desde el borde a la cancha.
        this.cae = e.fase === "saque" ? 0.05 : Math.max(0, this.cae - dt * 0.35); const bz = mm(R) + this.cae;
        const barras = new Float32Array(32); BARRAS.forEach((f, i) => { const o = e.barras[i], g = Math.max(-73, Math.min(73, o.g + o.vg * sigue)); barras.set([mm(f.x), mm(Math.max(-f.corre, Math.min(f.corre, o.y + o.vy * sigue)) + (v.corrido?.[i + 1]?.y ?? 0)), g / PIERNA, ladoDe(f.equipo)], i * 4); });
        this.rodar(bx, by); this.cuentas = this.cuentas.map((y, k) => { const m = cuentaEn(k, e.goles); return this.quieto ? m : y + (m - y) * (1 - Math.exp(-dt * 7)); });

        // La cámara: donde está quien juega. Acompaña apenas la bola, tirita con un cañonazo y se acerca al arco en el gol.
        const g = this.encuadre(), meta: Pose = { ...g, ojo: [...g.ojo], mira: [...g.mira] };
        if (!this.quieto) {
            if (this.fiesta && (this.fiesta.t += dt) > 1.5) this.fiesta = null;
            const c = this.fiesta ? 0.24 : 0, x = this.fiesta ? this.fiesta.x * mm(MX) * 0.62 : bx * (this.alta ? 0.05 : 0.07);
            meta.mira = [x, meta.mira[1], 0]; meta.ojo = [meta.ojo[0] * (1 - c) + x, meta.ojo[1] * (1 - c), meta.ojo[2] * (1 - c)];
        }
        const s = this.pose ? 1 - Math.exp(-dt * (this.fiesta ? 3.4 : 2.6)) : 1, a = this.pose ?? meta, va = (p: V3, q: V3): V3 => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, p[2] + (q[2] - p[2]) * s];
        this.pose = { ...meta, ojo: va(a.ojo, meta.ojo), mira: va(a.mira, meta.mira) }; this.golpe = Math.max(0, this.golpe - dt * 5);
        const p: Pose = this.golpe > 0.02 ? { ...this.pose, ox: this.pose.ox + (Math.random() - 0.5) * 0.006 * this.golpe, oy: this.pose.oy + (Math.random() - 0.5) * 0.008 * this.golpe } : this.pose, VP = matriz(p, this.W / this.H, 0.15, 12);

        const piezas = (u: (n: string) => WebGLUniformLocation | null, conMesa: boolean) => {
            gl.uniform4fv(u("uBarra"), barras); gl.uniform3f(u("uBola"), bx, by, bz); gl.uniformMatrix3fv(u("uGiro"), false, this.giro); gl.uniform1fv(u("uCuenta"), this.cuentas); gl.uniform1f(u("uEsMono"), 0);
            if (conMesa) { gl.bindVertexArray(this.vao.mesa); gl.drawArrays(gl.TRIANGLES, 0, this.nMesa); }
            gl.bindVertexArray(this.vao.movil); gl.drawArrays(gl.TRIANGLES, 0, this.nMovil);
            gl.uniform1f(u("uEsMono"), 1); gl.bindVertexArray(this.vao.mono); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.nMono, 22);
        };
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.mapa); gl.viewport(0, 0, this.lado, this.lado); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
        gl.useProgram(this.prog.sombra.p); gl.uniformMatrix4fv(this.prog.sombra.u("uVP"), false, this.luz); piezas(this.prog.sombra.u, true); gl.disable(gl.POLYGON_OFFSET_FILL);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.lienzo.width, this.lienzo.height); const f = this.dia ? [0.66, 0.62, 0.57] : [0.055, 0.068, 0.1]; gl.clearColor(f[0], f[1], f[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const usar = (n: keyof Dibujo["prog"]) => { const q = this.prog[n]; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u("uVP"), false, VP); return q.u; };
        let u = usar("solido"); gl.uniform3fv(u("uOjo"), p.ojo); gl.uniform1f(u("uDia"), this.dia); gl.uniformMatrix4fv(u("uLuz"), false, this.luz); gl.uniform3fv(u("uFoco"), FOCO); gl.uniform3fv(u("uEquipo"), EQUIPO.flatMap(lin)); gl.uniform3fv(u("uMueble"), this.mueble); gl.uniform1f(u("uPaso"), 2.6 / 1024); gl.uniform1i(u("uMapa"), 0);
        piezas(u, true);

        // Lo que se mezcla encima: contacto con la cancha, la barra en la mano, la estela y las partículas.
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        const l: number[] = [], z = 0.0012;
        const mancha = (x: number, y: number, rx: number, ry: number, c: readonly number[], h = z) => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) l.push(x + i * rx, y + j * ry, h, i, j, c[0], c[1], c[2], c[3]); };
        for (const eq of v.mios) { const i = e.mano[eq], c = lin(EQUIPO[eq]), q = e.fase === "juego" ? 0.32 + 0.5 * (e.carga[eq] / CARGA_LLENA) : 0; if (q) mancha(barras[i * 4], 0, 0.03, mm(MY) * 1.35, [c[0] * 1.6 * q, c[1] * 1.6 * q, c[2] * 1.6 * q, q * 0.25], z * 0.9); }
        BARRAS.forEach((b, i) => { const alto = PIERNA - Math.sqrt(PIERNA * PIERNA - (barras[i * 4 + 2] * PIERNA) ** 2), q = Math.max(0, 1 - alto / 22) * 0.5; if (q > 0.02) for (const m of b.monos) mancha(barras[i * 4] + barras[i * 4 + 2] * mm(PIERNA), barras[i * 4 + 1] + mm(m), 0.021, 0.023, [0, 0, 0, q]); });
        if (Math.abs(bx) < mm(MX)) mancha(bx, by, 0.02, 0.02, [0, 0, 0, 0.6 * Math.max(0, 1 - this.cae * 24)], z * 1.1);
        const n = this.estela.length; for (let i = 1; i < n; i++) { const a0 = this.estela[i - 1], a1 = this.estela[i], q = (i / n) * Math.max(0, Math.min(1, (a1.v - 9) / 18)) * 0.5; if (q < 0.02) continue; const dx = a1.x - a0.x, dy = a1.y - a0.y, h = Math.hypot(dx, dy) || 1, w = mm(R) * 0.8 * (i / n), nx = (-dy / h) * w, ny = (dx / h) * w, w0 = (i - 1) / i, c = [q, q * 0.9, q * 0.66, q * 0.2]; const P: [number, number, number][] = [[a0.x - nx * w0, a0.y - ny * w0, -1], [a0.x + nx * w0, a0.y + ny * w0, 1], [a1.x + nx, a1.y + ny, 1], [a1.x - nx, a1.y - ny, -1]]; for (const k of [0, 1, 2, 0, 2, 3]) l.push(P[k][0], P[k][1], mm(R), P[k][2], 0, ...c); }
        u = usar("tinta"); gl.bindVertexArray(this.vao.tinta); gl.bindBuffer(gl.ARRAY_BUFFER, this.porTinta); const datos = new Float32Array(l.slice(0, 9 * 6 * 80)); gl.bufferSubData(gl.ARRAY_BUFFER, 0, datos); gl.drawArrays(gl.TRIANGLES, 0, datos.length / 9);
        if (this.chispas.length) {
            for (const c of this.chispas) { c.vida += dt; c.vz -= 2.4 * dt; const r = Math.exp(-dt * 1.1); c.vx *= r; c.vy *= r; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.z < 0.004 && Math.abs(c.x) < 0.7 && Math.abs(c.y) < 0.4 && c.z > -0.05) { c.z = 0.004; c.vz *= -0.35; c.vx *= 0.7; c.vy *= 0.7; } }
            this.chispas = this.chispas.filter((c) => c.vida < c.dura);
            const d = new Float32Array(this.chispas.length * 8); this.chispas.forEach((c, i) => { const q = Math.min(1, (1 - c.vida / c.dura) * 2.4), b = (h: number) => Math.min(1, h ** 0.45) * q; d.set([c.x, c.y, c.z, c.porte, b(c.c[0]), b(c.c[1]), b(c.c[2]), q], i * 8); });
            u = usar("chispa"); gl.uniform1f(u("uAlto"), this.lienzo.height / p.tan / 1.4); gl.bindVertexArray(this.vao.chispa); gl.bindBuffer(gl.ARRAY_BUFFER, this.porChispa); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); gl.drawArrays(gl.POINTS, 0, this.chispas.length);
        }
        gl.depthMask(true); gl.bindVertexArray(null);
    }
    /** La bola gira lo que avanzó, y deja su estela. */
    private rodar(x: number, y: number) {
        const dx = x - this.antes.x, dy = y - this.antes.y, d = Math.hypot(dx, dy); this.antes = { x, y };
        if (d > 0.15) { this.estela = []; return; }
        if (!this.quieto) { this.estela.push({ x, y, v: d * 1000 }); if (this.estela.length > 12) this.estela.shift(); }
        if (d < 1e-6) return;
        const a = d / mm(R), c = Math.cos(a), s = Math.sin(a), ux = -dy / d, uy = dx / d, t = 1 - c, r = [c + t * ux * ux, t * ux * uy, -s * uy, t * ux * uy, c + t * uy * uy, s * ux, s * uy, -s * ux, c], g = this.giro;
        this.giro = [0, 1, 2].flatMap((col) => [0, 1, 2].map((f) => r[f] * g[col * 3] + r[3 + f] * g[col * 3 + 1] + r[6 + f] * g[col * 3 + 2]));
    }
    soltarTodo() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
