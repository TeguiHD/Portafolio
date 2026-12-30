"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { armarEnsayos, estimulo, evaluar, FORMATOS, practica, resumir, TOPE_MS, type Ensayo, type Formato, type Pantalla, type Respuesta } from "./ensayo";
import { bajarCsv, decimal } from "../respuestas";
import { PantallaHmi } from "./PantallaHmi";
import { IDS_ALARMA, type IdAlarma } from "./planta";
import { ALARMAS, segundos } from "./textos";

/**
 * El experimento. El tiempo se cuenta desde el cuadro en que aparece la pantalla hasta el primer gesto, con el reloj del
 * propio evento. Si la pestaña pierde el foco, ese ensayo se repite al final del bloque. Todo queda en este navegador.
 */
const CLAVE = "investigacion:hmi";
const VERSION = 1;
interface Sesion { fecha: string; version: number; formato: Formato; semilla: number; ensayos: (Pick<Ensayo, "pantalla" | "alarma" | "volumen"> & Respuesta)[]; prefiere: Pantalla | "igual" | null; interrumpidos: number; entrada: string }
type Etapa = "inicio" | "fija" | "muestra" | "pregunta" | "dice" | "pausa" | "fin";
interface Tanda { practica: boolean; bloque: number; cola: Ensayo[]; i: number }

const leer = (): Sesion[] => { try { const x = JSON.parse(localStorage.getItem(CLAVE) ?? "[]"); return Array.isArray(x) ? x.filter((s) => s?.version === VERSION && Array.isArray(s.ensayos)) : []; } catch { return []; } };
const guardar = (s: Sesion[]) => { try { localStorage.setItem(CLAVE, JSON.stringify(s.slice(-20))); } catch { /* sin almacenamiento, el resumen igual se muestra */ } };

export function Experimento() {
    const [etapa, setEtapa] = useState<Etapa>("inicio");
    const [formato, setFormato] = useState<Formato>("corto");
    const [tanda, setTanda] = useState<Tanda | null>(null);
    const [dicho, setDicho] = useState("");
    /** Por qué hay una pausa: terminó la práctica, terminó una parte, o se interrumpió un ensayo. */
    const [motivo, setMotivo] = useState<"practica" | "parte" | "corte">("practica");
    const [sesiones, setSesiones] = useState<Sesion[]>([]);
    const plan = useRef<{ semilla: number; bloques: Ensayo[][] } | null>(null);
    const hechos = useRef<{ e: Ensayo; r: Respuesta }[]>([]);
    const interrumpidos = useRef(0), entrada = useRef("mouse");
    const desde = useRef<number | null>(null), ms = useRef<number | null>(null);
    const caja = useRef<HTMLDivElement>(null);
    const actual = tanda?.cola[tanda.i];
    const mundo = useMemo(() => (actual ? estimulo(actual) : null), [actual]);

    useEffect(() => { setSesiones(leer()); }, []);

    const empezarTanda = (t: Tanda) => { setTanda(t); setEtapa("fija"); caja.current?.focus({ preventScroll: true }); };
    const empezar = () => {
        const semilla = crypto.getRandomValues(new Uint32Array(1))[0];
        plan.current = { semilla, bloques: armarEnsayos(formato, semilla).bloques };
        hechos.current = []; interrumpidos.current = 0;
        empezarTanda({ practica: true, bloque: -1, cola: practica(semilla), i: 0 });
        caja.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    const seguir = useCallback((t: Tanda) => {
        if (t.i + 1 < t.cola.length) { setTanda({ ...t, i: t.i + 1 }); setEtapa("fija"); return; }
        if (t.bloque + 1 < plan.current!.bloques.length) { setMotivo(t.practica ? "practica" : "parte"); setEtapa("pausa"); return; }
        const s: Sesion = {
            fecha: new Date().toISOString(), version: VERSION, formato, semilla: plan.current!.semilla, prefiere: null, interrumpidos: interrumpidos.current, entrada: entrada.current,
            ensayos: hechos.current.map(({ e, r }) => ({ pantalla: e.pantalla, alarma: e.alarma, volumen: e.volumen, ...r })),
        };
        setSesiones((antes) => { const n = [...antes, s]; guardar(n); return n; });
        setEtapa("fin");
    }, [formato]);
    const registrar = useCallback((r: Respuesta) => {
        if (!tanda || !actual) return;
        if (tanda.practica) {
            const { tipo } = evaluar(actual, r);
            setDicho({
                acierto: `Correcto, en ${segundos(r.ms ?? 0)}.`, confusion: `Era ${actual.alarma ? ALARMAS[actual.alarma].nombre.toLowerCase() : ""}.`,
                omision: `Había una alarma: ${actual.alarma ? ALARMAS[actual.alarma].nombre.toLowerCase() : ""}.`, rechazo: "Correcto: no había ninguna alarma.", falsa: "No había ninguna alarma; en esos casos, espera.",
            }[tipo]);
            setEtapa("dice");
            return;
        }
        hechos.current.push({ e: actual, r });
        seguir(tanda);
    }, [tanda, actual, seguir]);
    const ver = useCallback((t: number) => {
        if (desde.current === null) return;
        ms.current = Math.max(0, Math.round(t - desde.current));
        desde.current = null;
        setEtapa("pregunta");
    }, []);

    // Punto de fijación, pantalla y tope de espera.
    useEffect(() => {
        if (etapa !== "fija" || !actual) return;
        const t = setTimeout(() => setEtapa("muestra"), actual.espera);
        return () => clearTimeout(t);
    }, [etapa, actual]);
    useLayoutEffect(() => {
        if (etapa !== "muestra") return;
        let tope = 0;
        const cuadro = requestAnimationFrame((t) => { desde.current = t; tope = window.setTimeout(() => { desde.current = null; registrar({ ms: null, elige: null }); }, TOPE_MS); });
        return () => { cancelAnimationFrame(cuadro); clearTimeout(tope); };
    }, [etapa, registrar]);
    useEffect(() => {
        if (etapa !== "fija" && etapa !== "muestra") return;
        const cortar = () => {
            if (!tanda || !actual) return;
            desde.current = null; interrumpidos.current++;
            setTanda({ ...tanda, cola: [...tanda.cola.slice(0, tanda.i), ...tanda.cola.slice(tanda.i + 1), actual] });
            setMotivo("corte");
            setEtapa("pausa");
        };
        const alOcultar = () => { if (document.hidden) cortar(); };
        addEventListener("blur", cortar);
        document.addEventListener("visibilitychange", alOcultar);
        return () => { removeEventListener("blur", cortar); document.removeEventListener("visibilitychange", alOcultar); };
    }, [etapa, tanda, actual]);
    useEffect(() => {
        const alTeclear = (e: KeyboardEvent) => {
            if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (etapa === "muestra" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); entrada.current = "teclado"; ver(e.timeStamp); }
            else if (etapa === "fija" && (e.key === " " || e.key === "Enter")) e.preventDefault();
            else if (etapa === "pregunta" && /^[1-4]$/.test(e.key)) { e.preventDefault(); registrar({ ms: ms.current, elige: IDS_ALARMA[Number(e.key) - 1] }); }
        };
        addEventListener("keydown", alTeclear);
        return () => removeEventListener("keydown", alTeclear);
    }, [etapa, ver, registrar]);

    const retomar = () => {
        if (!tanda || !plan.current) return;
        if (motivo === "corte") empezarTanda(tanda);
        else empezarTanda({ practica: false, bloque: tanda.bloque + 1, cola: plan.current.bloques[tanda.bloque + 1], i: 0 });
    };
    const ultima = sesiones[sesiones.length - 1];
    const preferir = (p: Sesion["prefiere"]) => setSesiones((s) => { const n = [...s.slice(0, -1), { ...s[s.length - 1], prefiere: p }]; guardar(n); return n; });
    const bajar = () => bajarCsv("experimento-hmi.csv", [["sesion", "formato", "entrada", "pantalla", "alarma", "volumen", "ms", "eligio", "resultado", "prefiere"],
        ...sesiones.flatMap((s) => s.ensayos.map((e) => [s.fecha, s.formato, s.entrada, e.pantalla, e.alarma ?? "ninguna", decimal(e.volumen), e.ms === null ? "" : decimal(Math.round(e.ms)), e.elige ?? "", evaluar(e, e).tipo, s.prefiere ?? ""]))]);
    const borrar = () => { setSesiones([]); try { localStorage.removeItem(CLAVE); } catch { /* nada que borrar */ } setEtapa("inicio"); };

    const total = plan.current?.bloques.length ?? 0, enCurso = etapa !== "inicio" && etapa !== "fin";
    return (
        <div ref={caja} className="hm-experimento" tabIndex={-1} data-etapa={etapa} data-ensayo={enCurso ? tanda?.i : undefined} data-practica={tanda?.practica || undefined} data-alarma={enCurso ? actual?.alarma ?? "ninguna" : undefined}>
            {etapa === "inicio" && (
                <div className="hm-centro hm-inicio">
                    <p>Aparecerá una pantalla de una planta de agua. Si ves una alarma, presiona <kbd>Espacio</kbd> o toca la pantalla apenas la veas, y después di cuál era. Si todo está normal, espera.</p>
                    <fieldset>
                        <legend>Duración</legend>
                        {(Object.keys(FORMATOS) as Formato[]).map((f) => (
                            <label key={f}><input type="radio" name="hm-formato" checked={formato === f} onChange={() => setFormato(f)} /> {f === "corto" ? "Corta" : "Completa"}, unos {FORMATOS[f].minutos}</label>
                        ))}
                    </fieldset>
                    <button type="button" className="boton lleno" onClick={empezar}>Empezar con una práctica</button>
                </div>
            )}
            {(etapa === "fija" || etapa === "muestra") && (
                <div className="hm-escenario" onPointerDown={(e) => { if (etapa === "muestra") { entrada.current = e.pointerType; ver(e.timeStamp); } }}>
                    {etapa === "muestra" && mundo && actual ? <PantallaHmi mundo={mundo} pantalla={actual.pantalla} /> : <svg className="hm-pantalla" viewBox="0 0 520 370" aria-hidden="true"><rect width="520" height="370" fill="#dedede" /><path d="M248 185h24M260 173v24" stroke="#222" strokeWidth="3" /></svg>}
                </div>
            )}
            {etapa === "pregunta" && (
                <div className="hm-centro" role="group" aria-labelledby="hm-cual">
                    <p id="hm-cual" className="hm-grande">¿Cuál era?</p>
                    <div className="hm-opciones">{IDS_ALARMA.map((id: IdAlarma, i) => <button key={id} type="button" className="boton linea chico" onClick={() => registrar({ ms: ms.current, elige: id })}><kbd>{i + 1}</kbd> {ALARMAS[id].nombre}</button>)}</div>
                </div>
            )}
            {etapa === "dice" && tanda && (
                <div className="hm-centro"><p className="hm-grande" role="status">{dicho}</p><button type="button" className="boton lleno" autoFocus onClick={() => seguir(tanda)}>Seguir</button></div>
            )}
            {etapa === "pausa" && tanda && (
                <div className="hm-centro">
                    <p className="hm-grande">{motivo === "practica" ? "Terminó la práctica" : motivo === "corte" ? "Quedó en pausa" : `Van ${tanda.bloque + 1} de ${total} partes`}</p>
                    <p>{motivo === "practica" ? "Ahora empieza lo que se mide: ya no se dirá si acertaste." : motivo === "corte" ? "Cambiaste de ventana: ese ensayo se repetirá más adelante." : "Descansa lo que quieras. Cuando sigas, mira la cruz del centro."}</p>
                    <button type="button" className="boton lleno" autoFocus onClick={retomar}>{motivo === "practica" ? "Empezar" : "Seguir"}</button>
                </div>
            )}
            {etapa === "fin" && ultima && <Resultado s={ultima} preferir={preferir} otra={() => setEtapa("inicio")} />}
            {enCurso && tanda && (etapa === "fija" || etapa === "muestra") && <p className="hm-avance" aria-hidden="true">{tanda.practica ? `Práctica, ${tanda.i + 1} de ${tanda.cola.length}` : `Parte ${tanda.bloque + 1} de ${total}`}</p>}
            {!enCurso && sesiones.length > 0 && (
                <p className="hm-datos">{sesiones.length === 1 ? "Hay 1 sesión guardada" : `Hay ${sesiones.length} sesiones guardadas`} en este navegador. <button type="button" onClick={bajar}>Descargarlas</button> <button type="button" onClick={borrar}>Borrarlas</button></p>
            )}
        </div>
    );
}

function Resultado({ s, preferir, otra }: { s: Sesion; preferir: (p: Sesion["prefiere"]) => void; otra: () => void }) {
    const r = useMemo(() => resumir(s.ensayos, s.ensayos), [s]);
    const otraPantalla: Pantalla = r.lectura === "A" ? "B" : "A";
    return (
        <div className="hm-centro hm-resultado">
            <p className="hm-grande" role="status">
                {r.lectura === "sin-diferencia" ? "No se nota una diferencia clara entre las dos" : `Con la pantalla ${r.lectura} fuiste más rápido: ${segundos(Math.abs(r.diferencia))} menos que con la ${otraPantalla}`}
            </p>
            <table>
                <thead><tr><td /><th scope="col">Pantalla A<small>color en todo</small></th><th scope="col">Pantalla B<small>color solo en las alarmas</small></th></tr></thead>
                <tbody>
                    <tr><th scope="row">Tiempo promedio</th><td>{segundos(r.A.tiempo)}</td><td>{segundos(r.B.tiempo)}</td></tr>
                    <tr><th scope="row">Alarmas bien identificadas</th><td>{Math.round(r.A.aciertos * 100)}&nbsp;%</td><td>{Math.round(r.B.aciertos * 100)}&nbsp;%</td></tr>
                    <tr><th scope="row">Avisos sin que hubiera alarma</th><td>{r.A.falsas}</td><td>{r.B.falsas}</td></tr>
                </tbody>
            </table>
            <p>Equivocarse o no responder cuenta como 4 segundos. Con tantos ensayos, la diferencia real entre A y B podría estar entre {segundos(r.intervalo[0])} y {segundos(r.intervalo[1])}; si ese rango incluye el cero, pudo ser casualidad. Es tu resultado, no una conclusión sobre todas las personas.</p>
            <div className="hm-opciones" role="group" aria-label="¿Cuál preferiste?">
                {([["A", "Prefiero la A"], ["B", "Prefiero la B"], ["igual", "Me da lo mismo"]] as const).map(([v, n]) => <button key={v} type="button" className="boton linea chico" aria-pressed={s.prefiere === v} onClick={() => preferir(v)}>{n}</button>)}
            </div>
            <button type="button" className="boton lleno" onClick={otra}>Hacerlo de nuevo</button>
        </div>
    );
}
