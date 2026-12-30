"use client";

import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent as Tecla, type PointerEvent as Puntero } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { sinMovimiento } from "@/lib/movimiento";
import { bajarTexto, megas, reloj, useDocumentoPropio } from "../comun";
import { Despues } from "../guardado/Despues";
import { csv, NOMBRE_TIPO, pie, rumbo, Seguidor, tramos, type Caja, type Cruce, type Linea, type Sentido, type Tipo } from "./seguir";

/**
 * «Cuenta»: cuántas personas o vehículos cruzan una línea, desde un video o la cámara. El detector corre en un Worker
 * (public/ia/cuenta.worker.js) y mira los cuadros de a uno, tan seguido como alcance el equipo; seguir a cada cosa de un cuadro
 * al otro y decidir si cruzó lo hace seguir.ts. Los cuadros no se guardan ni salen del equipo.
 */
const PESO_MB = 16, EJEMPLO = "/ia/cuenta-ejemplo.mp4", ANCHO = 640, TIPOS = ["vehiculo", "persona", "bici"] as const;
const COLOR: Record<Tipo, string> = { vehiculo: "#ffb43a", persona: "#5eead4", bici: "#c4b5fd" }, SENTIDOS = [1, -1] as const;
type De = "ejemplo" | "video" | "camara";
type Estado = "inicio" | "abriendo" | "contando" | "pausa" | "fin";
type Mensaje = { tipo: "progreso"; cargado: number } | { tipo: "listo" } | { tipo: "visto"; vez: number; t: number; cajas: Caja[] } | { tipo: "error"; mensaje: string };

/** Dónde parte la línea: en el ejemplo cruza las dos pistas; en lo demás, a lo ancho y un poco bajo el medio. */
const lineaPara = (de: De, alto: number): Linea => (de === "ejemplo" ? { a: { x: 0.03, y: 0.458 }, b: { x: 0.92, y: 0.458 } } : { a: { x: 0.08, y: alto * 0.62 }, b: { x: 0.92, y: alto * 0.62 } });
const deCamara = (e: unknown) => { const n = e instanceof DOMException ? e.name : ""; return n === "NotAllowedError" ? "No diste permiso para usar la cámara. Puedes contar en un video o probar con el de la autopista." : n === "NotFoundError" ? "No se encontró una cámara en este equipo." : "No se pudo abrir la cámara. Puede que otro programa la esté usando."; };
const Flecha = ({ giro }: { giro: number }) => <svg viewBox="0 0 24 24" aria-hidden="true" style={{ rotate: `${giro}deg` }}><path d="M3 12h17M13 5l7 7-7 7" /></svg>;

export function Cuenta() {
    useDocumentoPropio("/ia/cuenta");
    const [de, setDe] = useState<De>("ejemplo"), [estado, setEstado] = useState<Estado>("inicio"), [baja, setBaja] = useState<number | null>(null), [error, setError] = useState(""), [alto, setAlto] = useState(9 / 16), [linea, setLinea] = useState<Linea>(() => lineaPara("ejemplo", 9 / 16));
    const [cruces, setCruces] = useState<Cruce[]>([]), [ahora, setAhora] = useState(0), [maximo, setMaximo] = useState(0), [va, setVa] = useState(0), [lento, setLento] = useState(false), [que, setQue] = useState<Record<Tipo, boolean>>({ vehiculo: true, persona: true, bici: true }), [puerta, setPuerta] = useState(false), [alReves, setAlReves] = useState(false);
    const video = useRef<HTMLVideoElement>(null), lienzo = useRef<HTMLCanvasElement>(null), escena = useRef<HTMLDivElement>(null), archivo = useRef<HTMLInputElement>(null), worker = useRef<Worker | null>(null), listo = useRef(false), libre = useRef(true), vez = useRef(0), vivo = useRef(true);
    const seguidor = useRef<Seguidor | null>(null), destellos = useRef<{ x: number; y: number; desde: number }[]>([]), camara = useRef<MediaStream | null>(null), empezo = useRef<Date | null>(null), url = useRef(""), ciclo = useRef(0), pantalla = useRef<{ release(): Promise<void> } | null>(null), mira = useRef(que); mira.current = que;
    seguidor.current ??= new Seguidor(linea);
    /** El segundo en que va: el del video, o los que lleva la cámara desde que empezó a contar. */
    const segundo = () => (camara.current ? (empezo.current ? (Date.now() - empezo.current.getTime()) / 1000 : 0) : video.current?.currentTime ?? 0);

    const soltar = () => {
        vez.current++; for (const p of camara.current?.getTracks() ?? []) p.stop(); camara.current = null; void pantalla.current?.release().catch(() => undefined); pantalla.current = null;
        const v = video.current; if (v) { v.pause(); v.srcObject = null; v.removeAttribute("src"); v.load(); } if (url.current) URL.revokeObjectURL(url.current); url.current = "";
    };
    useEffect(() => { vivo.current = true; return () => { vivo.current = false; soltar(); worker.current?.terminate(); worker.current = null; listo.current = false; }; }, []);

    const limpiar = () => { seguidor.current!.vaciar(); destellos.current = []; setCruces([]); setAhora(0); setMaximo(0); setVa(0); empezo.current = camara.current ? new Date() : null; };
    const recibir = useRef<(m: Mensaje) => void>(() => undefined);
    recibir.current = (m) => {
        if (!vivo.current) return;
        if (m.tipo === "progreso") setBaja(m.cargado);
        else if (m.tipo === "listo") { listo.current = true; setBaja(null); if (estado === "abriendo") void andar(); }
        else if (m.tipo === "error") { worker.current?.terminate(); worker.current = null; listo.current = false; libre.current = true; setBaja(null); soltar(); setEstado("inicio"); setError("No se pudo cargar el detector. Revisa la conexión y vuelve a intentarlo."); }
        else {
            libre.current = true; if (m.vez !== vez.current) return;
            const s = seguidor.current!, nuevos = s.pasar(m.cajas.filter((c) => mira.current[c.tipo]), m.t), hay = s.donde(m.t); setAhora(hay.length); setMaximo((x) => Math.max(x, hay.length)); setVa(m.t);
            if (!nuevos.length) return;
            setCruces((cs) => [...cs, ...nuevos]); if (!sinMovimiento()) for (const c of nuevos) { const h = hay.find((x) => x.id === c.id); if (h) destellos.current.push({ ...pie(h), desde: performance.now() }); }
        }
    };
    function motor() {
        if (worker.current) return; const w = worker.current = new Worker(RUTAS_IA.workerCuenta, { type: "module" }); setBaja(0);
        w.onmessage = (e: MessageEvent<Mensaje>) => recibir.current(e.data); w.onerror = () => recibir.current({ tipo: "error", mensaje: "" }); w.postMessage({ tipo: "cargar" });
    }
    async function andar() {
        const v = video.current!; if (camara.current && !empezo.current) empezo.current = new Date();
        try { await v.play(); setEstado("contando"); } catch { setEstado("pausa"); }
        if (camara.current) pantalla.current = await (navigator as { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").catch(() => null) ?? null;
    }
    async function abrir(cual: De, archivoDe?: File) {
        soltar(); setError(""); setDe(cual); setEstado("abriendo"); setLento(false); ciclo.current = 0; const v = video.current!, mia = vez.current; v.playbackRate = 1;
        try {
            if (cual === "camara") { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); if (!vivo.current || mia !== vez.current) { for (const p of s.getTracks()) p.stop(); return; } camara.current = s; v.srcObject = s; }
            else { if (archivoDe) url.current = URL.createObjectURL(archivoDe); v.src = archivoDe ? url.current : EJEMPLO; }
            await new Promise<void>((si, no) => { v.onloadeddata = () => si(); v.onerror = () => no(new Error("video")); });
        } catch (e) { if (!vivo.current || mia !== vez.current) return; soltar(); setEstado("inicio"); setError(cual === "camara" ? deCamara(e) : cual === "video" ? "El navegador no puede abrir ese video. Prueba con uno en MP4 o WebM." : "No se pudo bajar el video de ejemplo. Revisa la conexión."); return; }
        if (!vivo.current || mia !== vez.current) return;
        const proporcion = v.videoHeight / v.videoWidth || 9 / 16, l = lineaPara(cual, proporcion); setAlto(proporcion); poner(l); limpiar(); empezo.current = null; motor(); if (listo.current) void andar();
        escena.current?.scrollIntoView({ block: "nearest", behavior: sinMovimiento() ? "auto" : "smooth" });
    }
    const poner = (l: Linea) => { setLinea(l); seguidor.current!.mover(l); };
    const deNuevo = () => { limpiar(); const v = video.current!; if (!camara.current) { v.currentTime = 0; void andar(); } };
    function pausar() { if (estado === "contando") { video.current?.pause(); setEstado("pausa"); } else void andar(); }

    // Mientras cuenta: pinta cada cuadro de la pantalla y manda al detector uno nuevo apenas queda libre.
    useEffect(() => {
        if (estado === "inicio" || estado === "abriendo") return; let cuadro = 0, ultimo = -1, mando = 0;
        const v = video.current!, c = lienzo.current!, g = c.getContext("2d")!;
        const vuelta = () => {
            cuadro = requestAnimationFrame(vuelta); pintar(g, c, seguidor.current!, segundo(), destellos.current);
            if (!libre.current || !listo.current || v.paused || v.readyState < 2 || v.currentTime === ultimo) return;
            const t = segundo(), mia = vez.current; ultimo = v.currentTime; libre.current = false;
            // Si el equipo no alcanza a mirar unos siete cuadros por segundo, el video se frena para no perder a nadie. La cámara no se puede frenar.
            const antes = mando; mando = performance.now(); if (antes) { const d = (mando - antes) / 1000; ciclo.current += (Math.min(1, d) - ciclo.current) * (ciclo.current ? 0.15 : 1); } if (!camara.current) { const r = ciclo.current > 0.42 ? 0.25 : ciclo.current > 0.22 ? 0.5 : 1; if (r < v.playbackRate || (r > v.playbackRate && ciclo.current < 0.1)) { v.playbackRate = r; setLento(r < 1); } }
            createImageBitmap(v, { resizeWidth: ANCHO, resizeHeight: Math.round((ANCHO * v.videoHeight) / v.videoWidth), resizeQuality: "medium" }).then((imagen) => { if (worker.current) worker.current.postMessage({ tipo: "ver", vez: mia, t, imagen }, [imagen]); else imagen.close(); }, () => { libre.current = true; });
        };
        cuadro = requestAnimationFrame(vuelta); return () => cancelAnimationFrame(cuadro);
    }, [estado]);
    // Con la pestaña tapada el navegador deja de avisar los cuadros: el video espera y sigue al volver.
    useEffect(() => { if (estado !== "contando") return; const alTapar = () => { if (camara.current) { if (!document.hidden) void andar(); } else if (document.hidden) video.current?.pause(); else void video.current?.play().catch(() => setEstado("pausa")); }; document.addEventListener("visibilitychange", alTapar); return () => document.removeEventListener("visibilitychange", alTapar); }, [estado]);

    const dentro = (n: number, m: number) => Math.min(m, Math.max(0, n)), punta = (cual: "a" | "b", x: number, y: number) => { const l = { ...linea, [cual]: { x: dentro(x, 1), y: dentro(y, alto) } }; if (Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) > 0.05) poner(l); };
    const arrastrar = (cual: "a" | "b") => (e: Puntero<HTMLButtonElement>) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const r = escena.current!.getBoundingClientRect(); punta(cual, (e.clientX - r.left) / r.width, ((e.clientY - r.top) / r.height) * alto); };
    const teclas = (cual: "a" | "b") => (e: Tecla) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const k = e.shiftKey ? 0.05 : 0.01; punta(cual, linea[cual].x + d[0]! * k, linea[cual].y + d[1]! * k); };

    const hacia = (s: Sentido) => rumbo(linea, s), entra: Sentido = alReves ? -1 : 1, nombre = (s: Sentido) => (puerta ? (s === entra ? "Entran" : "Salen") : hacia(s).nombre), son = (s: Sentido | 0, t?: Tipo) => cruces.filter((c) => (!s || c.sentido === s) && (!t || c.tipo === t)).length;
    const vistos = TIPOS.filter((t) => son(0, t)), barras = tramos(cruces, va), tope = Math.max(1, ...barras.cuantos), activa = estado !== "inicio", porHora = va >= 10 && cruces.length ? Math.round((cruces.length / va) * 360) * 10 : 0, cada = barras.largo < 60 ? `${barras.largo} segundos` : barras.largo === 60 ? "un minuto" : barras.largo < 3600 ? `${barras.largo / 60} minutos` : barras.largo === 3600 ? "una hora" : "dos horas";
    const tabla = () => csv(cruces, { 1: nombre(1), [-1]: nombre(-1) } as Record<Sentido, string>, de === "camara" ? empezo.current : null);

    return (
        <div className="ia-caso ia-cuenta" data-estado={estado} data-cruces={cruces.length}>
            <div className="ia-fuente">
                <div className="ia-acciones">
                    <button type="button" className={activa ? "boton linea chico" : "boton lleno"} onClick={() => void abrir("ejemplo")}>Probar con una autopista</button>
                    <button type="button" className={activa ? "boton linea chico" : "boton linea"} onClick={() => archivo.current?.click()}>Elegir un video</button>
                    <button type="button" className={activa ? "boton linea chico" : "boton linea"} onClick={() => void abrir("camara")}>Usar la cámara</button>
                    <input ref={archivo} type="file" accept="video/*" hidden onChange={(e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void abrir("video", f); }} />
                </div>
                {!activa && <p className="ia-nota">La primera vez baja el detector (unos {PESO_MB}&nbsp;MB) y queda guardado. El video no sale de tu equipo ni se graba: de cada cuadro quedan solo los rectángulos.</p>}
            </div>
            <div className="ia-estado" role="status">
                {baja !== null ? <><p>Bajando el detector: {megas(baja)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={baja ? Math.min(baja, PESO_MB * 1e6) : undefined} aria-label="Descarga del detector" /></> : estado === "abriendo" ? <p>{de === "camara" ? "Esperando la cámara" : "Abriendo el video"}</p> : null}
                {estado === "fin" && <p className="ia-oculto">Terminó el video. {SENTIDOS.map((s) => `${nombre(s)}: ${son(s)}`).join(". ")}.</p>}
                {error && <p className="ia-error">{error}</p>}
            </div>

            <div className="cu-mesa" hidden={!activa}>
                <div className="cu-vista">
                    <div ref={escena} className="cu-escena" style={{ "--proporcion": 1 / alto } as CSSProperties}>
                        <video ref={video} muted playsInline onEnded={() => setEstado("fin")} aria-label={de === "camara" ? "Lo que ve tu cámara" : de === "ejemplo" ? "Una autopista vista desde un puente, con autos y camiones en los dos sentidos" : "Tu video"} />
                        <canvas ref={lienzo} aria-hidden="true" />
                        <svg viewBox={`0 0 1 ${alto}`} aria-hidden="true"><line x1={linea.a.x} y1={linea.a.y} x2={linea.b.x} y2={linea.b.y} /></svg>
                        {(["a", "b"] as const).map((k) => <button key={k} type="button" className="cu-punta" style={{ left: `${linea[k].x * 100}%`, top: `${(linea[k].y / alto) * 100}%` }} aria-label={k === "a" ? "Primera punta de la línea" : "Segunda punta de la línea"} aria-description="Se mueve arrastrando o con las flechas" onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={arrastrar(k)} onKeyDown={teclas(k)} />)}
                    </div>
                    <div className="ia-acciones">
                        {estado !== "fin" && <button type="button" className="boton linea" disabled={estado === "abriendo"} onClick={pausar}>{estado === "pausa" ? "Seguir" : "Pausar"}</button>}
                        <button type="button" className="boton linea" disabled={estado === "abriendo"} onClick={deNuevo}>{de === "camara" ? "Volver a cero" : "Contar de nuevo"}</button>
                        {cruces.length > 0 && <button type="button" className="boton linea" onClick={() => bajarTexto("conteo.csv", tabla(), "text/csv")}>Bajar cada cruce en CSV</button>}
                    </div>
                    {cruces.length > 0 && (estado === "pausa" || estado === "fin") && <Despues caso="cuenta" resultado={cruces} pieza={() => ({
                        titulo: `Conteo de ${reloj(va)}`, nombre: "conteo.csv", archivo: new Blob([tabla()], { type: "text/csv" }), texto: SENTIDOS.map((s) => `${nombre(s)}: ${son(s)}`).join("\n"),
                    })} />}
                    <p className="ia-nota">Mueve las puntas de la línea a donde quieras contar.{lento ? " El video va más lento para que tu equipo alcance a mirarlo." : ""}{de === "camara" ? " Deja esta pestaña a la vista: tapada, no cuenta." : ""}{de === "ejemplo" && estado === "fin" ? " A mano se cuentan 27; uno pasa tapado por un camión." : ""}</p>
                </div>

                <div className="cu-datos">
                    <div className="cu-total" aria-live="off">
                        {SENTIDOS.map((s) => <p key={s} data-sentido={s}><Flecha giro={hacia(s).giro} /><b>{son(s)}</b><span>{nombre(s)}</span></p>)}
                    </div>
                    {puerta && <p className="cu-adentro"><b>{son(entra) - son(entra === 1 ? -1 : 1)}</b> {son(entra) - son(entra === 1 ? -1 : 1) === 1 ? "queda adentro" : "quedan adentro"}</p>}
                    {vistos.length > 1 && <table className="cu-tabla"><caption className="ia-oculto">Cruces por tipo y sentido</caption><thead><tr><th scope="col">Qué</th>{SENTIDOS.map((s) => <th key={s} scope="col">{nombre(s)}</th>)}</tr></thead><tbody>{vistos.map((t) => <tr key={t}><th scope="row"><i style={{ background: COLOR[t] }} />{NOMBRE_TIPO[t][1]}</th>{SENTIDOS.map((s) => <td key={s}>{son(s, t)}</td>)}</tr>)}</tbody></table>}
                    <dl className="cu-mas"><div><dt>Tiempo contado</dt><dd>{va >= 3600 ? `${Math.floor(va / 3600)} h ${Math.floor(va / 60) % 60} min` : reloj(va)}</dd></div><div><dt>En la imagen ahora</dt><dd>{ahora}</dd></div><div><dt>Lo más que hubo a la vez</dt><dd>{maximo}</dd></div>{porHora > 0 && <div><dt>A este ritmo, en una hora</dt><dd>{porHora.toLocaleString("es-CL")}</dd></div>}</dl>
                    {barras.cuantos.length > 1 && cruces.length > 0 && <figure className="cu-barras"><figcaption>Cruces cada {cada}</figcaption><ol style={{ "--n": barras.cuantos.length } as CSSProperties}>{barras.cuantos.map((n, i) => <li key={i} style={{ "--v": n / tope } as CSSProperties} title={`Desde ${reloj(i * barras.largo)}: ${n}`}><span className="ia-oculto">Desde {reloj(i * barras.largo)}: </span><b>{n}</b><i /></li>)}</ol></figure>}
                    <fieldset><legend>Qué contar</legend><div className="ia-opciones">{TIPOS.map((t) => <label key={t}><input type="checkbox" checked={que[t]} onChange={(e) => setQue({ ...que, [t]: e.target.checked })} /><span>{NOMBRE_TIPO[t][1]}</span></label>)}</div></fieldset>
                    <fieldset><legend>La línea es</legend><div className="ia-opciones">{([[false, "Un paso"], [true, "Una puerta"]] as const).map(([v, n]) => <label key={n}><input type="radio" name="cu-linea" checked={puerta === v} onChange={() => setPuerta(v)} /><span>{n}</span></label>)}</div></fieldset>
                    {puerta && <button type="button" className="boton linea cu-reves" onClick={() => setAlReves(!alReves)}>Entran por el otro lado</button>}
                </div>
            </div>
        </div>
    );
}

/** Los rectángulos en el momento que muestra el video (el detector va un poco atrás), su estela y el anillo de cada cruce. */
function pintar(g: CanvasRenderingContext2D, c: HTMLCanvasElement, s: Seguidor, t: number, destellos: { x: number; y: number; desde: number }[]) {
    const k = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = "round";
    for (const q of s.donde(t)) {
        const color = COLOR[q.tipo]; g.strokeStyle = g.fillStyle = color;
        g.globalAlpha = 0.55; g.lineWidth = 2 * k; g.beginPath(); q.rastro.forEach((p, i) => (i ? g.lineTo(p.x * w, p.y * w) : g.moveTo(p.x * w, p.y * w))); g.stroke();
        g.globalAlpha = 0.14; g.beginPath(); g.roundRect(q.x * w, q.y * w, q.w * w, q.h * w, 5 * k); g.fill(); g.globalAlpha = 1; g.lineWidth = 1.75 * k; g.stroke();
        const p = pie(q); g.beginPath(); g.arc(p.x * w, p.y * w, 3 * k, 0, 7); g.fill();
    }
    const ahora = performance.now(); for (let i = destellos.length - 1; i >= 0; i--) { const d = destellos[i]!, a = (ahora - d.desde) / 650; if (a >= 1) { destellos.splice(i, 1); continue; } g.globalAlpha = 1 - a; g.strokeStyle = "#fff"; g.lineWidth = 3 * k * (1 - a) + k; g.beginPath(); g.arc(d.x * w, d.y * w, (6 + 34 * (1 - (1 - a) ** 3)) * k, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
}
