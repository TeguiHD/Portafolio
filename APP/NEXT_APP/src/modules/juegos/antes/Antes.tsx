"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import { fechaChile } from "../comun/fecha";
import { BarraJuego, BotonAgrandar, useInmersion } from "../comun/inmersion";
import { Glifo } from "../comun/glifos";
import { almacenSeguro, guardarEstado, leerEstado, type Almacen } from "../comun/marcador";
import { Segmentos, type Opcion } from "../comun/Partida";
import { anotarReto, pideReto } from "../comun/retos";
import { leerCodigo, nuevoCodigo } from "../comun/sala";
import type { PropsEscena } from "../registro";
import crudas from "./cartas.json";
import { aciertos, ano, anotar, armar, compartirDia, deCodigo, delDia, dicho, enlaceReto, esCuentas, leerMarca, POR_UBICAR, textoReto, VACIAS, valen, veredicto, type Carta, type Cuentas } from "./motor";
import "./antes.css";

/**
 * Antes o después. La línea crece hacia abajo y la carta que toca queda a mano, pegada al borde de abajo. Tocar un lugar la pone;
 * si no iba ahí, se desliza hasta donde iba. Se guardan la del día y la suelta por separado.
 */
const TODAS = crudas as Carta[];
type Modo = "dia" | "otra";
const MODOS: Opcion<Modo>[] = [{ valor: "dia", nombre: "La de hoy" }, { valor: "otra", nombre: "Otra" }];
interface Suelta { codigo: string; lugares: number[]; /** Lo que logró quien mandó el reto. */ contra: number | null }
interface Guardado { v: 1; fecha: string; dia: number[]; cuentas: Cuentas; modo: Modo; suelta: Suelta | null }
const esSuelta = (x: unknown): x is Suelta => { const s = x as Suelta | null; return !!s && typeof s.codigo === "string" && leerCodigo(s.codigo) === s.codigo && valen(s.lugares) && (s.contra === null || leerMarca(String(s.contra)) !== null); };
const esGuardado = (x: unknown): x is Guardado => { const g = x as Guardado | null; return !!g && g.v === 1 && typeof g.fecha === "string" && valen(g.dia) && esCuentas(g.cuentas) && MODOS.some((m) => m.valor === g.modo) && (g.suelta === null || esSuelta(g.suelta)); };
const SLUG = "antes-o-despues";

export function Antes({ enVentana }: PropsEscena) {
    const [juego, setJuego] = useState<Guardado | null>(null), [copiado, setCopiado] = useState<"" | "si" | "no">(""), [recien, setRecien] = useState(false);
    const almacen = useRef<Almacen | null>(null), raiz = useRef<HTMLDivElement>(null), linea = useRef<HTMLOListElement>(null), mano = useRef<HTMLDivElement>(null), { llena, entrar, salir } = useInmersion(raiz, enVentana);
    /** Dónde estaba cada carta antes de poner la nueva, y desde dónde sale esta. */
    const antes = useRef<{ arriba: Map<string, number>; desde: number } | null>(null);

    const poner = useCallback((g: Guardado) => { setJuego(g); guardarEstado<Guardado>(almacen.current, SLUG, g); }, []);
    useEffect(() => {
        almacen.current = almacenSeguro();
        const hoy = fechaChile(), g = leerEstado(almacen.current, SLUG, esGuardado), q = new URLSearchParams(location.search);
        const base: Guardado = { v: 1, fecha: hoy, dia: g?.fecha === hoy ? g.dia : [], cuentas: g?.cuentas ?? VACIAS, modo: g?.modo ?? "dia", suelta: g?.suelta ?? null };
        const codigo = enVentana ? null : leerCodigo(q.get("mazo") ?? ""), contra = leerMarca(q.get("marca"));
        // Un reto que ya se estaba jugando se retoma; una suelta terminada no vuelve a aparecer al entrar.
        if (codigo) setJuego({ ...base, modo: "otra", suelta: base.suelta?.codigo === codigo ? { ...base.suelta, contra } : { codigo, lugares: [], contra } });
        else setJuego({ ...base, modo: base.modo === "otra" && base.suelta && base.suelta.lugares.length < POR_UBICAR && !pideReto() ? "otra" : "dia" });
    }, [enVentana]);

    const modo = juego?.modo ?? "dia", suelta = juego?.suelta ?? null, lugares = !juego ? null : modo === "dia" ? juego.dia : suelta!.lugares;
    const mazo = useMemo(() => (!juego ? null : modo === "dia" ? delDia(TODAS, juego.fecha) : deCodigo(TODAS, suelta!.codigo)), [modo, juego?.fecha, suelta?.codigo, !juego]); // eslint-disable-line react-hooks/exhaustive-deps
    const mesa = useMemo(() => (mazo && lugares ? armar(mazo, lugares) : null), [mazo, lugares]);
    const fin = !!mesa && !mesa.toca, bien = mesa ? aciertos(mesa.salio) : 0, van = lugares?.length ?? 0;

    const elegir = (lugar: number, boton: HTMLElement) => {
        if (!juego || !mesa?.toca) return;
        antes.current = { arriba: new Map([...linea.current!.querySelectorAll<HTMLElement>("[data-carta]")].map((e) => [e.dataset.carta!, e.getBoundingClientRect().top])), desde: boton.getBoundingClientRect().top };
        const nuevos = [...lugares!, lugar], termina = nuevos.length === POR_UBICAR; setRecien(true); setCopiado("");
        if (modo === "otra") { poner({ ...juego, suelta: { ...suelta!, lugares: nuevos } }); return; }
        const n = termina ? aciertos(armar(mazo!, nuevos).salio) : 0;
        poner({ ...juego, dia: nuevos, cuentas: termina ? anotar(juego.cuentas, juego.fecha, n) : juego.cuentas });
        if (termina) anotarReto(almacen.current, SLUG, juego.fecha, `${n} de ${POR_UBICAR}`);
    };
    const limpiar = () => { if (location.search.includes("mazo=")) history.replaceState(history.state, "", location.pathname); };
    const otra = () => { if (!juego) return; limpiar(); setRecien(false); setCopiado(""); poner({ ...juego, modo: "otra", suelta: { codigo: nuevoCodigo(), lugares: [], contra: null } }); };
    const cambiar = (m: Modo) => { if (!juego) return; if (m === "otra") { otra(); return; } limpiar(); setRecien(false); setCopiado(""); const hoy = fechaChile(); poner({ ...juego, modo: "dia", fecha: hoy, dia: hoy === juego.fecha ? juego.dia : [] }); };

    // La carta nueva parte del lugar que se tocó, muestra su año y, si no iba ahí, se desliza al suyo. Las demás le hacen espacio.
    useLayoutEffect(() => {
        const a = antes.current, l = linea.current; antes.current = null; if (!a || !l || !mesa?.ultima) return;
        const nueva = l.querySelector<HTMLElement>(`[data-carta="${mesa.ultima.c.i}"]`), quieto = sinMovimiento(), falla = mesa.ultima.elegido !== mesa.ultima.lugar;
        if (!quieto) {
            for (const e of l.querySelectorAll<HTMLElement>("[data-carta]")) {
                const y = a.arriba.get(e.dataset.carta!), dy = (y ?? 0) - e.getBoundingClientRect().top;
                if (y !== undefined && Math.abs(dy) > 1) e.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)" });
            }
            const dy = nueva ? a.desde - nueva.getBoundingClientRect().top : 0;
            nueva?.animate(falla ? [{ transform: `translateY(${dy}px) scale(1.02)` }, { transform: `translateY(${dy}px)`, offset: .42, easing: "cubic-bezier(.5,0,.2,1)" }, { transform: "none" }] : [{ transform: `translateY(${dy}px) scale(1.04)` }, { transform: "none" }], { duration: falla ? 1050 : 280, easing: "ease-out" });
        }
        if (fin) mano.current?.focus({ preventScroll: true });
        (fin ? mano.current : nueva)?.scrollIntoView({ block: "nearest", behavior: quieto ? "instant" : "smooth" });
    }, [mesa, fin]);

    const flechas = (e: KeyboardEvent<HTMLOListElement>) => {
        const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0, b = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(".an-lugar")], i = b.indexOf(e.target as HTMLButtonElement);
        if (!d || i < 0 || !b[i + d]) return;
        e.preventDefault(); b[i + d]!.focus();
    };
    const mandar = async (texto: string, url?: string) => {
        try { if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share(url ? { text: texto, url } : { text: texto }); else { await navigator.clipboard.writeText(url ? `${texto}\n${url}` : texto); setCopiado("si"); } } catch (e) { if ((e as Error).name !== "AbortError") setCopiado("no"); }
    };
    // «Copiado» se va solo: si se queda, la próxima vez no se nota que volvió a copiar.
    useEffect(() => { if (copiado !== "si") return; const t = setTimeout(() => setCopiado(""), 2500); return () => clearTimeout(t); }, [copiado]);
    const retar = () => void mandar(textoReto({ codigo: suelta!.codigo, marca: bien }), enlaceReto({ codigo: suelta!.codigo, marca: bien }));

    const contra = modo === "otra" ? suelta?.contra ?? null : null;
    const estado = !mesa ? "Antes o después" : contra !== null ? `Te retaron: hay que superar ${contra} de ${POR_UBICAR}` : `Carta ${van + 1} de ${POR_UBICAR}`;
    const lugar = (i: number) => {
        if (!mesa || fin) return null;
        const a = mesa.linea[i - 1], b = mesa.linea[i];
        return <li key={`l${i}`} className="an-hueco"><button type="button" className="an-lugar" onClick={(e) => elegir(i, e.currentTarget)} aria-label={!a ? `Antes de ${ano(b!.a)}` : !b ? `Después de ${ano(a.a)}` : `Entre ${ano(a.a)} y ${ano(b.a)}`}><i aria-hidden="true" /></button></li>;
    };
    return (
        <div ref={raiz} className="pt an" data-ventana={enVentana || undefined}>
            <BarraJuego nombre="Antes o después" llena={llena} alSalir={salir} />
            <div className="pt-cuerpo">
                <div className="pt-tablero">
                    <div className="an-mesa" data-fin={fin || undefined}>
                        <div ref={mano} className="an-mano" tabIndex={-1} role="group" aria-label={fin ? "Resultado" : "La carta que toca"}>
                            {fin && mesa ? <>
                                <p className="an-total"><b>{contra !== null ? veredicto(bien, contra) : `${bien} de ${POR_UBICAR}`}</b></p>
                                <ol className="an-cuadros" aria-label="Cómo te fue con cada una">{mesa.salio.map((b, i) => <li key={i} data-bien={b || undefined}><span className="an-oculto">{b ? "bien" : "mal"}</span></li>)}</ol>
                                <div className="pt-botones">
                                    {modo === "dia" ? <button type="button" className="boton lleno" onClick={() => void mandar(compartirDia(juego!.fecha, mesa.salio))}><Glifo de="compartir" lado={20} />{copiado === "si" ? "Copiado" : "Compartir"}</button>
                                        : <button type="button" className="boton lleno" onClick={retar}><Glifo de="compartir" lado={20} />{copiado === "si" ? "Reto copiado" : contra !== null ? "Devolver el reto" : "Retar a alguien"}</button>}
                                    <button type="button" className="boton" onClick={otra}>{modo === "dia" ? "Seguir jugando" : "Otra partida"}</button>
                                </div>
                                <p role="status" className={copiado === "no" ? "an-copiado" : "an-oculto"}>{copiado === "no" ? "No se pudo copiar." : copiado === "si" ? "Copiado" : ""}</p>
                            </> : <>
                                <p className="an-hecho" key={mesa?.toca?.i}>{mesa?.toca?.t ?? ""}</p>
                                <p className="an-dicho" role="status" data-mal={(recien && mesa?.ultima && mesa.ultima.elegido !== mesa.ultima.lugar) || undefined}>{recien && mesa ? dicho(mesa) : "Toca el lugar de la línea donde va."}</p>
                            </>}
                        </div>
                        <ol ref={linea} className="an-linea" aria-label="Línea de tiempo, de lo más antiguo a lo más nuevo" onKeyDown={flechas}>
                            {lugar(0)}
                            {mesa?.linea.flatMap((c, i) => {
                                const n = mazo!.indexOf(c) - 1, salio = n < 0 ? null : mesa.salio[n]!, cuerpo = <><b>{ano(c.a)}</b><i aria-hidden="true" /><span>{c.t}{salio === false ? <span className="an-oculto">, mal puesta</span> : null}</span></>;
                                return [
                                    <li key={c.i} data-carta={c.i} data-salio={salio === null ? undefined : salio ? "bien" : "mal"} data-ultima={(!fin && mesa.ultima?.c === c) || undefined}>
                                        {fin ? <a href={`https://es.wikipedia.org/wiki/${encodeURIComponent(c.w.replaceAll(" ", "_"))}`} target="_blank" rel="noopener">{cuerpo}<span className="an-oculto">Leer en Wikipedia, se abre en otra pestaña</span></a> : <div>{cuerpo}</div>}
                                    </li>, lugar(i + 1)];
                            })}
                        </ol>
                    </div>
                </div>
                <div className="pt-panel">
                    {fin ? null : <p className="pt-estado">{estado}</p>}
                    <Segmentos nombre="Qué partida" opciones={MODOS} valor={modo} alCambiar={cambiar} />
                    <p className="pt-nota">{fin ? "Toca un hecho para leer más en Wikipedia." : modo === "dia" ? "La misma para todo el mundo. Cambia a medianoche." : "Al terminar puedes mandarle las mismas ocho a alguien."}</p>
                    {modo === "dia" ? <dl className="pt-marcador"><div><dt>Racha</dt><dd>{juego?.cuentas.racha ?? 0}</dd></div><div><dt>Mejor racha</dt><dd>{juego?.cuentas.mejor ?? 0}</dd></div><div><dt>Perfectas</dt><dd>{juego?.cuentas.perfectas ?? 0}</dd></div></dl> : null}
                    {llena || enVentana ? null : <div className="pt-botones"><BotonAgrandar llena={llena} alEntrar={entrar} /></div>}
                </div>
            </div>
        </div>
    );
}
