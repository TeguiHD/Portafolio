import { crearKit, GIRO, Pose } from "@/modules/barrio/kit";
import { camara, crearMotorBarrio, encuadre, MAX_PIEZAS, type Limites, type Vista } from "@/modules/barrio/motor";
import { nitidez } from "../comun/nitidez";
import { BALDE, casa, chorroDe, equipoDe, FUERA, GRIFO, PASOS, REVIENTA, vivo, type Estado, type Suceso } from "./motor";
import { EQUIPO, modelar, type Cuadro } from "./pasaje";

/**
 * El dibujo de la Guerra de agua: la maqueta del pasaje con el motor del barrio, y encima el agua (gotas, chorros, charcos y
 * sombras en un solo envío, tapadas por lo que tengan delante) y los rótulos en un lienzo aparte.
 */
const VERT = `#version 300 es
in vec2 q; in vec3 c; in vec4 tinta; in vec4 v; uniform mat3 cam; uniform vec4 marco; out vec2 u; out vec4 t; flat out int tipo;
void main(){ tipo=int(v.w+.5); u=q; t=tinta; vec3 w;
  if(tipo<2){ w=cam*(c+vec3(q.x*v.x,0.,q.y*v.x)); }
  else { w=cam*c; vec2 d=(cam*vec3(v.y,0.,v.z)).xy; float l=length(d); vec2 a=l>.001?d/l:vec2(1.,0.); w.xy+=a*q.x*(v.x+l*.055)+vec2(-a.y,a.x)*q.y*v.x; }
  gl_Position=vec4((w.xy-marco.xy)*marco.zw,-w.z*.038-(tipo<2?.0012:.004),1.); }`;
const FRAG = `#version 300 es
precision mediump float; in vec2 u; in vec4 t; flat in int tipo; out vec4 sale;
void main(){ float r=length(u), a; if(r>1.)discard;
  if(tipo==0) a=smoothstep(1.,.35,r); else if(tipo==1) a=smoothstep(1.,.93,r)*smoothstep(.76,.85,r); else a=smoothstep(1.,.55,r);
  vec3 k=t.rgb; if(tipo==2) k+=.35*smoothstep(.6,.1,length(u-vec2(-.25,.3))); a*=t.a; sale=vec4(k*a,a); }`;
const { sin, cos, PI, min, max, random, hypot } = Math, ELEVA = 0.4, TOPE = 1500, POR = 11;
interface Gota { x: number; y: number; z: number; vx: number; vy: number; vz: number; vida: number; dura: number; s: number }
interface Charco { x: number; z: number; r: number; t: number; dura: number; onda: boolean }
const rgb = (c: number): [number, number, number] => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], TINTE = EQUIPO.map(rgb), CELESTE: [number, number, number] = [0.72, 0.92, 1];
export interface Extra { yo: number; nombres: readonly (string | null)[]; ms: number; corrido?: readonly { x: number; y: number }[]; /** A dónde apunto, si apunto yo. */ mira: { x: number; y: number } | null; rotulos: boolean }

export class Dibujo {
    private motor; private obra; private pose = new Pose(); private q: Cuadro; private programa; private vao: WebGLVertexArrayObject; private caja: WebGLBuffer; private datos = new Float32Array(TOPE * POR); private n = 0;
    private v: Vista; private gotas: Gota[] = []; private charcos: Charco[] = []; private antes = 0; private letras: CanvasRenderingContext2D; private marco: [number, number, number, number] = [0, 0, 1, 1]; private pasos = 0;
    ancho = 1; alto = 1; parada = false; private dado = 1;
    constructor(private lienzo: HTMLCanvasElement, private encima: HTMLCanvasElement, e: Estado, private quieto: boolean, private modesto: boolean) {
        this.q = { e, yo: 0, en: e.jugadores.map((j) => ({ x: j.x, y: j.y, anda: 0, rapido: 0 })), segundos: 0 };
        this.motor = crearMotorBarrio(lienzo, { modesto }); const k = crearKit({ modesto }); modelar(k, this.q); this.obra = this.motor.preparar(k.terminar()); this.letras = encima.getContext("2d")!;
        this.v = { ancho: 1, alto: 1, dpr: 1, giro: -GIRO, elevacion: ELEVA, noche: 0, poses: new Float32Array(MAX_PIEZAS * 12), extra: new Float32Array(MAX_PIEZAS * 2), segundos: 0 }; this.v.poses.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
        const { gl } = this.motor; this.programa = this.motor.compilar(VERT, FRAG, ["q", "c", "tinta", "v"]); this.vao = gl.createVertexArray()!; gl.bindVertexArray(this.vao);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        this.caja = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.caja); gl.bufferData(gl.ARRAY_BUFFER, this.datos.byteLength, gl.DYNAMIC_DRAW);
        ([[1, 3, 0], [2, 4, 12], [3, 4, 28]] as const).forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, POR * 4, o); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
    }
    ambiente(oscuro: boolean) { this.v.noche = oscuro ? 0.42 : 0; }
    /** `lado`: de qué equipo soy. Con la pantalla parada, mi casa queda abajo. */
    medir(ancho: number, alto: number, lado: 0 | 1, aire: { arriba: number; abajo: number }) {
        if (ancho < 2 || alto < 2) return; this.ancho = ancho; this.alto = alto; this.parada = alto > ancho * 1.05; this.dado = lado ? -1 : 1; this.v.ancho = ancho; this.v.alto = alto; this.v.dpr = min(nitidez(ancho, alto), this.modesto ? 1 : 2); this.v.giro = -GIRO + (this.parada ? -this.dado * PI / 2 : 0);
        const c = camara(this.v.giro, ELEVA), l: Limites = { izq: Infinity, der: -Infinity, abajo: Infinity, arriba: -Infinity };
        // Con la pantalla parada los techos solo quitan ancho: se dejan salir por el costado.
        for (const x of [-9.25, 9.25]) for (const [y, z] of this.parada ? ([[-0.2, 5.3], [0, -5.75]] as const) : ([[-0.5, 5.55], [0, 5.55], [2.95, -6.9], [0, -6.95]] as const)) { const u = x * c[0]! + z * c[6]!, w = x * c[1]! + y * c[4]! + z * c[7]!; l.izq = min(l.izq, u); l.der = max(l.der, u); l.abajo = min(l.abajo, w); l.arriba = max(l.arriba, w); }
        // El marcador va arriba y los pulgares abajo: la cancha se corre a lo que queda libre.
        const libre = max(80, alto - aire.arriba - aire.abajo), k = min(ancho / (l.der - l.izq), libre / (l.arriba - l.abajo)), medio = (l.arriba + l.abajo) / 2, w = ancho / k, h = alto / k, corre = (aire.arriba - aire.abajo) / 2 / k; l.izq = (l.izq + l.der) / 2 - w / 2; l.der = l.izq + w; l.abajo = medio + corre - h / 2; l.arriba = l.abajo + h;
        this.obra.limites = l; this.marco = encuadre(l, ancho, alto); const d = this.v.dpr; if (this.encima.width !== Math.round(ancho * d) || this.encima.height !== Math.round(alto * d)) { this.encima.width = Math.round(ancho * d); this.encima.height = Math.round(alto * d); }
    }
    private enPantalla(x: number, y: number, z: number): [number, number] { const c = camara(this.v.giro, ELEVA), u = x * c[0]! + z * c[6]!, w = x * c[1]! + y * c[4]! + z * c[7]!; return [(((u - this.marco[0]) * this.marco[2] + 1) / 2) * this.ancho, ((1 - (w - this.marco[1]) * this.marco[3]) / 2) * this.alto]; }
    /** De un punto del lienzo al suelo del pasaje. */
    alSuelo(px: number, py: number): { x: number; y: number } { const c = camara(this.v.giro, ELEVA), u = ((px / this.ancho) * 2 - 1) / this.marco[2] + this.marco[0], w = (1 - (py / this.alto) * 2) / this.marco[3] + this.marco[1], d = c[0]! * c[7]! - c[6]! * c[1]!; return { x: (u * c[7]! - c[6]! * w) / d, y: (c[0]! * w - u * c[1]!) / d }; }
    /** Una dirección como se ve en la pantalla (derecha, abajo), en el pasaje. */
    haciaMundo = (x: number, y: number): [number, number] => (this.parada ? [-y * this.dado, x * this.dado] : [x, y]);

    private pon(x: number, y: number, z: number, c: readonly [number, number, number], a: number, s: number, tipo: number, vx = 0, vz = 0) { if (this.n >= TOPE) return; this.datos.set([x, y, z, c[0], c[1], c[2], a, s, vx, vz, tipo], this.n++ * POR); }
    private salpica(x: number, y: number, z: number, n: number, fuerza: number) { if (this.quieto) n = Math.ceil(n / 4); if (this.modesto) n = Math.ceil(n / 2); for (let i = 0; i < n && this.gotas.length < 420; i++) { const a = random() * 2 * PI, f = fuerza * (0.4 + random() * 0.8); this.gotas.push({ x, y, z, vx: cos(a) * f, vy: 1.4 + random() * fuerza * 1.1, vz: sin(a) * f, vida: 0, dura: 0.7, s: 0.035 + random() * 0.05 }); } }
    private moja(x: number, z: number, r: number, onda = false) { if (this.charcos.length > 70) this.charcos.shift(); this.charcos.push({ x, z, r, t: 0, dura: onda ? 0.5 : 5, onda }); }
    suceso(s: Suceso, e: Estado) {
        if (s.que === "revienta") { this.salpica(s.x, 0.3, s.y, 46, 3); this.moja(s.x, s.y, REVIENTA * 0.85); this.moja(s.x, s.y, REVIENTA, true); }
        else if (s.que === "balde") { this.salpica(s.x, 0.5, s.y, 60, 3.2); this.moja(s.x, s.y, BALDE); this.moja(s.x, s.y, BALDE, true); }
        else if (s.que === "remojon") { const j = e.jugadores[s.quien]!; this.salpica(j.x, 0.9, j.y, 54, 2.7); this.moja(j.x, j.y, 0.8); }
        else if (s.que === "empieza") { this.gotas = []; this.charcos = []; }
    }
    pintar(e: Estado, x: Extra) {
        const dt = this.antes ? min(0.1, (x.ms - this.antes) / 1000) : 0.016; this.antes = x.ms; this.pasos++; const q = this.q; q.e = e; q.yo = x.yo; q.segundos += this.quieto ? 0 : dt; const s = q.segundos;
        e.jugadores.forEach((j, i) => { const v = q.en[i]!, c = x.corrido?.[i], seco = j.fuera && j.fuera < FUERA - 34, [hx, hy] = casa(i), nx = seco ? hx : j.x + (c?.x ?? 0), ny = seco ? hy : j.y + (c?.y ?? 0), rapido = min(1, hypot(j.vx, j.vy) / 0.05); v.x = nx; v.y = ny; v.rapido += (rapido - v.rapido) * 0.25; v.anda += dt * 13 * v.rapido; });
        for (const p of this.obra.piezas) { this.pose.nueva(); p.mueve?.(this.pose, 0, s); this.v.poses.set(this.pose.m, p.indice * 12); this.v.extra[p.indice * 2] = this.pose.brillo; } this.v.segundos = s; this.motor.pintar(this.obra, this.v);
        // El agua y lo que va pegado al suelo. Primero lo de abajo.
        this.n = 0; const gris: [number, number, number] = [0.05, 0.09, 0.16], luz = 1 - this.v.noche * 0.25, celeste: [number, number, number] = [CELESTE[0] * luz, CELESTE[1] * luz, CELESTE[2]];
        for (const c of this.charcos) { c.t += dt; const k = c.t / c.dura; if (c.onda) this.pon(c.x, 0.03, c.z, celeste, 0.85 * (1 - k), c.r * (0.3 + 0.9 * k), 1); else this.pon(c.x, 0.021, c.z, [0.1, 0.2, 0.33], 0.36 * min(1, (1 - k) * 2), c.r * min(1, 0.55 + c.t * 3), 0); } this.charcos = this.charcos.filter((c) => c.t < c.dura);
        q.en.forEach((v, i) => { const j = e.jugadores[i]!; this.pon(v.x, 0.024, v.y, gris, 0.5, 0.42, 0); if (i === x.yo && vivo(j)) this.pon(v.x, 0.026, v.y, TINTE[equipoDe(i)]!, 0.95, 0.56 + 0.03 * sin(s * 4), 1); });
        for (const g of e.globos) { const t = g.t / g.dura, mio = equipoDe(g.de) === equipoDe(x.yo); this.pon(g.x + (g.hx - g.x) * t, 0.03, g.y + (g.hy - g.y) * t, gris, 0.45, 0.2, 0); this.pon(g.hx, 0.028, g.hy, mio ? TINTE[equipoDe(x.yo)]! : [1, 0.35, 0.3], 0.35 + 0.5 * t, REVIENTA * (0.6 + 0.4 * t), 1); }
        if (e.balde) { const k = 1 - e.balde.en / 95; this.pon(e.balde.x, 0.027, e.balde.y, gris, 0.25 + 0.35 * k, BALDE * (0.5 + 0.5 * k), 0); this.pon(e.balde.x, 0.028, e.balde.y, [1, 0.82, 0.3], 0.9, BALDE, 1); }
        if (x.mira && vivo(e.jugadores[x.yo]!)) this.pon(x.mira.x, 0.03, x.mira.y, [1, 1, 1], 0.7, 0.24, 1);
        // El grifo: dos arcos y un rocío, siempre iguales para un mismo segundo.
        const N = this.modesto ? 26 : 60; for (let i = 0; i < N; i++) { const h = (i * 0.618034) % 1, t = (s * 0.95 + i / N + h * 0.05) % 1, lado = i % 3, a = (lado === 0 ? 0 : lado === 1 ? PI : PI / 2) + (h - 0.5) * 0.5, l = 0.3 + (0.7 + h * 0.35) * t; this.pon(cos(a) * l, 0.52 + 1.25 * t - 1.9 * t * t + (h - 0.5) * 0.08, sin(a) * l, celeste, 0.85 * (1 - t * 0.35), 0.036 + 0.03 * h, 2, cos(a) * 2.2, sin(a) * 2.2); } for (let i = 0; i < 3; i++) { const t = (s * 0.7 + i / 3) % 1; this.pon(0, 0.026, 0, celeste, 0.4 * (1 - t), GRIFO * (0.25 + 0.75 * t), 1); }
        // Los chorros: una fila de gotas que corre hasta donde llega el agua.
        e.jugadores.forEach((j, i) => {
            if (!j.chorro || !vivo(j)) return; const { largo, da } = chorroDe(e, i), v = q.en[i]!, dx = cos(j.mira), dy = sin(j.mira), m = Math.ceil((this.modesto ? 4 : 7) * largo) + 2, color = TINTE[equipoDe(i)]!, c: [number, number, number] = [celeste[0] * 0.72 + color[0] * 0.28, celeste[1] * 0.72 + color[1] * 0.28, celeste[2] * 0.8 + color[2] * 0.2], baja = da >= 0 || largo < j.chorro - 0.05 ? 0.12 : 0.75;
            for (let g = 0; g < m; g++) { const h = ((g * 0.754877 + i * 0.31) % 1) - 0.5, f = (g + ((s * 9) % 1)) / m, l = 0.85 + max(0, largo - 0.85) * f, ab = h * 0.16 * f; this.pon(v.x + dx * l - dy * ab, 1.03 + 0.14 * sin(f * PI) - baja * f * f + h * 0.05, v.y + dy * l + dx * ab, c, 0.95, 0.05 + 0.03 * f, 2, dx * 4.5, dy * 4.5); }
            if (this.pasos % 2 === 0) { const l = max(0.9, largo); this.salpica(v.x + dx * l, da >= 0 ? 1 : 1.03 - baja, v.y + dy * l, da >= 0 ? 3 : 1, 1); if (da < 0 && this.pasos % 10 === 0) this.moja(v.x + dx * l, v.y + dy * l, 0.32); }
        });
        // A quien está mojado le caen gotas.
        e.jugadores.forEach((j, i) => { if (vivo(j) && j.mojado > 25 && random() < j.mojado / 420) this.gotas.push({ x: q.en[i]!.x + (random() - 0.5) * 0.35, y: 0.9, z: q.en[i]!.y + (random() - 0.5) * 0.35, vx: 0, vy: 0, vz: 0, vida: 0, dura: 0.5, s: 0.035 }); });
        for (const g of this.gotas) { g.vida += dt; g.vy -= 9.8 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.y > 0.03) this.pon(g.x, g.y, g.z, celeste, 0.9 * (1 - g.vida / g.dura), g.s, 2, g.vx * 0.5, g.vz * 0.5); } this.gotas = this.gotas.filter((g) => g.vida < g.dura && g.y > 0);
        const { gl } = this.motor, p = this.programa; gl.useProgram(p.p); gl.uniformMatrix3fv(p.u("cam"), false, camara(this.v.giro, this.v.elevacion)); gl.uniform4f(p.u("marco"), ...this.marco); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.caja); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.datos, 0, this.n * POR); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); gl.bindVertexArray(null); gl.depthMask(true);
        this.rotular(e, x);
    }
    /** Nombres y barras, sobre la cabeza de cada quien. */
    private rotular(e: Estado, x: Extra) {
        const c = this.letras, d = this.v.dpr; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, this.ancho, this.alto); if (!x.rotulos) return; const chico = this.ancho < 560, w = chico ? 34 : min(76, 34 + this.ancho / 40), h = chico ? 5 : 7, letra = chico ? 12.5 : min(20, 12 + this.ancho / 180); c.font = `700 ${letra}px system-ui, sans-serif`; c.textAlign = "center"; c.lineJoin = "round";
        e.jugadores.forEach((j, i) => {
            const v = this.q.en[i]!, [px, py] = this.enPantalla(v.x, 1.95, v.y), eq = equipoDe(i), yo = i === x.yo, color = `#${EQUIPO[eq].toString(16).padStart(6, "0")}`; let y = py;
            const barra = (de: number, tinta: string, alto = h) => { c.fillStyle = "rgb(9 16 28 / .72)"; c.beginPath(); c.roundRect(px - w / 2 - 1.5, y - alto - 1.5, w + 3, alto + 3, 4); c.fill(); c.fillStyle = tinta; c.beginPath(); c.roundRect(px - w / 2, y - alto, max(0.01, w * de), alto, 3); c.fill(); y -= alto + 4; };
            const texto = (t: string, tinta: string) => { c.lineWidth = 3.5; c.strokeStyle = "rgb(9 16 28 / .8)"; c.strokeText(t, px, y - 2); c.fillStyle = tinta; c.fillText(t, px, y - 2); y -= letra + 3; };
            if (j.fuera) { if (j.fuera < FUERA - 34) texto(`${Math.ceil(j.fuera / PASOS)}`, "#fff"); return; }
            if (yo) { barra(j.agua / 100, j.agua < 20 ? "#ffcf5c" : "#7fd6ff"); for (let g = 0; g < 2; g++) { c.fillStyle = g < j.globos ? "#ff7a93" : "rgb(9 16 28 / .55)"; c.beginPath(); c.arc(px + w / 2 + 9 + g * (h + 5), y + h / 2 + 4 - h / 2, h * 0.62, 0, 7); c.fill(); } }
            barra(j.mojado / 100, j.mojado > 70 ? "#ff6b5e" : "#4aa3ff"); const t = x.nombres[i]; if (t) texto(t, yo ? "#fff" : color === "#14b8a6" ? "#7ff0dc" : "#ffb79b");
        });
    }
    perdido() { return this.motor.perdido(); }
    cerrar() { this.obra.soltar(); this.motor.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
