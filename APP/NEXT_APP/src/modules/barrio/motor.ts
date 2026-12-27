import { ALTO, GIRO, LADO, SOL, type Malla, type Pieza } from "./kit";

/**
 * Dibuja las maquetas del barrio con WebGL2 sobre un solo lienzo: cada una se pinta y se entrega como imagen (ver
 * barrio.worker.ts). El sombreado es el de la esquina de la portada, para que todo parezca la misma ciudad a la misma hora.
 */
export interface Vista {
    ancho: number; alto: number; dpr: number;
    /** Giro y altura de la cámara, en radianes, sumados al ángulo de reposo. */
    giro: number; elevacion: number;
    /** 0 de día, 1 de noche; entre medio, el atardecer. */
    noche: number;
    /** Doce números por pieza (tres filas de una matriz afín), con la 0 fija. */
    poses: Float32Array;
    /** Por pieza: luz propia y resalte (0 a 1). */
    extra: Float32Array;
    segundos: number;
}
export interface Limites { izq: number; der: number; abajo: number; arriba: number }
export interface Obra { malla: Malla; piezas: Pieza[]; limites: Limites; soltar: () => void; vaos: WebGLVertexArrayObject[]; huella: WebGLTexture; nS: number; nL: number }
export const MAX_PIEZAS = 41;

/** Ejes de la cámara: tres columnas (x, y, z de pantalla) de una matriz 3 × 3. */
export function camara(giro: number, elevacion: number): Float32Array {
    const a = GIRO + giro, b = ALTO + elevacion, x = Math.sin(a), z = Math.cos(a), c = Math.cos(b), s = Math.sin(b);
    return new Float32Array([z, -x * s, x * c, 0, c, s, -x, -z * s, z * c]);
}
/** El rectángulo que ocupa la maqueta en pantalla, en metros, contando un poco de giro a cada lado. */
export function limitesDe(m: Malla): Limites {
    const l: Limites = { izq: Infinity, der: -Infinity, abajo: Infinity, arriba: -Infinity };
    for (const giro of [-0.22, 0, 0.22]) {
        const c = camara(m.reposo[0] + giro, m.reposo[1]);
        for (let i = 0; i < m.n; i++) {
            const x = m.posiciones[i * 3], y = m.posiciones[i * 3 + 1], z = m.posiciones[i * 3 + 2];
            const u = x * c[0] + z * c[6], v = x * c[1] + y * c[4] + z * c[7];
            if (u < l.izq) l.izq = u; if (u > l.der) l.der = u; if (v < l.abajo) l.abajo = v; if (v > l.arriba) l.arriba = v;
        }
    }
    return l;
}
/** Centro y escala para que la maqueta quepa entera en el lienzo. */
export function encuadre(l: Limites, ancho: number, alto: number): [number, number, number, number] {
    const m = 0.985, zoom = Math.min((ancho * m) / (l.der - l.izq), (alto * m) / (l.arriba - l.abajo));
    return [(l.izq + l.der) / 2, (l.abajo + l.arriba) / 2, (2 * zoom) / ancho, (2 * zoom) / alto];
}

type Lienzo = OffscreenCanvas | HTMLCanvasElement;
export type MotorBarrio = ReturnType<typeof crearMotorBarrio>;

export function crearMotorBarrio(lienzo: Lienzo, { modesto = false, conservar = false } = {}) {
    const gl = lienzo.getContext("webgl2", { alpha: true, antialias: !modesto, preserveDrawingBuffer: conservar, premultipliedAlpha: true }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error("Hace falta WebGL2");
    const compilar = (vert: string, frag: string, atributos: string[]) => {
        const p = gl.createProgram();
        for (const [tipo, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(tipo)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s); }
        atributos.forEach((a, i) => gl.bindAttribLocation(p, i, a));
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${gl.getProgramInfoLog(p) ?? "el sombreador no compiló"} ${(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join(" ")}`);
        const u = new Map<string, WebGLUniformLocation | null>();
        return { p, u: (k: string) => { if (!u.has(k)) u.set(k, gl.getUniformLocation(p, k)); return u.get(k)!; } };
    };
    const solidos = compilar(VERT, FRAG, ["punto", "normal", "dia", "luna", "dato"]);
    const calcos = compilar(VERT_CALCO, FRAG_CALCO, ["punto", "uvt", "tinta", "resto"]);
    const ids = compilar(VERT, FRAG_ID, ["punto", "normal", "dia", "luna", "dato"]);
    gl.enable(gl.DEPTH_TEST);

    // Un lienzo de 1 × 1 para saber qué pieza hay bajo el cursor.
    const blanco = gl.createFramebuffer(), punto = gl.createTexture(), fondo = gl.createRenderbuffer(), leido = new Uint8Array(4);
    gl.bindTexture(gl.TEXTURE_2D, punto); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.bindRenderbuffer(gl.RENDERBUFFER, fondo); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 1, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, blanco);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, punto, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fondo);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    function preparar(malla: Malla): Obra {
        const buffers: WebGLBuffer[] = [];
        const cargar = (datos: ArrayBufferView) => { const b = gl!.createBuffer(); gl!.bindBuffer(gl!.ARRAY_BUFFER, b); gl!.bufferData(gl!.ARRAY_BUFFER, datos, gl!.STATIC_DRAW); buffers.push(b); };
        const va = gl!.createVertexArray(); gl!.bindVertexArray(va);
        cargar(malla.posiciones); gl!.enableVertexAttribArray(0); gl!.vertexAttribPointer(0, 3, gl!.FLOAT, false, 0, 0);
        cargar(malla.normales); gl!.enableVertexAttribArray(1); gl!.vertexAttribPointer(1, 4, gl!.BYTE, true, 0, 0);
        cargar(malla.dia); gl!.enableVertexAttribArray(2); gl!.vertexAttribPointer(2, 4, gl!.UNSIGNED_BYTE, true, 0, 0);
        cargar(malla.luna); gl!.enableVertexAttribArray(3); gl!.vertexAttribPointer(3, 4, gl!.UNSIGNED_BYTE, true, 0, 0);
        cargar(malla.datos); gl!.enableVertexAttribArray(4); gl!.vertexAttribPointer(4, 4, gl!.UNSIGNED_BYTE, false, 0, 0);
        const calco = (d: Float32Array) => {
            const v = gl!.createVertexArray(); gl!.bindVertexArray(v); cargar(d);
            [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 2, 40]].forEach(([i, n, o]) => { gl!.enableVertexAttribArray(i); gl!.vertexAttribPointer(i, n, gl!.FLOAT, false, 48, o); });
            return v;
        };
        const vs = calco(malla.sombras), vl = calco(malla.luces);
        gl!.bindVertexArray(null);
        const huella = gl!.createTexture();
        gl!.bindTexture(gl!.TEXTURE_2D, huella); gl!.pixelStorei(gl!.UNPACK_ALIGNMENT, 1);
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R8, LADO, LADO, 0, gl!.RED, gl!.UNSIGNED_BYTE, malla.huella);
        for (const f of [gl!.TEXTURE_MIN_FILTER, gl!.TEXTURE_MAG_FILTER]) gl!.texParameteri(gl!.TEXTURE_2D, f, gl!.LINEAR);
        for (const w of [gl!.TEXTURE_WRAP_S, gl!.TEXTURE_WRAP_T]) gl!.texParameteri(gl!.TEXTURE_2D, w, gl!.CLAMP_TO_EDGE);
        const vaos = [va, vs, vl];
        return { malla, piezas: malla.piezas, limites: limitesDe(malla), vaos, huella, nS: malla.sombras.length / 12, nL: malla.luces.length / 12,
            soltar() { for (const b of buffers) gl!.deleteBuffer(b); for (const v of vaos) gl!.deleteVertexArray(v); gl!.deleteTexture(huella); } };
    }
    const geometria = (g: typeof solidos, o: Obra, v: Vista, marco: number[]) => {
        gl.useProgram(g.p);
        gl.uniformMatrix3fv(g.u("cam"), false, camara(v.giro, v.elevacion));
        gl.uniform4f(g.u("marco"), marco[0], marco[1], marco[2], marco[3]);
        gl.uniform4fv(g.u("poses"), v.poses); gl.uniform2fv(g.u("extra"), v.extra);
        gl.bindVertexArray(o.vaos[0]);
    };
    function pintar(o: Obra, v: Vista) {
        const w = Math.max(1, Math.round(v.ancho * v.dpr)), h = Math.max(1, Math.round(v.alto * v.dpr));
        if (lienzo.width !== w) lienzo.width = w;
        if (lienzo.height !== h) lienzo.height = h;
        const marco = encuadre(o.limites, v.ancho, v.alto), cam = camara(v.giro, v.elevacion), m = o.malla;
        gl!.viewport(0, 0, w, h); gl!.clearColor(0, 0, 0, 0); gl!.depthMask(true); gl!.disable(gl!.BLEND);
        gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
        geometria(solidos, o, v, marco);
        const u = solidos.u;
        gl!.uniform3f(u("ojo"), cam[2], cam[5], cam[8]); gl!.uniform3f(u("sol"), SOL[0], SOL[1], SOL[2]);
        gl!.uniform1f(u("noche"), v.noche); gl!.uniform1f(u("segundos"), v.segundos % 600);
        const a = new Float32Array(32), b = new Float32Array(32);
        m.lamparas.forEach((l, i) => { a.set([...l.p, 1 / l.radio], i * 4); b.set([...l.color, l.fuerza * (v.noche + l.dia * (1 - v.noche))], i * 4); });
        gl!.uniform4fv(u("lugares"), a); gl!.uniform4fv(u("tintes"), b); gl!.uniform1i(u("lamparas"), m.lamparas.length);
        gl!.activeTexture(gl!.TEXTURE0); gl!.bindTexture(gl!.TEXTURE_2D, o.huella); gl!.uniform1i(u("huella"), 0);
        gl!.drawArrays(gl!.TRIANGLES, 0, m.n);
        // Sombras de contacto y resplandores, sin escribir profundidad.
        gl!.useProgram(calcos.p); gl!.enable(gl!.BLEND); gl!.depthMask(false);
        gl!.uniformMatrix3fv(calcos.u("cam"), false, cam); gl!.uniform4f(calcos.u("marco"), marco[0], marco[1], marco[2], marco[3]);
        gl!.uniform1f(calcos.u("noche"), v.noche); gl!.uniform2f(calcos.u("lienzo"), w, h);
        for (const [i, n] of [[1, o.nS], [2, o.nL]] as const) {
            if (!n) continue;
            gl!.uniform1i(calcos.u("modo"), i); gl!.blendFunc(gl!.ONE, i === 1 ? gl!.ONE_MINUS_SRC_ALPHA : gl!.ONE);
            gl!.bindVertexArray(o.vaos[i]); gl!.drawArrays(gl!.TRIANGLES, 0, n);
        }
        gl!.bindVertexArray(null);
    }
    /** Índice de la pieza que se ve en (x, y), en píxeles CSS desde arriba a la izquierda. 0 si no es ninguna; −1 fuera de la maqueta. */
    function tocar(o: Obra, v: Vista, x: number, y: number): number {
        const [cx, cy, sx, sy] = encuadre(o.limites, v.ancho, v.alto);
        // El lienzo de 1 × 1 mira justo ese píxel: se corre el centro y se amplía.
        const px = cx + ((2 * x) / v.ancho - 1) / sx, py = cy + (1 - (2 * y) / v.alto) / sy;
        gl!.bindFramebuffer(gl!.FRAMEBUFFER, blanco); gl!.viewport(0, 0, 1, 1); gl!.disable(gl!.BLEND); gl!.depthMask(true);
        gl!.clearColor(1, 1, 1, 1); gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
        geometria(ids, o, v, [px, py, sx * v.ancho, sy * v.alto]);
        gl!.drawArrays(gl!.TRIANGLES, 0, o.malla.n);
        gl!.readPixels(0, 0, 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, leido);
        gl!.bindFramebuffer(gl!.FRAMEBUFFER, null); gl!.bindVertexArray(null);
        return leido[0] === 255 ? -1 : leido[0];
    }
    return { gl, compilar, preparar, pintar, tocar, perdido: () => gl.isContextLost() };
}

/*
 * Con MUNDO, el mismo sombreado sirve a la historia de la portada (src/modules/viaje): cámara en perspectiva, varios lugares en
 * la misma escena, niebla y un frente que los va armando de abajo hacia arriba.
 */
export const enMundo = (fuente: string) => fuente.replace("#version 300 es\n", "#version 300 es\n#define MUNDO\n");
export const VERT = `#version 300 es
in vec3 punto; in vec4 normal, dia, luna, dato;
#ifdef MUNDO
uniform mat4 ver; uniform vec3 lugar;
#endif
uniform mat3 cam; uniform vec4 marco; uniform vec4 poses[${MAX_PIEZAS * 3}]; uniform vec2 extra[${MAX_PIEZAS}];
out vec3 p, n, q; out vec4 cDia, cLuna; out vec4 m; flat out int cual; flat out vec2 x;
void main(){
  int i=int(dato.w); cual=i; x=extra[i];
  vec4 a=vec4(punto,1.); q=punto;
  p=vec3(dot(poses[i*3],a),dot(poses[i*3+1],a),dot(poses[i*3+2],a));
  vec3 s=normal.xyz; n=normalize(vec3(dot(poses[i*3].xyz,s),dot(poses[i*3+1].xyz,s),dot(poses[i*3+2].xyz,s)));
  cDia=dia; cLuna=luna; m=vec4(dato.x,dato.yz/255.,0.);
#ifdef MUNDO
  gl_Position=ver*vec4(p+lugar,1.);
#else
  vec3 v=cam*p;
  gl_Position=vec4((v.xy-marco.xy)*marco.zw,-v.z*.038,1.);
#endif
}`;
export const FRAG_ID = `#version 300 es
precision mediump float; flat in int cual; out vec4 sale;
void main(){ sale=vec4(float(cual)/255.,0.,0.,1.); }`;
export const FRAG = `#version 300 es
precision highp float;
#ifdef MUNDO
uniform vec2 niebla; uniform float arma; uniform vec3 filo;
#endif
uniform sampler2D huella; uniform vec3 ojo,sol; uniform float noche,segundos; uniform vec4 lugares[8],tintes[8]; uniform int lamparas;
in vec3 p,n,q; in vec4 cDia,cLuna,m; flat in int cual; flat in vec2 x; out vec4 sale;
float linea(float t,float a,float b){return 1.-smoothstep(a,b,abs(t));}
float grano(vec2 s){return fract(52.982*fract(dot(s,vec2(.06711,.00584))))-.5;}
void main(){
#ifdef MUNDO
  // Se arma por granos, de abajo hacia arriba; el borde que avanza brilla.
  vec3 haciaOjo=ojo-p; float lejos=length(haciaOjo), nace=1.;
  if(arma<1.){ vec3 celda=floor(q*7.); float u=.09*max(0.,p.y+.3)+.34*fract(52.982*fract(dot(celda,vec3(.06711,.00584,.0419)))); nace=arma*1.36-u; if(nace<0.)discard; }
  vec3 mirada=haciaOjo/lejos;
#else
  vec3 mirada=ojo;
#endif
  vec3 base=mix(cDia.rgb,cLuna.rgb,noche); float em=mix(cDia.a,cLuna.a,noche);
  int tipo=int(m.x+.5); float ao=m.y,directa=m.z,g=grano(gl_FragCoord.xy);
  if(tipo==0){ float veta=sin(q.y*47.+sin(3.*(q.x+q.z)))+sin(q.z*73.+q.x*31.+3.*sin(q.y)); base+=.005*veta; }
  if(tipo==3||tipo==4||tipo==7||tipo==6){
    vec2 uv=(p.xz*10.+${(LADO / 2).toFixed(1)})/${LADO.toFixed(1)}; float s=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(huella,uv+vec2(i,j)*.0056).r;
    directa=1.-s/9.; ao=mix(ao,1.,.45);
    base+=g*.034;
    if(tipo==4){ vec2 d=abs(fract((p.xz+.19)/1.08)-.5); float k=min(d.x,d.y); base*=1.-.16*linea(k,.0,.058); base+=.021*linea(k-.045,.0,.035)+.042*grano(floor((p.xz+.19)/1.08+.5)); }
    if(tipo==7){ float h=grano(floor(p.xz*9.))+.6*grano(floor(p.xz*3.1+4.)); base*=1.+.16*h; }
    if(tipo==6){ float o=sin(p.x*3.1+segundos*.9)+sin(p.z*4.3-segundos*.7)+sin((p.x+p.z)*2.2+segundos*.5); base+=vec3(.05,.1,.11)*smoothstep(1.1,2.6,o); }
  }
  vec3 local=vec3(0.);
  for(int i=0;i<8;i++){ if(i>=lamparas)break; vec3 d=(p-lugares[i].xyz)*lugares[i].w; local+=tintes[i].rgb*tintes[i].a*exp(-dot(d,d)*1.4); }
  float rim=pow(1.-clamp(dot(mirada,n),0.,1.),2.8);
  vec3 borde=vec3(.64,.85,1.)*rim*ao, pintura=vec3(0.);
  if(noche>0.){
    float luna=max(0.,dot(n,normalize(vec3(.52,1.,-.6))));
    vec3 luz=vec3(.31,.405,.645)+vec3(.15,.25,.29)*luna+local*1.05;
    vec3 v=base*luz*ao+borde*.25;
    v+=vec3(.037,.081,.132)*smoothstep(.4,5.4,p.y)*(.56+.59*n.y)*ao+local*.07*ao;
    pintura+=v*noche;
  }
  if(noche<1.){
    float nl=dot(n,sol), tono=smoothstep(-.05,.24,nl)*(.5+.5*max(nl,0.))*directa;
    vec3 d=vec3(.648,.712,.81)+.066*n.y+vec3(.55,.408,.21)*tono+vec3(.115,.068,.02)*max(0.,-n.y)+local+vec3(.09,.031,.002)*max(0.,n.z)*directa;
    d=base*d*ao+borde*.16;
    pintura+=(d-.485*max(d-.85,vec3(0.)))*(1.-noche);
  }
  if(tipo==1){
    float v=p.y*.36+dot(p,vec3(n.z,0.,-n.x))*.52, r=linea(fract(v*.63)-.5,.025,.088)+.6*linea(fract(v*.63)-.34,.0,.027);
    vec3 cielo=mix(vec3(.04,.125,.15),vec3(.35,.75,1.),fract(p.y*.4)*.66);
    pintura+=cielo*(.28+.15*n.z+.28*r+.1*sin(v))*mix(.66,1.,ao)*(1.-.48*noche);
  }
  if(tipo==2&&em>0.){ base+=vec3(.015,.11,.15)*cos(p.y*3.+p.x+p.z)*.5; base*=.76+.24*ao; }
  pintura=mix(pintura,base,clamp(em+x.x*.9,0.,1.));
  // La pieza señalada se aclara y toma un filo turquesa.
  pintura+=x.y*(pintura*.2+vec3(.04,.12,.105)*(.35+rim*2.));
#ifdef MUNDO
  pintura+=filo*(1.-smoothstep(0.,.075,nace));
  float queda=1.-smoothstep(niebla.x,niebla.y,lejos);
  sale=vec4((pintura+g*.012)*queda,queda);
#else
  sale=vec4(pintura+g*.012,1.);
#endif
}`;
export const VERT_CALCO = `#version 300 es
in vec3 punto,uvt; in vec4 tinta; in vec2 resto;
#ifdef MUNDO
uniform mat4 ver; uniform vec3 lugar,der,arr,ojo; uniform vec2 niebla; out float queda;
#endif
uniform mat3 cam; uniform vec4 marco;
out vec3 u; out vec4 c; out float solo;
void main(){
  u=uvt; c=tinta; solo=resto.x;
#ifdef MUNDO
  vec3 w=punto; if(uvt.z==2.) w+=(der*uvt.x+arr*uvt.y)*resto.y+normalize(ojo-punto)*.2;
  queda=1.-smoothstep(niebla.x,niebla.y,distance(w,ojo)); gl_Position=ver*vec4(w+lugar,1.);
#else
  vec3 v=cam*punto;
  if(uvt.z==2.){ v.xy+=uvt.xy*resto.y; v.z+=.12; }
  gl_Position=vec4((v.xy-marco.xy)*marco.zw,-v.z*.038,1.);
#endif
}`;
export const FRAG_CALCO = `#version 300 es
precision highp float;
#ifdef MUNDO
in float queda; uniform float prende;
#endif
uniform int modo; uniform float noche; uniform vec2 lienzo; in vec3 u; in vec4 c; in float solo; out vec4 sale;
void main(){
  float r=length(u.xy), f=1.-smoothstep(0.,1.,r); int t=int(u.z+.5);
  if(t==1)f=(1.-smoothstep(.67,1.,abs(u.x)))*(1.-smoothstep(.28,1.,abs(u.y)));
  if(t==2)f=exp(-r*r*6.)+.5*exp(-r*r*53.)-.0025;
  if(t==4){ vec2 d=min(gl_FragCoord.xy,lienzo-gl_FragCoord.xy); f*=smoothstep(1.,max(2.,.075*min(lienzo.x,lienzo.y)),min(d.x,d.y)); }
  float a=c.a*max(0.,f)*mix(1.,noche,solo);
#ifdef MUNDO
  if(t==4)discard; // la sombra bajo el tablero: aquí hay calle
  a*=queda*prende;
#endif
  sale=vec4(c.rgb*a,modo==1?a:0.);
}`;
