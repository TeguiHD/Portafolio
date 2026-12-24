import { sinMovimiento } from "@/lib/movimiento";
import { difundir, ensanchar, type Caja } from "./mascara";

/**
 * La mesa de «Recorta»: la foto en un lienzo, lo que hay bajo el puntero teñido y el objeto elegido, que se despega, se
 * arrastra y deja ver el fondo sin él. Solo dibuja mientras algo se mueve.
 */
export type Fondo = "sin" | "gris" | "borroso" | "nada";
type Lienzo = HTMLCanvasElement;
interface Recorte { zona: Caja; alfa: Float32Array; objeto: Lienzo; borde: Lienzo; sombra: Lienzo; margen: number }

const lienzo = (ancho: number, alto: number): [Lienzo, CanvasRenderingContext2D] => {
    const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(ancho)), height: Math.max(1, Math.round(alto)) }), x = c.getContext("2d", { willReadFrequently: false });
    if (!x) throw new Error("lienzo"); x.imageSmoothingQuality = "high"; return [c, x];
};
const suave = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** Sube, se pasa un poco y vuelve: el objeto se despega con un tirón. */
const despega = (t: number) => { const u = Math.max(0, Math.min(1, t)) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };

export function crearMesa(salida: Lienzo, foto: Lienzo) {
    const W = foto.width, H = foto.height, x = salida.getContext("2d")!; salida.width = W; salida.height = H;
    const fondos = new Map<Fondo, Lienzo>(), alMover = new Set<() => void>();
    let r: Recorte | null = null, vista: Lienzo | null = null, vistaF = 0, vistaMeta = 0, fondo: Fondo = "sin", conBorde = true, tono = "#2dd4bf";
    let t = 0, desde: [number, number] = [0, 0], pos = [0, 0], meta = [0, 0], vel = [0, 0], tomado = false, cuadro = 0, antes = 0;

    let hilo: Worker | null = null, encargo = 0;
    /**
     * La foto con el hueco del objeto relleno. Primero uno liso, al momento; el que copia la textura del resto de la foto lo hace
     * otro hilo y lo reemplaza al llegar.
     */
    function sinObjeto(): Lienzo {
        const hecho = fondos.get("sin"); if (hecho) return hecho;
        const [c, k] = lienzo(W, H); k.drawImage(foto, 0, 0); fondos.set("sin", c);
        if (!r) return c;
        const w = Math.max(1, W >> 2), h = Math.max(1, H >> 2), [chica, q] = lienzo(w, h), { zona } = r, a = ensanchar(r.alfa, zona.ancho, zona.alto, Math.max(4, Math.round(W / 170))), hueco = new Uint8Array(W * H), col = new Float32Array(w * h * 3), peso = new Float32Array(w * h).fill(1);
        for (let y = 0; y < zona.alto; y++) for (let i = 0; i < zona.ancho; i++) if (a[y * zona.ancho + i]) { hueco[(zona.y + y) * W + zona.x + i] = 1; const m = Math.min(h - 1, (zona.y + y) >> 2) * w + Math.min(w - 1, (zona.x + i) >> 2); peso[m] = 0; }
        q.drawImage(foto, 0, 0, w, h); const px = q.getImageData(0, 0, w, h);
        for (let i = 0; i < peso.length; i++) for (let n = 0; n < 3; n++) col[i * 3 + n] = px.data[i * 4 + n];
        const tapado = peso.map((v) => 1 - v); difundir(col, peso, w, h);
        for (let i = 0; i < tapado.length; i++) { for (let n = 0; n < 3; n++) px.data[i * 4 + n] = col[i * 3 + n]; px.data[i * 4 + 3] = tapado[i] ? 255 : 0; }
        q.putImageData(px, 0, 0); k.drawImage(chica, 0, 0, W, H);
        const n = ++encargo, entera = foto.getContext("2d")!.getImageData(0, 0, W, H).data;
        hilo ??= new Worker(new URL("./relleno.worker.ts", import.meta.url), { type: "module" });
        hilo.onmessage = (e: MessageEvent<{ n: number; lleno: Uint8ClampedArray<ArrayBuffer> }>) => { if (e.data.n !== encargo || !r) return; fondos.clear(); const [d, z] = lienzo(W, H); z.putImageData(new ImageData(e.data.lleno, W, H), 0, 0); fondos.set("sin", d); mover(); };
        hilo.postMessage({ n, px: entera, hueco, w: W, h: H }, [entera.buffer, hueco.buffer]);
        return c;
    }
    function fondoDe(cual: Fondo): Lienzo | null {
        if (cual === "nada") return null;
        const hecho = fondos.get(cual); if (hecho) return hecho;
        const base = sinObjeto(); if (cual === "sin") return base;
        const [c, k] = lienzo(W, H);
        if (cual === "gris") { k.drawImage(base, 0, 0); k.globalCompositeOperation = "saturation"; k.fillStyle = "#808080"; k.fillRect(0, 0, W, H); k.globalCompositeOperation = "source-over"; k.fillStyle = "rgb(8 13 26 / .22)"; k.fillRect(0, 0, W, H); }
        else {
            // Achicar y agrandar por pasos difumina en todos los navegadores (ctx.filter falta en Safari).
            let de = base; for (const e of [2, 4, 8, 16]) { const [m, q] = lienzo(W / e, H / e); q.drawImage(de, 0, 0, m.width, m.height); de = m; }
            for (const e of [8, 4]) { const [m, q] = lienzo(W / e, H / e); q.drawImage(de, 0, 0, m.width, m.height); de = m; }
            k.drawImage(de, 0, 0, W, H);
        }
        fondos.set(cual, c); return c;
    }

    function armar(zona: Caja, alfa: Float32Array): Recorte {
        const margen = Math.ceil(Math.max(W, H) * 0.03), grosor = Math.max(3, Math.max(W, H) * 0.0065), [objeto, k] = lienzo(zona.ancho + margen * 2, zona.alto + margen * 2), px = foto.getContext("2d")!.getImageData(zona.x, zona.y, zona.ancho, zona.alto);
        for (let i = 0; i < alfa.length; i++) px.data[i * 4 + 3] = Math.round(alfa[i] * 255);
        k.putImageData(px, margen, margen);
        const [silueta, s] = lienzo(objeto.width, objeto.height); s.drawImage(objeto, 0, 0); s.globalCompositeOperation = "source-in"; s.fillStyle = "#fff"; s.fillRect(0, 0, silueta.width, silueta.height);
        const [borde, b] = lienzo(objeto.width, objeto.height); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; b.drawImage(silueta, Math.cos(a) * grosor, Math.sin(a) * grosor); }
        const [sombra, z] = lienzo(objeto.width, objeto.height); z.shadowColor = "rgb(2 6 16 / .62)"; z.shadowBlur = margen * 0.62; z.shadowOffsetX = objeto.width * 2; z.drawImage(silueta, -objeto.width * 2, 0);
        return { zona, alfa, objeto, borde, sombra, margen };
    }

    function pintar() {
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, W, H);
        const cambia = r ? suave((t - 0.3) / 0.45) : 0, alza = r ? despega((t - 0.34) / 0.66) * +(t > 0.34) : 0;
        if (cambia < 1) x.drawImage(foto, 0, 0);
        if (cambia > 0) { const f = fondoDe(fondo); if (f) { x.globalAlpha = cambia; x.drawImage(f, 0, 0); x.globalAlpha = 1; } else if (cambia < 1) { x.globalCompositeOperation = "destination-out"; x.globalAlpha = cambia; x.fillRect(0, 0, W, H); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; } }
        if (vista && vistaF > 0.01 && (!r || t >= 1)) { x.globalAlpha = vistaF * 0.55; x.drawImage(vista, 0, 0, W, H); x.globalAlpha = 1; }
        if (!r) return;
        const { zona } = r, cx = zona.x + zona.ancho / 2 + pos[0], cy = zona.y + zona.alto / 2 + pos[1], e = 1 + 0.035 * alza, giro = Math.max(-0.14, Math.min(0.14, vel[0] / W * 0.09)), sube = Math.max(W, H) * 0.012 * alza;
        const poner = (c: Lienzo, dx = 0, dy = 0, k = e) => { x.setTransform(k, 0, 0, k, cx + dx, cy + dy); x.rotate(giro); x.drawImage(c, -c.width / 2, -c.height / 2); x.setTransform(1, 0, 0, 1, 0, 0); };
        if (t < 0.42 && !sinMovimiento()) {
            // Un aro de luz sale del toque y va descubriendo el objeto.
            const radio = suave(t / 0.4) * Math.hypot(Math.max(desde[0], W - desde[0]), Math.max(desde[1], H - desde[1])) * 0.9;
            x.save(); x.beginPath(); x.arc(...desde, radio, 0, Math.PI * 2); x.clip(); x.globalAlpha = 0.9; poner(r.borde, 0, 0, 1); x.globalAlpha = 1; poner(r.objeto, 0, 0, 1); x.restore();
            x.globalAlpha = 1 - t / 0.42; x.strokeStyle = tono; x.lineWidth = Math.max(2, W * 0.004); x.beginPath(); x.arc(...desde, radio, 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1; return;
        }
        x.globalAlpha = Math.max(0, Math.min(1, alza)); poner(r.sombra, sube * 0.7, sube * 1.5); x.globalAlpha = 1;
        if (conBorde) poner(r.borde, 0, -sube * 0.4); poner(r.objeto, 0, -sube * 0.4);
    }

    function vuelta(ahora: number) {
        cuadro = 0; const dt = Math.min(0.05, antes ? (ahora - antes) / 1000 : 0.016); antes = ahora;
        const quieto = sinMovimiento(); let sigue = false;
        if (r && t < 1) { t = quieto ? 1 : Math.min(1, t + dt / 0.95); sigue = t < 1; }
        if (vistaF !== vistaMeta) { const p = dt / 0.12; vistaF = quieto ? vistaMeta : vistaMeta > vistaF ? Math.min(vistaMeta, vistaF + p) : Math.max(vistaMeta, vistaF - p); sigue ||= vistaF !== vistaMeta; }
        for (const i of [0, 1]) {
            const previa = pos[i]; if (quieto) { pos[i] = meta[i]; vel[i] = 0; continue; }
            pos[i] += (meta[i] - pos[i]) * (1 - Math.exp(-dt * (tomado ? 34 : 13))); if (Math.abs(meta[i] - pos[i]) < 0.15) pos[i] = meta[i];
            vel[i] += ((pos[i] - previa) / dt - vel[i]) * (1 - Math.exp(-dt * 11)); if (Math.abs(vel[i]) < 1) vel[i] = 0;
            sigue ||= pos[i] !== meta[i] || vel[i] !== 0;
        }
        pintar(); for (const f of alMover) f();
        if (sigue) cuadro = requestAnimationFrame(vuelta); else antes = 0;
    }
    const mover = () => { if (!cuadro) cuadro = requestAnimationFrame(vuelta); };
    const acotar = (dx: number, dy: number) => { if (!r) return; const { zona: z } = r, mx = z.ancho * 0.35, my = z.alto * 0.35; meta = [Math.max(-z.x - z.ancho + mx, Math.min(W - z.x - mx, dx)), Math.max(-z.y - z.alto + my, Math.min(H - z.y - my, dy))]; };
    mover();

    return {
        W, H,
        /** Para seguir al objeto con algo de la página (la asa que se arrastra). */
        escuchar(f: () => void) { alMover.add(f); return () => { alMover.delete(f); }; },
        get caja(): Caja | null { return r && { x: r.zona.x + pos[0], y: r.zona.y + pos[1], ancho: r.zona.ancho, alto: r.zona.alto }; },
        get puesto() { return meta[0] === 0 && meta[1] === 0; },
        tono(v: string) { tono = v; },
        /** Lo que quedaría elegido con un toque ahí: se tiñe (logits en su cuadro chico). */
        previa(logits: Float32Array | null, w = 0, h = 0) {
            if (logits) {
                const [c, k] = lienzo(w, h), px = k.createImageData(w, h), [tr, tg, tb] = [1, 3, 5].map((i) => parseInt(tono.slice(i, i + 2), 16));
                for (let i = 0; i < logits.length; i++) px.data.set([tr, tg, tb, Math.round(suave(logits[i] / 3 + 0.5) * 255)], i * 4);
                k.putImageData(px, 0, 0); vista = c;
            }
            vistaMeta = logits ? 1 : 0; mover();
        },
        /** ¿Ese punto de la foto es del objeto elegido (en su lugar original)? */
        esSuyo(px: number, py: number): boolean { if (!r) return false; const u = Math.round(px) - r.zona.x, v = Math.round(py) - r.zona.y; return u >= 0 && v >= 0 && u < r.zona.ancho && v < r.zona.alto && r.alfa[v * r.zona.ancho + u] > 0.3; },
        elegir(zona: Caja, alfa: Float32Array, toque: [number, number], animado: boolean) { r = armar(zona, alfa); fondos.clear(); encargo++; t = animado ? 0 : 1; desde = toque; pos = [0, 0]; meta = [0, 0]; vel = [0, 0]; vistaMeta = vistaF = 0; mover(); },
        fondo(v: Fondo) { fondo = v; mover(); },
        borde(v: boolean) { conBorde = v; mover(); },
        tomar(si: boolean) { tomado = si; mover(); },
        arrastrar(dx: number, dy: number) { acotar(dx, dy); mover(); },
        correr(dx: number, dy: number) { acotar(meta[0] + dx * W, meta[1] + dy * H); mover(); },
        volver() { meta = [0, 0]; mover(); },
        /** El objeto solo, con o sin su borde, en PNG con fondo transparente. */
        recorte(): Promise<Blob | null> {
            if (!r) return Promise.resolve(null);
            const { margen: m, zona } = r, g = conBorde ? Math.ceil(Math.max(W, H) * 0.0065) + 1 : 0, [c, k] = lienzo(zona.ancho + g * 2, zona.alto + g * 2);
            for (const q of conBorde ? [r.borde, r.objeto] : [r.objeto]) k.drawImage(q, g - m, g - m);
            return new Promise((ok) => c.toBlob(ok, "image/png"));
        },
        /** La foto tal como se ve. */
        escena(): Promise<Blob | null> { t = 1; vel = [0, 0]; pos = [...meta]; vistaF = 0; pintar(); return new Promise((ok) => salida.toBlob(ok, fondo === "nada" ? "image/png" : "image/jpeg", 0.92)); },
        cerrar() { cancelAnimationFrame(cuadro); hilo?.terminate(); hilo = null; r = null; alMover.clear(); fondos.clear(); },
    };
}
export type Mesa = ReturnType<typeof crearMesa>;
