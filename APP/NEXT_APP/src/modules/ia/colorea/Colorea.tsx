"use client";

import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type PointerEvent } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { megas, useDocumentoPropio } from "../comun";
import { Despues, useLlegada } from "../guardado/Despues";
import { componer, entradas, gris, medidaModelo, type Color, type Trazo } from "./color";

/**
 * «Colorea»: una foto en blanco y negro (o cualquiera, que se pasa a gris) y la red de Zhang y otros propone sus colores en
 * public/ia/colorea.worker.js. Con el pincel se le dice de qué color era algo y la red lo extiende hasta los bordes.
 */
const PESO_MB = 57;
/** La foto se trabaja hasta este largo: más no se nota en pantalla y la mezcla final tarda el doble. */
const MAX_LADO = 1800;

export const MUESTRAS: { nombre: string; color: Color }[] = [
    { nombre: "Cielo", color: [120, 165, 215] }, { nombre: "Piel", color: [214, 160, 128] }, { nombre: "Pasto", color: [92, 140, 60] },
    { nombre: "Ladrillo", color: [168, 84, 58] }, { nombre: "Madera", color: [140, 96, 60] }, { nombre: "Rojo", color: [190, 35, 40] },
    { nombre: "Azul", color: [40, 70, 160] }, { nombre: "Amarillo", color: [225, 190, 60] },
];
export const EJEMPLOS = [
    { archivo: "/ia/colorea-biblioteca.jpg", nombre: "la Biblioteca Nacional", credito: "Bureau of Public Roads, dominio público", fuente: "https://commons.wikimedia.org/wiki/File:Chile_-_34674_-_Biblioteca_Nacional_de_Chile.jpg" },
    { archivo: "/ia/colorea-delicias.jpg", nombre: "los tranvías de Valparaíso", credito: "autor desconocido, dominio público", fuente: "https://commons.wikimedia.org/wiki/File:Av._de_Las_Delicias_(Av.Argentina),_cuartel_de_tranv%C3%ADas.jpg" },
] as const;

type Fase = { t: "inicio" } | { t: "leyendo" } | { t: "modelo"; cargado: number } | { t: "pintando" } | { t: "listo" } | { t: "error"; mensaje: string };
type Mensaje = { tipo: "progreso"; cargado: number } | { tipo: "listo" } | { tipo: "color"; id: number; ab: Float32Array } | { tipo: "error"; id?: number; mensaje: string };
interface Foto { nombre: string; W: number; H: number; rgba: Uint8ClampedArray; w: number; h: number; grises: Uint8ClampedArray }

const hex = (c: Color) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const deHex = (h: string): Color => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Color;

async function leerFoto(blob: Blob, nombre: string): Promise<Foto> {
    const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
    const k = Math.min(1, MAX_LADO / Math.max(bmp.width, bmp.height)), W = Math.max(1, Math.round(bmp.width * k)), H = Math.max(1, Math.round(bmp.height * k));
    const c = new OffscreenCanvas(W, H), ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bmp, 0, 0, W, H);
    const rgba = ctx.getImageData(0, 0, W, H).data, { w, h } = medidaModelo(W, H);
    const chica = new OffscreenCanvas(w, h), cx = chica.getContext("2d", { willReadFrequently: true })!;
    cx.imageSmoothingQuality = "high"; cx.drawImage(bmp, 0, 0, w, h); bmp.close();
    const p = cx.getImageData(0, 0, w, h).data, grises = new Uint8ClampedArray(w * h);
    for (let i = 0; i < w * h; i++) grises[i] = Math.round(gris(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]));
    return { nombre, W, H, rgba, w, h, grises };
}

export function Colorea() {
    useDocumentoPropio("/ia/colorea");
    const [fase, setFase] = useState<Fase>({ t: "inicio" });
    const [foto, setFoto] = useState<Foto | null>(null);
    const [trazos, setTrazos] = useState<Trazo[]>([]);
    const [color, setColor] = useState<Color>(MUESTRAS[0].color);
    const [corte, setCorte] = useState(100);
    const worker = useRef<Worker | null>(null);
    const listo = useRef(false);
    const pedido = useRef(0);
    const vivo = useRef(true);
    const archivo = useRef<HTMLInputElement>(null);
    const lienzo = useRef<HTMLCanvasElement>(null);
    const original = useRef<HTMLCanvasElement>(null);
    const pincel = useRef<HTMLCanvasElement>(null);
    const trazo = useRef<Trazo | null>(null);

    useEffect(() => { vivo.current = true; return () => { vivo.current = false; worker.current?.terminate(); worker.current = null; }; }, []);

    const pedir = (m: object, alMensaje: (m: Mensaje) => void, transferir: Transferable[] = []) => {
        if (!worker.current) {
            worker.current = new Worker(RUTAS_IA.workerColorea, { type: "module" });
            worker.current.addEventListener("error", () => { worker.current = null; listo.current = false; setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); });
        }
        const w = worker.current, oir = (e: MessageEvent<Mensaje>) => alMensaje(e.data);
        w.addEventListener("message", oir); w.postMessage(m, transferir);
        return () => w.removeEventListener("message", oir);
    };

    /** Pide el color con los trazos de ahora; si llega otro pedido antes, este se descarta. */
    function colorear(f: Foto, ts: readonly Trazo[]) {
        const id = ++pedido.current;
        const correr = () => {
            setFase({ t: "pintando" });
            const e = entradas(f.grises, f.w, f.h, ts);
            const soltar = pedir({ tipo: "colorear", id, w: f.w, h: f.h, ...e }, (m) => {
                if ((m.tipo === "color" || m.tipo === "error") && m.id === id) soltar();
                if (pedido.current !== id || !vivo.current) return;
                if (m.tipo === "error" && m.id === id) setFase({ t: "error", mensaje: "No se pudo colorear la foto. Prueba con otra." });
                if (m.tipo !== "color" || m.id !== id) return;
                const sale = componer(f.rgba, f.W, f.H, m.ab, f.w, f.h), c = lienzo.current;
                if (c) { c.width = f.W; c.height = f.H; c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(sale), f.W, f.H), 0, 0); }
                setFase({ t: "listo" });
            }, [e.l.buffer, e.ab.buffer, e.mask.buffer]);
        };
        if (listo.current) return correr();
        setFase({ t: "modelo", cargado: 0 });
        const soltar = pedir({ tipo: "cargar" }, (m) => {
            if (pedido.current !== id) return soltar();
            if (m.tipo === "progreso") setFase({ t: "modelo", cargado: m.cargado });
            else if (m.tipo === "listo") { soltar(); listo.current = true; correr(); }
            else if (m.tipo === "error" && m.id === undefined) { soltar(); setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); }
        });
    }

    async function abrir(blob: Blob, nombre: string) {
        setFase({ t: "leyendo" });
        let f: Foto;
        try { f = await leerFoto(blob, nombre); } catch { if (vivo.current) setFase({ t: "error", mensaje: "No se pudo abrir esa imagen. Prueba con una foto JPG, PNG o WebP." }); return; }
        if (!vivo.current) return;
        setFoto(f); setTrazos([]); setCorte(100);
        // La original en gris, debajo, para comparar.
        requestAnimationFrame(() => {
            const o = original.current;
            if (o) { o.width = f.W; o.height = f.H; const g = new Uint8ClampedArray(f.rgba.length); for (let i = 0; i < f.W * f.H; i++) { const v = gris(f.rgba[i * 4], f.rgba[i * 4 + 1], f.rgba[i * 4 + 2]); g.set([v, v, v, 255], i * 4); } o.getContext("2d")!.putImageData(new ImageData(g, f.W, f.H), 0, 0); }
            const p = pincel.current; if (p) { p.width = f.W; p.height = f.H; }
        });
        colorear(f, []);
    }
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        if (f.size > 40e6) return setFase({ t: "error", mensaje: "La imagen pesa más de 40 MB. Prueba con una más chica." });
        void abrir(f, f.name);
    };
    async function ejemplo(k: number) {
        setFase({ t: "leyendo" });
        try { const r = await fetch(EJEMPLOS[k].archivo); if (!r.ok) throw new Error(); await abrir(await r.blob(), EJEMPLOS[k].nombre); }
        catch { if (vivo.current) setFase({ t: "error", mensaje: "No se pudo bajar el ejemplo. Revisa la conexión." }); }
    }

    // El pincel: el trazo se dibuja encima mientras se arrastra y al soltar se manda al modelo.
    const punto = (e: PointerEvent<HTMLCanvasElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
    const dibujarTrazo = (t: Trazo) => {
        const c = pincel.current, ctx = c?.getContext("2d"); if (!c || !ctx || !foto) return;
        ctx.strokeStyle = hex(t.color); ctx.fillStyle = hex(t.color); ctx.lineWidth = Math.max(6, foto.W / 90); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalAlpha = 0.9;
        ctx.beginPath(); t.puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x * c.width, y * c.height) : ctx.moveTo(x * c.width, y * c.height)));
        if (t.puntos.length === 1) { ctx.arc(t.puntos[0][0] * c.width, t.puntos[0][1] * c.height, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); } else ctx.stroke();
    };
    const repintarTrazos = (ts: readonly Trazo[]) => { const c = pincel.current; c?.getContext("2d")?.clearRect(0, 0, c.width, c.height); ts.forEach(dibujarTrazo); };
    const empieza = (e: PointerEvent<HTMLCanvasElement>) => { if (!foto || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); trazo.current = { color, puntos: [punto(e)] }; setCorte(100); };
    const mueve = (e: PointerEvent<HTMLCanvasElement>) => { const t = trazo.current; if (!t) return; t.puntos.push(punto(e)); repintarTrazos([...trazos, t]); };
    const termina = () => {
        const t = trazo.current; trazo.current = null; if (!t || !foto) return;
        const ts = [...trazos, t]; setTrazos(ts); repintarTrazos(ts); colorear(foto, ts);
    };
    const deshacer = () => { if (!foto) return; const ts = trazos.slice(0, -1); setTrazos(ts); repintarTrazos(ts); colorear(foto, ts); };
    const limpiar = () => { if (!foto) return; setTrazos([]); repintarTrazos([]); colorear(foto, []); };
    const base = foto?.nombre.replace(/\.[^.]+$/, "") || "foto";
    const coloreada = () => new Promise<Blob | null>((ok) => { if (lienzo.current && foto) lienzo.current.toBlob(ok, "image/jpeg", 0.92); else ok(null); });
    const bajar = async () => {
        const b = await coloreada(); if (!b) return;
        const url = URL.createObjectURL(b); Object.assign(document.createElement("a"), { href: url, download: `${base}-color.jpg` }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    useLlegada("colorea", (l) => void abrir(l.archivo, l.nombre));

    const ocupado = fase.t === "leyendo" || fase.t === "modelo";
    const enUso = MUESTRAS.find((m) => hex(m.color) === hex(color));

    return (
        <div className="ia-caso co-caso">
            <div className="ia-fuente">
                <div className="ia-acciones">
                    <button type="button" className="boton lleno" onClick={() => archivo.current?.click()} disabled={ocupado}>Elegir una foto</button>
                    <input ref={archivo} type="file" accept="image/*" hidden onChange={alElegir} />
                    <p className="co-ejemplos"><span>O prueba con</span>{EJEMPLOS.map((e, k) => <button key={e.archivo} type="button" className="boton linea chico" onClick={() => void ejemplo(k)} disabled={ocupado}>{e.nombre}</button>)}</p>
                </div>
                <p className="ia-nota">Una foto antigua en blanco y negro, o cualquiera: se pasa a gris y se colorea de nuevo. La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB) y queda guardado. La foto no sale de tu equipo.</p>
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Abriendo la foto…</p>}
                {fase.t === "modelo" && (<><p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>)}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            <div className="co-mesa" hidden={!foto}>
                <div className="co-vista">
                    <div className="co-foto" style={{ "--corte": `${corte}%`, "--proporcion": foto ? `${foto.W} / ${foto.H}` : "4 / 3" } as CSSProperties} data-pintando={fase.t === "pintando" || undefined}>
                        <canvas ref={original} aria-hidden="true" />
                        <canvas ref={lienzo} role="img" aria-label="La foto coloreada" />
                        <canvas ref={pincel} className="co-pincel" aria-label="Pinta encima de la foto con el color elegido" onPointerDown={empieza} onPointerMove={mueve} onPointerUp={termina} onPointerCancel={termina} />
                    </div>
                    <label className="ia-rango co-comparar">
                        <span>Original</span>
                        <input type="range" min={0} max={100} value={corte} onChange={(e) => setCorte(Number(e.target.value))} aria-label="Comparar con la original" />
                        <span>Coloreada</span>
                    </label>
                </div>
                <div className="co-panel">
                    <h3 className="ia-subtitulo">Dile de qué color era</h3>
                    <p className="ia-nota">Elige un color y pinta encima de lo que quieras cambiar: el vestido, el cielo, una puerta. No hace falta seguir el borde; la red lo extiende hasta donde termina la forma.</p>
                    <div className="co-muestras" role="radiogroup" aria-label="Color del pincel">
                        {MUESTRAS.map((m) => (
                            <button key={m.nombre} type="button" role="radio" aria-checked={enUso === m} className="co-muestra" style={{ "--c": hex(m.color) } as CSSProperties} onClick={() => setColor(m.color)}>
                                <i aria-hidden="true" />{m.nombre}
                            </button>
                        ))}
                        <label className="co-muestra co-propio" data-activo={!enUso || undefined}>
                            <input type="color" value={hex(color)} onChange={(e) => setColor(deHex(e.target.value))} />Otro
                        </label>
                    </div>
                    <div className="ia-acciones">
                        <button type="button" className="boton linea chico" onClick={deshacer} disabled={!trazos.length || ocupado}>Deshacer el último</button>
                        <button type="button" className="boton linea chico" onClick={limpiar} disabled={!trazos.length || ocupado}>Quitar los trazos</button>
                        <button type="button" className="boton lleno chico" onClick={() => void bajar()} disabled={fase.t !== "listo"}>Bajar la foto</button>
                    </div>
                    <p className="co-estado" aria-live="polite">{fase.t === "pintando" ? "Coloreando, unos segundos…" : trazos.length ? `${trazos.length} ${trazos.length === 1 ? "trazo" : "trazos"}` : "Sin trazos: los colores son los que propone la red."}</p>
                    {foto && fase.t === "listo" && <Despues caso="colorea" tipo="image/jpeg" resultado={foto} version={trazos} pieza={async () => { const archivo = await coloreada(); return archivo && { titulo: `${base}, en color`, nombre: `${base}-color.jpg`, archivo }; }} />}
                </div>
            </div>
        </div>
    );
}
