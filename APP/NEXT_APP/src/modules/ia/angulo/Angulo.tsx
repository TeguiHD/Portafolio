"use client";

import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent as Tecla, type PointerEvent as Puntero } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { sinMovimiento } from "@/lib/movimiento";
import { bajarTexto, megas, useDocumentoPropio } from "../comun";
import { listar } from "../guardado/base";
import { Despues } from "../guardado/Despues";
import { anguloDe, ARTICULACIONES, csv, grados, leerResumen, medir, mejorLado, NOMBRE, nombreCon, PUNTOS, REFERENCIA, resumen, Sesion, type Articulacion, type Cuerpo, type Lado, type Medida, type Punto } from "./medir";

/**
 * «Ángulo»: cuánto se dobla una articulación, con la cámara, un video o una foto. El modelo corre en un Worker (public/ia/angulo.worker.js) y mira los
 * cuadros de a uno; el ángulo, las repeticiones y las dudas los saca medir.ts. Se guardan los puntos de cada cuadro, no la imagen: por eso se puede
 * elegir otra articulación después de medir. En una foto, los tres puntos se corrigen a mano.
 */
const PESO_MB = 17, EJEMPLO = "/ia/angulo-ejemplo.mp4", ANCHO = 480, ESPERA = 5, FRENOS = [1, 0.5, 0.25, 0.125, 0.0625], TOPE_CAMARA = 600, LADOS = [["auto", "El que mejor se ve"], ["izquierda", "Izquierdo"], ["derecha", "Derecho"]] as const;
type De = "ejemplo" | "video" | "camara" | "foto";
type Estado = "inicio" | "abriendo" | "espera" | "midiendo" | "pausa" | "fin" | "foto";
type Mensaje = { tipo: "progreso"; cargado: number } | { tipo: "listo" } | { tipo: "visto"; vez: number; t: number; puntos: Cuerpo | null } | { tipo: "error"; mensaje: string };
type Tres = [Punto, Punto, Punto];
const deCamara = (e: unknown) => { const n = e instanceof DOMException ? e.name : ""; return n === "NotAllowedError" ? "No diste permiso para usar la cámara. Puedes medir en un video, en una foto o en el ejemplo." : n === "NotFoundError" ? "No se encontró una cámara en este equipo." : "No se pudo abrir la cámara. Puede que otro programa la esté usando."; };
const segundos = (t: number) => t.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function Angulo() {
    useDocumentoPropio("/ia/angulo");
    const [de, setDe] = useState<De>("ejemplo"), [estado, setEstado] = useState<Estado>("inicio"), [baja, setBaja] = useState<number | null>(null), [error, setError] = useState(""), [alto, setAlto] = useState(3 / 4), [art, setArt] = useState<Articulacion>("rodilla"), [lado, setLado] = useState<Lado | "auto">("auto");
    const [sesion, setSesion] = useState(() => new Sesion("rodilla", "auto")), [, repintar] = useState(0), [falta, setFalta] = useState(0), [mira, setMira] = useState<number | null>(null), [lento, setLento] = useState(false), [frontal, setFrontal] = useState(true), [variasCamaras, setVarias] = useState(false);
    const [foto, setFoto] = useState<{ url: string; cuerpo: Cuerpo | null; mano: Record<string, Tres> } | null>(null), [antes, setAntes] = useState<{ fecha: number; maximo: number; que: string }[]>([]), id = useId();
    const video = useRef<HTMLVideoElement>(null), lienzo = useRef<HTMLCanvasElement>(null), escena = useRef<HTMLDivElement>(null), archivo = useRef<HTMLInputElement>(null), worker = useRef<Worker | null>(null), listo = useRef(false), libre = useRef(true), vez = useRef(0), vivo = useRef(true), pendiente = useRef<(() => void) | null>(null);
    const cuerpos = useRef<{ t: number; c: Cuerpo | null }[]>([]), camara = useRef<MediaStream | null>(null), empezo = useRef(0), url = useRef(""), ciclo = useRef(0), pantalla = useRef<{ release(): Promise<void> } | null>(null), va = useRef(sesion); va.current = sesion;
    const segundo = () => (camara.current ? (empezo.current ? (performance.now() - empezo.current) / 1000 : 0) : video.current?.currentTime ?? 0);

    const soltar = () => {
        vez.current++; pendiente.current = null; for (const p of camara.current?.getTracks() ?? []) p.stop(); camara.current = null; empezo.current = 0; void pantalla.current?.release().catch(() => undefined); pantalla.current = null;
        const v = video.current; if (v) { v.pause(); v.srcObject = null; v.removeAttribute("src"); v.load(); } if (url.current) URL.revokeObjectURL(url.current); url.current = "";
    };
    useEffect(() => { vivo.current = true; return () => { vivo.current = false; soltar(); worker.current?.terminate(); worker.current = null; listo.current = false; }; }, []);
    const vaciar = () => { cuerpos.current = []; setMira(null); setSesion(new Sesion(art, lado)); };
    const elegir = (a: Articulacion, l: Lado | "auto") => { setArt(a); setLado(l); if (estado !== "foto") { const s = Sesion.de(cuerpos.current, a, l); setSesion(s); if (estado !== "midiendo") mostrar(s, a, mira); } };

    const recibir = useRef<(m: Mensaje) => void>(() => undefined);
    recibir.current = (m) => {
        if (!vivo.current) return;
        if (m.tipo === "progreso") setBaja(m.cargado);
        else if (m.tipo === "listo") { listo.current = true; setBaja(null); const f = pendiente.current; pendiente.current = null; f?.(); }
        else if (m.tipo === "error") { worker.current?.terminate(); worker.current = null; listo.current = false; libre.current = true; setBaja(null); soltar(); setFoto(null); setEstado("inicio"); setError("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); }
        else {
            libre.current = true; if (m.vez !== vez.current) return;
            if (de === "foto") { setFoto((f) => f && { ...f, cuerpo: m.puntos }); setEstado("foto"); return; }
            if (estado === "espera") { pintar(lienzo.current, m.puntos && medir(m.puntos, art, lado === "auto" ? mejorLado(m.puntos, art) : lado), art); return; }
            if (estado !== "midiendo") return;
            cuerpos.current.push({ t: m.t, c: m.puntos }); const s = va.current; s.ver(m.t, m.puntos); pintar(lienzo.current, s.medida, art); repintar((n) => n + 1);
            if (camara.current && m.t > TOPE_CAMARA) terminar();
        }
    };
    function motor(f: () => void) {
        if (listo.current) return f(); pendiente.current = f; if (worker.current) return;
        const w = worker.current = new Worker(RUTAS_IA.workerAngulo, { type: "module" }); setBaja(0);
        w.onmessage = (e: MessageEvent<Mensaje>) => recibir.current(e.data); w.onerror = () => recibir.current({ tipo: "error", mensaje: "" }); w.postMessage({ tipo: "cargar" });
    }
    async function andar() {
        const v = video.current!; setMira(null); try { await v.play(); } catch { setEstado("pausa"); return; }
        if (!camara.current) { setEstado("midiendo"); return; }
        setFalta(ESPERA); setEstado("espera"); pantalla.current ??= await (navigator as { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").catch(() => null) ?? null;
    }
    // La cámara espera unos segundos: hay que alejarse del equipo y ponerse de lado antes de que empiece a medir.
    useEffect(() => {
        if (estado !== "espera") return; if (falta > 0) { const r = setTimeout(() => setFalta(falta - 1), 1000); return () => clearTimeout(r); }
        cuerpos.current = []; setSesion(new Sesion(art, lado)); empezo.current = performance.now(); setEstado("midiendo");
    }, [estado, falta, art, lado]);

    async function abrir(cual: De, f?: File, deFrente = frontal) {
        soltar(); setError(""); setFoto(null); setDe(cual); setEstado("abriendo"); setLento(false); ciclo.current = 0; vaciar(); const v = video.current!, mia = vez.current; v.playbackRate = 1; const sigue = () => vivo.current && mia === vez.current;
        try {
            if (cual === "foto") {
                const b = await createImageBitmap(f!), ancho = Math.min(960, b.width); if (!sigue()) return b.close(); const a = b.height / b.width; setAlto(a); url.current = URL.createObjectURL(f!); setFoto({ url: url.current, cuerpo: null, mano: {} });
                motor(() => { void createImageBitmap(b, { resizeWidth: ancho, resizeHeight: Math.round(ancho * a), resizeQuality: "high" }).then((imagen) => { b.close(); if (sigue()) worker.current!.postMessage({ tipo: "ver", vez: mia, t: 0, foto: true, imagen }, [imagen]); else imagen.close(); }); }); alaVista(); return;
            }
            if (cual === "camara") {
                const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: deFrente ? "user" : "environment", width: { ideal: 960 }, height: { ideal: 720 } }, audio: false }); if (!sigue()) { for (const p of s.getTracks()) p.stop(); return; }
                camara.current = s; v.srcObject = s; void navigator.mediaDevices.enumerateDevices().then((ds) => setVarias(ds.filter((d) => d.kind === "videoinput").length > 1)).catch(() => undefined);
            } else { if (f) url.current = URL.createObjectURL(f); v.src = f ? url.current : EJEMPLO; }
            await new Promise<void>((si, no) => { v.onloadeddata = () => si(); v.onerror = () => no(new Error("video")); });
        } catch (e) { if (!sigue()) return; soltar(); setFoto(null); setEstado("inicio"); setError(cual === "camara" ? deCamara(e) : cual === "foto" ? "El navegador no puede abrir esa foto. Prueba con una en JPG o PNG." : cual === "video" ? "El navegador no puede abrir ese video. Prueba con uno en MP4 o WebM." : "No se pudo bajar el video de ejemplo. Revisa la conexión."); return; }
        if (!sigue()) return; setAlto(v.videoHeight / v.videoWidth || 3 / 4); motor(() => void andar()); alaVista();
    }
    const alaVista = () => requestAnimationFrame(() => escena.current?.scrollIntoView({ block: "nearest", behavior: sinMovimiento() ? "auto" : "smooth" }));
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void abrir(f.type.startsWith("image/") ? "foto" : "video", f); };
    const terminar = () => { video.current?.pause(); setEstado(camara.current ? "fin" : "pausa"); };
    const deNuevo = () => { vaciar(); const v = video.current!; if (!camara.current) v.currentTime = 0; void andar(); };

    // Mientras mide: manda un cuadro nuevo apenas el modelo queda libre.
    useEffect(() => {
        if (estado !== "midiendo" && estado !== "espera") return; let cuadro = 0, ultimo = -1, mando = 0; const v = video.current!;
        const vuelta = () => {
            cuadro = requestAnimationFrame(vuelta); if (!libre.current || !listo.current || v.paused || v.readyState < 2 || v.currentTime === ultimo) return;
            const t = segundo(), mia = vez.current; ultimo = v.currentTime; libre.current = false;
            // Con pocos cuadros por segundo se pierde el punto más doblado: el video se frena lo que haga falta para mirar unos diez. La cámara no se puede frenar.
            const a = mando; mando = performance.now(); if (a) { const d = (mando - a) / 1000; ciclo.current += (Math.min(1, d) - ciclo.current) * (ciclo.current ? 0.15 : 1); } if (!camara.current && ciclo.current) { const r = FRENOS.find((x) => ciclo.current * x <= 0.11) ?? FRENOS.at(-1)!; if (r < v.playbackRate || (r > v.playbackRate && ciclo.current * r < 0.07)) { try { v.playbackRate = r; } catch { v.playbackRate = 0.25; } setLento(r < 1); } }
            createImageBitmap(v, { resizeWidth: ANCHO, resizeHeight: Math.round((ANCHO * v.videoHeight) / v.videoWidth), resizeQuality: "medium" }).then((imagen) => { if (worker.current) worker.current.postMessage({ tipo: "ver", vez: mia, t, imagen }, [imagen]); else imagen.close(); }, () => { libre.current = true; });
        };
        cuadro = requestAnimationFrame(vuelta); return () => cancelAnimationFrame(cuadro);
    }, [estado]);
    useEffect(() => { if (estado !== "midiendo") return; const alTapar = () => { if (camara.current) return; if (document.hidden) video.current?.pause(); else void video.current?.play().catch(() => setEstado("pausa")); }; document.addEventListener("visibilitychange", alTapar); return () => document.removeEventListener("visibilitychange", alTapar); }, [estado]);

    // Lo medido otras veces, para comparar. Solo está en este navegador.
    const quieto = estado === "pausa" || estado === "fin";
    useEffect(() => { if (!quieto) return; let sigue = true; void listar().then((fs) => { if (sigue) setAntes(fs.filter((f) => f.caso === "angulo").flatMap((f) => { const r = leerResumen(f.texto); return r ? [{ fecha: f.fecha, maximo: r.maximo, que: r.que }] : []; }).sort((a, b) => b.fecha - a.fecha)); }).catch(() => undefined); return () => { sigue = false; }; }, [quieto]);

    /** Al recorrer lo medido: el cuadro de ese momento, con sus puntos. */
    function mostrar(s: Sesion, a: Articulacion, t: number | null) {
        if (t === null) { pintar(lienzo.current, s.medida, a); return; } const c = cuerpos.current.reduce<{ t: number; c: Cuerpo | null } | null>((m, x) => (!m || Math.abs(x.t - t) < Math.abs(m.t - t) ? x : m), null)?.c;
        pintar(lienzo.current, c ? medir(c, a, s.elegido === "auto" ? s.lado : s.elegido) : null, a); if (!camara.current && video.current) video.current.currentTime = t;
    }

    // La foto: los puntos del modelo o los que la persona movió.
    const ladoFoto: Lado = lado !== "auto" ? lado : foto?.cuerpo ? mejorLado(foto.cuerpo, art) : "derecha", llave = `${art}${ladoFoto}`;
    const deModelo = foto?.cuerpo ? medir(foto.cuerpo, art, ladoFoto) : null, tres: Tres = foto?.mano[llave] ?? deModelo?.puntos ?? [{ x: 0.5, y: alto * 0.25 }, { x: 0.5, y: alto * 0.5 }, { x: 0.62, y: alto * 0.72 }];
    const enFoto = estado === "foto" ? anguloDe(...tres, art) : null;
    useEffect(() => { if (estado === "foto") pintar(lienzo.current, { angulo: enFoto!, lado: ladoFoto, puntos: tres, visto: 1, duda: null }, art); });
    const dentro = (n: number, m: number) => Math.min(m, Math.max(0, n)), punto = (k: number, x: number, y: number) => setFoto((f) => f && { ...f, mano: { ...f.mano, [llave]: tres.map((p, i) => (i === k ? { x: dentro(x, 1), y: dentro(y, alto) } : p)) as Tres } });
    const arrastrar = (k: number) => (e: Puntero<HTMLButtonElement>) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const r = escena.current!.getBoundingClientRect(); punto(k, (e.clientX - r.left) / r.width, ((e.clientY - r.top) / r.height) * alto); };
    const teclas = (k: number) => (e: Tecla) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const c = e.shiftKey ? 0.03 : 0.005; punto(k, tres[k]!.x + d[0]! * c, tres[k]!.y + d[1]! * c); };

    const r = sesion.registro, curva = r.curva, fin = curva.at(-1)?.t ?? 0, inicio = Math.floor((curva[0]?.t ?? 0) * 10) / 10, enMira = mira === null ? null : curva.reduce((m, p) => (Math.abs(p.t - mira) < Math.abs(m.t - mira) ? p : m), curva[0]!), activa = estado !== "inicio", que = nombreCon(art, estado === "foto" ? ladoFoto : sesion.lado);
    const numero = estado === "foto" ? enFoto : enMira ? enMira.angulo : estado === "midiendo" ? sesion.angulo : r.maximo, rotulo = estado === "foto" ? que : enMira ? `En el segundo ${segundos(enMira.t)}` : estado === "midiendo" ? que : "Lo más que se dobló";
    const AVISO = { nadie: "No veo a nadie completo. Aléjate un poco de la cámara.", tapado: `No se ve bien ${art === "rodilla" || art === "cadera" ? "la" : "el"} ${art}: algo ${art === "rodilla" || art === "cadera" ? "la" : "lo"} tapa o quedó fuera de la imagen.`, "de-frente": "Ponte de lado a la cámara: de frente el ángulo se ve más chico de lo que es." } as const;
    const aviso = estado === "midiendo" && sesion.aviso ? AVISO[sesion.aviso] : estado === "foto" ? (!foto?.cuerpo ? "No encontré a nadie en la foto. Pon tú los tres puntos." : deModelo?.duda && !foto.mano[llave] ? (deModelo.duda === "tapado" ? "Hay un punto que no se ve bien. Muévelo a su lugar." : AVISO["de-frente"]) : "") : "";
    const previas = antes.filter((a) => a.que === que), ultima = previas[0], cambio = ultima && r.maximo !== null ? Math.round(r.maximo) - ultima.maximo : 0, ref = REFERENCIA[art];
    const tope = Math.max(90, Math.ceil((r.maximo ?? 0) / 45) * 45), largo = Math.max(4, Math.ceil((fin - inicio) * 10) / 10), px = (t: number) => ((t - inicio) / largo) * 100, py = (g: number) => 100 - (g / tope) * 100;
    const camino = useMemo(() => { const salto = Math.max(1, Math.floor(curva.length / 400)); return curva.filter((_, i) => i % salto === 0 || i === curva.length - 1).map((p, i, ps) => `${i && p.t - ps[i - 1]!.t < 1 ? "L" : "M"}${px(p.t).toFixed(2)} ${py(p.angulo).toFixed(2)}`).join(""); // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [curva.length, sesion, tope, largo]);
    const recorrer = (t: number) => { setMira(t); mostrar(sesion, art, t); };

    return (
        <div className="ia-caso ia-angulo" data-estado={estado} data-repeticiones={r.repeticiones.length} data-maximo={r.maximo === null ? undefined : Math.round(r.maximo)}>
            <div className="ia-fuente">
                <div className="ia-acciones">
                    <button type="button" className={activa ? "boton linea chico" : "boton lleno"} onClick={() => void abrir("ejemplo")}>Probar con unas sentadillas</button>
                    <button type="button" className={activa ? "boton linea chico" : "boton linea"} onClick={() => void abrir("camara")}>Usar la cámara</button>
                    <button type="button" className={activa ? "boton linea chico" : "boton linea"} onClick={() => archivo.current?.click()}>Elegir un video o una foto</button>
                    <input ref={archivo} type="file" accept="video/*,image/*" hidden onChange={alElegir} />
                </div>
                {!activa && <p className="ia-nota">La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB) y queda guardado. El video no sale de tu equipo ni se graba.</p>}
            </div>
            <div className="an-elegir">
                <fieldset><legend>Qué medir</legend><div className="ia-opciones">{ARTICULACIONES.map((a) => <label key={a}><input type="radio" name={`${id}a`} checked={art === a} onChange={() => elegir(a, lado)} /><span>{NOMBRE[a]}</span></label>)}</div></fieldset>
                <fieldset><legend>Qué lado</legend><div className="ia-opciones">{LADOS.map(([l, n]) => <label key={l}><input type="radio" name={`${id}l`} checked={lado === l} onChange={() => elegir(art, l)} /><span>{n}</span></label>)}</div></fieldset>
            </div>
            <div className="ia-estado" role="status">
                {baja !== null ? <><p>Bajando el modelo: {megas(baja)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={baja ? Math.min(baja, PESO_MB * 1e6) : undefined} aria-label="Descarga del modelo" /></> : estado === "abriendo" ? <p>{de === "camara" ? "Esperando la cámara" : de === "foto" ? "Mirando la foto" : "Abriendo el video"}</p> : null}
                {quieto && r.maximo !== null && <p className="ia-oculto">{resumen(que, r)}.</p>}
                {aviso && <p className="an-aviso">{aviso}</p>}
                {error && <p className="ia-error">{error}</p>}
            </div>

            <div className="cu-mesa" hidden={!activa}>
                <div className="cu-vista">
                    <div ref={escena} className="cu-escena an-escena" data-espejo={(de === "camara" && frontal) || undefined} style={{ "--proporcion": 1 / alto } as CSSProperties}>
                        <video ref={video} muted playsInline hidden={de === "foto"} onEnded={() => setEstado("fin")} aria-label={de === "camara" ? "Lo que ve tu cámara" : de === "ejemplo" ? "Un hombre hace tres sentadillas con una pesa rusa, visto de lado" : "Tu video"} />
                        {/* Un archivo del equipo de la persona: no pasa por el optimizador de imágenes. */}
                        {foto && <img src={foto.url} alt="Tu foto" />}
                        <canvas ref={lienzo} aria-hidden="true" />
                        {estado === "foto" && tres.map((p, k) => <button key={k} type="button" className="cu-punta an-punto" style={{ left: `${p.x * 100}%`, top: `${(p.y / alto) * 100}%` }} aria-label={PUNTOS[art][k]} aria-description="Se mueve arrastrando o con las flechas" onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={arrastrar(k)} onKeyDown={teclas(k)} />)}
                        {/* La persona está a unos metros: el número también va en grande sobre el video. */}
                        {estado === "midiendo" && sesion.angulo !== null && <b className="an-encima" aria-hidden="true">{grados(sesion.angulo)}</b>}
                        {estado === "espera" && <p className="an-espera" role="timer"><b>{falta || ""}</b><span>Ponte de lado, con el cuerpo entero a la vista</span></p>}
                    </div>
                    <div className="ia-acciones">
                        {(estado === "midiendo" || estado === "pausa") && <button type="button" className="boton linea" onClick={() => (estado === "midiendo" ? terminar() : void andar())}>{estado === "pausa" ? "Seguir" : de === "camara" ? "Terminar" : "Pausar"}</button>}
                        {(quieto || estado === "midiendo") && <button type="button" className="boton linea" onClick={deNuevo}>Medir de nuevo</button>}
                        {de === "camara" && variasCamaras && estado !== "abriendo" && <button type="button" className="boton linea" onClick={() => { setFrontal(!frontal); void abrir("camara", undefined, !frontal); }}>Usar la otra cámara</button>}
                        {quieto && curva.length > 0 && <button type="button" className="boton linea" onClick={() => bajarTexto("angulo.csv", csv(r), "text/csv")}>Bajar la curva en CSV</button>}
                    </div>
                    {quieto && r.maximo !== null && <Despues caso="angulo" resultado={sesion} pieza={() => ({ titulo: `${que}, hasta ${grados(r.maximo!)}`, nombre: "angulo.csv", archivo: new Blob([csv(r)], { type: "text/csv" }), texto: resumen(que, r) })} />}
                    <p className="ia-nota">{estado === "foto" ? "Los puntos se mueven arrastrando o con las flechas del teclado, hasta que queden en el centro de cada articulación." : `Deja la cámara quieta, a la altura de la articulación y de lado a la persona.${lento ? " El video va más lento para que tu equipo alcance a mirarlo." : ""}${quieto && r.pocos ? " Tu equipo alcanzó a mirar pocos cuadros por segundo: lo más doblado puede ser más de lo que dice. Cierra otros programas o muévete más lento." : ""}`}</p>
                </div>

                <div className="cu-datos">
                    <p className="an-cuanto"><b>{numero === null ? "–" : grados(numero)}</b><span>{rotulo}</span></p>
                    {estado !== "foto" && <dl className="cu-mas"><div><dt>Lo más doblado</dt><dd>{r.maximo === null ? "–" : grados(r.maximo)}</dd></div><div><dt>Lo más estirado</dt><dd>{r.minimo === null ? "–" : grados(r.minimo)}</dd></div><div><dt>Repeticiones</dt><dd>{r.repeticiones.length}</dd></div></dl>}
                    {estado !== "foto" && curva.length > 2 && (
                        <figure className="an-curva"><figcaption>{que}, en grados{quieto ? ". Recorre la línea para ver cada momento" : ""}</figcaption>
                            <div className="an-plano">
                                {Array.from({ length: tope / 45 + 1 }, (_, i) => i * 45).map((g) => <i key={g} style={{ top: `${py(g)}%` }}><span>{g}</span></i>)}
                                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={camino} /></svg>
                                {r.repeticiones.map((p, i) => <span key={i} className="an-pico" style={{ left: `${px(p.t)}%`, top: `${py(p.maximo)}%` }} title={`${i + 1}: ${grados(p.maximo)}`} />)}
                                {quieto && <input type="range" min={inicio} max={inicio + largo} step={0.05} value={mira ?? fin} onChange={(e) => recorrer(Math.min(fin, +e.target.value))} aria-label="Recorrer lo medido" aria-valuetext={`Segundo ${segundos(mira ?? fin)}: ${grados((enMira ?? curva.at(-1)!).angulo)}`} />}
                            </div>
                        </figure>
                    )}
                    {quieto && r.repeticiones.length > 1 && <table className="cu-tabla"><caption className="ia-oculto">Cada repetición</caption><thead><tr><th scope="col">Repetición</th><th scope="col">Lo más doblado</th><th scope="col">Al partir</th></tr></thead><tbody>{r.repeticiones.map((p, i) => <tr key={i}><th scope="row">{i + 1}</th><td>{grados(p.maximo)}</td><td>{grados(p.minimo)}</td></tr>)}</tbody></table>}
                    {quieto && ultima && <p className="an-texto">La última vez que guardaste {que.toLowerCase()}, el {new Date(ultima.fecha).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}, llegó a {grados(ultima.maximo)}. {Math.abs(cambio) < 10 ? "La diferencia es muy chica para saber si cambió algo: mover un poco la cámara ya la explica." : `Ahora son ${Math.abs(cambio)}° ${cambio > 0 ? "más" : "menos"}.`}</p>}
                    <p className="an-texto an-ref">Al {ref.que} todo lo que pueden, las mujeres de 20 a 44 años llegan en promedio a {grados(ref.jovenes[0])} y los hombres a {grados(ref.jovenes[1])}; de 45 a 69, a {grados(ref.mayores[0])} y {grados(ref.mayores[1])}. <a href="https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html" target="_blank" rel="noopener">Medido por la CDC de Estados Unidos en más de 600 personas sanas</a>. {art === "hombro" ? "0° es el brazo abajo, pegado al cuerpo." : "0° es estirado."}</p>
                </div>
            </div>
        </div>
    );
}

/** Los dos huesos, el arco del ángulo y, punteado, hacia dónde seguiría si estuviera estirado: ahí se ve por qué estirado es 0°. */
function pintar(c: HTMLCanvasElement | null, m: Medida | null, art: Articulacion) {
    if (!c) return; const k = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d")!; g.clearRect(0, 0, w, h); if (!m) return; const [a, b, d] = m.puntos.map((p) => ({ x: p.x * w, y: p.y * w })) as Tres, r = Math.min(Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(d.x - b.x, d.y - b.y)) * 0.45;
    const desde = art === "hombro" ? Math.atan2(a.y - b.y, a.x - b.x) : Math.atan2(b.y - a.y, b.x - a.x), hasta = Math.atan2(d.y - b.y, d.x - b.x), giro = Math.atan2(Math.sin(hasta - desde), Math.cos(hasta - desde)), claro = m.duda ? "#cbd5e1" : "#ffb43a"; g.lineCap = g.lineJoin = "round"; g.globalAlpha = m.duda ? 0.6 : 1;
    const linea = (color: string, ancho: number, f: () => void) => { g.strokeStyle = color; g.lineWidth = ancho * k; g.beginPath(); f(); g.stroke(); }, huesos = () => { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(d.x, d.y); };
    g.fillStyle = claro; g.globalAlpha *= 0.28; g.beginPath(); g.moveTo(b.x, b.y); g.arc(b.x, b.y, r, desde, desde + giro, giro < 0); g.closePath(); g.fill(); g.globalAlpha = m.duda ? 0.6 : 1;
    if (art !== "hombro") { g.setLineDash([2 * k, 7 * k]); linea("#fff", 2.5, () => { g.moveTo(b.x, b.y); g.lineTo(b.x + Math.cos(desde) * r * 1.5, b.y + Math.sin(desde) * r * 1.5); }); g.setLineDash([]); }
    linea("#0a1120", 8, huesos); linea(claro, 4.5, huesos); linea("#fff", 2.5, () => g.arc(b.x, b.y, r, desde, desde + giro, giro < 0));
    for (const p of [a, b, d]) { g.beginPath(); g.arc(p.x, p.y, 6.5 * k, 0, 7); g.fillStyle = "#0a1120"; g.fill(); g.beginPath(); g.arc(p.x, p.y, 4 * k, 0, 7); g.fillStyle = "#fff"; g.fill(); } g.globalAlpha = 1;
}
