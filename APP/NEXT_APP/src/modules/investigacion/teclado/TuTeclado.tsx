"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Remuestreo } from "@/modules/ia/oido/oido";
import { calzadas, parecido, type Tecleo } from "./ataque";
import { deEvento } from "./idioma";
import { SIN_OIR } from "./resumen";
import { HZ } from "./senal";
import { pct, Teclas } from "./Teclas";
import type { AlHilo, DelHilo } from "./teclado.worker";

/** Tiene todas las letras del español, tildes, mayúsculas, puntos y comas, y cerca de 300 teclas. */
export const COPIA = "El jueves por la mañana, Ximena pidió un kilo de zapallo y quince huevos en la feria. Walter, el dueño del puesto, le regaló un frasco de ají verde y le contó del viaje que hizo al sur. Llovía fuerte, así que esperaron juntos bajo el toldo, tomaron café y se rieron de un perro que robó una marraqueta.";
const MINIMO = 200, PARA_ADIVINAR = 20, TOPE_S = 300;
type Fase = "inicio" | "pidiendo" | "copiar" | "aprendiendo" | "escribir" | "oyendo" | "listo";
interface Micro { ctx: AudioContext; pistas: MediaStream; nodo: AudioWorkletNode; trozos: Float32Array[]; largo: number; /** En qué momento del reloj de la página empieza lo grabado. */ t0: number | null; re: Remuestreo }

/** La misma prueba con el teclado propio: primero se copia un texto conocido y después se escribe cualquier cosa. */
export function TuTeclado() {
    const [fase, setFase] = useState<Fase>("inicio"), [aviso, setAviso] = useState(""), [van, setVan] = useState(0), [db, setDb] = useState<number | null>(null), [r, setR] = useState<{ real: number[]; oido: number[] } | null>(null);
    const micro = useRef<Micro | null>(null), hilo = useRef<Worker | null>(null), teclas = useRef<Tecleo[]>([]), real = useRef<number[]>([]), caja = useRef<HTMLTextAreaElement>(null), pedido = useRef(0), vivo = useRef(true), id = useId();

    function soltar() { const m = micro.current; micro.current = null; if (m) { m.nodo.port.onmessage = null; m.pistas.getTracks().forEach((t) => t.stop()); void m.ctx.close().catch(() => {}); } hilo.current?.terminate(); hilo.current = null; teclas.current = []; real.current = []; }
    useEffect(() => { vivo.current = true; return () => { vivo.current = false; soltar(); }; }, []);
    useEffect(() => { if (fase === "copiar" || fase === "escribir") caja.current?.focus({ preventScroll: true }); }, [fase]);
    function terminar(mensaje = "") { soltar(); setFase("inicio"); setAviso(mensaje); setR(null); setVan(0); setDb(null); }

    function etapa(f: "copiar" | "escribir") { const m = micro.current!; m.trozos = []; m.largo = 0; m.t0 = null; teclas.current = []; setVan(0); setAviso(""); setR(null); setDb(null); if (caja.current) caja.current.value = ""; setFase(f); }
    async function empezar() {
        if (micro.current || fase === "pidiendo") return; setAviso(""); setFase("pidiendo"); let pistas: MediaStream | null = null, ctx: AudioContext | null = null;
        try {
            // Sin los filtros de llamada: justamente borran las teclas.
            pistas = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
            ctx = new AudioContext(); await ctx.resume(); await ctx.audioWorklet.addModule("/ia/oido-captura.js?v=a372298a"); if (!vivo.current) throw new Error("cerrada");
            const nodo = new AudioWorkletNode(ctx, "oido-captura", { numberOfOutputs: 1 }), mudo = ctx.createGain(), m: Micro = { ctx, pistas, nodo, trozos: [], largo: 0, t0: null, re: new Remuestreo(ctx.sampleRate, HZ) }; mudo.gain.value = 0;
            nodo.port.onmessage = (e: MessageEvent<Float32Array>) => { m.t0 ??= performance.now() - (1000 * e.data.length) / m.ctx.sampleRate; if (m.largo > TOPE_S * HZ) return; const y = m.re.pasar(e.data).slice(); m.trozos.push(y); m.largo += y.length; };
            ctx.createMediaStreamSource(pistas).connect(nodo).connect(mudo).connect(ctx.destination); pistas.getTracks().forEach((t) => { t.onended = () => { if (vivo.current && micro.current === m) terminar("El micrófono se desconectó."); }; });
            const w = new Worker(new URL("./teclado.worker.ts", import.meta.url), { type: "module" }); w.onmessage = (e: MessageEvent<DelHilo>) => recibe(e.data); w.onerror = () => terminar("No se pudo cargar el programa. Revisa la conexión y vuelve a intentarlo.");
            micro.current = m; hilo.current = w; etapa("copiar");
        } catch (e) {
            pistas?.getTracks().forEach((t) => t.stop()); void ctx?.close().catch(() => {}); if (!vivo.current) return; const n = e instanceof DOMException ? e.name : ""; setFase("inicio");
            setAviso(n === "NotAllowedError" ? "El navegador no dio permiso para usar el micrófono. Se cambia en el candado de la barra de direcciones." : n === "NotFoundError" ? "No hay ningún micrófono conectado." : "No se pudo usar el micrófono. Cierra otros programas que lo estén usando y prueba de nuevo.");
        }
    }
    const grabado = () => { const m = micro.current!, x = new Float32Array(m.largo); let i = 0; for (const t of m.trozos) { x.set(t, i); i += t.length; } m.trozos = []; return x; };
    const manda = (m: AlHilo, con: Transferable[] = []) => hilo.current?.postMessage(m, con);
    /** Medio segundo más, para que alcance a entrar la última tecla. */
    function cerrar(f: "aprendiendo" | "oyendo") {
        setFase(f); setTimeout(() => {
            const m = micro.current; if (!m) return; const audio = grabado();
            if (f === "aprendiendo") manda({ t: "aprende", audio, teclas: teclas.current.map((q) => ({ t: q.t - (m.t0 ?? 0), k: q.k })) }, [audio.buffer]);
            else { real.current = teclas.current.map((q) => q.k); manda({ t: "oye", id: ++pedido.current, audio, db: null }, [audio.buffer]); }
        }, 500);
    }
    function recibe(m: DelHilo) {
        if (m.t === "falla") return terminar("Algo falló al analizar el audio. Vuelve a intentarlo.");
        if (m.t === "oido") { if (m.id === pedido.current) { setR({ real: real.current, oido: m.teclas.map((q) => q.k) }); setFase("listo"); } return; }
        if (m.pico > 0.4 && m.pico > 1.5 * m.segundo) return etapa("escribir");
        etapa("copiar"); setAviso("No se oyen bien tus teclas. Acerca el micrófono al teclado, baja la música y copia el texto otra vez.");
    }
    function tecla(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (e.repeat || fase !== "copiar" && fase !== "escribir") return;
        if (e.key === "Unidentified" || e.nativeEvent.keyCode === 229 && e.key !== "Dead") { setAviso("Ese teclado es de pantalla y no suena. Prueba con uno de verdad."); return; }
        if (e.ctrlKey || e.metaKey || e.altKey) return; const k = deEvento(e.key); if (k < 0) return;
        teclas.current.push({ t: e.timeStamp, k }); setVan(teclas.current.length);
    }
    function conRuido(v: number | null) { setDb(v); manda({ t: "oye", id: ++pedido.current, db: v }); }

    const cuadro = (rotulo: string) => <><label htmlFor={`${id}c`}>{rotulo}</label><textarea id={`${id}c`} ref={caja} onKeyDown={tecla} onPaste={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()} rows={4} spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off" data-gramm="false" /></>;
    const total = fase === "copiar" ? 300 : PARA_ADIVINAR, acierto = r ? parecido(r.oido, r.real) : 0;
    return (
        <div className="hm-experimento td" role="group" aria-labelledby={`${id}t`} data-fase={fase}>
            <h2 id={`${id}t`}>Pruébalo con tu teclado</h2>
            {(fase === "inicio" || fase === "pidiendo") && <>
                <p className="hm-nota">Copias un texto para que aprenda cómo suena cada tecla. Después escribes lo que quieras y ves cuánto adivina. Hace falta un teclado de verdad, y el audio no sale de tu equipo.</p>
                <div className="inv-ir"><button type="button" className="boton lleno" onClick={() => void empezar()} disabled={fase === "pidiendo"}>{fase === "pidiendo" ? "Esperando el permiso" : "Usar el micrófono"}</button></div>
            </>}
            {(fase === "copiar" || fase === "aprendiendo") && <>
                <p className="td-copia">{COPIA}</p>
                {cuadro("Copia el texto de arriba. Si te equivocas, corrige y sigue.")}
                <div className="td-pie"><button type="button" className="boton lleno" disabled={van < MINIMO || fase !== "copiar"} onClick={() => cerrar("aprendiendo")}>{fase === "aprendiendo" ? "Aprendiendo tus teclas" : "Ya lo copié"}</button><span>{Math.min(van, 9999)} de {total} teclas</span></div>
            </>}
            {(fase === "escribir" || fase === "oyendo") && <>
                <p className="hm-nota">El programa que adivina recibe solo el audio. No escribas una clave de verdad.</p>
                {cuadro("Escribe una o dos frases")}
                <div className="td-pie"><button type="button" className="boton lleno" disabled={van < PARA_ADIVINAR || fase !== "escribir"} onClick={() => cerrar("oyendo")}>{fase === "oyendo" ? "Escuchando" : "Adivinar"}</button>{van < PARA_ADIVINAR && fase === "escribir" && <span>{van} de {total} teclas</span>}</div>
            </>}
            {fase === "listo" && r && <>
                <p className="td-acierto" role="status">Acertó <b>{pct(acierto)}</b> de tus {r.real.length} teclas. Sin oír nada se acierta cerca de {pct(SIN_OIR)}.</p>
                <Teclas titulo="Lo que escribiste" teclas={r.real} resumen="Tu texto." />
                {r.oido.length ? <Teclas titulo="Lo que se oyó" teclas={r.oido} bien={calzadas(r.oido, r.real)} resumen={`${r.oido.length} teclas oídas.`} /> : <p className="hm-nota">No reconoció ninguna tecla.</p>}
                <fieldset><legend>Qué más suena en la pieza</legend>{([[null, "Nada"], [10, "Ruido suave"], [0, "Tan fuerte como las teclas"]] as [number | null, string][]).map(([v, n]) => <label key={n}><input type="radio" name={`${id}r`} checked={db === v} onChange={() => conRuido(v)} />{n}</label>)}</fieldset>
                <div className="td-pie"><button type="button" className="boton lleno" onClick={() => etapa("escribir")}>Escribir otra cosa</button><button type="button" className="boton" onClick={() => terminar()}>Apagar el micrófono</button></div>
            </>}
            {aviso && <p className="hm-nota td-error" role="alert">{aviso}</p>}
        </div>
    );
}
