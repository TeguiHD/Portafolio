"use client";

import { useEffect, useRef, useState } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { megas, useDocumentoPropio } from "../comun";
import { aWav } from "../limpia/limpia";
import { Escucha, type Modelo } from "./escucha";
import { alargar, type Rato } from "./bitacora";
import { Bitacora } from "./Bitacora";
import { AJUSTES_BASE, guardarAjustes, guardarPropios, guardarRatos, guardarRegistro, leerAjustes, leerPropios, leerRatos, leerRegistro, type Ajustes, type Anotado } from "./guardado";
import { enHorario, HZ, masAltos, SONIDOS, Vigia, type Sonido, type Suceso } from "./oido";
import { AhoraSuena, Elegir } from "./Partes";
import { comoSonido, deTexto, esPropio, normal, SALIDAS, valor, type Propio } from "./propio";
import { Propios } from "./Propios";
import { Revisar } from "./Revisar";

/**
 * «Oído»: escucha con el micrófono y avisa en la pantalla, con vibración en el teléfono, cuando suena algo que se eligió.
 * Tiene modos (casa, guagua, noche, calle, cocina), un tiempo o un horario, y también revisa un audio ya grabado. El modelo
 * corre en public/ia/oido.worker.js; nada sale del equipo.
 */
const PESO_MB = 22;

type Estado = { t: "quieto" } | { t: "modelo"; cargado: number } | { t: "oyendo"; prueba: boolean; hasta: number | null } | { t: "pausa"; hasta: number } | { t: "espera"; hasta: number } | { t: "error"; mensaje: string };
type Mensaje = { tipo: "progreso"; cargado: number } | { tipo: "listo" } | { tipo: "puntajes"; id: number; p: Float32Array; todo?: Float32Array } | { tipo: "error"; id?: number; mensaje: string };

const hora = (t: number) => new Date(t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const horaFina = (t: number) => new Date(t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

/** Grabaciones de dominio público (Wikimedia Commons) para probar sin esperar a que suene algo de verdad. */
const EJEMPLOS = [
    { clave: "timbre", boton: "Probar con un timbre", archivo: "/ia/oido-timbre.mp3", volumen: 0.8 },
    { clave: "alarma", boton: "Probar con una alarma de humo", archivo: "/ia/oido-alarma.mp3", volumen: 0.35 },
] as const;
const PAUSA_MIN = 10;

export function Oido() {
    useDocumentoPropio("/ia/oido");
    const [estado, setEstado] = useState<Estado>({ t: "quieto" });
    const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_BASE);
    const [aviso, setAviso] = useState<{ nombre: string; t: number } | null>(null);
    const [registro, setRegistro] = useState<Anotado[]>([]), [ratos, setRatos] = useState<Rato[]>([]), [propios, setPropios] = useState<Propio[]>([]);
    const [suena, setSuena] = useState<{ clave: string; nombre: string; p: number }[]>([]);
    const [vista, setVista] = useState<"vivo" | "archivo">("vivo");
    const worker = useRef<Worker | null>(null), listo = useRef(false), pedido = useRef(0);
    const escucha = useRef<Escucha | null>(null), candado = useRef<WakeLockSentinel | null>(null), reloj = useRef(0), turno = useRef(0);
    const vigia = useRef(new Vigia(AJUSTES_BASE.sonidos)), abiertos = useRef(new Map<Suceso, string>()), trozos = useRef(new Map<string, string>());
    const deAhora = useRef(AJUSTES_BASE), titulo = useRef(""), oscuro = useRef<HTMLDialogElement>(null), hastaCuando = useRef<number | null>(null), rato = useRef<{ de: number; visto: number } | null>(null), mios = useRef<Propio[]>([]), lista = useRef<Sonido[]>(SONIDOS);

    // Lo elegido y lo anotado se recuerdan en este equipo. Se lee después de pintar: el servidor no los conoce.
    useEffect(() => { const a = leerAjustes(); setAjustes(a); deAhora.current = a; setRegistro(leerRegistro()); setRatos(leerRatos()); const p = leerPropios(); mios.current = p; setPropios(p); }, []);
    /** Lo elegido de los sonidos conocidos y de los propios. */
    const todoLoElegido = () => ({ ...deAhora.current.sonidos, ...Object.fromEntries(mios.current.flatMap((p) => (p.que === "no" ? [] : [[p.clave, p.que]]))) });
    const cambiarPropios = (l: Propio[]) => { mios.current = l; setPropios(l); guardarPropios(l); vigia.current.que = todoLoElegido(); };
    const cambiar = (n: Partial<Ajustes>) => { const a = { ...deAhora.current, ...n }; deAhora.current = a; setAjustes(a); guardarAjustes(a); vigia.current.que = todoLoElegido(); vigia.current.fineza = a.fineza; };
    const anotar = (f: (l: Anotado[]) => Anotado[]) => setRegistro((l) => { const n = f(l); guardarRegistro(n); return n; });

    /** El rato en curso crece con el audio que llega, no con un reloj: si el teléfono duerme la página, queda hasta donde de verdad escuchó. */
    const anotarRato = () => { const r = rato.current; if (!r) return; r.visto = Date.now(); setRatos((l) => { const n = alargar(l, r.de, r.visto); guardarRatos(n); return n; }); };

    const soltar = () => { anotarRato(); rato.current = null; escucha.current?.cerrar(); escucha.current = null; abiertos.current.clear(); setSuena([]); };
    const parar = () => { turno.current++; clearTimeout(reloj.current); soltar(); void candado.current?.release().catch(() => {}); candado.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al irse de la página: «parar» lee todo de referencias
    useEffect(() => { const t = trozos.current; return () => { parar(); worker.current?.terminate(); worker.current = null; for (const u of t.values()) URL.revokeObjectURL(u); if (titulo.current) document.title = titulo.current; }; }, []);
    // Con un aviso sin ver, el título de la pestaña también lo dice.
    useEffect(() => { if (!titulo.current) titulo.current = document.title; document.title = aviso ? `${aviso.nombre}: ${titulo.current}` : titulo.current; if (aviso) oscuro.current?.close(); }, [aviso]);

    const pedir = (m: object, alMensaje: (m: Mensaje) => void, transferir: Transferable[] = []) => {
        if (!worker.current) {
            worker.current = new Worker(RUTAS_IA.workerOido, { type: "module" });
            worker.current.addEventListener("error", () => { worker.current = null; listo.current = false; parar(); setEstado({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); });
        }
        const w = worker.current, oir = (e: MessageEvent<Mensaje>) => alMensaje(e.data);
        w.addEventListener("message", oir); w.postMessage(m, transferir);
        return () => w.removeEventListener("message", oir);
    };
    const cargar = (alAvanzar: (b: number) => void) => new Promise<void>((ok, mal) => {
        if (listo.current) return ok();
        alAvanzar(0);
        const dejar = pedir({ tipo: "cargar", clases: SONIDOS.map((s) => s.clases) }, (m) => {
            if (m.tipo === "progreso") alAvanzar(m.cargado);
            else if (m.tipo === "listo") { dejar(); listo.current = true; ok(); }
            else if (m.tipo === "error" && m.id === undefined) { dejar(); mal(new Error(m.mensaje)); }
        });
    });
    const oirCon = (audio: Float32Array, desde: number, pasos: number, todo: boolean) => new Promise<{ p: Float32Array; todo?: Float32Array }>((ok, mal) => {
        const id = ++pedido.current, dejar = pedir({ tipo: "oir", id, audio, desde, pasos, todo }, (m) => {
            if ((m.tipo !== "puntajes" && m.tipo !== "error") || m.id !== id) return;
            dejar(); if (m.tipo === "puntajes") ok(m); else mal(new Error(m.mensaje));
        }, [audio.buffer]);
    });
    const modelo: Modelo = async (audio, desde, pasos) => (await oirCon(audio, desde, pasos, false)).p, salidas: Modelo = async (audio, desde, pasos) => (await oirCon(audio, desde, pasos, true)).todo!;
    /** Deja lista la vigilancia y devuelve cómo oír cada paso: los sonidos conocidos y, detrás, los propios. */
    function vigilar(): Modelo {
        const l = mios.current, muestras = l.map((p) => deTexto(p.m)), n = SONIDOS.length, ancho = n + l.length; lista.current = [...SONIDOS, ...l.map(comoSonido)]; vigia.current = new Vigia(todoLoElegido(), deAhora.current.fineza, true, lista.current);
        return !l.length ? modelo : async (audio, desde, pasos) => {
            const r = await oirCon(audio, desde, pasos, true), y = new Float32Array(pasos * ancho);
            for (let k = 0; k < pasos; k++) { y.set(r.p.subarray(k * n, (k + 1) * n), k * ancho); const v = normal(r.todo!.subarray(k * SALIDAS, (k + 1) * SALIDAS)); muestras.forEach((m, i) => { y[k * ancho + n + i] = valor(v, m); }); }
            return y;
        };
    }
    const despertar = async (mio: number) => { if (!("wakeLock" in navigator) || candado.current) return; try { const c = await navigator.wakeLock.request("screen"); if (turno.current === mio) { candado.current = c; c.addEventListener("release", () => { if (candado.current === c) candado.current = null; }); } else void c.release(); } catch { /* Sin batería o sin permiso: escucha igual. */ } };
    // El navegador suelta la pantalla al cambiar de pestaña: al volver se pide de nuevo.
    useEffect(() => { const v = () => { if (document.visibilityState === "visible" && escucha.current) void despertar(turno.current); }; document.addEventListener("visibilitychange", v); return () => document.removeEventListener("visibilitychange", v); }, []);

    const nombreEn = (clave: string) => lista.current.find((s) => s.clave === clave)!.nombre;
    /** Un paso del modelo: anota lo que empezó o siguió, y avisa si toca. */
    function paso(p: Float32Array, segundo: number, parte: number) {
        const r = vigia.current.oir(p, segundo); setSuena(masAltos(p, lista.current, (s) => !s.reservado || !!vigia.current.que[s.clave]));
        if (rato.current && Date.now() - rato.current.visto >= 30_000) anotarRato();
        for (const s of r.nuevos) abiertos.current.set(s, `${parte + Math.round(s.de * 1000)}-${s.clave}`);
        if (r.cambio) {
            const vivos = [...abiertos.current].filter(([s]) => s.a >= segundo).map(([s, id]) => ({ id, clave: s.clave, ...(esPropio(s.clave) && { nombre: nombreEn(s.clave) }), t: parte + s.de * 1000, dura: s.a - s.de })), ids = new Set(vivos.map((v) => v.id));
            anotar((l) => [...vivos.reverse(), ...l.filter((x) => !ids.has(x.id))].sort((a, b) => b.t - a.t).slice(0, 1000));
        }
        for (const s of abiertos.current.keys()) if (segundo - s.a > 30) abiertos.current.delete(s);
        if (!r.avisos.length) return;
        const a = r.avisos.sort((x, y) => y.max - x.max)[0], nombre = nombreEn(a.clave);
        setAviso({ nombre, t: Date.now() }); navigator.vibrate?.([300, 120, 300, 120, 300]);
        if (deAhora.current.notificar && document.visibilityState === "hidden" && "Notification" in window && Notification.permission === "granted") try { new Notification(nombre, { body: `A las ${hora(Date.now())}`, tag: `oido-${a.clave}` }); } catch { /* En Android solo se puede desde un Service Worker. */ }
        if (deAhora.current.trozos) { const e = escucha.current, ids = r.avisos.filter((s) => !lista.current.find((x) => x.clave === s.clave)?.reservado).map((s) => abiertos.current.get(s)).filter((x): x is string => !!x); if (ids.length) setTimeout(() => { if (!e || escucha.current !== e) return; const u = URL.createObjectURL(new Blob([aWav(e.ultimos(8), HZ)], { type: "audio/wav" })); for (const id of ids) trozos.current.set(id, u); setRegistro((l) => [...l]); }, 3500); }
    }

    /** Abre el micrófono y escucha hasta `hasta`. Al terminar hace lo que diga `alFinal`. */
    async function abrir(mio: number, hasta: number | null, alFinal: () => void) {
        let stream: MediaStream;
        // Sin supresión de ruido ni de eco: están hechas para la voz y borran justo lo que se quiere oír.
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
        catch (e) { if (turno.current === mio) { parar(); setEstado({ t: "error", mensaje: (e as DOMException)?.name === "NotFoundError" ? "No se encontró un micrófono." : "El navegador no dio permiso para usar el micrófono." }); } return; }
        const dejarla = () => stream.getTracks().forEach((t) => t.stop());
        try { await cargar((cargado) => { if (turno.current === mio) setEstado({ t: "modelo", cargado }); }); } catch { dejarla(); if (turno.current === mio) { parar(); setEstado({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); } return; }
        if (turno.current !== mio) return dejarla();
        const ctx = new AudioContext(), parte = Date.now(), e = new Escucha(ctx, vigilar(), (p, s) => paso(p, s, parte));
        escucha.current = e; hastaCuando.current = hasta;
        try { await e.conectar(ctx.createMediaStreamSource(stream), stream); void ctx.resume(); } catch { dejarla(); parar(); setEstado({ t: "error", mensaje: "Este navegador no puede escuchar de corrido. Actualízalo o prueba con otro." }); return; }
        if (turno.current !== mio) return;
        // Si desenchufan el micrófono o quitan el permiso, se dice en vez de quedar escuchando nada.
        stream.getAudioTracks()[0]?.addEventListener("ended", () => { if (escucha.current === e) { parar(); setEstado({ t: "error", mensaje: "El micrófono se desconectó." }); } });
        rato.current = { de: Date.now(), visto: 0 }; anotarRato();
        void despertar(mio); setEstado({ t: "oyendo", prueba: false, hasta });
        clearTimeout(reloj.current); if (hasta) reloj.current = window.setTimeout(() => { if (turno.current === mio) alFinal(); }, Math.max(0, hasta - Date.now()));
    }
    const terminar = () => { parar(); setEstado({ t: "quieto" }); };
    /** Con horario: escucha si toca, y si no espera con el micrófono apagado. */
    function porHorario(mio: number) {
        if (turno.current !== mio) return;
        const { dentro, cambia } = enHorario(new Date(), deAhora.current.desde, deAhora.current.hasta), vuelta = () => { soltar(); porHorario(mio); };
        if (dentro) return void abrir(mio, cambia.getTime(), vuelta);
        void despertar(mio); setEstado({ t: "espera", hasta: cambia.getTime() }); clearTimeout(reloj.current);
        reloj.current = window.setTimeout(vuelta, Math.max(1000, cambia.getTime() - Date.now()));
    }
    async function empezar() {
        parar(); setAviso(null); const mio = ++turno.current, d = deAhora.current;
        if (d.notificar && "Notification" in window && Notification.permission === "default") await Notification.requestPermission().catch(() => {});
        if (d.tiempo !== "horario") return void abrir(mio, d.tiempo === "siempre" ? null : Date.now() + Number(d.tiempo) * 60_000, terminar);
        // El permiso y el modelo se piden ahora, con la persona al frente, y no a la hora en que empieza.
        try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop()); await cargar((cargado) => setEstado({ t: "modelo", cargado })); }
        catch { return setEstado({ t: "error", mensaje: "No se pudo usar el micrófono o bajar el modelo. Revisa el permiso y la conexión." }); }
        porHorario(mio);
    }
    function pausar() {
        const fin = hastaCuando.current, mio = turno.current, hasta = Date.now() + PAUSA_MIN * 60_000; soltar(); clearTimeout(reloj.current); setEstado({ t: "pausa", hasta });
        if (fin && fin <= hasta) reloj.current = window.setTimeout(() => { if (turno.current === mio) seguir(); }, Math.max(0, fin - Date.now()));
        else reloj.current = window.setTimeout(() => { if (turno.current === mio) seguir(); }, PAUSA_MIN * 60_000);
    }
    function seguir() {
        const mio = turno.current, fin = hastaCuando.current; clearTimeout(reloj.current);
        if (deAhora.current.tiempo === "horario") return porHorario(mio);
        if (fin && fin <= Date.now()) return terminar();
        void abrir(mio, fin, terminar);
    }
    async function probar(ejemplo: (typeof EJEMPLOS)[number]) {
        parar(); setAviso(null); const mio = ++turno.current;
        // El contexto nace con el clic: Safari no deja sonar uno creado después de esperar la descarga del modelo.
        const ctx = new AudioContext(); void ctx.resume();
        let audio: AudioBuffer;
        try { const [datos] = await Promise.all([fetch(ejemplo.archivo).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }), cargar((cargado) => setEstado({ t: "modelo", cargado }))]); audio = await ctx.decodeAudioData(datos); }
        catch { void ctx.close(); if (turno.current === mio) setEstado({ t: "error", mensaje: "No se pudo cargar el modelo o la prueba. Revisa la conexión y vuelve a intentarlo." }); return; }
        if (turno.current !== mio) return void ctx.close();
        if (deAhora.current.sonidos[ejemplo.clave] !== "avisar") cambiar({ sonidos: { ...deAhora.current.sonidos, [ejemplo.clave]: "avisar" } });
        const parte = Date.now(), e = new Escucha(ctx, vigilar(), (p, s) => paso(p, s, parte)); escucha.current = e;
        const salida = ctx.createGain(); salida.gain.value = ejemplo.volumen; salida.connect(ctx.destination);
        try { await e.conectar(salida); } catch { parar(); setEstado({ t: "error", mensaje: "Este navegador no puede escuchar de corrido. Actualízalo o prueba con otro." }); return; }
        setEstado({ t: "oyendo", prueba: true, hasta: null });
        const fuente = ctx.createBufferSource(); fuente.buffer = audio; fuente.connect(salida); fuente.start(ctx.currentTime + 0.6);
        fuente.onended = () => setTimeout(() => { if (turno.current === mio) terminar(); }, 2500);
    }
    const borrar = () => { for (const u of new Set(trozos.current.values())) URL.revokeObjectURL(u); trozos.current.clear(); anotar(() => []); setRatos([]); guardarRatos([]); if (rato.current) rato.current.de = Date.now(); };

    const activo = estado.t === "oyendo" || estado.t === "pausa" || estado.t === "espera", oyendo = estado.t === "oyendo" && !estado.prueba;
    const calma = estado.t === "oyendo" ? (estado.prueba ? "Escuchando la prueba." : `Escuchando${estado.hasta ? ` hasta las ${hora(estado.hasta)}` : ""}.`) : estado.t === "pausa" ? `En pausa hasta las ${hora(estado.hasta)}.` : estado.t === "espera" ? `Empieza a escuchar a las ${hora(estado.hasta)}.` : "Sin escuchar.";
    return (
        <div className="ia-caso oi-caso">
            <div className="ia-opciones" role="radiogroup" aria-label="Qué hacer">
                {([["vivo", "Escuchar ahora"], ["archivo", "Revisar un audio"]] as const).map(([v, n]) => <label key={v}><input type="radio" name="oi-vista" checked={vista === v} disabled={activo && vista !== v} onChange={() => setVista(v)} /><span>{n}</span></label>)}
            </div>

            {vista === "archivo" ? <Revisar ajustes={ajustes} cambiar={cambiar} cargar={cargar} modelo={modelo} pesoMB={PESO_MB} /> : (
                <>
                    <div className="oi-aviso" data-hay={aviso ? "" : undefined} role="alert" aria-live="assertive">
                        {aviso ? (
                            <><p className="oi-que">{aviso.nombre}</p><p className="oi-cuando">A las {horaFina(aviso.t)}</p><button type="button" className="boton lleno" onClick={() => setAviso(null)}>Listo, ya lo vi</button></>
                        ) : <p className="oi-calma">{calma}</p>}
                    </div>

                    <div className="ia-acciones">
                        {activo && !(estado.t === "oyendo" && estado.prueba) ? (
                            <>
                                {estado.t === "pausa" ? <button type="button" className="boton lleno" onClick={seguir}>Seguir escuchando</button> : oyendo && <button type="button" className="boton linea" onClick={pausar}>Pausar {PAUSA_MIN} minutos</button>}
                                <button type="button" className="boton linea" onClick={terminar}>Dejar de escuchar</button>
                                {estado.t !== "pausa" && <button type="button" className="boton linea" onClick={() => oscuro.current?.showModal()}>Oscurecer la pantalla</button>}
                            </>
                        ) : (
                            <>
                                <button type="button" className="boton lleno" onClick={() => void empezar()} disabled={estado.t === "modelo" || activo}>Escuchar con el micrófono</button>
                                {EJEMPLOS.map((e) => <button key={e.clave} type="button" className="boton linea" onClick={() => void probar(e)} disabled={estado.t === "modelo" || activo}>{e.boton}</button>)}
                            </>
                        )}
                    </div>
                    <div className="ia-estado" role="status">
                        {estado.t === "modelo" && (<><p>Bajando el modelo: {megas(estado.cargado)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={Math.min(estado.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>)}
                        {estado.t === "error" && <p className="ia-error">{estado.mensaje}</p>}
                    </div>

                    <Elegir ajustes={ajustes} cambiar={cambiar} enVivo ocupado={activo} />
                    <Propios propios={propios} cambiar={cambiarPropios} ocupado={activo || estado.t === "modelo"} cargar={cargar} salidas={salidas} pesoMB={PESO_MB} />
                    <AhoraSuena suena={suena} />
                    <Bitacora registro={registro} ratos={ratos} trozos={trozos.current} borrar={borrar} />
                    <p className="ia-nota">
                        Deja el equipo cerca y enchufado, con esta página abierta. En el teléfono la pantalla tiene que seguir encendida: si la bloqueas, deja de oír. La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB).
                        El audio no sale de tu equipo. No reemplaza un detector de humo ni a quien cuida.
                    </p>
                    <p className="ia-nota">Las grabaciones de prueba son de dominio público, de Wikimedia Commons: <a href="https://commons.wikimedia.org/wiki/File:Doorbell-cheap-dingdong.ogg" rel="noopener" target="_blank">el timbre</a> y <a href="https://commons.wikimedia.org/wiki/File:Smoke_alarm.ogg" rel="noopener" target="_blank">la alarma</a>, recortada.</p>
                </>
            )}
            <dialog ref={oscuro} className="oi-oscuro" aria-label="Pantalla oscurecida" onClick={() => oscuro.current?.close()}><button type="button" autoFocus onClick={() => oscuro.current?.close()}>{calma} Toca para volver.</button></dialog>
        </div>
    );
}
