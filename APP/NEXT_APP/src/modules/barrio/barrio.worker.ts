import type { Temporada } from "@/modules/temporadas/calendario";
import { maquetaGlb } from "./exportar";
import { Pose, crearKit, type Pieza } from "./kit";
import { MAQUETAS, type NombreMaqueta } from "./maquetas";
import { MAX_PIEZAS, crearMotorBarrio, type MotorBarrio, type Obra, type Vista } from "./motor";
import type { AlBarrio, DelBarrio } from "./protocolo";
import { crearHistoria, type Historia } from "@/modules/viaje/historia";
import { LUGARES } from "@/modules/viaje/maquetas";
import { LEIDA, leyendo, type NombreLugar } from "@/modules/viaje/guion";

/**
 * Dibuja todas las maquetas de la página con un solo contexto WebGL. Cada una se pinta en el lienzo propio del Worker y se
 * pasa al suyo con transferToImageBitmap: así el hilo de la página nunca espera al 3D.
 */
const TOPE_GIRO = 0.62, DURA = 0.9, REPOSO_MS = 33, ATARDECER_S = 1.1;

interface Accion { f: number; hacia: 0 | 1; golpe: boolean; dura: number }
interface Lugar {
    nombre: NombreMaqueta; obra: Obra; lienzo: OffscreenCanvas; salida: ImageBitmapRenderingContext; vista: Vista; ve: boolean; sucio: boolean;
    /** Giro pedido con la mano, por el avance de la página, y el resorte que los sigue. */
    mano: number; manoAlto: number; avance: number; giro: number; vel: number; alto: number; velAlto: number; agarrada: boolean;
    /** Segundos que lleva la lectura de papeles de la oficina. */
    lee: number;
    acciones: Map<number, Accion>; abiertas: Set<number>; sobre: number; senalada: number; resalte: Float32Array; t: number;
}
const decir = (m: DelBarrio) => postMessage(m);
const lugares = new Map<number, Lugar>(), obras = new Map<string, Obra>(), pose = new Pose();
let motor: MotorBarrio | null = null, propio: OffscreenCanvas, modesto = false, noche = 0, metaNoche = 0, temporada: Temporada | null = null, anima = true, pedido = 0, ultimo = 0, caido = false, historia: Historia | null = null;

const suave = (t: number) => t * t * (3 - 2 * t);
/** Con peso: arranca, se pasa un poco y se asienta. */
const conPeso = (t: number) => { const u = t - 1; return t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.1 * u * u * u + 1.1 * u * u; };

function obraDe(nombre: NombreMaqueta | NombreLugar): Obra {
    const clave = `${nombre}:${temporada ?? ""}`;
    let o = obras.get(clave);
    if (!o) { const k = crearKit({ temporada, modesto }); (nombre in MAQUETAS ? MAQUETAS[nombre as NombreMaqueta] : LUGARES[nombre as NombreLugar])(k); o = motor!.preparar(k.terminar()); obras.set(clave, o); }
    return o;
}
function posar(l: Lugar) {
    const { poses, extra } = l.vista, papeles = l.nombre === "oficina" ? leyendo(anima ? l.lee : LEIDA) : null;
    for (const p of l.obra.piezas) {
        const a = l.acciones.get(p.indice), f = papeles?.[p.id] ?? (a ? (a.golpe ? a.f : conPeso(a.f)) : l.abiertas.has(p.indice) ? 1 : 0);
        pose.nueva(); p.mueve?.(pose, f, anima ? l.t : 0);
        poses.set(pose.m, p.indice * 12);
        extra[p.indice * 2] = pose.brillo; extra[p.indice * 2 + 1] = suave(l.resalte[p.indice]);
    }
}
function accionar(id: number, l: Lugar, p: Pieza) {
    if (!p.toca) return;
    const golpe = p.modo !== "alterna", abierta = l.abiertas.has(p.indice), dura = p.dura ?? DURA;
    if (golpe && l.acciones.has(p.indice)) return;
    if (l.nombre === "oficina") l.lee = 0;
    const previa = l.acciones.get(p.indice);
    if (golpe) l.acciones.set(p.indice, { f: 0, hacia: 1, golpe, dura });
    else { l.acciones.set(p.indice, { f: previa?.f ?? (abierta ? 1 : 0), hacia: abierta ? 0 : 1, golpe, dura }); if (abierta) l.abiertas.delete(p.indice); else l.abiertas.add(p.indice); }
    if (!anima) l.acciones.delete(p.indice); // sin movimiento: directo a su posición final
    l.sucio = true; decir({ t: "accion", id, pieza: p.id, activa: golpe || !abierta }); pedir();
}
/** Avanza un lugar. Devuelve si algo sigue moviéndose de prisa (60 cuadros) y no solo meciéndose. */
function avanzar(l: Lugar, dt: number): boolean {
    let vivo = false;
    const meta = Math.max(-TOPE_GIRO, Math.min(TOPE_GIRO, l.mano + (anima ? l.avance * 0.46 : 0))), metaAlto = Math.max(-0.24, Math.min(0.3, l.manoAlto + (anima ? l.avance * 0.1 : 0))), rigidez = l.agarrada ? 260 : 46, freno = l.agarrada ? 32 : 11;
    const pasos = Math.max(1, Math.ceil(dt / 0.012)), h = dt / pasos;
    for (let i = 0; i < pasos; i++) {
        l.vel += ((meta - l.giro) * rigidez - l.vel * freno) * h; l.giro += l.vel * h;
        l.velAlto += ((metaAlto - l.alto) * rigidez - l.velAlto * freno) * h; l.alto += l.velAlto * h;
    }
    if (!anima && !l.agarrada) { l.giro = meta; l.alto = metaAlto; l.vel = l.velAlto = 0; }
    if (Math.abs(meta - l.giro) + Math.abs(l.vel) + Math.abs(metaAlto - l.alto) + Math.abs(l.velAlto) > 0.0015) vivo = true;
    for (const [i, a] of l.acciones) {
        a.f += (a.hacia ? dt : -dt) / a.dura; vivo = true;
        if (a.golpe ? a.f >= 1 : a.hacia ? a.f >= 1 : a.f <= 0) l.acciones.delete(i);
    }
    for (const p of l.obra.piezas) {
        const m = p.indice === l.sobre || p.indice === l.senalada ? 1 : 0, r = l.resalte[p.indice];
        if (r !== m) { l.resalte[p.indice] = anima ? Math.max(0, Math.min(1, r + (m ? dt : -dt) / 0.16)) : m; vivo = true; }
    }
    l.t += dt;
    if (l.nombre === "oficina" && l.lee < LEIDA) { l.lee += dt; vivo = true; }
    return vivo;
}
function pintar(l: Lugar) {
    const [giro, alto] = l.obra.malla.reposo; l.vista.giro = giro + l.giro; l.vista.elevacion = alto + l.alto; l.vista.noche = suave(noche); l.vista.segundos = anima ? l.t : 0;
    posar(l); motor!.pintar(l.obra, l.vista);
    // El lienzo no toma solo el tamaño de la imagen que recibe: sin esto queda en 300 × 150 y se ve una esquina del dibujo.
    if (l.lienzo.width !== propio.width || l.lienzo.height !== propio.height) { l.lienzo.width = propio.width; l.lienzo.height = propio.height; }
    l.salida.transferFromImageBitmap(propio.transferToImageBitmap());
    l.sucio = false;
}
const cuadroSig = (f: (t: number) => void) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(f) : (setTimeout(() => f(performance.now()), 16) as unknown as number));
function pedir() { if (!pedido && motor && !caido) pedido = cuadroSig(cuadro); }
let ultimoPinte = 0, marca: WebGLSync | null = null, esperas = 0;
/** ¿La gráfica ya terminó el cuadro anterior? Sin esto los cuadros se apilan y la página entera se pega. */
function libre(): boolean {
    if (!marca) return true;
    const { gl } = motor!;
    if (gl.clientWaitSync(marca, 0, 0) === gl.TIMEOUT_EXPIRED) return false;
    gl.deleteSync(marca); marca = null; return true;
}
function cuadro(ms: number) {
    pedido = 0;
    if (!motor || caido) return;
    if (motor.perdido()) { caido = true; decir({ t: "falla", motivo: "contexto perdido" }); return; }
    if (!libre()) { esperas++; pedir(); return; }
    if (historia?.visible) historia.cuidar(esperas > 1);
    esperas = 0;
    const real = Math.min(0.5, Math.max(0, (ms - (ultimo || ms)) / 1000)), dt = Math.min(0.05, real); ultimo = ms;
    let prisa = false, alguno = false;
    if (noche !== metaNoche) { const paso = anima ? dt / ATARDECER_S : 1; noche = noche < metaNoche ? Math.min(metaNoche, noche + paso) : Math.max(metaNoche, noche - paso); prisa = true; for (const l of lugares.values()) l.sucio = true; }
    for (const l of lugares.values()) {
        if (!l.ve) continue;
        alguno = true;
        const vivo = avanzar(l, dt); prisa ||= vivo; if (vivo) l.sucio = true;
    }
    const cuenta = historia?.visible ? historia : null;
    if (cuenta) { alguno = true; prisa = cuenta.avanzar(dt, real) || prisa; }
    // Lo que solo se mece va a 30 cuadros; un giro, un toque o el atardecer, a todos los que dé la pantalla.
    const toca = prisa || ms - ultimoPinte >= REPOSO_MS;
    if (toca) { ultimoPinte = ms; for (const l of lugares.values()) if (l.ve && (l.sucio || anima)) pintar(l); cuenta?.pintar(propio, metaNoche ? "oscuro" : "claro"); marca = motor.gl.fenceSync(motor.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); motor.gl.flush(); }
    if (alguno && (anima || prisa)) pedir(); else ultimo = 0;
}
/** La pieza que responde en (x, y). Con el dedo se busca también alrededor. */
function bajo(l: Lugar, x: number, y: number, dedo: boolean): Pieza | null {
    posar(l);
    for (const [dx, dy] of dedo ? [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12], [9, 9], [-9, -9]] : [[0, 0]]) {
        const i = motor!.tocar(l.obra, l.vista, x + dx, y + dy), p = i > 0 ? l.obra.piezas.find((q) => q.indice === i) : undefined;
        if (p?.toca) return p;
    }
    return null;
}

onmessage = ({ data: m }: MessageEvent<AlBarrio>) => {
    try {
        if (m.t === "iniciar") {
            modesto = m.modesto; noche = metaNoche = +m.noche; temporada = m.temporada; anima = m.anima;
            propio = new OffscreenCanvas(8, 8); motor = crearMotorBarrio(propio, { modesto });
            return;
        }
        if (!motor || caido) return;
        if (m.t === "anima") { anima = m.si; for (const l of lugares.values()) l.sucio = true; pedir(); return; }
        if (m.t === "aspecto") {
            metaNoche = +m.noche;
            if (m.temporada !== temporada) { temporada = m.temporada; for (const o of obras.values()) o.soltar(); obras.clear(); for (const l of lugares.values()) { l.obra = obraDe(l.nombre); l.sucio = true; } historia?.revestir(); }
            pedir(); return;
        }
        if (m.t === "monta") {
            const salida = m.lienzo.getContext("bitmaprenderer"); if (!salida) throw new Error("sin bitmaprenderer");
            const poses = new Float32Array(MAX_PIEZAS * 12); for (let i = 0; i < MAX_PIEZAS; i++) poses.set(pose.nueva().m, i * 12);
            const obra = obraDe(m.nombre);
            const l: Lugar = { nombre: m.nombre, obra, lienzo: m.lienzo, salida, ve: true, sucio: true, mano: 0, manoAlto: 0, avance: 0, giro: 0, vel: 0, alto: 0, velAlto: 0, agarrada: false,
                acciones: new Map(), abiertas: new Set(), lee: 0, sobre: 0, senalada: 0, resalte: new Float32Array(MAX_PIEZAS), t: 0,
                vista: { ancho: m.ancho, alto: m.alto, dpr: m.dpr, giro: 0, elevacion: 0, noche, poses, extra: new Float32Array(MAX_PIEZAS * 2), segundos: 0 } };
            lugares.set(m.id, l); pintar(l);
            decir({ t: "lista", id: m.id, piezas: obra.piezas.filter((p) => p.toca).map((p) => ({ id: p.id, toca: p.toca! })), triangulos: obra.malla.n / 3 });
            pedir(); return;
        }
        if (m.t === "historia") { historia = crearHistoria(motor, m, { modesto, obraDe, decir }); pedir(); return; }
        if (historia?.id === m.id) { if (m.t === "desmonta") historia = null; else historia.recibir(m); pedir(); return; }
        const l = lugares.get(m.id); if (!l) return;
        const pieza = (id: string | null) => (id ? l.obra.piezas.find((p) => p.id === id) : undefined);
        switch (m.t) {
            case "desmonta": lugares.delete(m.id); break;
            case "medida": Object.assign(l.vista, { ancho: m.ancho, alto: m.alto, dpr: m.dpr }); l.sucio = true; if (l.ve) pintar(l); break;
            case "ve": l.ve = m.si; l.sucio = true; break;
            case "gira": l.agarrada = true; l.mano = Math.max(-TOPE_GIRO, Math.min(TOPE_GIRO, l.mano - (m.dx / l.vista.ancho) * 2)); l.manoAlto = Math.max(-0.24, Math.min(0.3, l.manoAlto + (m.dy / l.vista.alto) * 0.9)); break;
            case "suelta": l.agarrada = false; l.mano *= 0.35; l.manoAlto = 0; break;
            case "avance": l.avance = Math.max(-1, Math.min(1, m.v)); break;
            case "cursor": {
                const p = m.punto ? bajo(l, ...m.punto, false) : null, i = p?.indice ?? 0;
                if (i !== l.sobre || i) decir({ t: "sobre", id: m.id, pieza: p?.id ?? null, x: m.punto?.[0] ?? 0, y: m.punto?.[1] ?? 0 });
                l.sobre = i; break;
            }
            case "toque": { const p = bajo(l, m.x, m.y, m.dedo); if (p) accionar(m.id, l, p); break; }
            case "acciona": { const p = pieza(m.pieza); if (p) accionar(m.id, l, p); break; }
            case "exporta": { const { buffer } = maquetaGlb(l.obra.malla, { noche: metaNoche === 1, nombre: l.nombre }); postMessage({ t: "glb", id: m.id, datos: buffer } satisfies DelBarrio, { transfer: [buffer] }); return; }
            case "senala": l.senalada = pieza(m.pieza)?.indice ?? 0; break;
        }
        l.sucio = true; pedir();
    } catch (e) {
        caido = true; decir({ t: "falla", motivo: e instanceof Error ? e.message : String(e) });
    }
};
