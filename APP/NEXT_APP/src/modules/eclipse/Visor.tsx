"use client";

import { memo, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { Compartir } from "@/components/Compartir";
import { sinMovimiento } from "@/lib/movimiento";
import { SinUbicacion, useUbicacion } from "@/modules/emergencia/Ubicame";
import { eclipse, enElBorde, km, vistaEn } from "./cuenta";
import { Elegir } from "./Elegir";
import { Sol } from "./Sol";
import { abrir, calendario, deCadaDiez, dura, hora, punos, rumbo, type Fila, type Sitio } from "./texto";

let pedida: Promise<Sitio[]> | null = null;
const traerLista = () => (pedida ??= import("./datos/lugares.json").then((m) => abrir(m.default as unknown as Fila[]), (e) => { pedida = null; throw e; }));
const PASO = 60_000, minuto = (ms: number) => Math.round(ms / PASO) * PASO;
const cien = (x: number) => Math.round(x * 100);
/** Los lugares de la lista donde se ve el anillo. Se buscan una sola vez: son 561 cuentas. */
let anillos: Sitio[] | null = null;
const conAnillo = (lista: readonly Sitio[]) => (anillos ??= lista.filter((s) => eclipse(s)?.anillo));
/** El lugar que viene después del # de la dirección. Una dirección mal escrita no rompe la página. */
const claveDeLaRuta = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; } };

/** Elige un lugar y mira el eclipse desde ahí, a cualquier hora. Todo se calcula en el navegador: la ubicación no sale del equipo. */
export function Visor({ inicial, atajos, children }: { inicial: Sitio; atajos: readonly Sitio[]; /** El título de la página: va en la misma cuadrícula, al lado del Sol. */ children: ReactNode }) {
    const [sitio, setSitio] = useState(inicial), [lista, setLista] = useState<readonly Sitio[] | null>(null), [aviso, setAviso] = useState("");
    const e = useMemo(() => eclipse(sitio)!, [sitio]), parte = e.sale ?? e.empieza, llega = e.pone ?? e.termina;
    const [t, setT] = useState(e.maximo), [corre, setCorre] = useState(false), [tocado, setTocado] = useState(false), raiz = useRef<HTMLDivElement>(null), dicho = useRef<HTMLDivElement>(null), cuadro = useRef(0);
    const v = t === e.maximo ? e.vista : vistaEn(sitio, t), tapado = cien(t === e.maximo ? e.vista.tapado : v.tapado);
    const cercano = useMemo(() => (e.anillo || !lista ? null : conAnillo(lista).map((s) => ({ s, d: km(sitio, s) })).sort((a, b) => a.d - b.d)[0] ?? null), [e, lista, sitio]);

    const para = useCallback(() => { cancelAnimationFrame(cuadro.current); setCorre(false); }, []);
    /** Mueve la hora de `a` a `b` en `ms` milisegundos. */
    const pasa = useCallback((a: number, b: number, ms: number, suave: boolean) => {
        cancelAnimationFrame(cuadro.current); let desde = 0;
        const sigue = (ahora: number) => { desde ||= ahora; const k = Math.min(1, (ahora - desde) / ms); setT(a + (b - a) * (suave ? 1 - (1 - k) ** 3 : k)); if (k < 1) cuadro.current = requestAnimationFrame(sigue); else { setT(b); setCorre(false); } };
        cuadro.current = requestAnimationFrame(sigue);
    }, []);
    useEffect(() => () => cancelAnimationFrame(cuadro.current), []);
    // La página se arma antes: si el eclipse ya terminó lo dice el reloj de quien la abre.
    const [paso, setPaso] = useState(false); useEffect(() => { setPaso(Date.now() > llega); }, [llega]);

    const traer = useCallback(() => { traerLista().then(setLista, () => setAviso("No se pudo cargar la lista. Revisa tu conexión.")); }, []);
    /** Cambia de lugar. La Luna entra desde el principio y se detiene en el máximo. */
    const mirar = useCallback((s: Sitio) => {
        const x = eclipse(s); if (!x) { setAviso(`Desde ${s.grupo === null ? "ahí" : s.nombre} no se ve este eclipse.`); return false; }
        setAviso(""); setSitio(s); setTocado(true); setCorre(false);
        if (sinMovimiento()) { cancelAnimationFrame(cuadro.current); setT(x.maximo); } else { setT(x.sale ?? x.empieza); pasa(x.sale ?? x.empieza, x.maximo, 1500, true); }
        return true;
    }, [pasa]);
    const elegir = (s: Sitio) => { if (mirar(s)) history.replaceState(history.state, "", `#${s.clave}`); };

    // El lugar va después del #: sirve para compartir y para los enlaces del mapa y de la lista de abajo.
    const deLaRuta = useEffectEvent((llevar: boolean) => {
        const clave = claveDeLaRuta(); if (!clave || clave === sitio.clave) { if (clave && llevar) alVisor(); return; }
        const va = (s: Sitio | undefined) => { if (s && mirar(s) && llevar) alVisor(); };
        const corto = atajos.find((s) => s.clave === clave); if (corto) va(corto); else traerLista().then((l) => { setLista(l); va(l.find((s) => s.clave === clave)); }, () => {});
    });
    const alVisor = () => { raiz.current?.scrollIntoView({ behavior: sinMovimiento() ? "instant" : "smooth", block: "start" }); dicho.current?.focus({ preventScroll: true }); };
    useEffect(() => { deLaRuta(false); const f = () => deLaRuta(true); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);

    const propia = useUbicacion((p) => {
        traerLista().then((l) => {
            setLista(l); const [d, s] = l.map((x) => [km(p, x), x] as const).reduce((a, b) => (b[0] < a[0] ? b : a));
            // Lejos de la lista, la hora es la del propio equipo.
            if (mirar({ nombre: d < 40 ? `Cerca de ${s.nombre}` : "Tu ubicación", grupo: null, la: p.la, lo: p.lo, conSol: d < 25 ? s.conSol : null, clave: d < 40 ? s.clave : "", resta: d < 200 ? s.resta : new Date(Date.UTC(2027, 1, 6, 15)).getTimezoneOffset() / 60 })) history.replaceState(history.state, "", location.pathname);
        }, () => setAviso("No se pudo cargar la lista. Revisa tu conexión."));
    });
    const bajar = () => { const u = URL.createObjectURL(new Blob([calendario(sitio, e, new Date())], { type: "text/calendar" })), a = document.createElement("a"); a.href = u; a.download = "eclipse-6-de-febrero.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30_000); };

    const h = (ms: number, s = false) => hora(ms, sitio.resta, s), en = sitio.grupo === null ? (sitio.clave ? sitio.nombre.replace(/^C/, "c") : "donde estás") : `en ${sitio.nombre}`;
    const momentos = [{ n: e.sale ? "Sale el Sol" : "Empieza", ms: parte }, ...(e.anillo ? [{ n: "Anillo", ms: (e.anillo.desde + e.anillo.hasta) / 2 }] : [{ n: "Máximo", ms: e.maximo }]), { n: e.pone ? "Se pone" : "Termina", ms: llega }];
    return (
        <div ref={raiz} className="ec-visor">
            <div className="ec-cabeza">{children}</div>
            <div className="ec-donde">
                <Elegir lista={lista} traer={traer} puesto={sitio.nombre} alElegir={elegir} />
                <button type="button" className="boton linea chico" onClick={propia.pide}>{propia.u?.e === "pidiendo" ? "Buscando…" : "Usar mi ubicación"}</button>
                <SinUbicacion {...propia} otra="También puedes escribir tu comuna." />
                <p className="ec-aviso" role="status">{aviso}</p>
            </div>
            <div className="ec-cielo" data-entra={!tocado || undefined}>
                <Sol key={tocado ? "sigue" : "primera"} vista={v} desde={tocado ? undefined : vistaEn(inicial, eclipse(inicial)!.empieza)} />
                <p className="ec-lee" aria-hidden="true"><b>{h(t)}</b><span>{tapado}&nbsp;% tapado</span></p>
                <div className="ec-pasa">
                    <button type="button" aria-label={corre ? "Detener" : "Ver pasar la Luna"} onClick={() => { if (corre) return para(); const a = t >= llega - PASO ? parte : t; setTocado(true); setCorre(true); pasa(a, llega, (9000 * (llega - a)) / (llega - parte), false); }}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={corre ? "M8 5v14M16 5v14" : "M8 5l11 7-11 7z"} /></svg>
                    </button>
                    <input type="range" min={minuto(parte)} max={minuto(llega)} step={PASO} value={minuto(t)} aria-label="Hora" aria-valuetext={`${h(t)}, ${tapado} % tapado`} style={{ "--va": `${((t - parte) / (llega - parte)) * 100}%` } as React.CSSProperties} onChange={(x) => { para(); setTocado(true); setT(+x.target.value); }} />
                </div>
                <ul className="ec-momentos">{momentos.map((m) => <li key={m.n}><button type="button" aria-label={`${m.n}, ${h(m.ms)}`} onClick={() => { para(); setTocado(true); setT(m.ms); }}><span>{m.n}</span><b>{h(m.ms)}</b></button></li>)}</ul>
            </div>
            <div ref={dicho} className="ec-dice" tabIndex={-1} role="status">
                <h2>{e.anillo ? <>Anillo de {dura(e.anillo.hasta - e.anillo.desde)}</> : <>Se tapa el {cien(e.vista.tapado)}&nbsp;% del Sol</>} <span>{en}</span></h2>
                {e.anillo ? <p>Desde las {h(e.anillo.desde, true)} hasta las {h(e.anillo.hasta, true)}. La Luna tapa el {cien(e.vista.tapado)}&nbsp;% del Sol.</p> : null}
                {enElBorde(sitio) ? <p>{e.anillo ? "Estás en el borde de la franja: puede que el anillo no alcance a cerrarse." : "La franja del anillo empieza a menos de 3\u00a0km."}</p> : null}
                <p>A las {h(e.maximo)} mira hacia el {rumbo(e.vista.azimut)}, a {Math.round(e.vista.altura)}° de altura: {punos(e.vista.altura)} con el brazo estirado, contados desde el horizonte.</p>
                {sitio.conSol !== null ? <p>A comienzos de febrero, a esa hora, el Sol se ha visto {deCadaDiez(sitio.conSol)} días.</p> : null}
                {cercano ? <p>El anillo más cercano se ve en <a href={`#${cercano.s.clave}`}>{cercano.s.nombre}</a>, a {Math.round(cercano.d / 10) * 10}&nbsp;km en línea recta.</p> : null}
            </div>
            <div className="ec-guarda">
                {paso ? <p>Este eclipse ya pasó.</p> : <button type="button" className="boton lleno" onClick={bajar}>Agregar al calendario</button>}
                <Compartir ruta={`/eclipse${sitio.clave && sitio.grupo !== null ? `#${sitio.clave}` : ""}`} titulo={`Eclipse de Sol del 6 de febrero ${sitio.grupo === null ? "" : `en ${sitio.nombre}`}`.trim()} />
            </div>
            <Atajos sitios={atajos} puesta={sitio.clave} />
        </div>
    );
}

/** La misma vista en lugares de norte a sur. Aparte, para no dibujarla otra vez en cada cuadro mientras pasa la Luna. */
const Atajos = memo(function Atajos({ sitios, puesta }: { sitios: readonly Sitio[]; puesta: string }) {
    return (
        <ul className="ec-atajos" aria-label="Otros lugares">{sitios.map((s) => { const x = eclipse(s)!; return <li key={s.clave}><a href={`#${s.clave}`} aria-current={s.clave === puesta || undefined}><Sol vista={x.vista} /><b>{s.nombre}</b><span>{x.anillo ? "Anillo" : `${cien(x.vista.tapado)} %`}</span></a></li>; })}</ul>
    );
});
