"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Escalera } from "./Escalera";
import type { Pantalla } from "./ensayo";
import { PantallaHmi } from "./PantallaHmi";
import { DT, IDS_ALARMA, mundoNuevo, nivel, paso, reconocer, type Falla, type Mundo } from "./planta";
import { cicloPlc, PROGRAMA, validarPrograma, type Memoria, type Programa } from "./plc";
import { ALARMAS, porciento } from "./textos";

/** La planta andando, con su PLC a la vista: se provocan fallas, se cambia la lógica y se ve qué pasa. Nada sale del navegador. */
const CLAVE = "investigacion:plc";
const FALLAS: { id: Falla; nombre: string }[] = [
    { id: "bomba", nombre: "La bomba no parte" }, { id: "valvula", nombre: "La válvula se cierra sola" }, { id: "entrada", nombre: "Entra agua de más" },
    { id: "perdida", nombre: "Hay una fuga" }, { id: "sensor", nombre: "El sensor de nivel se queda pegado" },
];
const VELOCIDADES = [1, 5, 20];
/** Un minuto y medio de historia, un punto por segundo simulado. */
const HISTORIA = 90;
interface Corrida { mundo: Mundo; memoria: Memoria; /** Segundo en que partió la bomba, cada vez. */ partidas: number[]; historia: { lee: number; real: number }[] }
const nueva = (volumen = 500, bomba = true): Corrida => ({ mundo: { ...mundoNuevo(volumen), ordenes: { bomba, valvula: true } }, memoria: { Bomba: bomba, Valvula: true }, partidas: [], historia: [] });

/** Un ciclo de 100 ms: el PLC lee, decide y la planta obedece (o no, si hay fallas). */
function ciclo(c: Corrida, p: Programa, auto: boolean, fallas: readonly Falla[]): Corrida {
    const memoria = cicloPlc(p, { nivel: c.mundo.planta.lectura, auto }, c.memoria, DT);
    const mundo = paso({ ...c.mundo, ordenes: { bomba: memoria.Bomba === true, valvula: memoria.Valvula === true } }, fallas);
    const partio = memoria.Bomba && !c.memoria.Bomba, entero = Math.round(mundo.t * 10) % 10 === 0;
    return {
        mundo, memoria,
        partidas: partio ? [...c.partidas.filter((t) => t > mundo.t - 60), mundo.t] : c.partidas,
        historia: entero ? [...c.historia.slice(1 - HISTORIA), { lee: mundo.planta.lectura, real: nivel(mundo.planta) }] : c.historia,
    };
}

const EJERCICIOS = [
    { id: "histeresis", nombre: "¿Por qué la bomba se prende y apaga a cada rato?", texto: "Arranca y para en el mismo nivel, así que cualquier movimiento del agua la cambia. Separa los dos umbrales y mira cómo bajan las partidas por minuto.", programa: { ...PROGRAMA, arranque: 40, parada: 40 }, volumen: 420, fallas: [] as Falla[], velocidad: 1 },
    { id: "sensor", nombre: "¿Qué pasa si el sensor deja de cambiar?", texto: "La pantalla dice que el nivel no se mueve, pero entra más agua de la que sale. Compara los dos caudales y después muestra el nivel real.", programa: PROGRAMA, volumen: 480, fallas: ["sensor", "entrada"] as Falla[], velocidad: 1 },
];

export function PlantaViva() {
    const [corrida, setCorrida] = useState<Corrida>(nueva);
    const [programa, setPrograma] = useState<Programa>(PROGRAMA);
    const [fallas, setFallas] = useState<Falla[]>([]);
    const [auto, setAuto] = useState(true);
    const [anda, setAnda] = useState(false);
    const [velocidad, setVelocidad] = useState(1);
    const [pantalla, setPantalla] = useState<Pantalla>("B");
    const [real, setReal] = useState(false);
    const [ejercicio, setEjercicio] = useState<string | null>(null);
    const leido = useRef(false);

    useEffect(() => {
        try { const g: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? "null"); if (validarPrograma(g)) setPrograma(g); } catch { /* parte con el de siempre */ }
        leido.current = true;
        setAnda(true);
    }, []);
    useEffect(() => { if (leido.current && !ejercicio) try { localStorage.setItem(CLAVE, JSON.stringify(programa)); } catch { /* sin almacenamiento se juega igual */ } }, [programa, ejercicio]);
    useEffect(() => {
        if (!anda) return;
        const id = setInterval(() => { if (!document.hidden) setCorrida((c) => { for (let i = 0; i < velocidad; i++) c = ciclo(c, programa, auto, fallas); return c; }); }, 100);
        return () => clearInterval(id);
    }, [anda, velocidad, programa, auto, fallas]);

    const { mundo, memoria, partidas, historia } = corrida;
    const visibles = IDS_ALARMA.filter((id) => mundo.alarmas[id].estado !== "normal");
    const recientes = partidas.filter((t) => t > mundo.t - 60).length;
    const reiniciar = () => { const e = EJERCICIOS.find((x) => x.id === ejercicio); setCorrida(nueva(e?.volumen, !e || e.id !== "histeresis")); setFallas(e?.fallas ?? []); };
    const cargar = (e: (typeof EJERCICIOS)[number]) => { setEjercicio(e.id); setPrograma(e.programa); setFallas(e.fallas); setVelocidad(e.velocidad); setCorrida(nueva(e.volumen, e.id !== "histeresis")); setAuto(true); setReal(false); setAnda(true); };
    const salir = () => { setEjercicio(null); setPrograma(PROGRAMA); setFallas([]); setCorrida(nueva()); };
    const trazo = useMemo(() => (clave: "lee" | "real") => historia.map((h, i) => `${i ? "L" : "M"}${(((HISTORIA - historia.length + i) / (HISTORIA - 1)) * 300).toFixed(1)} ${(100 - h[clave]).toFixed(1)}`).join(""), [historia]);

    return (
        <div className="hm-planta" data-anda={anda || undefined} data-ejercicio={ejercicio ?? undefined} data-partidas={recientes} data-t={mundo.t}>
            <div className="hm-lado">
                <PantallaHmi mundo={mundo} pantalla={pantalla} />
                <div className="hm-botones" role="group" aria-label="Marcha de la simulación">
                    <button type="button" className="boton lleno" onClick={() => setAnda((x) => !x)}>{anda ? "Pausar" : "Seguir"}</button>
                    <button type="button" className="boton linea chico" disabled={anda} onClick={() => setCorrida((c) => ciclo(c, programa, auto, fallas))}>Avanzar un ciclo</button>
                    <button type="button" className="boton linea chico" onClick={reiniciar}>Reiniciar</button>
                    <label>Velocidad <select value={velocidad} onChange={(e) => setVelocidad(Number(e.target.value))}>{VELOCIDADES.map((v) => <option key={v} value={v}>{v === 1 ? "normal" : `${v} veces`}</option>)}</select></label>
                    <label>Pantalla <select value={pantalla} onChange={(e) => setPantalla(e.target.value as Pantalla)}><option value="A">A, color en todo</option><option value="B">B, color solo en las alarmas</option></select></label>
                </div>
                <ul className="hm-alarmas" aria-label="Alarmas" aria-live="polite">
                    {visibles.map((id) => {
                        const a = mundo.alarmas[id];
                        return <li key={id} data-estado={a.estado}><span><b>{ALARMAS[id].nombre}</b> {a.estado === "pendiente" ? "Ya volvió a lo normal; falta reconocerla" : ALARMAS[id].revisar}</span>{a.estado !== "reconocida" ? <button type="button" className="boton linea chico" onClick={() => setCorrida((c) => ({ ...c, mundo: reconocer(c.mundo, id) }))}>Reconocer</button> : <span>Reconocida</span>}</li>;
                    })}
                    {!visibles.length && <li className="hm-calma">Sin alarmas</li>}
                </ul>
                <figure className="hm-tendencia">
                    <figcaption>Nivel en el último minuto y medio: {porciento(mundo.planta.lectura)}{real ? `, el real es ${porciento(nivel(mundo.planta))}` : ""}</figcaption>
                    <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
                        <path className="hm-limite" d={`M0 ${100 - programa.parada}H300M0 ${100 - programa.arranque}H300`} />
                        {real && <path className="hm-real" d={trazo("real")} />}
                        <path className="hm-leido" d={trazo("lee")} />
                    </svg>
                </figure>
                <dl className="hm-cifras"><div><dt>Partidas de la bomba por minuto</dt><dd>{recientes}</dd></div><div><dt>Agua rebalsada</dt><dd>{Math.round(mundo.planta.rebalse)} L</dd></div></dl>
            </div>
            <div className="hm-lado">
                <fieldset className="hm-fallas"><legend>Provocar una falla</legend>{FALLAS.map((f) => <label key={f.id}><input type="checkbox" checked={fallas.includes(f.id)} onChange={(e) => setFallas((x) => (e.target.checked ? [...x, f.id] : x.filter((y) => y !== f.id)))} /> {f.nombre}</label>)}
                    <label><input type="checkbox" checked={real} onChange={(e) => setReal(e.target.checked)} /> Mostrar también el nivel real</label></fieldset>
                <div className="hm-preguntas">
                    <h2>Dos preguntas para probar</h2>
                    {EJERCICIOS.map((e) => <div key={e.id}><button type="button" aria-pressed={ejercicio === e.id} onClick={() => cargar(e)}>{e.nombre}</button>{ejercicio === e.id && <p>{e.texto}</p>}</div>)}
                    {ejercicio && <button type="button" onClick={salir}>Volver a la planta normal</button>}
                </div>
                <h2>Lo que está haciendo el PLC</h2>
                <div className="hm-umbrales">
                    <label>La bomba arranca en {programa.arranque}&nbsp;%<input type="range" min="22" max="90" value={programa.arranque} onChange={(e) => setPrograma((p) => ({ ...p, arranque: Number(e.target.value) }))} /></label>
                    <label>La bomba para en {programa.parada}&nbsp;%<input type="range" min="22" max="95" value={programa.parada} onChange={(e) => setPrograma((p) => ({ ...p, parada: Number(e.target.value) }))} /></label>
                    <label><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Automático</label>
                </div>
                <Escalera programa={programa} memoria={memoria} entradas={{ nivel: mundo.planta.lectura, auto }} alCambiar={setPrograma} />
                {JSON.stringify(programa) !== JSON.stringify(PROGRAMA) && !ejercicio && <button type="button" className="boton linea chico" onClick={() => setPrograma(PROGRAMA)}>Volver al programa original</button>}
            </div>
        </div>
    );
}
