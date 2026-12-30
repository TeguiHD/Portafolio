"use client";

import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type KeyboardEvent, type PointerEvent } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { sinMovimiento } from "@/lib/movimiento";
import { megas } from "../comun";
import { bajar, FotoGrande, fotoDe } from "../foto";
import { Despues, useLlegada } from "../guardado/Despues";
import { luzDe, preferida, recorteFino, soloLoTocado, tamanos, type Mascaras, type Toque } from "./mascara";
import { crearMesa, type Fondo, type Mesa } from "./mesa";

/**
 * «Recorta»: se toca algo en una foto y se despega. SlimSAM mira la foto una vez en un Worker (public/ia/recorta.worker.js)
 * y después cada toque, o cada paso del puntero, pide una máscara. La foto no sale del equipo.
 */
const PESO_MB = 45;
const EJEMPLO = "/ia/relieve-ejemplo.jpg";

type Fase = { t: "inicio" | "leyendo" | "mirando" | "listo" } | { t: "modelo"; cargado: number } | { t: "error"; mensaje: string };
type Modo = "elegir" | "sumar" | "quitar";
type Mensaje =
    | { tipo: "progreso"; archivo: string; cargado: number }
    | { tipo: "listo" }
    | { tipo: "leida"; id: number }
    | ({ tipo: "mascaras"; id: number; n: number } & Mascaras)
    | { tipo: "error"; id?: number; n?: number; mensaje: string };
interface Pedido { n: number; toques: [number, number, 0 | 1][]; fija: boolean }

const MODOS: [Modo, string][] = [["elegir", "Elegir"], ["sumar", "Sumar una parte"], ["quitar", "Quitar una parte"]];
const FONDOS: [Fondo, string][] = [["sin", "Sin el objeto"], ["gris", "En grises"], ["borroso", "Desenfocado"], ["nada", "Transparente"]];
/** Hacia dónde mueve cada botón, y cuántos grados gira su flecha (que apunta a la derecha). */
const MUEVE: [number, string, number, number][] = [[180, "a la izquierda", -1, 0], [-90, "hacia arriba", 0, -1], [90, "hacia abajo", 0, 1], [0, "a la derecha", 1, 0]];

export function Recorta() {
    const [fase, setFase] = useState<Fase>({ t: "inicio" }), [foto, setFoto] = useState<{ lienzo: HTMLCanvasElement; nombre: string } | null>(null);
    const [modo, setModo] = useState<Modo>("elegir"), [fondo, setFondo] = useState<Fondo>("sin"), [borde, setBorde] = useState(true), [encima, setEncima] = useState(false);
    /** Lo elegido: los tamaños que propuso el modelo y cuál se muestra. */
    const [elegido, setElegido] = useState<{ tallas: number[]; cual: number; parte: number } | null>(null);
    /** Cuántas veces se movió el recorte: lo guardado deja de estar al día. */
    const [corridas, setCorridas] = useState(0);
    const [aviso, setAviso] = useState(""), [mira, setMira] = useState<[number, number]>([0.5, 0.5]);
    const salida = useRef<HTMLCanvasElement>(null), asa = useRef<HTMLDivElement>(null), archivo = useRef<HTMLInputElement>(null);
    const worker = useRef<Worker | null>(null), mesa = useRef<Mesa | null>(null), luz = useRef<Float32Array | null>(null), abortar = useRef<AbortController | null>(null);
    const vivo = useRef(true), foco = useRef(0), cuenta = useRef(0), enCurso = useRef<Pedido | null>(null), espera = useRef<Pedido | null>(null);
    const ultima = useRef<{ m: Mascaras; toques: [number, number, 0 | 1][] } | null>(null), recibir = useRef<(m: Mensaje) => void>(() => {});

    useEffect(() => {
        vivo.current = true;
        return () => { vivo.current = false; abortar.current?.abort(); worker.current?.terminate(); worker.current = null; mesa.current?.cerrar(); mesa.current = null; };
    }, []);

    const listo = fase.t === "listo", ocupado = fase.t === "leyendo" || fase.t === "modelo" || fase.t === "mirando";

    /** De a una máscara: lo que se tocó pasa antes que lo que solo se señala, y de lo señalado vale lo último. */
    function pedir(toques: Pedido["toques"], fija: boolean) {
        const p = { n: ++cuenta.current, toques, fija };
        if (enCurso.current) { if (fija || !espera.current?.fija) espera.current = p; return; }
        enCurso.current = p; worker.current?.postMessage({ tipo: "puntos", id: foco.current, n: p.n, puntos: toques });
    }
    function alCuadro(m: Mascaras, toques: Pedido["toques"]): Toque[] { const k = m.ancho / mesa.current!.W; return toques.map(([x, y, es]) => [x * k, y * k, es]); }
    const capa = (m: Mascaras, cual: number) => m.logits.subarray(cual * m.ancho * m.alto, (cual + 1) * m.ancho * m.alto);

    function mostrar(m: Mascaras, toques: Pedido["toques"], cual: number, animado: boolean) {
        const t = mesa.current; if (!t || !luz.current) return;
        const fino = recorteFino(soloLoTocado(capa(m, cual), m.ancho, m.alto, alCuadro(m, toques)), m.ancho, m.alto, luz.current, t.W, t.H);
        if (!fino) { setAviso("Ahí no se distingue un objeto. Prueba tocando más al centro."); t.previa(null); return; }
        const area = fino.alfa.reduce((s, v) => s + v, 0) / (t.W * t.H), ultimo = toques.at(-1)!;
        t.elegir(fino.zona, fino.alfa, [ultimo[0], ultimo[1]], animado && !sinMovimiento());
        setElegido({ tallas: tamanos(m).map((x) => x.cual), cual, parte: area });
        setAviso(`Listo: ocupa el ${Math.max(1, Math.round(area * 100))} % de la foto. Arrástralo.`);
    }

    recibir.current = (m) => {
        if (m.tipo === "progreso" || m.tipo === "listo" || !vivo.current) return;
        if (m.tipo === "leida") { if (m.id === foco.current) { setFase({ t: "listo" }); setAviso(matchMedia("(hover: hover)").matches ? "Pasa por encima y haz clic en lo que quieras sacar." : "Toca lo que quieras sacar."); } return; }
        const p = enCurso.current; if (m.tipo === "error" && m.n === undefined) return;
        enCurso.current = null;
        const otro = espera.current; espera.current = null;
        if (otro) { enCurso.current = otro; worker.current?.postMessage({ tipo: "puntos", id: foco.current, n: otro.n, puntos: otro.toques }); }
        if (!p || m.id !== foco.current || !mesa.current) return;
        if (m.tipo === "error") { if (p.fija) setAviso("No se pudo recortar ahí. Vuelve a tocar."); return; }
        if (!p.fija) { if (otro?.fija || mesa.current.esSuyo(p.toques[0][0], p.toques[0][1])) return; const c = preferida(m); mesa.current.previa(c < 0 ? null : soloLoTocado(capa(m, c), m.ancho, m.alto, alCuadro(m, p.toques)), m.ancho, m.alto); return; }
        const cual = preferida(m); if (cual < 0) { setAviso("Ahí no se distingue un objeto. Prueba tocando más al centro."); return; }
        ultima.current = { m, toques: p.toques }; mostrar(m, p.toques, cual, p.toques.length === 1);
    };

    function motor(): Worker {
        if (worker.current) return worker.current;
        const w = worker.current = new Worker(RUTAS_IA.workerRecorta, { type: "module" });
        w.addEventListener("message", (e: MessageEvent<Mensaje>) => recibir.current(e.data));
        w.addEventListener("error", () => { worker.current = null; enCurso.current = espera.current = null; if (vivo.current) setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); });
        return w;
    }

    async function procesar(fuente: Blob, nombre: string, id = ++foco.current) {
        const vigente = () => vivo.current && foco.current === id;
        setFase({ t: "leyendo" }); setElegido(null); setAviso(""); setModo("elegir"); ultima.current = null; enCurso.current = espera.current = null;
        let c: HTMLCanvasElement, datos: Uint8ClampedArray;
        try { c = await fotoDe(fuente); datos = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; }
        catch (e) {
            if (vigente()) setFase({ t: "error", mensaje: e instanceof FotoGrande ? "La foto es demasiado grande (más de 50 megapíxeles o 60 MB). Prueba con una versión más chica." : "No se pudo abrir esa imagen. Prueba con una foto en JPG, PNG o WebP." });
            return;
        }
        if (!vigente()) return;
        luz.current = luzDe(datos); setFoto({ lienzo: c, nombre });
        const w = motor(), cargados = new Map<string, number>(); setFase({ t: "modelo", cargado: 0 });
        const oir = ({ data: m }: MessageEvent<Mensaje>) => {
            if (!vigente()) { w.removeEventListener("message", oir); return; }
            if (m.tipo === "progreso") { cargados.set(m.archivo, m.cargado); setFase({ t: "modelo", cargado: [...cargados.values()].reduce((s, v) => s + v, 0) }); }
            else if (m.tipo === "listo") { setFase({ t: "mirando" }); w.postMessage({ tipo: "foto", id, datos, ancho: c.width, alto: c.height }, [datos.buffer]); }
            else if (m.tipo === "leida" && m.id === id) w.removeEventListener("message", oir);
            else if (m.tipo === "error" && m.n === undefined) { w.removeEventListener("message", oir); setFase({ t: "error", mensaje: "No se pudo mirar la foto. Prueba con otra o recarga la página." }); }
        };
        w.addEventListener("message", oir); w.postMessage({ tipo: "cargar" });
    }

    const ejemplo = async () => {
        const id = ++foco.current; setFase({ t: "leyendo" }); abortar.current?.abort(); const control = abortar.current = new AbortController();
        try { const r = await fetch(EJEMPLO, { signal: control.signal }); if (!r.ok) throw new Error(String(r.status)); const b = await r.blob(); if (vivo.current && foco.current === id) await procesar(b, "atacama.jpg", id); }
        catch { if (vivo.current && foco.current === id) setFase({ t: "error", mensaje: "No se pudo bajar la foto de ejemplo. Revisa la conexión." }); }
    };

    // Una captura o una foto copiada también se pega (Ctrl + V).
    const pegar = useRef(procesar); pegar.current = procesar;
    useEffect(() => {
        const alPegar = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((q) => q.type.startsWith("image/")); if (f) { e.preventDefault(); void pegar.current(f, f.name || "pegada.png"); } };
        document.addEventListener("paste", alPegar); return () => document.removeEventListener("paste", alPegar);
    }, []);

    useEffect(() => {
        const c = salida.current; if (!foto || !c) return;
        const m = mesa.current = crearMesa(c, foto.lienzo), tono = getComputedStyle(c).getPropertyValue("--acento").trim(); if (/^#[0-9a-f]{6}$/i.test(tono)) m.tono(tono);
        // La asa va siempre sobre el objeto: es lo que se arrastra, y deja que el resto de la foto baje la página en el celular.
        const seguir = m.escuchar(() => {
            const a = asa.current, z = m.caja; if (!a) return; a.hidden = !z; if (!z) return;
            a.style.cssText = `left:${(z.x / m.W) * 100}%;top:${(z.y / m.H) * 100}%;width:${(z.ancho / m.W) * 100}%;height:${(z.alto / m.H) * 100}%`;
        });
        return () => { seguir(); m.cerrar(); if (mesa.current === m) mesa.current = null; };
    }, [foto]);
    useEffect(() => { mesa.current?.fondo(fondo); }, [fondo, foto]);
    useEffect(() => { mesa.current?.borde(borde); }, [borde, foto]);

    const lugar = (e: { clientX: number; clientY: number }): [number, number] => { const b = salida.current!.getBoundingClientRect(), m = mesa.current!; return [Math.max(0, Math.min(m.W - 1, ((e.clientX - b.left) / b.width) * m.W)), Math.max(0, Math.min(m.H - 1, ((e.clientY - b.top) / b.height) * m.H))]; };
    function tocar([x, y]: [number, number], como: Modo = modo) {
        if (!listo || !mesa.current) return;
        const previos = ultima.current?.toques ?? [];
        if (como === "elegir" || !elegido) pedir([[x, y, 1]], true);
        else { mesa.current.volver(); pedir([...previos, [x, y, como === "sumar" ? 1 : 0]].slice(-12) as Pedido["toques"], true); }
    }
    const conTecla = (e: { shiftKey: boolean; altKey: boolean }): Modo => (e.shiftKey ? "sumar" : e.altKey ? "quitar" : modo);
    const senalar = (e: PointerEvent) => {
        if (!listo || e.pointerType !== "mouse" || e.buttons || conTecla(e) !== "elegir") return;
        const p = lugar(e); if (mesa.current?.esSuyo(...p)) { espera.current = espera.current?.fija ? espera.current : null; mesa.current.previa(null); } else pedir([[...p, 1]], false);
    };

    // Arrastrar el objeto. Un toque sin mover vale como toque en la foto.
    const gesto = useRef<{ x: number; y: number; dx: number; dy: number; movido: boolean } | null>(null), corrido = useRef([0, 0]);
    useEffect(() => { corrido.current = [0, 0]; }, [elegido]);
    const alTomar = (e: PointerEvent<HTMLDivElement>) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); gesto.current = { x: e.clientX, y: e.clientY, dx: corrido.current[0], dy: corrido.current[1], movido: false }; };
    const alArrastrar = (e: PointerEvent<HTMLDivElement>) => {
        const g = gesto.current, m = mesa.current; if (!g || !m) return;
        if (!g.movido && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
        if (!g.movido) { g.movido = true; m.tomar(true); e.currentTarget.dataset.tomada = ""; }
        const k = m.W / salida.current!.getBoundingClientRect().width; corrido.current = [g.dx + (e.clientX - g.x) * k, g.dy + (e.clientY - g.y) * k]; m.arrastrar(corrido.current[0], corrido.current[1]);
    };
    const alSoltar = (e: PointerEvent<HTMLDivElement>) => {
        const g = gesto.current, m = mesa.current; gesto.current = null; delete e.currentTarget.dataset.tomada; if (!g || !m) return;
        m.tomar(false); if (g.movido) { const z = m.caja; setCorridas((n) => n + 1); if (z) setAviso("Movido. Con «A su lugar» vuelve a donde estaba."); } else if (e.type === "pointerup") tocar(lugar(e), conTecla(e));
    };

    const conMira = (e: KeyboardEvent) => {
        const p = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]; if (!p) return;
        e.preventDefault(); const paso = e.shiftKey ? 0.1 : 0.025, [x, y] = [Math.max(0.01, Math.min(0.99, mira[0] + p[0] * paso)), Math.max(0.01, Math.min(0.99, mira[1] + p[1] * paso))]; setMira([x, y]);
        if (listo && mesa.current) pedir([[x * mesa.current.W, y * mesa.current.H, 1]], false);
    };

    useLlegada("recorta", (l) => void procesar(l.archivo, l.nombre));
    const base = (foto?.nombre ?? "foto").replace(/\.[^.]+$/, "");
    const copiar = async () => {
        try { await navigator.clipboard.write([new ClipboardItem({ "image/png": mesa.current!.recorte().then((b) => b ?? Promise.reject(new Error("vacío"))) })]); setAviso("Copiado: pégalo en un chat o en un documento."); }
        catch { setAviso("El navegador no dejó copiar. Bájalo en PNG."); }
    };
    const elegirTalla = (cual: number) => { const u = ultima.current; if (u) mostrar(u.m, u.toques, cual, false); };
    const nombresTalla = elegido?.tallas.length === 3 ? ["Chico", "Mediano", "Completo"] : ["Una parte", "Completo"];

    return (
        <div className="ia-caso ia-recorta" data-encima={encima || undefined}
            onDragOver={(e: DragEvent) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setEncima(true); } }} onDragLeave={() => setEncima(false)}
            onDrop={(e: DragEvent) => { e.preventDefault(); setEncima(false); const f = [...e.dataTransfer.files].find((q) => q.type.startsWith("image/")); if (f) void procesar(f, f.name); }}>
            <div className="ia-fuente">
                <div className="ia-acciones">
                    <button type="button" className="boton lleno" onClick={() => archivo.current?.click()} disabled={ocupado}>{foto ? "Elegir otra foto" : "Elegir una foto"}</button>
                    <button type="button" className="boton linea" onClick={() => void ejemplo()} disabled={ocupado}>Probar con una foto de ejemplo</button>
                    <input ref={archivo} type="file" accept="image/*" hidden onChange={(e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void procesar(f, f.name); }} />
                </div>
                {!foto && <p className="ia-nota">También puedes arrastrarla aquí o pegarla. La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB) y queda guardado. La foto no sale de tu equipo.</p>}
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "leyendo" && <p>Abriendo la foto…</p>}
                {fase.t === "modelo" && <><p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>}
                {fase.t === "mirando" && <><p>Mirando la foto. Se hace una sola vez; después cada toque responde al momento.</p><progress aria-label="Lectura de la foto en curso" /></>}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
                {listo && aviso && <p>{aviso}</p>}
            </div>

            {foto && fase.t !== "leyendo" && (
                <div className="ia-recorta-mesa">
                    <div className="ia-recorta-caja" data-listo={listo || undefined} data-mirando={fase.t === "mirando" || undefined} style={{ "--proporcion": foto.lienzo.width / foto.lienzo.height } as CSSProperties}>
                        <canvas ref={salida} role="img" aria-label={elegido ? "La foto con el objeto recortado encima" : "Tu foto"} onPointerMove={senalar} onPointerLeave={() => mesa.current?.previa(null)} onClick={(e) => tocar(lugar(e), conTecla(e))} />
                        <div ref={asa} className="ia-recorta-asa" hidden onPointerEnter={() => mesa.current?.previa(null)} onPointerDown={alTomar} onPointerMove={alArrastrar} onPointerUp={alSoltar} onPointerCancel={alSoltar} />
                        {listo && (
                            <button type="button" className="ia-recorta-mira" style={{ left: `${mira[0] * 100}%`, top: `${mira[1] * 100}%` }} onKeyDown={conMira}
                                onClick={() => mesa.current && tocar([mira[0] * mesa.current.W, mira[1] * mesa.current.H])} aria-label="Mira para elegir con el teclado: muévela con las flechas y presiona Enter" />
                        )}
                    </div>

                    {listo && (
                        <div className="ia-recorta-mandos">
                            {elegido && <>
                                <fieldset><legend>Al tocar la foto</legend><div className="ia-opciones">{MODOS.map(([v, n]) => <label key={v}><input type="radio" name="recorta-modo" checked={modo === v} onChange={() => setModo(v)} /><span>{n}</span></label>)}</div></fieldset>
                                {elegido.tallas.length > 1 && <fieldset><legend>Cuánto tomar</legend><div className="ia-opciones">{elegido.tallas.map((c, i) => <label key={c}><input type="radio" name="recorta-talla" checked={elegido.cual === c} onChange={() => elegirTalla(c)} /><span>{nombresTalla[i]}</span></label>)}</div></fieldset>}
                                <fieldset><legend>Fondo</legend><div className="ia-opciones">{FONDOS.map(([v, n]) => <label key={v}><input type="radio" name="recorta-fondo" checked={fondo === v} onChange={() => setFondo(v)} /><span>{n}</span></label>)}</div></fieldset>
                                <div className="ia-recorta-fila">
                                    <label className="ia-casilla"><input type="checkbox" checked={borde} onChange={(e) => setBorde(e.target.checked)} /><span>Borde de adhesivo</span></label>
                                    <div className="ia-recorta-flechas" role="group" aria-label="Mover el recorte">
                                        {MUEVE.map(([f, n, dx, dy]) => <button key={f} type="button" className="boton linea chico" aria-label={`Mover ${n}`} onClick={() => { const m = mesa.current; if (!m) return; setCorridas((n) => n + 1); m.correr(dx * 0.05, dy * 0.05); corrido.current = [corrido.current[0] + dx * 0.05 * m.W, corrido.current[1] + dy * 0.05 * m.H]; }}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" style={{ rotate: `${f}deg` }}><path d="M2.5 8h10.5M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>)}
                                        <button type="button" className="boton linea chico" onClick={() => { mesa.current?.volver(); corrido.current = [0, 0]; setCorridas((n) => n + 1); }}>A su lugar</button>
                                    </div>
                                </div>
                                <div className="ia-acciones">
                                    <button type="button" className="boton lleno chico" onClick={() => void mesa.current?.recorte().then((b) => b && bajar(b, `${base}-recorte.png`))}>Bajar el recorte (PNG)</button>
                                    {typeof ClipboardItem !== "undefined" && <button type="button" className="boton linea chico" onClick={() => void copiar()}>Copiar el recorte</button>}
                                    <button type="button" className="boton linea chico" onClick={() => void mesa.current?.escena().then((b) => b && bajar(b, `${base}-editada.${b.type === "image/png" ? "png" : "jpg"}`))}>Bajar la foto así</button>
                                </div>
                                <Despues caso="recorta" resultado={elegido} version={`${fondo} ${borde} ${corridas}`} pieza={async () => { const archivo = await mesa.current?.recorte(); return archivo ? { titulo: `Recorte de ${base}`, nombre: `${base}-recorte.png`, archivo } : null; }} />
                            </>}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
