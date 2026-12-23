import { FRAG, FRAG_CALCO, FRAG_ID, MAX_PIEZAS, VERT, VERT_CALCO, enMundo, type MotorBarrio, type Obra } from "@/modules/barrio/motor";
import { SOL, type V3 } from "@/modules/barrio/kit";
import { ejes, matriz, seVe, type Camara } from "./camara";

/**
 * Dibuja varios lugares del barrio en una misma escena en perspectiva, con el contexto WebGL de las maquetas. Suma lo que ellas no
 * tienen: niebla que funde la calle con el cielo de la página, lugares que se arman de partículas y el hilo de luz del pedido.
 */
export interface EnEscena {
    obra: Obra; lugar: V3;
    poses: Float32Array; extra: Float32Array;
    /** Cuánto alumbra cada lámpara del lugar (1: lo suyo) y cuánto brillan sus resplandores. */
    luces: Float32Array; prende: number;
    /** De 0 (polvo) a 1 (terminado). */
    arma: number;
    /** Radio y altura de la esfera que lo contiene, para no dibujar lo que no se ve. 0: siempre. */
    radio: number;
}
export interface Hilo { curva: readonly [V3, V3, V3, V3]; /** Hasta dónde llegó la punta y dónde va la cola, de 0 a 1. */ punta: number; cola: number; tinta: V3; ancho: number }
export interface Cuadro { ancho: number; alto: number; dpr: number; camara: Camara; noche: number; segundos: number; niebla: readonly [number, number]; hilos: Hilo[] }

const POLVO = 2600, HILO = 1300, IDENTIDAD = (() => { const p = new Float32Array(MAX_PIEZAS * 12); for (let i = 0; i < MAX_PIEZAS; i++) p.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], i * 12); return p; })();
/** Poses de una obra que no se mueve. */
export const quietas = () => IDENTIDAD;

export type MotorViaje = ReturnType<typeof crearMotorViaje>;
export function crearMotorViaje(motor: MotorBarrio, { modesto = false } = {}) {
    const { gl, compilar } = motor;
    const solidos = compilar(enMundo(VERT), enMundo(FRAG), ["punto", "normal", "dia", "luna", "dato"]);
    const ids = compilar(enMundo(VERT), FRAG_ID.replace("cual)/255.,0.", "cual)/255.,cualLugar").replace("out vec4 sale;", "uniform float cualLugar; out vec4 sale;"), ["punto", "normal", "dia", "luna", "dato"]);
    const calcos = compilar(enMundo(VERT_CALCO), enMundo(FRAG_CALCO), ["punto", "uvt", "tinta", "resto"]);
    const polvo = compilar(VERT_POLVO, FRAG_POLVO, ["punto", "dia", "luna", "azar"]);
    const hilo = compilar(VERT_HILO, FRAG_POLVO, ["azar"]);
    const cuantos = modesto ? POLVO >> 1 : POLVO, cuantosHilo = modesto ? HILO >> 1 : HILO;

    let seed = 29;
    const azar = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
    const cargar = (datos: ArrayBufferView) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW); };
    const atributo = (i: number, n: number, tipo: number, normal: boolean) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, tipo, normal, 0, 0); };
    const granos = new Map<Obra, WebGLVertexArrayObject>();
    /** Puntos repartidos por la superficie de un lugar, con sus colores. */
    function granosDe(o: Obra) {
        let va = granos.get(o); if (va) return va;
        const m = o.malla, P = new Float32Array(cuantos * 3), D = new Uint8Array(cuantos * 4), L = new Uint8Array(cuantos * 4), Z = new Uint8Array(cuantos * 4);
        for (let i = 0; i < cuantos; i++) {
            const t = Math.floor(azar() * (m.n / 3)) * 3; let u = azar(), v = azar(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
            for (let k = 0; k < 3; k++) P[i * 3 + k] = m.posiciones[t * 3 + k] * (1 - u - v) + m.posiciones[(t + 1) * 3 + k] * u + m.posiciones[(t + 2) * 3 + k] * v;
            for (let k = 0; k < 4; k++) { D[i * 4 + k] = m.dia[t * 4 + k]; L[i * 4 + k] = m.luna[t * 4 + k]; Z[i * 4 + k] = azar() * 256; }
        }
        va = gl.createVertexArray(); gl.bindVertexArray(va);
        cargar(P); atributo(0, 3, gl.FLOAT, false); cargar(D); atributo(1, 4, gl.UNSIGNED_BYTE, true); cargar(L); atributo(2, 4, gl.UNSIGNED_BYTE, true); cargar(Z); atributo(3, 4, gl.UNSIGNED_BYTE, true);
        gl.bindVertexArray(null); granos.set(o, va); return va;
    }
    const vaHilo = gl.createVertexArray(); gl.bindVertexArray(vaHilo);
    { const Z = new Float32Array(cuantosHilo * 4); for (let i = 0; i < Z.length; i++) Z[i] = azar(); cargar(Z); atributo(0, 4, gl.FLOAT, false); }
    gl.bindVertexArray(null);

    const a = new Float32Array(32), b = new Float32Array(32);
    const respecto = (c: Camara, l: V3): V3 => [c.ojo[0] - l[0], c.ojo[1] - l[1], c.ojo[2] - l[2]];

    function pintar(lienzo: { width: number; height: number }, q: Cuadro, lugares: EnEscena[]) {
        const w = Math.max(1, Math.round(q.ancho * q.dpr)), h = Math.max(1, Math.round(q.alto * q.dpr));
        if (lienzo.width !== w) lienzo.width = w;
        if (lienzo.height !== h) lienzo.height = h;
        const ver = matriz(q.camara, q.ancho / q.alto), [der, arr] = ejes(q.camara);
        const vistos = lugares.filter((l) => l.arma > 0 && (!l.radio || seVe(ver, [l.lugar[0], l.lugar[1] + 2.4, l.lugar[2]], l.radio)));
        gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.disable(gl.BLEND);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        let u = solidos.u;
        gl.useProgram(solidos.p);
        gl.uniformMatrix4fv(u("ver"), false, ver); gl.uniform3f(u("sol"), SOL[0], SOL[1], SOL[2]);
        gl.uniform1f(u("noche"), q.noche); gl.uniform1f(u("segundos"), q.segundos % 600); gl.uniform2f(u("niebla"), q.niebla[0], q.niebla[1]);
        gl.uniform3f(u("filo"), 1, 0.72, 0.3); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u("huella"), 0);
        for (const l of vistos) {
            const m = l.obra.malla, [x, y, z] = respecto(q.camara, l.lugar);
            gl.uniform3f(u("ojo"), x, y, z); gl.uniform3f(u("lugar"), l.lugar[0], l.lugar[1], l.lugar[2]); gl.uniform1f(u("arma"), l.arma);
            gl.uniform4fv(u("poses"), l.poses); gl.uniform2fv(u("extra"), l.extra);
            m.lamparas.forEach((f, i) => { a.set([...f.p, 1 / f.radio], i * 4); b.set([...f.color, f.fuerza * l.luces[i] * (q.noche + f.dia * (1 - q.noche))], i * 4); });
            gl.uniform4fv(u("lugares"), a); gl.uniform4fv(u("tintes"), b); gl.uniform1i(u("lamparas"), m.lamparas.length);
            gl.bindTexture(gl.TEXTURE_2D, l.obra.huella); gl.bindVertexArray(l.obra.vaos[0]); gl.drawArrays(gl.TRIANGLES, 0, m.n);
        }

        gl.enable(gl.BLEND); gl.depthMask(false);
        u = calcos.u; gl.useProgram(calcos.p);
        gl.uniformMatrix4fv(u("ver"), false, ver); gl.uniform3f(u("der"), ...der); gl.uniform3f(u("arr"), ...arr); gl.uniform2f(u("niebla"), q.niebla[0], q.niebla[1]);
        gl.uniform1f(u("noche"), q.noche); gl.uniform2f(u("lienzo"), w, h);
        for (const l of vistos) {
            const [x, y, z] = respecto(q.camara, l.lugar), hecho = Math.max(0, (l.arma - 0.8) / 0.2);
            if (!hecho) continue;
            gl.uniform3f(u("ojo"), x, y, z); gl.uniform3f(u("lugar"), l.lugar[0], l.lugar[1], l.lugar[2]);
            for (const [i, n] of [[1, l.obra.nS], [2, l.obra.nL]] as const) {
                if (!n) continue;
                gl.uniform1i(u("modo"), i); gl.uniform1f(u("prende"), i === 1 ? hecho : hecho * l.prende); gl.blendFunc(gl.ONE, i === 1 ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
                gl.bindVertexArray(l.obra.vaos[i]); gl.drawArrays(gl.TRIANGLES, 0, n);
            }
        }

        // El polvo que arma un lugar y el hilo del pedido: de noche suman luz, de día tapan.
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        const px = (h / 2) / Math.tan((q.camara.fov * Math.PI) / 360);
        u = polvo.u; gl.useProgram(polvo.p);
        gl.uniformMatrix4fv(u("ver"), false, ver); gl.uniform1f(u("noche"), q.noche); gl.uniform1f(u("segundos"), q.segundos % 600); gl.uniform1f(u("px"), px); gl.uniform2f(u("niebla"), q.niebla[0], q.niebla[1]);
        for (const l of vistos) {
            if (l.arma >= 1) continue;
            const [x, y, z] = respecto(q.camara, l.lugar);
            gl.uniform3f(u("ojo"), x, y, z); gl.uniform3f(u("lugar"), l.lugar[0], l.lugar[1], l.lugar[2]); gl.uniform1f(u("arma"), l.arma);
            gl.bindVertexArray(granosDe(l.obra)); gl.drawArrays(gl.POINTS, 0, cuantos);
        }
        u = hilo.u; gl.useProgram(hilo.p);
        gl.uniformMatrix4fv(u("ver"), false, ver); gl.uniform1f(u("noche"), q.noche); gl.uniform1f(u("segundos"), q.segundos % 600); gl.uniform1f(u("px"), px);
        gl.bindVertexArray(vaHilo);
        for (const t of q.hilos) {
            if (t.punta <= t.cola) continue;
            gl.uniform3fv(u("curva"), t.curva.flat()); gl.uniform2f(u("tramo"), t.cola, t.punta); gl.uniform3f(u("tinta"), ...t.tinta); gl.uniform1f(u("ancho"), t.ancho);
            gl.drawArrays(gl.POINTS, 0, cuantosHilo);
        }
        gl.bindVertexArray(null);
    }

    const blanco = gl.createFramebuffer(), tex = gl.createTexture(), fondo = gl.createRenderbuffer(), leido = new Uint8Array(4);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.bindRenderbuffer(gl.RENDERBUFFER, fondo); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, blanco); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fondo);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    /** Qué lugar y qué pieza (0: el lugar mismo) se ven en (x, y), en píxeles CSS. */
    function tocar(q: Cuadro, lugares: EnEscena[], x: number, y: number): { lugar: number; pieza: number } | null {
        const ver = matriz(q.camara, q.ancho / q.alto), zoom = new Float32Array(16), cx = (2 * x) / q.ancho - 1, cy = 1 - (2 * y) / q.alto;
        // El lienzo de 1 × 1 mira justo ese píxel.
        for (let k = 0; k < 4; k++) { zoom[k * 4] = (ver[k * 4] - cx * ver[k * 4 + 3]) * q.ancho; zoom[k * 4 + 1] = (ver[k * 4 + 1] - cy * ver[k * 4 + 3]) * q.alto; zoom[k * 4 + 2] = ver[k * 4 + 2]; zoom[k * 4 + 3] = ver[k * 4 + 3]; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, blanco); gl.viewport(0, 0, 1, 1); gl.disable(gl.BLEND); gl.depthMask(true);
        gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(ids.p); gl.uniformMatrix4fv(ids.u("ver"), false, zoom);
        lugares.forEach((l, i) => {
            if (l.arma < 1) return;
            gl.uniform1f(ids.u("cualLugar"), i / 255); gl.uniform3f(ids.u("lugar"), l.lugar[0], l.lugar[1], l.lugar[2]); gl.uniform4fv(ids.u("poses"), l.poses); gl.uniform2fv(ids.u("extra"), l.extra);
            gl.bindVertexArray(l.obra.vaos[0]); gl.drawArrays(gl.TRIANGLES, 0, l.obra.malla.n);
        });
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, leido); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
        return leido[0] === 255 ? null : { pieza: leido[0], lugar: leido[1] };
    }
    return { pintar, tocar, olvidar: () => { for (const v of granos.values()) gl.deleteVertexArray(v); granos.clear(); } };
}

const VERT_POLVO = `#version 300 es
in vec3 punto; in vec4 dia,luna,azar;
uniform mat4 ver; uniform vec3 lugar,ojo; uniform float arma,noche,segundos,px; uniform vec2 niebla; out vec4 c; out float suma;
void main(){
  // El mismo umbral que usa el sombreado de los sólidos: el grano llega justo cuando nace lo que hay debajo.
  float u=(.09*max(0.,punto.y+.3)+.34*azar.x)/1.36, e=smoothstep(u-.42,u,arma);
  float giro=azar.y*6.283+segundos*.22*(azar.z-.5)+(1.-e)*2.6;
  vec3 lejos=vec3(cos(giro)*(5.+azar.z*9.),1.5+azar.w*9.+.35*sin(segundos*.6+azar.x*20.),sin(giro)*(5.+azar.z*9.));
  vec3 p=mix(lejos,punto,e*e*(3.-2.*e)); p.y+=sin(e*3.1416)*1.4*azar.w;
  gl_Position=ver*vec4(p+lugar,1.);
  float d=distance(p,ojo), ya=smoothstep(u,u+.14,arma);
  gl_PointSize=clamp(px*(.035+.05*azar.w)/gl_Position.w,1.2,18.);
  vec3 color=mix(dia.rgb,luna.rgb,noche); color=mix(color,vec3(1.,.78,.4),.35*noche*(1.-e)+.25*azar.z*noche);
  c=vec4(color*(1.+.5*noche),(1.-ya)*smoothstep(0.,.06,arma)*(1.-smoothstep(niebla.x,niebla.y,d))*mix(.35,1.,e)); suma=noche;
}`;
const VERT_HILO = `#version 300 es
in vec4 azar;
uniform mat4 ver; uniform vec3 curva[4],tinta; uniform vec2 tramo; uniform float noche,segundos,px,ancho; out vec4 c; out float suma;
vec3 en(float t){ float s=1.-t; return s*s*s*curva[0]+3.*s*s*t*curva[1]+3.*s*t*t*curva[2]+t*t*t*curva[3]; }
void main(){
  float k=fract(azar.x+segundos*(.05+.07*azar.y)), t=mix(tramo.x,tramo.y,k);
  float abre=ancho*(.25+.75*sin(3.1416*t))*(.2+1.2*azar.z*azar.z), g=azar.w*6.283+t*9.+segundos*(.6+azar.y);
  vec3 p=en(t)+vec3(cos(g)*.7,sin(g),sin(g*1.3+2.)*.7)*abre;
  gl_Position=ver*vec4(p,1.);
  float cabeza=smoothstep(.86,1.,k);
  gl_PointSize=clamp(px*(.03+.07*azar.y*azar.y+.07*cabeza)/gl_Position.w,1.4,30.);
  c=vec4(mix(tinta,vec3(1.,.86,.55),.45*azar.z+.4*cabeza),smoothstep(0.,.12,k)*(.35+.65*azar.y)*(1.-.3*step(.995,k))); suma=noche;
}`;
const FRAG_POLVO = `#version 300 es
precision mediump float; in vec4 c; in float suma; out vec4 sale;
void main(){ float r=length(gl_PointCoord-.5)*2., f=(1.-smoothstep(.55,1.,r))+suma*.5*exp(-r*r*4.); float a=c.a*min(1.,f)*(1.-smoothstep(.92,1.,r)); if(a<.004)discard; sale=vec4(c.rgb*a,a*mix(1.,.35,suma)); }`;
