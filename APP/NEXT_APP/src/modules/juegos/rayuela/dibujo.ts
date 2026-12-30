import type { Temporada } from "@/modules/temporadas/calendario";
import { nitidez } from "../comun/nitidez";
import { base, matriz, programa, type Pose, type Programa, type V3 } from "../comun/tresd";
import { AMPOLLETAS_EN, cancha, LAMPARA, M, tejo, TUBOS } from "./modelo";
import { ALTO, DISTANCIA as D, falta, greda, LADO, R, type Suceso, type Tejo } from "./motor";

/**
 * La cancha de rayuela en 3D con WebGL 2 a mano. La cámara se para donde se pararía quien lanza, sigue al tejo en el aire y
 * termina sobre el cajón; mientras se apunta, un recuadro muestra el cajón de cerca. Con menos movimiento, la cámara se queda quieta.
 */
export const EQUIPO = ["#12a594", "#ef5a2f"] as const;
/** Las tablas del cajón cambian con la temporada, como el resto del sitio. */
const TABLAS: Record<string, string> = { base: "#22507a", navidad: "#8e1f2f", "anio-nuevo": "#22306b", "fiestas-patrias": "#1b4a97", halloween: "#4b2f74", pascua: "#2f7f78", "san-valentin": "#9c2f55" };
/** Y las ampolletas también. */
const AMPOLLETAS: Record<string, readonly string[]> = { base: ["#ffd08a"], navidad: ["#ff5a4a", "#ffd08a", "#4fd07a"], "anio-nuevo": ["#ffd08a", "#fff1d6", "#8fb8ff"], "fiestas-patrias": ["#ff4b4b", "#fff4e6", "#5b8cff"], halloween: ["#ff9a3c", "#a878ff"], pascua: ["#ffb3c7", "#bfe8b0", "#ffe39a"], "san-valentin": ["#ff7a9c", "#ffd3dd"] };
const lin = (h: string): V3 => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as V3;
const HUELLAS = 14;
/** De dónde viene el sol de la tarde, igual para toda la cancha. */
const SOL: V3 = [-0.581, -0.412, 0.701];

const CABEZA = `#version 300 es
precision highp float; precision highp int; uniform mat4 uVP; uniform vec3 uOjo; uniform float uDia; uniform float uReloj;
`;
const COMUN = `
uniform vec3 uFoco, uLuces[3]; uniform float uCuantas;
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
float nube(vec2 p){ return ruido(p) * .5 + ruido(p * 2.03 + 7.1) * .25 + ruido(p * 4.01 + 3.7) * .15 + ruido(p * 8.1) * .1; }
vec3 revelar(vec3 c){ c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
/* Las cumbres: ruido plegado, que deja aristas en vez de lomas. */
float filo(float a){ float s = 0., k = .5, f = 2.4; for (int i = 0; i < 5; i++) { float n = 1. - abs(2. * ruido(vec2(a * f + 5.3, f)) - 1.); s += n * n * k; f *= 2.07; k *= .5; } return s; }
/* El cielo de una tarde de verano, o la noche despejada, con la cordillera al fondo. */
vec3 cielo(vec3 d){
  float h = d.z / max(.001, length(d.xy)), a = atan(d.x, d.y);
  vec3 dia = mix(vec3(.78, .6, .42), vec3(.085, .25, .58), smoothstep(-.04, .46, h)), noche = mix(vec3(.105, .085, .15), vec3(.008, .013, .035), smoothstep(-.02, .5, h));
  float sol = max(0., dot(normalize(d), normalize(vec3(-.62, .74, .3)))); dia += vec3(1., .66, .34) * (pow(sol, 7.) * .3 + pow(sol, 900.) * 6.);
  float n = nube(vec2(a * 3.2 + uReloj * .004, h * 9.)); dia = mix(dia, vec3(.95, .8, .68), smoothstep(.6, .86, n) * smoothstep(.16, .34, h) * .5);
  vec2 e = vec2(a, h) * 130., ce = floor(e); float grande = azar(ce + 17.3), estrella = step(.968, azar(ce)) * smoothstep(max(.05 + .15 * grande * grande, fwidth(e.y) * .8), 0., length(fract(e) - .25 - .5 * vec2(azar(ce + 5.1), azar(ce + 9.7)))); noche += estrella * vec3(.8, .85, 1.) * (.5 + 1.3 * grande) * (.8 + .2 * sin(uReloj * 1.7 + grande * 40.)) * smoothstep(.1, .3, h);
  noche += vec3(.9, .92, .85) * smoothstep(.052, .047, length(vec2(a - .52, h - .4))) * (.75 + .25 * ruido(vec2(a, h) * 60.));
  vec3 c = mix(noche, dia, uDia);
  float w = fwidth(h) + .0008, cerro = .04 + .13 * filo(a), falda = filo(a + .035) - filo(a);
  float canal = ruido(vec2(a * 46. + h * 64., h * 52. - a * 17.)) * .6 + ruido(vec2(a * 110. - h * 70., h * 90. + a * 30.)) * .4, luzCerro = clamp(.55 + falda * 5. + (canal - .5) * .55, 0., 1.), nieve = smoothstep(.42, .7, h / cerro + (canal - .5) * .5);
  vec3 roca = mix(vec3(.022, .024, .05), mix(vec3(.085, .09, .19), vec3(.36, .25, .26), luzCerro), uDia), blanco = mix(vec3(.05, .058, .105) + .09 * luzCerro, mix(vec3(.36, .4, .6), vec3(1.15, .92, .78), luzCerro), uDia);
  c = mix(c, mix(mix(roca, blanco, nieve), c, .12), smoothstep(cerro + w, cerro - w, h));
  float loma = .008 + .042 * nube(vec2(a * 4.4 + 11., 2.)); c = mix(c, mix(vec3(.012, .016, .022), mix(vec3(.06, .085, .05), vec3(.15, .145, .07), nube(vec2(a * 30., h * 90.))), uDia), smoothstep(loma + w, loma - w, h));
  return c;
}`;
const VS = `${CABEZA}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aQue; layout(location=3) in vec4 aTejo; layout(location=4) in vec3 aGiro;
uniform float uEsTejo, uGrosor, uTiembla, uMece;
out vec3 vP; out vec3 vN; out vec3 vL; flat out int vM; flat out float vE;
void main(){
  vec3 p = aPos, n = aNor; vM = int(aQue.x + .5); vE = aQue.y; vL = aPos;
  if (uEsTejo > .5) {
    float c = cos(aGiro.x), s = sin(aGiro.x), a = cos(aGiro.y), b = sin(aGiro.y);
    p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
    p.xy = vec2(p.x * a - p.y * b, p.x * b + p.y * a); n.xy = vec2(n.x * a - n.y * b, n.x * b + n.y * a); p = p * aGiro.z + aTejo.xyz; vE = aTejo.w;
  } else if (vM == ${M.lienza}) {
    // Tiene el grueso de un cáñamo de cerca; de lejos, lo justo para verse. Tiembla cuando un tejo la toca.
    p += n * max(.0032, distance(aPos, uOjo) * uGrosor); p.z += uTiembla * sin(3.14159 * (aPos.x / 1.2 + .5)) * sin(uReloj * 70.);
  } else if (vM == ${M.pasto}) p.xy += vec2(.9, .4) * aPos.z * uMece * .16 * sin(uReloj * 1.5 + aPos.x * 1.3 + aPos.y * .7);
  vP = p; vN = n; gl_Position = uVP * vec4(p, 1.);
}`;
const FS_SOMBRA = `${CABEZA} void main(){}`;
const FS = `${CABEZA}${COMUN}
in vec3 vP; in vec3 vN; in vec3 vL; flat in int vM; flat in float vE; out vec4 sale;
uniform mat4 uLuz, uLuzLejos; uniform vec3 uEquipo[2], uTabla, uTubo[${TUBOS.length * 2}]; uniform highp sampler2DShadow uMapa, uMapaLejos; uniform float uPaso, uFino; uniform vec4 uHuella[${HUELLAS}], uMarco;
const vec2 P[8] = vec2[8](vec2(-.33, -.93), vec2(.52, -.78), vec2(.95, -.12), vec2(.31, -.21), vec2(-.72, -.28), vec2(-.42, .48), vec2(.18, .86), vec2(.78, .56));
/* De cerca, un mapa fino del cajón; de día, además, uno ancho con los postes, la banca y la cerca. */
float sombra(vec3 p, vec3 n){
  float a = azar(gl_FragCoord.xy * .37) * 6.283, t = 0.; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)) * uPaso;
  vec4 q = uLuz * vec4(p + n * .006, 1.); vec3 s = q.xyz / q.w * .5 + .5;
  if (min(s.x, s.y) > 0. && max(max(s.x, s.y), s.z) < 1.) { for (int i = 0; i < 8; i++) t += texture(uMapa, vec3(s.xy + m * P[i], s.z - .0012)); return t * .125; }
  if (uDia < .5) return 1.;
  q = uLuzLejos * vec4(p + n * .03, 1.); s = q.xyz / q.w * .5 + .5; if (min(s.x, s.y) < 0. || max(max(s.x, s.y), s.z) > 1.) return 1.;
  for (int i = 0; i < 4; i++) t += texture(uMapaLejos, vec3(s.xy + m * P[i * 2] * .6, s.z - .0009)); return t * .25;
}
/* Cada vano de ampolletas alumbra como un tubo: lo que llega baja con la distancia a su punto más cercano. */
float guirnalda(vec3 p, vec3 n){
  float s = 0.; for (int i = 0; i < ${TUBOS.length}; i++) { vec3 a = uTubo[i * 2], b = uTubo[i * 2 + 1] - a; float k = clamp(dot(p - a, b) / dot(b, b), 0., 1.); vec3 d = a + b * k - p; float q = length(d); s += (.22 + .78 * max(dot(n, d) / q, 0.)) / (q * (.55 + .16 * q)); }
  return s;
}
/* El follaje: matas alargadas que se funden unas con otras. Devuelve hacia dónde mira la que se ve y cuánto sobresale. */
vec3 mata(vec2 p){
  vec2 c = floor(p - .5); vec3 r = vec3(0.); float peso = 1e-4;
  for (int i = 0; i < 4; i++) { vec2 h = c + vec2(i & 1, i >> 1); float z = azar(h); vec2 o = h + .5 + (vec2(z, fract(z * 57.3)) - .5) * .7 - p; float d = dot(o, o), w = exp(-6. * d) * (.35 + fract(z * 113.7)); r += vec3(-o, 1. - d) * w; peso += w; }
  return r / peso;
}
/* La greda batida: pareja, con el paso de la paleta y las huellas que dejaron los tejos. */
float altoGreda(vec2 p){
  float h = ruido(p * vec2(9., 31.)) * .0034 + ruido(p * 74.) * .0012;
  for (int i = 0; i < ${HUELLAS}; i++) { vec4 u = uHuella[i]; if (u.w <= 0.) continue; float d = length((p - u.xy) * vec2(1., .82)) / u.z; h += u.w * (-.013 * smoothstep(1., .55, d) + .0085 * exp(-pow((d - 1.16) * 4.2, 2.))); }
  return h;
}
void main(){
  if (uMarco.z > 0.) { vec2 q = abs(gl_FragCoord.xy - uMarco.xy) - uMarco.z + uMarco.w; if (length(max(q, 0.)) + min(max(q.x, q.y), 0.) > uMarco.w) discard; }
  vec3 n = normalize(vN), v = normalize(uOjo - vP), c = vec3(.5), eq = uEquipo[int(vE + .5)]; float brillo = .1, metal = 0., tapado = 1., lejos = length(vP - uOjo);
  if (vM == ${M.foco}) { sale = vec4(revelar(mix(vec3(9., 7.4, 4.6), vec3(.8, .78, .7), uDia)), 1.); return; }
  if (vM == ${M.ampolleta}) { vec3 l = uLuces[int(mod(vE, uCuantas) + .1)]; float q = .82 + .18 * sin(uReloj * 1.3 + vE * 2.4); sale = vec4(revelar(l * mix(5.5 * q, 1.15, uDia) + .06), 1.); return; }
  if (vM == ${M.tierra}) {
    vec2 p = vP.xy; float g = nube(p * .9), f1 = ruido(p * 21.), f = f1 * .6 + ruido(p * 67.) * .4, cerca = smoothstep(11., 2., lejos) * uFino;
    c = mix(vec3(.18, .108, .06), vec3(.27, .175, .1), g) * (.7 + .5 * f);
    float pista = smoothstep(1.55, 1.2, abs(p.x) + (g - .5) * .5) * smoothstep(-1.6, -.8, p.y) * smoothstep(16.6, 15.8, p.y); c = mix(c, vec3(.33, .23, .14) * (.8 + .34 * f), pista * .75);
    float pasto = clamp(smoothstep(2.5, 4., abs(p.x) + (g - .5) * 2.4) + smoothstep(16.2, 17.6, p.y + (g - .5) * 2.), 0., 1.), brota = ruido(p * vec2(44., 15.)) * .5 + ruido(p * 9.) * .5; c = mix(c, mix(vec3(.034, .05, .014), vec3(.155, .155, .05), brota), pasto * (.72 + .28 * f));
    if (cerca > 0.) {
      // Los terrones y las piedras chicas toman la luz de lado; de lejos ya no se distinguen.
      n = normalize(vec3((f1 - ruido(p * 21. + vec2(.3, 0.))) * .8 * cerca, (f1 - ruido(p * 21. + vec2(0., .3))) * .8 * cerca, 1.));
      vec2 q = p * 11., k = floor(q); float z = azar(k + 3.9); if (z > .86) { float gi = z * 97., rr = .06 + .2 * fract(z * 31.) * fract(z * 53.); vec2 o = fract(q) - .3 - .4 * vec2(azar(k), azar(k + 7.7)); o = mat2(cos(gi), sin(gi), -sin(gi), cos(gi)) * o * vec2(1., 1.35); float dd = (length(o) + .025 * sin(atan(o.y, o.x) * 3. + gi)) / rr, s2 = cerca * (1. - pasto * .8); if (dd < 1.) { s2 *= smoothstep(1., .75, dd); c = mix(c, mix(c, vec3(.2, .165, .13), .75) * (.6 + .6 * fract(z * 77.)), s2); n = normalize(mix(n, vec3(o / rr * .9, .9), s2)); } else c *= mix(1., smoothstep(1., 1.6, dd) * .4 + .6, s2); }
    }
    // La raya de cal desde donde se lanza.
    float cal = smoothstep(.034, .022, abs(p.y - .62)) * smoothstep(1.02, .98, abs(p.x)) * smoothstep(.22, .5, f + g * .3); c = mix(c, vec3(.86, .84, .78), cal);
    tapado = smoothstep(-.02, .26, length(max(abs(p - vec2(0., ${D}.)) - vec2(${LADO + 0.05}), 0.))) * .55 + .45;
  } else if (vM == ${M.greda}) {
    vec2 p = vP.xy; float e = .0035, h = altoGreda(p); vec3 dx = vec3(e, 0., altoGreda(p + vec2(e, 0.)) - h), dy = vec3(0., e, e * .16 + altoGreda(p + vec2(0., e)) - h); n = normalize(cross(dx, dy));
    c = mix(vec3(.15, .067, .034), vec3(.225, .108, .056), nube(p * 7.)) * (1. + h * 30.); brillo = .42;
    vec2 b = ${LADO.toFixed(2)} - abs(p - vec2(0., ${D}.)); tapado = mix(.5, 1., smoothstep(0., .1, min(b.x, b.y)));
  } else if (vM == ${M.tabla}) {
    vec2 w = abs(n.x) > .6 ? vP.yz : vP.xz; float veta = ruido(w * vec2(5., 90.)) * .6 + ruido(w * vec2(14., 230.)) * .4, gasto = smoothstep(.6, .82, nube(w * vec2(6., 14.)));
    c = mix(uTabla * (.8 + .34 * veta), vec3(.42, .29, .18) * (.7 + .5 * veta), gasto * .7); if (n.z > .6) c = mix(vec3(.4, .27, .16), vec3(.55, .4, .25), veta);
    if (abs(n.y) > .6 && vP.z > .33) c *= mix(.45, 1., smoothstep(.004, .012, abs(fract(vP.z / .14 + .3) - .5) * .14)); tapado = mix(.6, 1., smoothstep(0., .12, vP.z)); brillo = .16;
  } else if (vM == ${M.lienza}) { c = vec3(.95, .94, .9); }
  else if (vM == ${M.estaca} || vM == ${M.poste}) { float veta = ruido(vec2((vP.x + vP.y) * 60., vP.z * 3.)); c = mix(vec3(.17, .1, .055), vec3(.34, .22, .13), veta); }
  else if (vM == ${M.cable}) c = vec3(.02);
  else if (vM == ${M.tronco}) c = vec3(.16, .11, .07);
  else if (vM == ${M.alamo}) {
    vec2 q = vP.xz * vec2(1., .42) + vE * 3.; vec3 g = mata(q * 5.2), k = uFino * uDia > .5 ? mata(q * 13.) : vec3(0., 0., .5); float hoja = ruido(vP.xz * vec2(34., 22.)), w = clamp(g.z * .62 + k.z * .5 - .16, 0., 1.);
    // El borde de la copa se deshace en hojas en vez de cortarse como un globo.
    sale.a = smoothstep(.02, .2, dot(n, v) - .3 * (1. - k.z) - .2 * (1. - hoja)); if (sale.a < .04) discard; tapado = .35 + .65 * w;
    c = mix(vec3(.026, .048, .014), vec3(.125, .15, .042), w) * (.72 + .56 * hoja) * (.88 + .24 * fract(vE * .37)); n = normalize(n + vec3(g.x + k.x, -.2, (g.y + k.y) * .5 + .1) * .9);
  }
  else if (vM == ${M.pasto}) { float k = clamp(vL.z * 9., 0., 1.); c = mix(vec3(.05, .062, .02), mix(vec3(.17, .185, .055), vec3(.3, .26, .12), step(5., vE) * .8), k) * (.8 + .05 * vE); tapado = .45 + .55 * k; }
  else if (vM == ${M.campana}) { bool dentro = dot(n, v) < 0.; if (dentro) n = -n; c = dentro ? vec3(.8, .78, .7) : vec3(.025, .1, .075); brillo = .5; if (dentro && uDia < .5) { sale = vec4(revelar(vec3(3.2, 2.5, 1.5)), 1.); return; } }
  else if (vM == ${M.jugo}) { c = vec3(.72, .27, .04); brillo = .8; }
  else if (vM == ${M.vaso}) { c = vec3(.75, .8, .8); brillo = 1.; }
  else if (vM == ${M.tejo} || vM == ${M.cara}) {
    metal = 1.; brillo = 1.; c = vec3(.56, .57, .6) * (.86 + .2 * ruido(vL.xy * 900. + vL.z * 300.)); float r = length(vL.xy), e = fwidth(r) + .0004, pinta;
    // Cada equipo se reconoce por el color y también por el dibujo: un disco lleno o un anillo.
    if (abs(vL.z) > ${(ALTO / 2 - 0.0008).toFixed(4)}) pinta = vE < .5 ? smoothstep(.026 + e, .026 - e, r) : smoothstep(.033 + e, .033 - e, r) * smoothstep(.019 - e, .019 + e, r);
    else pinta = smoothstep(.0072, .006, abs(vL.z));
    metal = 1. - pinta; c = mix(c, eq * 1.15, pinta);
  }
  vec3 d = uFoco - vP; float q = dot(d, d); d /= sqrt(q); float nl = max(dot(n, d), 0.), s = nl > 0. ? sombra(vP, n) : 0.;
  float hojas = vM == ${M.alamo} || vM == ${M.pasto} ? 1. : 0.; nl = mix(nl, nl * .72 + .28, hojas) * mix(1., tapado, hojas); if (vM == ${M.alamo}) s = 1.;
  // De día, el sol de la tarde y el rebote del suelo; de noche, la lámpara sobre el cajón y las guirnaldas.
  vec3 tono = mix(vec3(1., .86, .64), vec3(1., .87, .68), uDia), luz = tono * nl * s * mix(12. / (1.2 + q * 1.15), 2.9, uDia);
  luz += mix(mix(vec3(.05, .035, .022), vec3(.03, .042, .09), n.z * .5 + .5), mix(vec3(.34, .25, .16), vec3(.3, .4, .58), n.z * .5 + .5), uDia) * tapado;
  if (uDia < .5 && lejos < 26.) { vec3 calor = (uLuces[0] + uLuces[1] + uLuces[2]) / 3.; luz += mix(calor, vec3(1., .8, .56), .6) * guirnalda(vP, n) * .62 * mix(1., tapado, .7); }
  vec3 color = c * luz;
  if (brillo > .12) { vec3 r = reflect(-v, n); float fr = pow(1. - max(dot(n, v), 0.), 5.); vec3 m = r.z > 0. ? cielo(r) : mix(vec3(.02, .016, .014), vec3(.3, .2, .125), uDia); vec3 h = normalize(d + v);
    m += tono * exp(-pow((r.z - .35) * 5., 2.)) * (1. - uDia) * .5; vec3 punto = tono * pow(max(dot(n, h), 0.), mix(30., 160., brillo)) * nl * s * mix(6. / (1. + q), 2.2, uDia);
    color = mix(color + (m * (.04 + .8 * fr) + punto * .5) * brillo * tapado, c * m * 1.15 * tapado + color * .35 + punto, metal); }
  color = mix(color, mix(vec3(.05, .045, .08), vec3(.2, .21, .13), uDia), smoothstep(18., 80., lejos) * .8);
  sale = vec4(revelar(color), vM == ${M.alamo} ? sale.a : 1.);
}`;
const VS_CIELO = `#version 300 es
layout(location=0) in vec2 aPos; out vec2 vS; void main(){ vS = aPos; gl_Position = vec4(aPos, .99999, 1.); }`;
const FS_CIELO = `${CABEZA}${COMUN}
in vec2 vS; out vec4 sale; uniform vec3 uX, uY, uZ; uniform vec4 uAbre; void main(){ vec2 s = (vS - uAbre.zw) * uAbre.xy; sale = vec4(revelar(cielo(normalize(uX * s.x + uY * s.y - uZ))), 1.); }`;
/* Sombras de contacto, la marca de puntería y la huincha que mide: cuadrados con color. */
const VS_TINTA = `${CABEZA}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aUV; layout(location=2) in vec4 aCol; out vec3 vU; out vec4 vC; void main(){ vU = aUV; vC = aCol; gl_Position = uVP * vec4(aPos, 1.); }`;
const FS_TINTA = `${CABEZA}
in vec3 vU; in vec4 vC; out vec4 sale; uniform vec4 uMarco;
void main(){
  if (uMarco.z > 0.) { vec2 q = abs(gl_FragCoord.xy - uMarco.xy) - uMarco.z + uMarco.w; if (length(max(q, 0.)) + min(max(q.x, q.y), 0.) > uMarco.w) discard; }
  float r = length(vU.xy), a;
  if (vU.z < .5) { a = 1. - min(1., r * r); a = a * a * (3. - 2. * a); }
  else if (vU.z < 1.5) { float e = fwidth(r) * 1.2; float borde = smoothstep(.96 + e, .96 - e, r) * smoothstep(.76 - e, .76 + e, r), dentro = smoothstep(.8, .74, r); a = borde + dentro * .5; sale = vec4(mix(vC.rgb, vec3(vC.a), borde), vC.a) * a; return; }
  else if (vU.z < 2.5) a = 1.;
  else { float e = fwidth(r) * 1.2; a = smoothstep(.97 + e, .97 - e, r) * smoothstep(.88 - e, .88 + e, r); }
  sale = vC * a;
}`;
/* El resplandor de cada ampolleta: un cuadrado que siempre mira a la cámara. */
const VS_HALO = `${CABEZA}
layout(location=0) in vec2 aEsq; layout(location=1) in vec4 aDonde; layout(location=2) in vec3 aLuz; uniform vec3 uX, uY; out vec2 vS; flat out vec3 vC;
void main(){ vS = aEsq; float r = max(aDonde.w, distance(aDonde.xyz, uOjo) * .017); vC = aLuz * (.86 + .14 * sin(uReloj * 1.3 + float(gl_InstanceID) * 2.4)); gl_Position = uVP * vec4(aDonde.xyz + (uX * aEsq.x + uY * aEsq.y) * r, 1.); }`;
const FS_HALO = `${CABEZA}
in vec2 vS; flat in vec3 vC; out vec4 sale; void main(){ float r = length(vS), f = max(0., 1. - r); sale = vec4(vC * (.5 * exp(-r * r * 26.) + .2 * f * f * f), 0.); }`;
const VS_CHISPA = `${CABEZA}
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aCol; uniform float uAlto; out vec4 vC; void main(){ vC = aCol; gl_Position = uVP * vec4(aPos.xyz, 1.); gl_PointSize = clamp(aPos.w * uAlto / gl_Position.w, 1.5, 46.); }`;
const FS_CHISPA = `${CABEZA}
in vec4 vC; out vec4 sale; void main(){ float d = length(gl_PointCoord - .5) * 2.; sale = vC * smoothstep(1., .7, d); }`;

interface Chispa { x: number; y: number; z: number; vx: number; vy: number; vz: number; vida: number; dura: number; porte: number; c: V3; pesa: number }
/** De dónde se mira: la raya de lanzar, junto al tejo que vuela, o el cajón. */
export type Lugar = "raya" | "vuelo" | "cajon";
export interface Vista {
    lugar: Lugar; dt: number; ms: number;
    /** Parte del próximo paso que ya pasó, para que el vuelo sea parejo en cualquier pantalla. */
    resto: number;
    /** La marca de puntería: dónde quedaría el tejo, y de quién es. `firme`: ya lo tiene en la mano. */
    marca: { x: number; y: number; de: 0 | 1; firme: number } | null;
    /** El tejo que se está por lanzar. */
    mano: { x: number; y: number; z: number; de: 0 | 1; atras: number } | null;
    /** El tejo que se midió al cerrar la mano. */
    medido: number | null;
    /** Una cámara fija en vez de la del juego (la tarjeta: scripts/captura-rayuela.mjs). */
    desde?: Pose;
}
/** Dónde va el recuadro del cajón, en píxeles de la pantalla. */
export interface Recuadro { x: number; y: number; lado: number }

export class Dibujo {
    private readonly gl: WebGL2RenderingContext; private readonly lado: number;
    private readonly prog: Record<"solido" | "sombra" | "cielo" | "tinta" | "chispa" | "halo", Programa>;
    private readonly vao: Record<"cancha" | "tejo" | "cielo" | "tinta" | "chispa" | "halo", WebGLVertexArrayObject>; private readonly nCancha: number; private readonly hasta: ReturnType<typeof cancha>["hasta"]; private readonly nTejo: number;
    private readonly mapa: WebGLFramebuffer; private readonly mapaLejos: WebGLFramebuffer; private readonly porHalo: WebGLBuffer; private readonly porTejo: WebGLBuffer; private readonly porTinta: WebGLBuffer; private readonly porChispa: WebGLBuffer;
    private luz: Float32Array = new Float32Array(16); private luzLejos: Float32Array = new Float32Array(16); /** Falta dibujar las sombras de los postes y la cerca, que no se mueven: una vez por cada cambio de luz. */ private faltaLejos = false; private foco: V3 = [0, 0, 0]; private W = 2; private H = 2; private calidad = 1; private alta = false; private arriba = 0;
    private dia = 0; private tabla: V3 = lin(TABLAS.base!); private luces: V3[] = [[1, 0.7, 0.3], [1, 0.7, 0.3], [1, 0.7, 0.3]]; private cuantas = 1;
    private pose: Pose | null = null; private vel: [V3, V3] = [[0, 0, 0], [0, 0, 0]]; private chispas: Chispa[] = []; private tiembla = 0; private golpe = 0; private asoma = 0;
    /** Cómo cayó cada tejo: se inclina en la greda según el golpe, distinto cada vez pero igual en los dos equipos. */
    private huellas: { x: number; y: number; r: number; hondo: number }[] = [];
    /** Todavía hay algo moviéndose que no es parte del juego (la cámara, la greda que salta). */
    movida = true;

    constructor(readonly lienzo: HTMLCanvasElement, private readonly quieto: boolean) {
        const gl = lienzo.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
        if (!gl) throw new Error("sin WebGL 2");
        this.gl = gl; this.lado = matchMedia("(pointer: coarse)").matches ? 1024 : 2048;
        this.prog = { solido: programa(gl, VS, FS), sombra: programa(gl, VS, FS_SOMBRA), cielo: programa(gl, VS_CIELO, FS_CIELO), tinta: programa(gl, VS_TINTA, FS_TINTA), chispa: programa(gl, VS_CHISPA, FS_CHISPA), halo: programa(gl, VS_HALO, FS_HALO) };
        const buf = (d: Float32Array | number, uso: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); if (typeof d === "number") gl.bufferData(gl.ARRAY_BUFFER, d, uso); else gl.bufferData(gl.ARRAY_BUFFER, d, uso); return b; };
        const vao = (f: () => void) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
        const attr = (i: number, n: number, paso: number, desde: number, cada = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, paso * 4, desde * 4); if (cada) gl.vertexAttribDivisor(i, cada); };
        const pieza = (d: Float32Array) => { buf(d); attr(0, 3, 8, 0); attr(1, 3, 8, 3); attr(2, 2, 8, 6); };
        const { datos: a, hasta } = cancha(), b = tejo(); this.nCancha = a.length / 8; this.hasta = hasta; this.nTejo = b.length / 8;
        let pt!: WebGLBuffer, pi!: WebGLBuffer, pc!: WebGLBuffer, ph!: WebGLBuffer;
        this.vao = {
            cancha: vao(() => pieza(a)), tejo: vao(() => { pieza(b); pt = buf(7 * 4 * 8, gl.DYNAMIC_DRAW); attr(3, 4, 7, 0, 1); attr(4, 3, 7, 4, 1); }),
            cielo: vao(() => { buf(new Float32Array([-1, -1, 3, -1, -1, 3])); attr(0, 2, 2, 0); }),
            tinta: vao(() => { pi = buf(10 * 4 * 6 * 24, gl.DYNAMIC_DRAW); attr(0, 3, 10, 0); attr(1, 3, 10, 3); attr(2, 4, 10, 6); }),
            chispa: vao(() => { pc = buf(8 * 4 * 420, gl.DYNAMIC_DRAW); attr(0, 4, 8, 0); attr(1, 4, 8, 4); }),
            halo: vao(() => { buf(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1])); attr(0, 2, 2, 0); ph = buf(7 * 4 * (AMPOLLETAS_EN.length + 1), gl.DYNAMIC_DRAW); attr(1, 4, 7, 0, 1); attr(2, 3, 7, 4, 1); }),
        };
        this.porHalo = ph; this.porTejo = pt; this.porTinta = pi; this.porChispa = pc;
        const mapa = (unidad: number) => {
            const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unidad); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.lado, this.lado);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
            const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f;
        };
        this.mapa = mapa(0); this.mapaLejos = mapa(1);
    }
    ambiente(noche: boolean, temporada: Temporada | string | null) {
        const t = temporada ?? "base"; this.dia = noche ? 0 : 1; this.tabla = lin(TABLAS[t] ?? TABLAS.base!);
        const l = (AMPOLLETAS[t] ?? AMPOLLETAS.base!).map(lin); this.cuantas = l.length; this.luces = [0, 1, 2].map((i) => l[i % l.length]!);
        const desde = (c: V3): V3 => [c[0] + SOL[0] * 60, c[1] + SOL[1] * 60, c[2] + SOL[2] * 60], hacia = (mira: V3, ojo: V3, tan: number, cerca: number, lejos: number) => matriz({ ojo, mira, arriba: [0, 0, 1], tan, ox: 0, oy: 0 }, 1, cerca, lejos), cajon: V3 = [0, D, 0.12], medio: V3 = [0, 8.4, 0.5];
        this.foco = noche ? LAMPARA : desde(cajon); this.luz = noche ? hacia(cajon, LAMPARA, 0.56, 0.7, 5) : hacia(cajon, this.foco, 0.0305, 55, 65);
        this.luzLejos = hacia(medio, desde(medio), 0.215, 40, 80); this.faltaLejos = !noche;
        const gl = this.gl, halos = [...AMPOLLETAS_EN.map((p, i) => [p[0], p[1], p[2] - 0.01, 0.3, ...this.luces[i % this.cuantas]!.map((h) => h ** 0.4545)]), [LAMPARA[0], LAMPARA[1], LAMPARA[2] - 0.05, 0.7, 1, 0.86, 0.62]]; gl.bindBuffer(gl.ARRAY_BUFFER, this.porHalo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(halos.flat()));
        this.movida = true;
    }
    /** `arriba`: lo que ocupa el marcador, para no taparlo con el recuadro. */
    medir(ancho: number, alto: number, arriba: number) { this.W = ancho; this.H = alto; this.arriba = arriba; this.alta = alto > ancho * 1.02; this.pose = null; this.movida = true; }
    /** Cambiar de tamaño borra el lienzo, y se vería un cuadro negro: se hace solo al empezar a pintar. */
    private resolver() {
        const dpr = nitidez(this.W, this.H) * this.calidad, w = Math.max(2, Math.round(this.W * dpr)), h = Math.max(2, Math.round(this.H * dpr));
        if (this.lienzo.width !== w || this.lienzo.height !== h) { this.lienzo.width = w; this.lienzo.height = h; }
    }
    /** Si el equipo no alcanza, se baja la resolución antes que los cuadros. */
    aliviar(): boolean { if (this.calidad < 0.5) return false; this.calidad *= 0.8; return true; }
    /** El recuadro con el cajón de cerca: a la derecha en pantallas anchas, arriba al centro en el teléfono. */
    recuadro(): Recuadro | null {
        if (this.quieto) return null; const { W, H } = this;
        if (this.alta) { const lado = Math.min(W * 0.62, H * 0.32); return { lado, x: (W - lado) / 2, y: this.arriba + 8 }; }
        const lado = Math.min(H * 0.5, W * 0.32); return { lado, x: W - lado - 16, y: Math.max(this.arriba, (H - lado) * 0.4) };
    }

    // ——— La cámara ———
    private meta(v: Vista, volando: Tejo | undefined): Pose {
        if (v.desde) return v.desde;
        const tan = this.alta ? 0.5 : 0.33, arriba: V3 = [0, 0, 1], lejos = this.alta ? Math.max(1, (0.62 * this.H) / this.W / 0.98) : 1, sobre = (x: number): Pose => ({ ojo: [x * 0.4, D - 2.15 * lejos, 1.62 * lejos], mira: [x * 0.55, D + 0.06, 0.2], arriba, tan, ox: 0, oy: 0 });
        if (this.quieto) return { ojo: [0, D - 2.7 * lejos, 2.25 * lejos], mira: [0, D - 0.02, 0.12], arriba, tan, ox: 0, oy: 0 };
        if (v.lugar === "raya") return this.alta ? { ojo: [0.05, -1.75, 1.62], mira: [0.02, D, 0.5], arriba, tan, ox: 0, oy: 0 } : { ojo: [-0.34, -1.6, 1.6], mira: [0.2, D, 0.12], arriba, tan, ox: 0, oy: 0 };
        if (v.lugar === "cajon" || !volando) return sobre(0);
        const k = Math.min(1, Math.max(0, volando.y / D)), q = Math.min(1, Math.max(0, (k - 0.5) / 0.42)), s = q * q * (3 - 2 * q), f = sobre(volando.x), m = (a: number, b: number) => a + (b - a) * s;
        return { ...f, ojo: [m(volando.x - 0.12, f.ojo[0]), m(volando.y - 1.9, f.ojo[1]), m(Math.max(1.5, volando.z * 0.9 + 0.5), f.ojo[2])], mira: [m(volando.x * 0.7, f.mira[0]), m(volando.y + (D - volando.y) * 0.45, f.mira[1]), m(volando.z * 0.72, f.mira[2])] };
    }
    /** Un resorte sin rebote: parte y llega suave aunque la meta se mueva. */
    private mover(meta: Pose, dt: number, w: number) {
        if (!this.pose || this.quieto) { this.pose = { ...meta, ojo: [...meta.ojo], mira: [...meta.mira] }; this.vel = [[0, 0, 0], [0, 0, 0]]; return 0; }
        let falta = 0; const e = Math.exp(-w * dt);
        ([[this.pose.ojo, meta.ojo, this.vel[0]], [this.pose.mira, meta.mira, this.vel[1]]] as const).forEach(([p, m, u]) => { for (let i = 0; i < 3; i++) { const d = p[i]! - m[i]!, t = (u[i]! + w * d) * dt; u[i] = (u[i]! - w * t) * e; p[i] = m[i]! + (d + t) * e; falta += Math.abs(p[i]! - m[i]!); } });
        return falta;
    }

    // ——— Lo que pasa en la cancha ———
    suceso(s: Suceso, quemo = false) {
        if (s.que === "choca") { if (!this.quieto) this.soltar(5, [s.x, s.y, greda(s.y) + 0.04], [0, 0, 0.7], 0.5, 0.3, [[1, 0.85, 0.5]], 0.006, 5); return; }
        if (s.donde === "greda") {
            this.huellas.push({ x: s.x, y: s.y, r: R * 1.18, hondo: 1 }); if (this.huellas.length > HUELLAS) this.huellas.shift();
            if (!this.quieto) { this.golpe = 1; this.soltar(26, [s.x, s.y, greda(s.y) + 0.03], [0, 0.35, 1.35], 0.75, 0.62, [[0.2, 0.1, 0.05], [0.3, 0.16, 0.085], [0.14, 0.07, 0.035]], 0.017, 7); }
        } else if (s.donde === "tierra") { if (!this.quieto) this.soltar(30, [s.x, s.y, 0.03], [0, 0.5, 0.55], 0.55, 1, [[0.72, 0.56, 0.38], [0.62, 0.47, 0.31]], 0.05, 0.9); }
        else if (!this.quieto) this.golpe = 0.7;
        if (quemo) this.quemada(s.x);
    }
    /** El tejo quedó sobre la lienza: tiembla y salta una corona de chispas. */
    quemada(x: number) { if (this.quieto) return; this.tiembla = 0.016; this.soltar(120, [x, D, greda(D) + 0.05], [0, 0, 1.9], 0.8, 1.15, [[1, 0.72, 0.2], [1, 0.9, 0.55], [1, 0.98, 0.9]], 0.017, 3.4); }
    /** Se alisa la greda para la mano siguiente. */
    alisar() { this.huellas = []; this.movida = true; }
    /** Partido nuevo, o alguien llega a uno que ya iba: cada tejo con su huella. */
    reponer(tejos: readonly Tejo[]) { this.chispas = []; this.tiembla = this.golpe = 0; this.huellas = tejos.filter((t) => t.donde === "greda").map((t) => ({ x: t.x, y: t.y, r: R * 1.18, hondo: 1 })); this.movida = true; }
    private soltar(cuantas: number, d: V3, v: V3, abre: number, dura: number, colores: readonly V3[], porte: number, pesa: number) {
        const z = () => (Math.random() - 0.5) * 2;
        for (let i = 0; i < cuantas && this.chispas.length < 400; i++) this.chispas.push({ x: d[0] + z() * 0.02, y: d[1] + z() * 0.02, z: d[2], vx: v[0] + z() * abre, vy: v[1] * Math.random() + z() * abre, vz: v[2] * (0.35 + Math.random() * 0.8), vida: 0, dura: dura * (0.55 + Math.random() * 0.6), porte: porte * (0.5 + Math.random() * 0.9), c: colores[i % colores.length]!, pesa });
    }

    pintar(tejos: readonly Tejo[], v: Vista) {
        const gl = this.gl; if (gl.isContextLost()) return; this.resolver();
        const { dt } = v, volando = tejos.find((t) => t.donde === "aire"), anda = this.mover(this.meta(v, volando), dt, v.lugar === "vuelo" ? 13 : v.lugar === "cajon" ? 8 : 4.4);
        this.golpe = Math.max(0, this.golpe - dt * 4.5); this.tiembla = this.tiembla < 2e-4 ? 0 : this.tiembla * Math.exp(-dt * 3.2);
        const asoma = v.lugar === "raya" && v.marca && !this.quieto ? 1 : 0; this.asoma += (asoma - this.asoma) * (1 - Math.exp(-dt * 9)); if (Math.abs(asoma - this.asoma) < 0.01) this.asoma = asoma;
        const p0 = this.pose!, sac = this.golpe * 0.0055, p: Pose = sac > 1e-4 ? { ...p0, ox: (Math.random() - 0.5) * sac, oy: (Math.random() - 0.5) * sac * 1.4 } : p0, asp = this.W / this.H;

        // Los tejos: el que vuela gira en el aire; el que cayó quedó inclinado, medio hundido en la greda.
        for (const t of tejos) { const u = this.huellas[this.huellas.length - 1]; if (t.donde === "greda" && u && t.vx * t.vx + t.vy * t.vy > 0.002 && Math.hypot(t.x - u.x, t.y - u.y) > 0.045) { this.huellas.push({ x: t.x, y: t.y, r: R * 1.1, hondo: 0.6 }); if (this.huellas.length > HUELLAS) this.huellas.shift(); } }
        const inst: number[] = []; const giroDe = (t: Tejo) => Math.sin(t.x * 91.7 + t.y * 37.3);
        for (const t of tejos) {
            if (t.donde === "aire") { const s = v.resto; inst.push(t.x + t.vx * s, t.y + t.vy * s, t.z + t.vz * s, t.de, 0.25 - (t.y + t.vy * s - 0.3) * 0.62, 0, 1); }
            else { const g = giroDe(t), h = t.donde === "greda"; inst.push(t.x, t.y, t.z - (h ? 0.012 : 0), t.de, h ? 0.16 + 0.14 * Math.abs(g) : 0.02, g * 2.4, 1); }
        }
        if (v.mano) { const m = v.mano; inst.push(m.x, m.y - m.atras * 0.3, m.z - m.atras * 0.06, m.de, 0.42 + m.atras * 0.5, 0, 1); }
        const cuantos = inst.length / 7; gl.bindBuffer(gl.ARRAY_BUFFER, this.porTejo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(inst));
        const huella = new Float32Array(HUELLAS * 4); this.huellas.forEach((h, i) => huella.set([h.x, h.y, h.r, h.hondo], i * 4));

        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        const piezas = (u: Programa["u"], grosor: number, vertices: number, conTejos = true) => {
            gl.uniform1f(u("uReloj"), (v.ms / 1000) % 1000); gl.uniform1f(u("uGrosor"), grosor); gl.uniform1f(u("uTiembla"), this.tiembla); gl.uniform1f(u("uMece"), this.quieto ? 0 : 1); gl.uniform1f(u("uEsTejo"), 0); gl.bindVertexArray(this.vao.cancha); gl.drawArrays(gl.TRIANGLES, 0, vertices);
            if (cuantos && conTejos) { gl.uniform1f(u("uEsTejo"), 1); gl.bindVertexArray(this.vao.tejo); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.nTejo, cuantos); }
        };
        const sombras = (mapa: WebGLFramebuffer, luz: Float32Array, vertices: number, conTejos: boolean) => { gl.bindFramebuffer(gl.FRAMEBUFFER, mapa); gl.viewport(0, 0, this.lado, this.lado); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(this.prog.sombra.u("uVP"), false, luz); piezas(this.prog.sombra.u, 0, vertices, conTejos); };
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.useProgram(this.prog.sombra.p); gl.uniform3fv(this.prog.sombra.u("uOjo"), this.foco);
        sombras(this.mapa, this.luz, this.hasta.cerca, true); if (this.faltaLejos) { this.faltaLejos = false; sombras(this.mapaLejos, this.luzLejos, this.hasta.alamos, false); }
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        const K = this.lienzo.height / this.H, escena = (q: Pose, a: number, marco: [number, number, number, number], conCielo: boolean) => {
            const VP = matriz(q, a, 0.12, 130), usar = (n: keyof Dibujo["prog"]) => { const r = this.prog[n]; gl.useProgram(r.p); gl.uniformMatrix4fv(r.u("uVP"), false, VP); gl.uniform3fv(r.u("uOjo"), q.ojo); gl.uniform1f(r.u("uDia"), this.dia); gl.uniform1f(r.u("uReloj"), (v.ms / 1000) % 1000); gl.uniform3fv(r.u("uLuces"), this.luces.flat()); gl.uniform1f(r.u("uCuantas"), this.cuantas); gl.uniform4fv(r.u("uMarco"), marco); return r.u; };
            let u = usar("solido"); gl.uniformMatrix4fv(u("uLuz"), false, this.luz); gl.uniform3fv(u("uFoco"), this.foco); gl.uniform3fv(u("uEquipo"), EQUIPO.flatMap(lin)); gl.uniform3fv(u("uTabla"), this.tabla); gl.uniform1f(u("uPaso"), (this.dia ? 1.6 : 2.8) / 1024); gl.uniform1f(u("uFino"), this.calidad < 1 ? 0 : 1); gl.uniform1i(u("uMapa"), 0); gl.uniform1i(u("uMapaLejos"), 1); gl.uniformMatrix4fv(u("uLuzLejos"), false, this.luzLejos); gl.uniform3fv(u("uTubo"), TUBOS.flat(2)); gl.uniform4fv(u("uHuella"), huella);
            // Las hojas del borde de cada álamo salen por transparencia: repartidas entre las muestras del suavizado no dejan dientes.
            gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); piezas(u, (q.tan * 1.5) / (marco[2] > 0 ? marco[2] * 2 : this.lienzo.height), conCielo ? this.nCancha : this.hasta.cajon); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
            if (conCielo) { u = usar("cielo"); const b = base(q); gl.uniform3fv(u("uX"), b.x); gl.uniform3fv(u("uY"), b.y); gl.uniform3fv(u("uZ"), b.z); gl.uniform4f(u("uAbre"), q.tan * a, q.tan, q.ox, q.oy); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(this.vao.cielo); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); }
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
            if (conCielo && !this.dia) { u = usar("halo"); const b = base(q); gl.uniform3fv(u("uX"), b.x); gl.uniform3fv(u("uY"), b.y); gl.bindVertexArray(this.vao.halo); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, AMPOLLETAS_EN.length + 1); }
            const l: number[] = [], cuadro = (x: number, y: number, r: number, que: number, c: readonly number[], h = 0.004) => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { const yy = y + j * r, enG = Math.abs(x) < LADO && Math.abs(y - D) < LADO; l.push(x + i * r, yy, (enG ? greda(yy) : 0) + h, i, j, que, c[0]!, c[1]!, c[2]!, c[3]!); } };
            const quien = [...tejos.map((t) => ({ x: t.x, y: t.y, z: t.z - (t.donde === "greda" ? greda(t.y) : 0) })), ...(v.mano ? [v.mano] : [])]; for (const t of quien) { const h = Math.max(0, t.z - ALTO / 2); cuadro(t.x, t.y, 0.075 + h * 0.11, 0, [0, 0, 0, 0.5 * Math.exp(-h * 6) + 0.14 / (1 + h)]); }
            const sombras = l.length / 10;
            if (v.medido !== null && tejos[v.medido]) { const t = tejos[v.medido]!, y = t.y + (t.y > D ? -R : R), n = Math.sign(D - y), largo = Math.max(0, falta(t)); for (let i = 0; i * 0.02 < largo; i++) { const a = y + n * i * 0.02, b = y + n * Math.min(largo, i * 0.02 + 0.012), z = (w: number) => greda(w) + 0.02; for (const [s, w] of [[-1, a], [1, a], [1, b], [-1, a], [1, b], [-1, b]] as const) l.push(t.x + s * 0.004, w, z(w), 0, 0, 2, 1, 0.86, 0.35, 1); } }
            if (v.marca) { const c = lin(EQUIPO[v.marca.de]).map((h) => Math.min(1, h ** 0.4545 * 0.55 + 0.45)), q = 0.72 + 0.28 * v.marca.firme; cuadro(v.marca.x, v.marca.y, R / 0.96, 1, [c[0]! * q, c[1]! * q, c[2]! * q, q], 0.012); const h = 0.085 + 0.05 * (1 - v.marca.firme), k = 0.9 * q; cuadro(v.marca.x, v.marca.y, h, 3, [c[0]! * k, c[1]! * k, c[2]! * k, k], 0.012); }
            u = usar("tinta"); gl.bindVertexArray(this.vao.tinta); gl.bindBuffer(gl.ARRAY_BUFFER, this.porTinta); const datos = new Float32Array(l.slice(0, 10 * 6 * 24)); gl.bufferSubData(gl.ARRAY_BUFFER, 0, datos); gl.drawArrays(gl.TRIANGLES, 0, sombras);
            // La marca se ve siempre, aunque quede detrás de una tabla.
            if (datos.length / 10 > sombras) { gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, sombras, datos.length / 10 - sombras); gl.enable(gl.DEPTH_TEST); }
            return VP;
        };
        gl.viewport(0, 0, this.lienzo.width, this.lienzo.height); gl.clearColor(0.1, 0.1, 0.12, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const VP = escena(p, asp, [0, 0, 0, 0], true);
        if (this.chispas.length) {
            for (const c of this.chispas) { c.vida += dt; c.vz -= c.pesa * dt; const r = Math.exp(-dt * (c.pesa < 2 ? 2.4 : 0.6)); c.vx *= r; c.vy *= r; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const s = Math.abs(c.x) < LADO && Math.abs(c.y - D) < LADO ? greda(c.y) : 0; if (c.z < s + 0.004) { c.z = s + 0.004; c.vz = 0; c.vx *= 0.4; c.vy *= 0.4; } }
            this.chispas = this.chispas.filter((c) => c.vida < c.dura);
            const d = new Float32Array(this.chispas.length * 8), polvo = this.dia ? 1 : 0.6; this.chispas.forEach((c, i) => { const q = Math.min(1, (1 - c.vida / c.dura) * 2.2) * (c.pesa < 2 ? 0.3 : 1), b = (h: number) => Math.min(1, h ** 0.4545 * (c.c[0] > 0.9 ? 1 : polvo)) * q; d.set([c.x, c.y, c.z, c.porte * (c.pesa < 2 ? 1 + c.vida * 3 : 1), b(c.c[0]), b(c.c[1]), b(c.c[2]), q], i * 8); });
            const r = this.prog.chispa; gl.useProgram(r.p); gl.uniformMatrix4fv(r.u("uVP"), false, VP); gl.uniform1f(r.u("uAlto"), this.lienzo.height / p.tan / 1.4); gl.bindVertexArray(this.vao.chispa); gl.bindBuffer(gl.ARRAY_BUFFER, this.porChispa); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); if (this.chispas.length) gl.drawArrays(gl.POINTS, 0, this.chispas.length);
        }
        // El cajón de cerca, dentro de su recuadro.
        const r = this.recuadro();
        if (r && this.asoma > 0.02) {
            const e = 0.86 + 0.14 * this.asoma, lado = r.lado * K * e, cx = (r.x + r.lado / 2) * K, cy = this.lienzo.height - (r.y + r.lado / 2) * K; gl.disable(gl.BLEND); gl.depthMask(true);
            gl.enable(gl.SCISSOR_TEST); gl.viewport(Math.round(cx - lado / 2), Math.round(cy - lado / 2), Math.round(lado), Math.round(lado)); gl.scissor(Math.round(cx - lado / 2), Math.round(cy - lado / 2), Math.round(lado), Math.round(lado)); gl.clear(gl.DEPTH_BUFFER_BIT);
            escena({ ojo: [0, D - 1.62, 2.35], mira: [0, D - 0.02, 0.16], arriba: [0, 0, 1], tan: 0.255, ox: 0, oy: 0 }, 1, [cx, cy, lado / 2, 16 * K], false); gl.disable(gl.SCISSOR_TEST);
        }
        gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
        this.movida = anda > 0.004 || this.chispas.length > 0 || this.tiembla > 0 || this.golpe > 0 || this.asoma !== asoma;
    }
    /** Cuánto se ve el recuadro (0 a 1), para que su borde aparezca con él. */
    get abierto(): number { return this.asoma; }
}
