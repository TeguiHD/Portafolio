import { nitidez } from "../comun/nitidez";
import { base, cruz, mezclar, programa, punto, resta, uno, type Pose, type Programa, type V3 } from "../comun/tresd";
import type { Temporada } from "@/modules/temporadas/calendario";
import { DE_FABRICA, vestir, type Vestido } from "./gustos";
import { ANCHO, FILOS, LARGO, MX, MY, R, TRONERAS, type Bola } from "./motor";

/**
 * La mesa en 3D con WebGL 2 a mano. Las bolas no son mallas: cada una es un cuadrado donde el sombreador calcula una esfera
 * exacta, con su número girando de verdad y la lámpara reflejada. Se dibuja solo cuando algo cambia (lo decide Pool.tsx).
 */
export type Camara = "mesa" | "taco";
export interface Vista {
    camara: Camara;
    /** Hacia dónde se apunta y desde qué bola; el taco se ve si `taco` no es null (0 a 1, cuánto se echó atrás). */
    dx: number; dy: number; taco: number | null; alto: number; lado: number;
    /** Guías del tiro: hasta dónde llega la blanca, hacia dónde sale la otra y hacia dónde sigue. */
    guia: { x: number; y: number; bola: number; sale: [number, number] | null; sigue: [number, number] | null; vale: boolean } | null;
    /** La blanca está en la mano. */
    mano: boolean; linea: boolean; marca: number[];
    /** Al elegir taco se muestra tendido a lo largo de la mesa, con la punta aquí, y no detrás de la blanca. */
    exhibe?: readonly [number, number] | null;
    /** Al elegir bolas, la cámara se acerca a donde haya más juntas: desde arriba no se distingue un mármol. */
    cerca?: boolean;
}
/** Si nadie eligió otro, el paño cambia con la temporada, como el resto del sitio. */
export const PANO: Record<string, string> = { base: "#1c7a55", navidad: "#6d1a2b", "anio-nuevo": "#23356f", "fiestas-patrias": "#1f4f9c", halloween: "#5a3a86", pascua: "#3d8f86", "san-valentin": "#a13a5c" };
const lin = (h: string): [number, number, number] => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number];

/** La sala, medida desde el centro de la mesa. */
const SALA_X = 4.2, SALA_Y = 3.1;
const LUCES = `
const float LZ = .98;
/* La lámpara da luz cálida; lo que llega de la sala, de noche, es más frío. */
const vec3 CALOR = vec3(1., .94, .84);
vec3 sala(){ return mix(vec3(.075, .09, .135), vec3(.42), uDia); }
/* Tres focos en una lámpara larga sobre la mesa. */
vec3 foco(int i){ return vec3(float(i - 1) * .74, 0., LZ); }
float luzEn(vec3 p, vec3 n){ float s = 0.; for (int i = 0; i < 3; i++){ vec3 d = foco(i) - p; float q = dot(d, d); s += max(0., dot(n, d) / sqrt(q)) * .62 / (.35 + q); } return s; }
/* El brillo de cada foco sobre algo barnizado: «e» dice qué tan apretado sale. */
float lustre(vec3 p, vec3 n, vec3 v, float e){ float s = 0.; for (int i = 0; i < 3; i++){ vec3 d = foco(i) - p; float q = dot(d, d); d /= sqrt(q); float h = dot(n, normalize(d + v)); if (h > .8) s += pow(h, e) * max(dot(n, d), 0.) / (.35 + q); } return s; }
/* Lo que refleja una superficie pulida: el tubo de la lámpara. En las bolas va más ancho y difuso: tan fino, sobre la 8 parecía una raya. */
float tubo(vec3 p, vec3 r, vec2 medio, float borde){ if (r.z <= .02) return 0.; vec3 h = p + r * ((LZ - p.z) / r.z); vec2 a = abs(h.xy) - medio; float d = length(max(a, 0.)) + min(max(a.x, a.y), 0.); return smoothstep(borde, -.6 * borde, d); }
vec3 revelar(vec3 c){ c *= uExpo; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
/* Apliques en los muros largos: una luz baja y cálida que da fondo a la sala. De día están apagados. */
vec3 apliques(vec3 p, vec3 n){ float s = 0.; for (int i = 0; i < 4; i++){ vec3 d = vec3(i < 2 ? -1.7 : 1.7, (i & 1) == 0 ? ${(SALA_Y - 0.14).toFixed(2)} : ${(0.14 - SALA_Y).toFixed(2)}, .86) - p; float q = dot(d, d); s += max(dot(n, d) / sqrt(q), 0.) * .3 / (.05 + q); } return s * vec3(1., .62, .3) * (1. - uDia); }
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
`;
const CABEZA = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec3 uOjo; uniform float uExpo, uDia;
`;
const VS_MESA = `${CABEZA}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aMat;
out vec3 vP; out vec3 vN; flat out int vM;
void main(){ vP = aPos; vN = aNor; vM = int(aMat); gl_Position = uVP * vec4(aPos, 1.); }`;
const FS_MESA = `${CABEZA}
in vec3 vP; in vec3 vN; flat in int vM; out vec4 sale; uniform vec3 uPano, uTronera[6], uVeta[2], uRombo; uniform float uPulido; ${LUCES}
void main(){
  vec3 n = normalize(vN), v = normalize(uOjo - vP), c; float brillo = 0., a = 1., laton = 0.;
  float d = 9., rr = .07; for (int i = 0; i < 6; i++){ float q = distance(vP.xy, uTronera[i].xy) - uTronera[i].z; if (q < d) d = q; }
  float px = fwidth(d) + 1e-5;
  if (vM == 0 || vM == 1) {
    if (vM == 0) a = smoothstep(-px, px, d + .004);
    float g = ruido(vP.xy * 900.) * .5 + ruido(vP.xy * 380.) * .5, lejos = clamp(length(uOjo - vP) * .28, 0., 1.);
    // La hebra corre a lo largo de la mesa y se ve solo de cerca.
    float hebra = lejos < .98 ? ruido(vP.xy * vec2(150., 1100.)) * .6 + ruido(vP.yx * vec2(1300., 240.)) * .4 : .5;
    c = uPano * mix(.72 + g * .2 + hebra * .36, 1., lejos) * (.96 + .08 * ruido(vP.xy * vec2(6., 9.)));
    vec2 b = vec2(${MX.toFixed(4)}, ${MY.toFixed(4)}) - abs(vP.xy);
    if (vM == 0) { c *= .5 + .5 * smoothstep(-.012, .05, min(b.x, b.y)); c *= mix(.35, 1., smoothstep(-.004, .035, d));
      float raya = smoothstep(.0022 + fwidth(vP.x), .0022, abs(vP.x + ${(MX / 2).toFixed(4)})) * step(abs(vP.y), ${MY.toFixed(4)}); c = mix(c, vec3(.8), raya * .16);
      float dp = distance(vP.xy, vec2(${(MX / 2).toFixed(4)}, 0.)), punto = smoothstep(.0055 + fwidth(dp), .0055, dp); c = mix(c, vec3(.8), punto * .16); }
    else c *= 1.08;
  } else if (vM == 2) {
    a = smoothstep(-px, px, d + .001);
    bool alo = abs(vP.y) > ${(MY + 0.049).toFixed(4)}; vec2 w = alo ? vP.xy : vP.yx; float beta = ruido(w * vec2(5., 90.)) * .6 + ruido(w * vec2(14., 260.)) * .4;
    c = mix(uVeta[0], uVeta[1], beta) * (1. + uDia * .35); brillo = uPulido;
    vec2 q = abs(vP.xy); float dm = 9.;
    if (n.z > .99) { if (alo) { float k = round(vP.x / ${(LARGO / 8).toFixed(4)}); if (abs(k) > .5 && abs(k) < 3.5) dm = abs(vP.x - k * ${(LARGO / 8).toFixed(4)}) + abs(q.y - ${(MY + 0.1).toFixed(4)}); } else { float k = round(vP.y / ${(ANCHO / 4).toFixed(4)}); if (abs(k) < 1.5) dm = abs(vP.y - k * ${(ANCHO / 4).toFixed(4)}) + abs(q.x - ${(MX + 0.1).toFixed(4)}); }
      float e = (fwidth(vP.x) + fwidth(vP.y)) * .7; c = mix(c, uRombo, smoothstep(.0095 + e, .0095 - e, dm)); }
    // Cada tronera lleva su cuero y, por fuera, un aro de latón cepillado.
    float cuero = smoothstep(.0135 + px, .0135 - px, d); laton = n.z > .99 ? smoothstep(.0235 + px, .0235 - px, d) * (1. - cuero) : 0.; c = mix(c, vec3(.014, .012, .011), cuero); brillo = mix(brillo, .16, cuero);
    c *= mix(1., mix(.55, 1., smoothstep(.0235, .034, d)), 1. - max(laton, cuero));
  } else if (vM == 3) { c = vec3(.014, .012, .011) * smoothstep(-.13, .04, vP.z) * 2.2; }
  else if (vM == 4) { // El piso
    float t = floor(vP.y / .19), l = ruido(vec2(vP.x * 1.4 + t * 7.3, vP.y * 46.)); vec2 j = abs(fract(vec2(vP.x * .55 + azar(vec2(t, 3.)), vP.y / .19)) - .5);
    c = mix(vec3(.05, .032, .022), vec3(.34, .24, .16), uDia) * (.72 + .5 * l) * (.86 + .28 * azar(vec2(t, 9.))); c *= mix(.5, 1., smoothstep(.5, .485, j.y));
    vec2 f = max(abs(vP.xy) - vec2(${(MX + 0.05).toFixed(3)}, ${(MY + 0.05).toFixed(3)}), 0.); c *= mix(.16, 1., smoothstep(-.1, .75, length(f)));
    vec2 rincon = vec2(${SALA_X.toFixed(2)}, ${SALA_Y.toFixed(2)}) - abs(vP.xy); c *= .45 + .55 * smoothstep(0., .7, min(rincon.x, rincon.y));
    vec3 luz = c * (luzEn(vP, n) * 3.4 * CALOR + apliques(vP, n) + mix(.3, 1.5, uDia)); sale = vec4(revelar(luz), 1.); return;
  } else if (vM == 6) { // Los muros: zócalo de madera y arriba pintura. La mesa manda: van en penumbra y sin filos.
    bool largo = abs(n.y) > .5; float s = largo ? vP.x : vP.y, z = vP.z + .82, q = abs(fract(s / .7) - .5) * .7, marco = smoothstep(.26, .285, q) + smoothstep(.13, .1, z) + smoothstep(.86, .89, z), hondo = smoothstep(.24, .26, q) * (1. - smoothstep(.26, .3, q));
    vec3 madera = mix(uVeta[0], uVeta[1], ruido(vec2(s * 17., z * 1.6)) * .4 + .22) * (.55 + .45 * clamp(marco, 0., 1.)) * (1. - .4 * hondo), muro = mix(vec3(.035, .06, .062), vec3(.52, .5, .44), uDia) * (.94 + .12 * ruido(vec2(s, z) * 9.));
    c = mix(madera, muro, smoothstep(.985, .995, z)); c = mix(c, uVeta[1] * 1.2, smoothstep(.93, .94, z) * smoothstep(1., .99, z)); c *= .5 + .5 * smoothstep(0., .22, z);
    // La pantalla de la lámpara corta la luz hacia arriba.
    vec3 luz = c * (luzEn(vP, n) * 3.2 * CALOR * smoothstep(1.75, .9, z) + apliques(vP, n) + mix(.16, 1.15, uDia)); sale = vec4(revelar(luz), 1.); return;
  } else { c = mix(uVeta[0], uVeta[1] * .8, ruido(vP.xy * 12.)); }
  if (a < .004) discard;
  float nv = max(dot(n, v), 0.); vec3 r = reflect(-v, n); float fr = .04 + .96 * pow(1. - nv, 5.), llega = luzEn(vP, n);
  vec3 luz = c * (llega * 2.7 * CALOR + sala()); luz += CALOR * tubo(vP, r, vec2(.92, .13), .05) * brillo * (fr * 5. + .05) + brillo * fr * mix(vec3(.02, .03, .05), vec3(.4), uDia);
  // El paño tiene pelusa: mirado de lado se aclara. La madera barnizada devuelve el brillo de los focos.
  if (vM < 2) luz += (uPano * .7 + .01) * pow(1. - nv, 3.) * (llega * 1.6 + .1);
  else if (brillo > .1 && n.z > .3) luz += CALOR * lustre(vP, n, v, 70.) * brillo * .55;
  if (laton > 0.) { float cepillo = .8 + .4 * ruido(vec2(d * 5200., atan(vP.y, vP.x) * 6.)); luz = mix(luz, vec3(.62, .4, .16) * cepillo * (llega * 1.5 * CALOR + sala() * .9 + CALOR * lustre(vP, n, v, 26.) * 3.2), laton); }
  sale = vec4(revelar(luz), a);
}`;
/* Sombra de una bola: qué parte de cada foco tapa, y el contacto con el paño. Se multiplica sobre la mesa. */
const VS_SOMBRA = `${CABEZA}
layout(location=0) in vec2 aEsq; layout(location=1) in vec4 aBola; out vec2 vP; flat out vec3 vB;
void main(){ vB = aBola.xyz; vP = aBola.xy + aEsq * .125; gl_Position = uVP * vec4(vP, .0006, 1.); }`;
const FS_SOMBRA = `${CABEZA}
in vec2 vP; flat in vec3 vB; out vec4 sale; ${LUCES}
void main(){
  float total = 0., tapa = 0.; vec3 p = vec3(vP, 0.);
  for (int i = 0; i < 3; i++){ vec3 l = foco(i) - p; float q = dot(l, l), w = l.z / sqrt(q) / (.35 + q); vec3 u = l / sqrt(q), h = vB - p; float t = dot(h, u); float d = length(h - u * t) / ${R.toFixed(6)}; total += w; tapa += w * smoothstep(1.32, .62, d) * step(0., t); }
  float cerca = length(vP - vB.xy) / ${R.toFixed(6)}, toca = .55 / (1. + pow(max(cerca, 0.), 2.) * 2.6) * smoothstep(3.6, 1., cerca) * smoothstep(.05, .0, vB.z - ${R.toFixed(6)});
  sale = vec4(0., 0., 0., 1. - (1. - tapa / total * .82) * (1. - toca));
}`;
const VS_GUIA = `${CABEZA}
layout(location=0) in vec2 aEsq; uniform float uZ; out vec2 vP; void main(){ vP = aEsq * vec2(${(MX + 0.16).toFixed(3)}, ${(MY + 0.16).toFixed(3)}); gl_Position = uVP * vec4(vP, uZ, 1.); }`;
const FS_GUIA = `${CABEZA}
in vec2 vP; out vec4 sale; uniform vec4 uDe, uSale, uTaco; uniform vec4 uMarca[8]; uniform float uVale, uLinea, uAncho, uT, uPiso; uniform int uMarcas;
float tramo(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / max(dot(d, d), 1e-9), 0., 1.)); }
void main(){
  float e = uAncho, a = 0.; vec3 c = vec3(1.);
  // Sobre el paño: la zona del saque y la sombra del taco.
  if (uPiso > .5) {
    if (uLinea > .5 && vP.x < ${(-MX / 2).toFixed(4)} && abs(vP.x) < ${MX.toFixed(4)} && abs(vP.y) < ${MY.toFixed(4)}) a = .07;
    float t = uTaco.x < 5. ? smoothstep(.026, .004, tramo(vP, uTaco.xy, uTaco.zw)) * .34 : 0.;
    sale = vec4(c * a, a + t * (1. - a)); return;
  }
  if (uDe.x < 5.) {
    vec2 d = uDe.zw - uDe.xy; float l = length(d); vec2 u = d / max(l, 1e-6);
    float s = tramo(vP, uDe.xy + u * min(l, ${(R * 1.25).toFixed(5)}), uDe.zw - u * min(l, ${R.toFixed(5)}));
    a = max(a, smoothstep(.0016 + e, .0016, s) * .8);
    a = max(a, smoothstep(.0016 + e, .0016, abs(distance(vP, uDe.zw) - ${(R * 0.94).toFixed(5)})) * .9);
    if (uSale.x * uSale.x + uSale.y * uSale.y > 1e-6) a = max(a, smoothstep(.0021 + e, .0021, tramo(vP, uDe.zw + normalize(uSale.xy) * ${(3 * R).toFixed(5)}, uDe.zw + normalize(uSale.xy) * ${(3 * R).toFixed(5)} + uSale.xy * .34)) * .95);
    if (uSale.z * uSale.z + uSale.w * uSale.w > 1e-4) a = max(a, smoothstep(.0014 + e, .0014, tramo(vP, uDe.zw + normalize(uSale.zw) * ${R.toFixed(5)}, uDe.zw + normalize(uSale.zw) * ${R.toFixed(5)} + uSale.zw * .2)) * .5);
    c = mix(vec3(1., .42, .36), vec3(1.), uVale);
    a *= step(abs(vP.x), ${(MX + 0.002).toFixed(4)}) * step(abs(vP.y), ${(MY + 0.002).toFixed(4)});
  }
  // Los aros de las bolas a las que se puede apuntar.
  for (int i = 0; i < uMarcas; i++){ float q = smoothstep(.0014 + e, .0014, abs(distance(vP, uMarca[i].xy) - ${(R * 1.5).toFixed(5)} - .002 * sin(uT * 3.))) * uMarca[i].z; if (q > a) { a = q; c = vec3(1., .82, .42); } }
  sale = vec4(c * a, a);
}`;
const VS_BOLA = `${CABEZA}
layout(location=0) in vec2 aEsq; layout(location=1) in vec4 aBola; layout(location=2) in vec3 aA; layout(location=3) in vec3 aB; layout(location=4) in vec3 aC;
out vec3 vP; flat out vec4 vB; flat out mat3 vG;
void main(){ vB = aBola; vG = mat3(aA, aB, aC); vec3 z = normalize(uOjo - aBola.xyz), x = normalize(cross(abs(z.z) > .99 ? vec3(0,1,0) : vec3(0,0,1), z)), y = cross(z, x);
  vP = aBola.xyz + (x * aEsq.x + y * aEsq.y) * ${(R * 1.12).toFixed(6)}; gl_Position = uVP * vec4(vP, 1.); }`;
const FS_BOLA = `${CABEZA}
in vec3 vP; flat in vec4 vB; flat in mat3 vG; out vec4 sale; uniform vec3 uColor[9], uPano, uFondo; uniform float uEstilo; uniform sampler2D uNumeros; ${LUCES}
void main(){
  vec3 u = normalize(vP - uOjo), o = uOjo - vB.xyz; float b = dot(o, u), c = dot(o, o) - ${(R * R).toFixed(9)}, disc = b * b - c;
  // El borde se suaviza con la distancia real a la silueta.
  float borde = sqrt(max(dot(o, o) - b * b, 0.)), px = fwidth(borde), a = smoothstep(${R.toFixed(6)} + px * .5, ${R.toFixed(6)} - px * .9, borde); if (a < .01) discard;
  vec3 p = uOjo + u * (-b - sqrt(max(disc, 0.))), n = normalize(p - vB.xyz), l = n * vG; int k = int(vB.w + .5);
  vec3 base = uColor[0]; float e = fwidth(l.x) + 1e-4;
  if (k == 0) { float m = max(max(abs(l.x), abs(l.y)), abs(l.z)); base = mix(base, vec3(.62, .05, .06), smoothstep(.985 - e, .985 + e, m)); }
  else {
    vec3 tinta = uColor[k > 8 ? k - 8 : k]; float ez = fwidth(l.z) + 1e-4;
    // Las vetas del mármol giran con la bola: salen de su propia superficie, no de la mesa.
    if (uEstilo > .5 && uEstilo < 1.5) { vec2 m = l.xy * 2.6 + l.z * vec2(1.7, -2.1) + float(k) * 3.7; float q = ruido(m) + .5 * ruido(m * 2.3), veta = 1. - smoothstep(0., .16, abs(q - .74)); tinta = mix(tinta * (.62 + .6 * q), vec3(.86, .82, .74), veta * .55); }
    base = k > 8 ? mix(tinta, uFondo, smoothstep(.56 - ez, .56 + ez, abs(l.z))) : tinta;
    float r = acos(clamp(abs(l.x), 0., 1.)), er = fwidth(r) + 1e-4, circ = smoothstep(.53 + er, .53 - er, r);
    vec2 uv = vec2(l.y * sign(l.x), l.z) / .92; float i = float(k); vec2 celda = vec2(mod(i, 4.), floor(i / 4.));
    float t = textureLod(uNumeros, (celda + clamp(vec2(uv.x, -uv.y) + .5, .02, .98)) / 4., clamp(log2(max(length(dFdx(uv)), length(dFdy(uv))) * 128.) - .6, 0., 4.)).r; t = smoothstep(.12, .62, t);
    base = mix(base, mix(uColor[0], vec3(.02), t * step(r, .53)), circ);
  }
  vec3 v = -u, r = reflect(u, n); float nv = max(dot(n, v), 0.), fr = .04 + .96 * pow(1. - nv, 5.), suelo = clamp(.5 - .5 * n.z, 0., 1.);
  vec3 luz = base * (luzEn(p, n) * 2.5 * CALOR + sala() * 1.05 * (.6 + .4 * n.z) + uPano * suelo * 1.05);
  luz *= mix(1., .32 + .68 * smoothstep(-1., .35, n.z), .8);
  if (uEstilo > 1.5 && k > 0) luz += base * .2;
  luz += tubo(p, r, vec2(.6, .34), .3) * (fr * 9. + .3); luz += fr * (r.z > 0. ? mix(vec3(.035, .05, .09), vec3(.7, .72, .75), uDia) : uPano * 1.4);
  sale = vec4(revelar(luz) * a, a);
}`;
const VS_TACO = `${CABEZA}
layout(location=0) in vec2 aAro; layout(location=1) in float aLargo; uniform vec3 uPunta, uEje; out vec3 vP; out vec3 vN; out float vL; out vec2 vA;
void main(){ vec3 x = normalize(cross(uEje, vec3(0., 0., 1.))), y = cross(x, uEje); float g = mix(.0062, .0145, clamp(aLargo / 1.45, 0., 1.)); vN = x * aAro.x + y * aAro.y; vP = uPunta - uEje * aLargo + vN * g; vL = aLargo; vA = aAro; gl_Position = uVP * vec4(vP, 1.); }`;
const FS_TACO = `${CABEZA}
in vec3 vP; in vec3 vN; in float vL; in vec2 vA; out vec4 sale; uniform vec3 uVara[2], uMango[2], uAnillo; uniform int uDibujo; ${LUCES}
void main(){
  vec3 n = normalize(vN), v = normalize(uOjo - vP), c = mix(uVara[0], uVara[1], ruido(vec2(vL * 9., n.x * 6.))); float vuelta = atan(vA.y, vA.x) / 6.2831853;
  if (vL < .012) c = vec3(.06, .22, .5); else if (vL < .034) c = vec3(.86, .83, .74);
  else if (uDibujo == 1) { // Cuatro puntas de la madera del mango entran en la vara, con un filete claro.
    float w = abs(fract(vuelta * 4.) - .5) * 2., hasta = .62 + w * .34; c = mix(c, uAnillo, step(hasta - .014, vL)); if (vL > hasta) c = mix(uMango[0], uMango[1], ruido(vec2(vL * 7., vuelta * 24.)));
    if ((vL > 1.06 && vL < 1.072) || (vL > 1.3 && vL < 1.312)) c = uAnillo; }
  else if (vL > .82) {
    if (uDibujo == 2) { vec2 q = vec2(vL * 60., vuelta * 16.); c = mix(uMango[0], uMango[1], step(.5, fract((floor(q.x) + floor(q.y)) * .5)) * (.55 + .45 * fract(q.x))); }
    else if (uDibujo == 3) c = mix(uMango[0], uVara[1], step(.8, fract(vL * 7. + vuelta)));
    else c = mix(uMango[0], uMango[1], step(.5, fract(vL * 160.)) * step(1., vL) * step(vL, 1.24));
    if (vL < .85 || (vL > .985 && vL < 1.) || (vL > 1.24 && vL < 1.255)) c = uAnillo; }
  vec3 r = reflect(-v, n); float fr = .05 + .95 * pow(1. - max(dot(n, v), 0.), 5.); sale = vec4(revelar(c * (luzEn(vP, n) * 2.5 * CALOR + sala() * 1.3) + CALOR * tubo(vP, r, vec2(.92, .13), .05) * (fr * 5. + .2)), 1.);
}`;

export interface Orilla { arriba: number; abajo: number; izquierda: number; derecha: number }

export class Dibujo {
    private readonly gl: WebGL2RenderingContext;
    private readonly prog: Record<"mesa" | "sombra" | "guia" | "bola" | "taco", Programa>;
    private readonly vao: Record<"mesa" | "sombra" | "guia" | "bola" | "taco", WebGLVertexArrayObject>;
    private readonly porBola: WebGLBuffer; private nMesa = 0; private nTaco = 0;
    private readonly giros: Float64Array[] = []; private readonly visto = Array.from({ length: 16 }, () => ({ x: 0, y: 0, z: R, cae: -1, dx: 0, dy: 0 }));
    private W = 2; private H = 2; private calidad = 1; private pose: Pose | null = null; private orilla: Orilla = { arriba: 0, abajo: 0, izquierda: 0, derecha: 0 };
    private pano: V3 = [0.01, 0.2, 0.09]; private dia = 0; private temporada: string | null = null; private ropa: Vestido = vestir(DE_FABRICA); private general: { clave: string; pose: Pose } | null = null;
    /** ¿La cámara, una bola que cae o el paso del día siguen moviéndose? */
    movida = true; retrato = false;

    constructor(readonly lienzo: HTMLCanvasElement, private readonly quieto: boolean) {
        const gl = lienzo.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
        if (!gl) throw new Error("sin WebGL 2");
        this.gl = gl;
        const prog = (vs: string, fs: string) => programa(gl, vs, fs);
        this.prog = { mesa: prog(VS_MESA, FS_MESA), sombra: prog(VS_SOMBRA, FS_SOMBRA), guia: prog(VS_GUIA, FS_GUIA), bola: prog(VS_BOLA, FS_BOLA), taco: prog(VS_TACO, FS_TACO) };
        const buf = (d: Float32Array, uso: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, uso); return b; };
        const vao = (f: () => void) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
        const attr = (i: number, n: number, paso: number, desde: number, cada = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, paso * 4, desde * 4); if (cada) gl.vertexAttribDivisor(i, cada); };
        const malla = armarMesa(); this.nMesa = malla.length / 7;
        const cuadrado = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); this.porBola = buf(new Float32Array(16 * 13), gl.DYNAMIC_DRAW);
        const taco: number[] = []; const largos = [0, 0.012, 0.0121, 0.034, 0.0341, 0.82, 0.8201, 1.45], N = 20;
        for (let i = 0; i + 1 < largos.length; i++) for (let k = 0; k < N; k++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const g = ((k + a) / N) * 2 * Math.PI; taco.push(Math.cos(g), Math.sin(g), largos[i + b]); }
        this.nTaco = taco.length / 3;
        this.vao = {
            mesa: vao(() => { buf(malla); attr(0, 3, 7, 0); attr(1, 3, 7, 3); attr(2, 1, 7, 6); }),
            guia: vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, cuadrado); attr(0, 2, 2, 0); }),
            sombra: vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, cuadrado); attr(0, 2, 2, 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.porBola); attr(1, 4, 13, 0, 1); }),
            bola: vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, cuadrado); attr(0, 2, 2, 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.porBola); attr(1, 4, 13, 0, 1); attr(2, 3, 13, 4, 1); attr(3, 3, 13, 7, 1); attr(4, 3, 13, 10, 1); }),
            taco: vao(() => { buf(new Float32Array(taco)); attr(0, 2, 3, 0); attr(1, 1, 3, 2); }),
        };
        this.numeros();
        gl.useProgram(this.prog.mesa.p); gl.uniform3fv(this.prog.mesa.u("uTronera"), TRONERAS.flatMap((t) => [t.x, t.y, 0.062]));
        for (let i = 0; i < 16; i++) this.giros.push(girado(i));
        this.vestir(this.ropa);
    }
    /** Cambia el paño, la madera, el taco y las bolas. Solo colores: la mesa y la física son las mismas. */
    vestir(v: Vestido) {
        const gl = this.gl, con = (n: "mesa" | "bola" | "taco") => { gl.useProgram(this.prog[n].p); return this.prog[n].u; }; this.ropa = v;
        let u = con("mesa"); gl.uniform3fv(u("uVeta"), v.madera.veta.flat()); gl.uniform3fv(u("uRombo"), v.madera.rombo); gl.uniform1f(u("uPulido"), v.madera.brillo);
        u = con("bola"); gl.uniform3fv(u("uColor"), v.bolas.tonos.flatMap(lin)); gl.uniform3fv(u("uFondo"), lin(v.bolas.fondo)); gl.uniform1f(u("uEstilo"), v.bolas.estilo);
        u = con("taco"); gl.uniform3fv(u("uVara"), v.taco.vara.flat()); gl.uniform3fv(u("uMango"), v.taco.mango.flat()); gl.uniform3fv(u("uAnillo"), v.taco.anillo); gl.uniform1i(u("uDibujo"), v.taco.dibujo);
        this.tenir();
    }
    private tenir() { this.pano = lin(this.ropa.pano.color ?? PANO[this.temporada ?? "base"] ?? PANO.base).map((c) => c * 0.38) as V3; this.movida = true; }
    /** Los números de las bolas, dibujados una vez en una lámina de 4 × 4. */
    private numeros() {
        const gl = this.gl, c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d")!;
        x.fillStyle = "#000"; x.fillRect(0, 0, 512, 512); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "alphabetic";
        for (let i = 1; i < 16; i++) { x.font = `800 ${i > 9 ? 88 : 104}px ui-sans-serif, system-ui, sans-serif`; const cx = (i % 4) * 128 + 64, cy = Math.floor(i / 4) * 128 + 64 + (i > 9 ? 31 : 36); x.fillText(String(i), cx, cy); if (i === 6 || i === 9) x.fillRect(cx - 25, cy + 6, 50, 8); }
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    ambiente(noche: boolean, temporada: Temporada | string | null) { this.dia = noche ? 0 : 1; this.temporada = temporada; this.tenir(); }
    medir(ancho: number, alto: number, orilla: Orilla) {
        const igual = this.W === ancho && this.H === alto; this.W = ancho; this.H = alto; this.orilla = orilla; this.retrato = alto > ancho * 1.02;
        // Si solo cambió lo que tapan los controles, la cámara se acomoda desde donde está.
        this.general = null; if (!igual) this.pose = null; this.movida = true;
    }
    /** Cambiar de tamaño borra el lienzo, y se vería un cuadro negro: se hace solo al empezar a pintar. */
    private resolver() {
        const dpr = nitidez(this.W, this.H) * this.calidad, w = Math.max(2, Math.round(this.W * dpr)), h = Math.max(2, Math.round(this.H * dpr)); if (this.lienzo.width !== w || this.lienzo.height !== h) { this.lienzo.width = w; this.lienzo.height = h; }
    }
    /** Si el equipo no alcanza, se baja la resolución antes que los cuadros. Devuelve si todavía quedaba de dónde bajar. */
    aliviar(): boolean { if (this.calidad < 0.5) return false; this.calidad *= 0.8; this.movida = true; return true; }
    /** La mesa entera, tan cerca como quepa entre los controles. */
    private desdeArriba(): Pose {
        const clave = `${this.W}x${this.H}`; if (this.general?.clave === clave) return this.general.pose;
        const o = this.orilla, tan = 0.36, elev = this.retrato ? 1.25 : 1.1, hacia: V3 = this.retrato ? [-Math.cos(elev), 0, Math.sin(elev)] : [0, -Math.cos(elev), Math.sin(elev)], arriba: V3 = this.retrato ? [1, 0, 0] : [0, 1, 0];
        const util = [(this.W - o.izquierda - o.derecha) / this.W, (this.H - o.arriba - o.abajo) / this.H]; let cerca = 1, lejos = 14, pose!: Pose;
        for (let i = 0; i < 24; i++) {
            const d = (cerca + lejos) / 2; pose = { ojo: [hacia[0] * d, hacia[1] * d, hacia[2] * d], mira: [0, 0, 0], arriba, tan, ox: 0, oy: 0 };
            const b = base(pose), l = [Infinity, -Infinity, Infinity, -Infinity];
            for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [0.05, -0.06]) { const v = resta([x * (MX + 0.16), y * (MY + 0.16), z], pose.ojo), w = -punto(v, b.z), X = punto(v, b.x) / (w * tan * (this.W / this.H)), Y = punto(v, b.y) / (w * tan); l[0] = Math.min(l[0], X); l[1] = Math.max(l[1], X); l[2] = Math.min(l[2], Y); l[3] = Math.max(l[3], Y); }
            if ((l[1] - l[0]) / 2 > util[0] || (l[3] - l[2]) / 2 > util[1]) cerca = d; else lejos = d;
            pose.ox = (o.izquierda - o.derecha) / this.W - (l[0] + l[1]) / 2; pose.oy = (o.abajo - o.arriba) / this.H - (l[2] + l[3]) / 2;
        }
        this.general = { clave, pose }; return pose;
    }
    private desdeElTaco(v: Vista, b: Bola): Pose {
        const lejos = this.retrato ? 0.62 : 0.74, z = this.retrato ? 0.44 : 0.36;
        return { ojo: [b.x - v.dx * lejos, b.y - v.dy * lejos, z], mira: [b.x + v.dx * 0.12, b.y + v.dy * 0.12, 0], arriba: [0, 0, 1], tan: this.retrato ? 0.62 : 0.44, ox: 0, oy: (this.orilla.abajo - this.orilla.arriba) / this.H };
    }
    private deCerca(bolas: readonly Bola[]): Pose {
        const l = bolas.filter((b) => !b.fuera), vecinas = (a: Bola) => l.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.3), junto = l.map(vecinas).sort((a, b) => b.length - a.length)[0] ?? bolas.slice(0, 1);
        const x = junto.reduce((t, b) => t + b.x, 0) / junto.length, y = junto.reduce((t, b) => t + b.y, 0) / junto.length, o = this.orilla, d = this.retrato ? 0.86 : 0.74;
        // Desde el lado del centro de la mesa, para que detrás de las bolas quede paño y no el piso.
        const s = x > 0 ? 1 : -1;
        return { ojo: [x - s * 0.62 * d, y - 0.42 * d, 0.62 * d], mira: [x, y, 0], arriba: [0, 0, 1], tan: this.retrato ? 0.42 : 0.36, ox: (o.izquierda - o.derecha) / this.W, oy: (o.abajo - o.arriba) / this.H };
    }
    /** Hace rodar las bolas lo que avanzó el juego en este cuadro. */
    rodar(bolas: readonly Bola[], dt: number) {
        bolas.forEach((b, i) => {
            const w = Math.hypot(b.wx, b.wy, b.wz); if (b.fuera || w < 1e-4) return;
            const a = (w * dt) / 2, s = Math.sin(a) / w, q = [Math.cos(a), b.wx * s, b.wy * s, b.wz * s], p = this.giros[i];
            const r = [q[0] * p[0] - q[1] * p[1] - q[2] * p[2] - q[3] * p[3], q[0] * p[1] + q[1] * p[0] + q[2] * p[3] - q[3] * p[2], q[0] * p[2] - q[1] * p[3] + q[2] * p[0] + q[3] * p[1], q[0] * p[3] + q[1] * p[2] - q[2] * p[1] + q[3] * p[0]], l = Math.hypot(...r);
            for (let k = 0; k < 4; k++) p[k] = r[k] / l;
        });
    }
    /** Mesa nueva: las bolas aparecen en su lugar, sin caer ni viajar. */
    reponer() { this.visto.forEach((v) => { v.cae = -1; }); this.giros.forEach((g, i) => g.set(girado(i))); this.movida = true; }

    pintar(bolas: readonly Bola[], v: Vista, dt: number, ms: number) {
        const gl = this.gl; if (gl.isContextLost()) return; this.resolver();
        this.movida = false;
        const meta = v.cerca ? this.deCerca(bolas) : v.camara === "taco" ? this.desdeElTaco(v, bolas[0]) : this.desdeArriba();
        if (!this.pose || this.quieto) this.pose = meta;
        else { this.pose = mezclar(this.pose, meta, 1 - Math.exp(-dt * 7)); if (Math.hypot(...resta(this.pose.ojo, meta.ojo)) + Math.hypot(...resta(this.pose.mira, meta.mira)) > 0.002) this.movida = true; else this.pose = meta; }
        const p = this.pose, b = base(p), asp = this.W / this.H, cerca = 0.05, lejos = 30, A = -(lejos + cerca) / (lejos - cerca), B = (-2 * lejos * cerca) / (lejos - cerca), sx = 1 / (p.tan * asp), sy = 1 / p.tan;
        const t = [-punto(b.x, p.ojo), -punto(b.y, p.ojo), -punto(b.z, p.ojo)], VP = new Float32Array(16);
        for (let c = 0; c < 4; c++) { const [x, y, z] = c < 3 ? [b.x[c], b.y[c], b.z[c]] : t, w = c < 3 ? -b.z[c] : -t[2]; VP[c * 4] = x * sx + p.ox * w; VP[c * 4 + 1] = y * sy + p.oy * w; VP[c * 4 + 2] = z * A + (c === 3 ? B : 0); VP[c * 4 + 3] = w; }
        const usar = (n: keyof Dibujo["prog"]) => { const q = this.prog[n]; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u("uVP"), false, VP); gl.uniform3fv(q.u("uOjo"), p.ojo); gl.uniform1f(q.u("uExpo"), this.dia ? 1.08 : 1); gl.uniform1f(q.u("uDia"), this.dia); gl.bindVertexArray(this.vao[n]); return q.u; };

        gl.viewport(0, 0, this.lienzo.width, this.lienzo.height); const f = this.dia ? [0.66, 0.62, 0.57] : [0.055, 0.068, 0.1]; gl.clearColor(f[0], f[1], f[2], 1); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        let u = usar("mesa"); gl.uniform3fv(u("uPano"), this.pano); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.drawArrays(gl.TRIANGLES, 0, this.nMesa); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

        // Las bolas a la vista, de lejos a cerca: el borde suavizado se mezcla con lo que hay detrás.
        const orden: { i: number; x: number; y: number; z: number; d: number }[] = [];
        bolas.forEach((q, i) => {
            const s = this.visto[i];
            if (!q.fuera) { const alza = i === 0 && v.mano ? 0.012 : 0; Object.assign(s, { x: q.x, y: q.y, z: R + alza, cae: -1, dx: q.vx, dy: q.vy }); }
            else { if (s.cae < 0) s.cae = s.z < -0.1 ? 1 : 0; if (s.cae >= 1) return; s.cae += dt; const k = Math.min(1, s.cae * 9); s.x += (q.x - s.x) * k; s.y += (q.y - s.y) * k; s.z = R - 5.5 * s.cae * s.cae; if (s.z < -0.12) { s.cae = 1; s.z = -1; return; } this.movida = true; }
            orden.push({ i, x: s.x, y: s.y, z: s.z, d: punto(resta([s.x, s.y, s.z], p.ojo), b.z) });
        });
        orden.sort((a, c) => a.d - c.d);
        const datos = new Float32Array(orden.length * 13);
        orden.forEach((o, k) => { const [w, x, y, z] = this.giros[o.i]; datos.set([o.x, o.y, o.z, o.i, 1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)], k * 13); });
        gl.bindBuffer(gl.ARRAY_BUFFER, this.porBola); gl.bufferSubData(gl.ARRAY_BUFFER, 0, datos);

        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        usar("sombra"); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, orden.length);
        const c = v.exhibe ? { ...bolas[0], x: v.exhibe[0], y: v.exhibe[1] } : bolas[0], eje = this.eje(v, c), atras = R + 0.012 + (v.taco ?? 0) * 0.26;
        u = usar("guia"); const g = v.guia;
        gl.uniform4fv(u("uDe"), g ? [c.x, c.y, g.x, g.y] : [9, 9, 9, 9]); gl.uniform4fv(u("uSale"), [...(g?.sale ?? [0, 0]), ...(g?.sigue ?? [0, 0])]); gl.uniform1f(u("uVale"), g && !g.vale ? 0 : 1); gl.uniform1f(u("uLinea"), v.linea ? 1 : 0); gl.uniform1f(u("uT"), this.quieto ? 0 : ms / 1000);
        gl.uniform4fv(u("uTaco"), v.taco === null ? [9, 9, 9, 9] : [c.x - v.dx * (atras + 0.02), c.y - v.dy * (atras + 0.02), c.x - v.dx * (atras + 1.4), c.y - v.dy * (atras + 1.4)]);
        gl.uniform1f(u("uAncho"), (this.pose.tan * 2 * Math.hypot(...p.ojo)) / this.H); const marcas = v.marca.flatMap((n) => { const q = bolas[n]; return q && !q.fuera ? [q.x, q.y, 0.75, 0] : []; }).slice(0, 32);
        gl.uniform1i(u("uMarcas"), marcas.length / 4); if (marcas.length) gl.uniform4fv(u("uMarca"), marcas); 
        gl.uniform1f(u("uZ"), 0.0012); gl.uniform1f(u("uPiso"), 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        // Las guías y los aros van a la altura del centro de las bolas: en el paño, vistos en perspectiva, quedaban corridos de su bola.
        // Desde el taco se mira casi a ras de mesa, y ahí sí van en el paño.
        const alza = Math.max(0, Math.min(1, ((p.ojo[2] - p.mira[2]) / Math.hypot(...resta(p.ojo, p.mira)) - 0.5) / 0.3)); if (alza > 0.9) gl.disable(gl.DEPTH_TEST);
        gl.uniform1f(u("uZ"), 0.0012 + (R - 0.0012) * alza); gl.uniform1f(u("uPiso"), 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true); u = usar("bola"); gl.uniform3fv(u("uPano"), this.pano); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, orden.length);
        if (v.taco !== null) { gl.disable(gl.BLEND); u = usar("taco"); gl.uniform3fv(u("uEje"), eje); const lx = v.dy * v.lado * R * 0.5, ly = -v.dx * v.lado * R * 0.5; gl.uniform3fv(u("uPunta"), [c.x - eje[0] * atras + lx, c.y - eje[1] * atras + ly, R + v.alto * R * 0.5 - eje[2] * atras]); gl.drawArrays(gl.TRIANGLES, 0, this.nTaco); }
        gl.bindVertexArray(null);
    }
    /** El taco se levanta lo justo para pasar sobre la banda que tiene detrás. */
    private eje(v: Vista, c: Bola): V3 {
        const lx = v.dx ? (v.dx > 0 ? c.x + MX : MX - c.x) / Math.abs(v.dx) : 9, ly = v.dy ? (v.dy > 0 ? c.y + MY : MY - c.y) / Math.abs(v.dy) : 9, h = Math.max(0.05, Math.min(lx, ly) + 0.01), sube = Math.max(0.07, (0.056 - R - v.alto * R * 0.5) / h), l = Math.hypot(1, sube);
        return [v.dx / l, v.dy / l, -sube / l];
    }
    /** De la pantalla (píxeles del lienzo) al paño. */
    haciaMesa(px: number, py: number): [number, number] {
        const p = this.pose ?? this.desdeArriba(), b = base(p), X = ((px / this.W) * 2 - 1 - p.ox) * p.tan * (this.W / this.H), Y = (1 - (py / this.H) * 2 - p.oy) * p.tan, d: V3 = [b.x[0] * X + b.y[0] * Y - b.z[0], b.x[1] * X + b.y[1] * Y - b.z[1], b.x[2] * X + b.y[2] * Y - b.z[2]];
        const t = d[2] < -1e-3 ? (R - p.ojo[2]) / d[2] : 20; return [p.ojo[0] + d[0] * t, p.ojo[1] + d[1] * t];
    }
    /** Del paño a la pantalla: para las pruebas y para colgar avisos sobre una bola. */
    haciaPantalla(x: number, y: number): [number, number] {
        const p = this.pose ?? this.desdeArriba(), b = base(p), v = resta([x, y, R], p.ojo), w = -punto(v, b.z);
        return [((punto(v, b.x) / (w * p.tan * (this.W / this.H)) + p.ox + 1) / 2) * this.W, ((1 - punto(v, b.y) / (w * p.tan) - p.oy) / 2) * this.H];
    }
}
/** Cada bola parte con su número hacia arriba y un poco de lado, distinta de las demás. */
function girado(i: number): Float64Array {
    const a = 0.35 + ((i * 7) % 5) * 0.16, g = i * 2.4, c = Math.cos(Math.PI / 4 + 0), s = Math.sin(Math.PI / 4 + 0);
    // Primero el número (eje x) hacia arriba; después se inclina `a` hacia el lado `g`.
    const q = [c, 0, -s, 0], ca = Math.cos(a / 2), sa = Math.sin(a / 2), r = [ca, Math.cos(g) * sa, Math.sin(g) * sa, 0];
    return new Float64Array([r[0] * q[0] - r[1] * q[1] - r[2] * q[2], r[0] * q[1] + r[1] * q[0] + r[2] * q[3] - r[3] * q[2], r[0] * q[2] - r[1] * q[3] + r[2] * q[0] + r[3] * q[1], r[0] * q[3] + r[1] * q[2] - r[2] * q[1] + r[3] * q[0]]);
}

/** La mesa: paño, gomas, marco de madera, troneras y piso. Siete números por vértice: posición, normal y material. */
function armarMesa(): Float32Array {
    const l: number[] = [];
    const tri = (a: V3, b: V3, c: V3, m: number, hacia?: V3) => { let n = uno(cruz(resta(b, a), resta(c, a))); let [p, q] = [b, c]; if (hacia && punto(n, hacia) < 0) { n = [-n[0], -n[1], -n[2]]; [p, q] = [c, b]; } for (const v of [a, p, q]) l.push(...v, ...n, m); };
    const cuad = (a: V3, b: V3, c: V3, d: V3, m: number, hacia?: V3) => { tri(a, b, c, m, hacia); tri(a, c, d, m, hacia); };
    const UP: V3 = [0, 0, 1], FX = MX + 0.05, FY = MY + 0.05, OX = MX + 0.152, OY = MY + 0.152, Z = 0.043;
    cuad([-FX, -FY, 0], [FX, -FY, 0], [FX, FY, 0], [-FX, FY, 0], 0, UP);
    // Las gomas: filo a la altura del centro de la bola, techo hacia la madera y vientre hacia el paño.
    for (const f of FILOS) {
        if (f.largo < 0.1) continue;
        const fuera: V3 = [-f.nx, -f.ny, 0], hondo = 0.05, puntas = [[f.ax, f.ay], [f.bx, f.by]].map(([x, y]) => {
            const lab = FILOS.find((g) => g.largo < 0.1 && Math.hypot(g.ax - x, g.ay - y) < 1e-6)!, k = hondo / Math.abs((lab.bx - lab.ax) * fuera[0] + (lab.by - lab.ay) * fuera[1]);
            return { x, y, bx: x + (lab.bx - lab.ax) * k, by: y + (lab.by - lab.ay) * k };
        });
        const [a, b] = puntas, dentro: V3 = [f.nx, f.ny, 0];
        cuad([a.x, a.y, 0.036], [b.x, b.y, 0.036], [b.bx, b.by, Z], [a.bx, a.by, Z], 1, UP);
        cuad([a.x, a.y, 0.036], [b.x, b.y, 0.036], [b.x - f.nx * 0.003, b.y - f.ny * 0.003, 0.027], [a.x - f.nx * 0.003, a.y - f.ny * 0.003, 0.027], 1, dentro);
        cuad([a.x - f.nx * 0.003, a.y - f.ny * 0.003, 0.027], [b.x - f.nx * 0.003, b.y - f.ny * 0.003, 0.027], [b.x - f.nx * 0.02, b.y - f.ny * 0.02, 0], [a.x - f.nx * 0.02, a.y - f.ny * 0.02, 0], 1, dentro);
        for (const [p, o] of [[a, b], [b, a]]) { const lado: V3 = [p.x - o.x, p.y - o.y, 0]; cuad([p.x, p.y, 0.036], [p.bx, p.by, Z], [p.bx, p.by, 0], [p.x - f.nx * 0.02, p.y - f.ny * 0.02, 0], 1, lado); }
    }
    // El marco: cuatro tablas con el canto biselado y el faldón.
    const b = 0.012;
    for (const s of [1, -1]) {
        cuad([-OX + b, s * FY, Z], [OX - b, s * FY, Z], [OX - b, s * (OY - b), Z], [-OX + b, s * (OY - b), Z], 2, UP);
        cuad([s * FX, -FY, Z], [s * (OX - b), -FY, Z], [s * (OX - b), FY, Z], [s * FX, FY, Z], 2, UP);
        cuad([-OX + b, s * (OY - b), Z], [OX - b, s * (OY - b), Z], [OX, s * OY, Z - b], [-OX, s * OY, Z - b], 2, [0, s, 1]);
        cuad([s * (OX - b), -OY + b, Z], [s * (OX - b), OY - b, Z], [s * OX, OY, Z - b], [s * OX, -OY, Z - b], 2, [s, 0, 1]);
        cuad([-OX, s * OY, Z - b], [OX, s * OY, Z - b], [OX, s * OY, -0.15], [-OX, s * OY, -0.15], 5, [0, s, 0]);
        cuad([s * OX, -OY, Z - b], [s * OX, OY, Z - b], [s * OX, OY, -0.15], [s * OX, -OY, -0.15], 5, [s, 0, 0]);
    }
    // Las troneras: el tubo por dentro y el fondo.
    for (const t of TRONERAS) { const N = 28, r = 0.064; for (let i = 0; i < N; i++) { const [g, h] = [i, i + 1].map((k) => (k / N) * 2 * Math.PI), p = (a: number, z: number): V3 => [t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, z]; const m = p((g + h) / 2, 0), borde = Math.abs(m[0]) < MX + 0.024 && Math.abs(m[1]) < MY + 0.024 ? 0 : Z; cuad(p(g, borde), p(h, borde), p(h, -0.13), p(g, -0.13), 3, [-Math.cos(g), -Math.sin(g), 0]); tri([t.x, t.y, -0.13], p(g, -0.13), p(h, -0.13), 3, UP); } }
    const X = SALA_X, Y = SALA_Y, P = -0.82, T = 2.1; cuad([-X, -Y, P], [X, -Y, P], [X, Y, P], [-X, Y, P], 4, UP);
    for (const s of [1, -1]) { cuad([-X, s * Y, P], [X, s * Y, P], [X, s * Y, T], [-X, s * Y, T], 6, [0, -s, 0]); cuad([s * X, -Y, P], [s * X, Y, P], [s * X, Y, T], [s * X, -Y, T], 6, [-s, 0, 0]); }
    return new Float32Array(l);
}
