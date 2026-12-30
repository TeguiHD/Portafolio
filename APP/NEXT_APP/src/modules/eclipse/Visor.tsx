"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { Compartir } from "@/components/Compartir";
import { sinMovimiento } from "@/lib/movimiento";
import { SinUbicacion, useUbicacion } from "@/modules/emergencia/Ubicame";
import { Astro } from "./Astro";
import { ECLIPSES, alFilo, enLugar, FEBRERO, km, vistaEn, type Eclipse } from "./cuenta";
import { Elegir } from "./Elegir";
import { Proximos } from "./Proximos";
import { abrir, calendario, centro, deCadaDiez, delEnlace, dura, enlace, fechaLarga, hora, masCercano, porCien, punos, rumbo, tramo, type Fila, type Sitio, type Visto } from "./texto";

const MapaSombra = dynamic(() => import("./MapaSombra"), { ssr: false });
let pedida: Promise<Sitio[]> | null = null;
const traerLista = () => (pedida ??= import("./datos/lugares.json").then((m) => abrir(m.default as unknown as Fila[]), (e) => { pedida = null; throw e; }));
const PASO = 60_000, minuto = (ms: number) => Math.round(ms / PASO) * PASO, HORA = 3_600_000;
const POR = new Map(ECLIPSES.map((e) => [e.clave, e]));
const claveDeLaRuta = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; } };
const grados = (x: number, si: string, no: string) => `${Math.abs(x).toFixed(1).replace(".", ",")}°\u00a0${x < 0 ? no : si}`;
/** Por dónde se mueve la hora: lo que se ve desde ahí o, si no se ve, el paso de la sombra por la Tierra. */
const alcance = (e: Eclipse, v: Visto | null): [number, number] => (v ? tramo(v) : [e.maximo - 2.6 * HORA, e.maximo + 2.6 * HORA]);

/** Elige un lugar y un eclipse, y mira a cualquier hora cómo se ve el cielo y dónde va la sombra. Todo se calcula en el navegador: la ubicación no sale del equipo. */
export function Visor({ inicial, ahora: armada, children }: { inicial: Sitio; /** Cuándo se armó la página. */ ahora: number; children: ReactNode }) {
    const [sitio, setSitio] = useState(inicial), [e, setE] = useState<Eclipse>(FEBRERO), [lista, setLista] = useState<readonly Sitio[] | null>(null), [aviso, setAviso] = useState(""), [ahora, setAhora] = useState(armada);
    const v = useMemo<Visto | null>(() => enLugar(e, sitio), [e, sitio]), [parte, llega] = alcance(e, v), pico = v?.mejor ?? e.maximo;
    const [t, setT] = useState(pico), [corre, setCorre] = useState(false), [conMapa, setConMapa] = useState(false), raiz = useRef<HTMLDivElement>(null), dicho = useRef<HTMLDivElement>(null), tierra = useRef<HTMLDivElement>(null), cuadro = useRef(0);
    const cielo = e.de === "sol" ? vistaEn(e, sitio, t) : vistaEn(e, sitio, t), tapado = Math.min(99, Math.round(cielo.tapado * 100)) + (cielo.tapado >= 1 ? 1 : 0), astro = e.de === "sol" ? "Sol" : "Luna", el = e.de === "sol" ? "El Sol" : "La Luna";
    const cerca = useMemo(() => (lista && !(v && centro(v)) ? masCercano(e, sitio, lista) : null), [e, v, lista, sitio]);

    const para = useCallback(() => { cancelAnimationFrame(cuadro.current); setCorre(false); }, []);
    /** Mueve la hora de `a` a `b` en `ms` milisegundos. */
    const pasa = useCallback((a: number, b: number, ms: number, suave: boolean) => {
        cancelAnimationFrame(cuadro.current); let desde = 0;
        const sigue = (x: number) => { desde ||= x; const k = Math.min(1, (x - desde) / ms); setT(a + (b - a) * (suave ? 1 - (1 - k) ** 3 : k)); if (k < 1) cuadro.current = requestAnimationFrame(sigue); else { setT(b); setCorre(false); } };
        cuadro.current = requestAnimationFrame(sigue);
    }, []);
    useEffect(() => () => cancelAnimationFrame(cuadro.current), []);
    // El mapa pesa: se trae cuando se va a ver.
    useEffect(() => { const o = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) { setConMapa(true); o.disconnect(); } }, { rootMargin: "200px" }); o.observe(tierra.current!); return () => o.disconnect(); }, []);

    const traer = useCallback(() => { traerLista().then(setLista, () => setAviso("No se pudo cargar la lista. Revisa tu conexión.")); }, []);
    /** Muestra ese eclipse desde ese lugar. La sombra entra desde el principio y se detiene en lo mejor. */
    const mirar = useCallback((s: Sitio, x: Eclipse) => {
        const y = enLugar(x, s), fin = y?.mejor ?? x.maximo, [a] = alcance(x, y); setAviso(""); setSitio(s); setE(x); setCorre(false);
        if (sinMovimiento()) { cancelAnimationFrame(cuadro.current); setT(fin); } else { setT(a); pasa(a, fin, 1500, true); }
    }, [pasa]);
    const anota = (s: Sitio, x: Eclipse) => history.replaceState(history.state, "", s.grupo === null && x === FEBRERO ? location.pathname : `#${enlace(x.clave, s.grupo === null ? "" : s.clave)}`);
    const elegir = (s: Sitio, x = e) => { mirar(s, x); anota(s, x); };
    const alVisor = () => { raiz.current?.scrollIntoView({ behavior: sinMovimiento() ? "instant" : "smooth", block: "start" }); dicho.current?.focus({ preventScroll: true }); };

    // El eclipse y el lugar van después del #: sirve para compartir y para los enlaces de más abajo.
    const deLaRuta = useEffectEvent((llevar: boolean) => {
        const { eclipse, lugar } = delEnlace(claveDeLaRuta()), x = POR.get(eclipse ?? "") ?? null; if (!x) return;
        const va = (s: Sitio | undefined) => { if (!s) return; if (s.clave !== sitio.clave || x !== e) mirar(s, x); if (llevar) alVisor(); };
        if (!lugar || lugar === sitio.clave) va(sitio); else traerLista().then((l) => { setLista(l); va(l.find((s) => s.clave === lugar)); }, () => {});
    });
    // La página se arma antes: qué viene ahora lo dice el reloj de quien la abre.
    const alAbrir = useEffectEvent(() => { const hoy = Date.now(); setAhora(hoy); if (!location.hash && v && tramo(v)[1] < hoy) { const x = ECLIPSES.find((y) => { const z = enLugar(y, sitio); return z && z.clase !== "penumbral" && tramo(z)[1] > hoy; }); if (x) mirar(sitio, x); } });
    useEffect(() => { alAbrir(); deLaRuta(false); const f = () => deLaRuta(true); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);

    /** Un punto que no está en la lista: se llama como el lugar más cercano, o por sus grados. */
    const punto = (p: { la: number; lo: number }, propio: boolean) => traerLista().then((l) => {
        setLista(l); const [d, s] = l.map((x) => [km(p, x), x] as const).reduce((a, b) => (b[0] < a[0] ? b : a));
        if (!propio && d < 8) return elegir(s);
        elegir({ nombre: d < 40 ? `Cerca de ${s.nombre}` : propio ? "Tu ubicación" : `${grados(p.la, "N", "S")}, ${grados(p.lo, "E", "O")}`, grupo: null, la: p.la, lo: p.lo, conSol: d < 25 ? s.conSol : null, clave: d < 40 ? s.clave : "", zona: d < 200 ? s.zona : undefined });
    }, () => setAviso("No se pudo cargar la lista. Revisa tu conexión."));
    const propia = useUbicacion((p) => { void punto(p, true); });
    const bajar = () => { if (!v) return; const u = URL.createObjectURL(new Blob([calendario(sitio, v, e, new Date())], { type: "text/calendar" })), a = document.createElement("a"); a.href = u; a.download = `eclipse-${e.clave}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30_000); };

    const h = (ms: number, s = false) => hora(ms, sitio.zona, s), en = sitio.grupo !== null ? `en ${sitio.nombre}` : sitio.nombre.startsWith("Cerca") ? sitio.nombre.replace(/^C/, "c") : sitio.nombre === "Tu ubicación" ? "donde estás" : `en ${sitio.nombre}`;
    const mejor = v && centro(v), sale = v?.sale != null && v.sale > (v.de === "sol" ? v.empieza : tramo({ ...v, sale: null })[0]) && v.sale < v.termina, pone = v?.pone != null && v.pone < v.termina && v.pone === llega;
    const momentos = v ? [{ n: sale ? `Sale ${astro === "Sol" ? "el Sol" : "la Luna"}` : "Empieza", ms: parte }, { n: mejor ? (v.clase === "anular" ? "Anillo" : v.de === "sol" ? "Entero" : "Entera") : "Máximo", ms: mejor ? (mejor.desde + mejor.hasta) / 2 : v.mejor }, { n: pone ? "Se pone" : "Termina", ms: llega }] : [];
    const corto = `${el} ${h(t)}, ${tapado} % tapad${astro === "Sol" ? "o" : "a"}`, dia = v ? fechaLarga(v.mejor, sitio.zona) : fechaLarga(e.maximo, sitio.zona);
    const titulo = !v ? <>No se ve <span>{en}</span></> : v.clase === "anular" ? <>Anillo de {dura(mejor!.hasta - mejor!.desde)} <span>{en}</span></> : v.clase === "total" ? <>{v.de === "sol" ? "El Sol se tapa entero" : "La Luna queda entera en la sombra"} <span>{en}</span></> : <>Se tapa el {porCien(v)}&nbsp;% {v.de === "sol" ? "del Sol" : "de la Luna"} <span>{en}</span></>;
    return (
        <div ref={raiz} className="ec-visor">
            <div className="ec-arriba">
                <div className="ec-cabeza">{children}</div>
                <div className="ec-donde">
                    <Elegir lista={lista} traer={traer} puesto={sitio.nombre} alElegir={elegir} />
                    <button type="button" className="boton linea chico" onClick={propia.pide}>{propia.u?.e === "pidiendo" ? "Buscando…" : "Usar mi ubicación"}</button>
                    <SinUbicacion {...propia} otra="También puedes escribir tu comuna." />
                    <p className="ec-aviso" role="status">{aviso}</p>
                </div>
                <div className="ec-escena">
                    <div ref={tierra} className="mp mp-marco ec-tierra">{conMapa ? <MapaSombra e={e} l={sitio} t={t} dice={`${e.de === "sol" ? "La sombra de la Luna sobre la Tierra" : "Desde dónde se ve la Luna"}, el ${dia}.`} alTocar={(la, lo) => { void punto({ la, lo }, false); }} /> : null}</div>
                    <div className="ec-cielo">
                        <Astro v={cielo} />
                        <div>
                            <p className="ec-lee" aria-hidden="true"><b>{h(t)}</b><span>{v ? `${tapado}\u00a0% tapad${astro === "Sol" ? "o" : "a"}` : "No se ve desde ahí"}</span></p>
                            <div className="ec-pasa">
                                <button type="button" aria-label={corre ? "Detener" : "Ver pasar la sombra"} onClick={() => { if (corre) return para(); const a = t >= llega - PASO ? parte : t; setCorre(true); pasa(a, llega, (9000 * (llega - a)) / (llega - parte), false); }}>
                                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={corre ? "M8 5v14M16 5v14" : "M8 5l11 7-11 7z"} /></svg>
                                </button>
                                <input type="range" min={minuto(parte)} max={minuto(llega)} step={PASO} value={minuto(t)} aria-label="Hora" aria-valuetext={corto.replace(`${el} `, "")} style={{ "--va": `${((t - parte) / (llega - parte)) * 100}%` } as React.CSSProperties} onChange={(x) => { para(); setT(+x.target.value); }} />
                            </div>
                            {v ? <ul className="ec-momentos">{momentos.map((m) => <li key={m.n}><button type="button" aria-label={`${m.n}, ${h(m.ms)}`} onClick={() => { para(); setT(m.ms); }}><span>{m.n}</span><b>{h(m.ms)}</b></button></li>)}</ul> : null}
                        </div>
                    </div>
                </div>
                <div ref={dicho} className="ec-dice" tabIndex={-1} role="status">
                    <p className="ec-dia">{dia.replace(/^./, (c) => c.toUpperCase())}</p>
                    <h2>{titulo}</h2>
                    {v && mejor ? <p>Desde las {h(mejor.desde, true)} hasta las {h(mejor.hasta, true)}{v.clase === "anular" ? <>. La Luna tapa el {porCien(v)}&nbsp;% del Sol.</> : <>: {dura(mejor.hasta - mejor.desde)}.</>}</p> : null}
                    {e.de === "sol" && alFilo(e, sitio) ? <p>{mejor ? "Queda en el borde de la franja: puede que no alcance a cerrarse." : "Queda justo fuera de la franja: no se puede asegurar de qué lado cae."}</p> : null}
                    {v ? <p>A las {h(v.mejor)} mira hacia el {rumbo(v.vista.azimut)}, a {Math.max(0, Math.round(v.vista.altura))}° de altura: {punos(v.vista.altura)} con el brazo estirado, contados desde el horizonte.</p> : null}
                    {sale ? <p>{el} sale a las {h(v!.sale!)}, con el eclipse ya empezado.</p> : null}{pone ? <p>{el} se pone a las {h(v!.pone!)}, antes de que termine.</p> : null}
                    {e === FEBRERO && v && sitio.conSol !== null ? <p>A comienzos de febrero, a esa hora, el Sol se ha visto {deCadaDiez(sitio.conSol)} días.</p> : null}
                    {cerca ? <p>{e.de === "sol" && e.tipo === "anular" ? "El anillo más cercano" : "Entero"} se ve en <a href={`#${enlace(e.clave, cerca.s.clave)}`}>{cerca.s.nombre}</a>, a {Math.max(10, Math.round(cerca.d / 10) * 10)}&nbsp;km en línea recta.</p> : null}
                    {v?.de === "sol" ? <p className="ec-ojo"><b>No lo mires directo en ningún momento{v.clase === "anular" ? ", tampoco durante el anillo" : ""}.</b> <a href="#ojos">Cómo mirarlo</a></p> : null}
                </div>
                <div className="ec-guarda">
                    {!v ? <p>Toca el mapa para verlo desde otro lugar.</p> : ahora > llega ? <p>Este eclipse ya pasó.</p> : <button type="button" className="boton lleno" onClick={bajar}>Agregar al calendario</button>}
                    <Compartir ruta={`/eclipse#${enlace(e.clave, sitio.grupo === null ? "" : sitio.clave)}`} titulo={`Eclipse ${e.de === "sol" ? "de Sol" : "de Luna"} del ${dia.replace(/^\S+ /, "")}${sitio.grupo === null ? "" : ` en ${sitio.nombre}`}`} />
                </div>
            </div>
            <Proximos sitio={sitio} en={en} ahora={ahora} puesto={e.clave} alElegir={(x) => { elegir(sitio, x); if (raiz.current!.getBoundingClientRect().top < -60) alVisor(); }} />
        </div>
    );
}
