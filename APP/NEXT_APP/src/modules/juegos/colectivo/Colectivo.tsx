"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Opcion } from "../comun/Partida";
import { Solitario } from "../comun/Solitario";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen } from "../comun/marcador";
import { anotarReto, pideReto } from "../comun/retos";
import { fechaChile } from "../sudoku/motor";
import type { PropsEscena } from "../registro";
import { LECCIONES } from "./lecciones";
import { comoVan, delDia, deshacer, jugar, leToca, nuevoNivel, opciones, puedeIr, resolverDesde, semillaDelDia, turnosHechos, type Auto, type ModoColectivo, type NivelGuardable, type Planes } from "./motor";
import "./colectivo.css";

/**
 * ¿Me deja en la esquina?: en cada turno se mueven los dos colectivos, primero el 1 y después el 2. Nada corre contra el
 * reloj. El mapa es un SVG y cada lugar al que se puede ir es un botón. Quien llega por primera vez parte por las lecciones.
 */
type Modo = ModoColectivo | "dia" | "aprender";
const MODOS: Opcion<Modo>[] = [{ valor: "aprender", nombre: "Aprender" }, { valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }, { valor: "dia", nombre: "Del día" }];
/** En «Aprender», la semilla es el número de la lección. */
interface Guardado { v: 2; modo: Modo; fecha: string | null; semilla: number; planes: Planes; pistas: number }
const esEntero = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0;
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const g = x as Record<string, unknown>;
    const fecha = g.modo === "dia" ? typeof g.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(g.fecha) && g.semilla === semillaDelDia(g.fecha) : g.fecha === null;
    return g.v === 2 && MODOS.some((m) => m.valor === g.modo) && fecha && esEntero(g.semilla) && g.semilla < (g.modo === "aprender" ? LECCIONES.length : 2 ** 32) && esEntero(g.pistas)
        && Array.isArray(g.planes) && g.planes.length === 2 && g.planes.every((p: unknown) => Array.isArray(p) && p.length < 12 && p.every(esEntero));
}
const armar = (modo: Modo, semilla: number, fecha: string | null): NivelGuardable => (modo === "dia" ? delDia(fecha!) : modo === "aprender" ? { ...LECCIONES[semilla].nivel, semilla } : nuevoNivel(modo, semilla));
/** Lo guardado, jugada por jugada y hasta donde cumpla las reglas. */
function planesValidos(n: NivelGuardable, g?: Planes): Planes {
    let p: Planes = [[n.inicios[0]], [n.inicios[1]]];
    for (;;) {
        const v = leToca(p), a = g?.[v][p[v].length];
        if (a === undefined || turnosHechos(p) >= n.turnos || comoVan(n, p).gana || !puedeIr(n, v, p[v].at(-1)!, a, p[v].length)) return p;
        p = jugar(n, p, a);
    }
}

const PERSONAS = [["Patricia", "Luis"], ["Rosa", "Hernán"], ["Camila", "Jorge"], ["Eliana", "Tomás"], ["Marta", "Iván"], ["Julia", "Óscar"]];
const MASCULINOS = new Set(["Taller", "Consultorio", "Kiosco", "Liceo", "Correo", "Mirador", "Terminal"]);
const en = (l: string) => `${MASCULINOS.has(l) ? "el" : "la"} ${l.toLowerCase()}`;
const hacia = (l: string) => `a ${en(l)}`.replace(/^a el /, "al ");
/** Del mapa a las unidades del dibujo. */
const PX = 112, PY = 96, MX = 58, MY = 52;
/** Lo que se espera para mostrar el final: que se vea llegar al último. */
const pausa = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700);

const lista = (xs: string[]) => xs.join(" o ");
const cuantos = (n: number) => `${n} ${n === 1 ? "turno" : "turnos"}`;

export function Colectivo({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("aprender");
    const [fecha, setFecha] = useState<string | null>(null);
    const [nivel, setNivel] = useState<NivelGuardable | null>(null);
    const [planes, setPlanes] = useState<Planes>([[], []]);
    const [pistas, setPistas] = useState(0);
    const [pedida, setPedida] = useState<{ lugar: number | null; dice: string } | null>(null);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string; sigue?: string } | null>(null);
    const [cuentas, setCuentas] = useState({ resueltos: 0, solos: 0 });
    const almacen = useRef<Almacen | null>(null);
    const refTablero = useRef<HTMLDivElement>(null);

    const poner = useCallback((m: Modo, semilla: number, f: string | null, g?: Guardado) => {
        const n = armar(m, semilla, f);
        setModo(m); setFecha(f); setNivel(n); setPistas(g?.pistas ?? 0); setPedida(null); setFin(null);
        setPlanes(planesValidos(n, g?.planes));
    }, []);
    const empezar = useCallback((m: Modo, leccion = 0) => {
        const f = m === "dia" ? fechaChile() : null;
        poner(m, m === "aprender" ? leccion : f ? semillaDelDia(f) : crypto.getRandomValues(new Uint32Array(1))[0], f);
        setAnuncio(m === "aprender" ? `Lección ${leccion + 1}: ${LECCIONES[leccion].nombre}.` : "Partida nueva. Mueve el colectivo 1.");
    }, [poner]);
    useEffect(() => {
        const a = almacenSeguro();
        almacen.current = a;
        const g = leerEstado(a, "colectivo", esGuardado);
        if (g && (g.modo === "dia" ? g.fecha === fechaChile() : !pideReto())) poner(g.modo, g.semilla, g.fecha, g);
        else empezar(pideReto() ? "dia" : g?.modo ?? "aprender");
    }, [empezar, poner]);
    useEffect(() => { if (nivel) guardarEstado<Guardado>(almacen.current, "colectivo", { v: 2, modo, fecha, semilla: nivel.semilla, planes, pistas }); }, [nivel, modo, fecha, planes, pistas]);
    useEffect(() => {
        const leer = () => setCuentas({ resueltos: leerMarcador(almacen.current, "colectivo", modo).ganadas, solos: leerMarcador(almacen.current, "colectivo", `${modo}:solo`).ganadas });
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key?.startsWith("juegos:colectivo:")) leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [modo]);

    const auto = leToca(planes), t = Math.max(0, turnosHechos(planes)), aqui = planes[auto].at(-1);
    const ahora = useMemo(() => {
        if (!nivel || !planes[0].length) return null;
        // El 1 ya se ve donde lo dejaron, aunque el turno termine recién cuando se mueve el 2.
        return { ...comoVan(nivel, planes), posiciones: [planes[0].at(-1)!, planes[1].at(-1)!] as const };
    }, [nivel, planes]);
    const gano = !!ahora?.gana, agotado = !!nivel && t >= nivel.turnos && !gano, partio = planes[0].length > 1;
    const libres = nivel && !gano && !agotado ? opciones(nivel, auto, aqui!, t + 1) : [];
    const gente = PERSONAS[(nivel?.semilla ?? 0) % PERSONAS.length], leccion = modo === "aprender" && nivel ? LECCIONES[nivel.semilla] : null;
    const cambiados = !!ahora && (ahora.llegadas.some((x) => x !== null) || ahora.lleva[0] === 1);
    /** En las lecciones, el paso que sigue: mientras se vaya por el plan, está escrito y su lugar se marca. */
    const enPlan = !!leccion && !gano && planes.every((p, v) => p.every((x, i) => leccion.plan[v as Auto][i] === x));
    const paso = enPlan ? { lugar: leccion!.plan[auto][planes[auto].length], dice: leccion!.dice(gente[0], gente[1])[planes[0].length + planes[1].length - 2] } : null;
    const sugerido = pedida?.lugar ?? paso?.lugar ?? null;

    const mover = (destino: number) => {
        if (!nivel || !libres.includes(destino)) return;
        const p = jugar(nivel, planes, destino), lugar = nivel.lugares[destino].nombre, movio = `El ${auto + 1} ${destino === aqui ? `espera en ${en(lugar)}` : `va ${hacia(lugar)}`}.`;
        setPlanes(p); setPedida(null);
        const s = comoVan(nivel, p), turno = turnosHechos(p);
        if (s.gana) {
            if (leccion) {
                const i = nivel.semilla, ultima = i === LECCIONES.length - 1;
                setAnuncio(`Llegaron los dos. ${leccion.aprendiste}`);
                window.setTimeout(() => setFin({ titulo: ultima ? "Ya sabes jugar" : `Lección ${i + 1} lista`, detalle: leccion.aprendiste, sigue: ultima ? "Jugar en fácil" : "Siguiente lección" }), pausa());
                return;
            }
            const solo = pistas === 0, r = sumarResultado(almacen.current, "colectivo", modo, "ganada").ganadas;
            if (modo === "dia" && fecha) anotarReto(almacen.current, "colectivo", fecha, `En ${turno} turnos`);
            const k = solo ? sumarResultado(almacen.current, "colectivo", `${modo}:solo`, "ganada").ganadas : cuentas.solos;
            setCuentas({ resueltos: r, solos: k });
            const detalle = `${gente[0]} y ${gente[1]} llegaron en ${turno} turnos${solo ? ", sin pedir pistas" : ""}.`;
            setAnuncio(`Llegaron los dos. ${detalle}`);
            window.setTimeout(() => setFin({ titulo: "Llegaron los dos", detalle }), pausa());
            return;
        }
        // Con el 2 termina el turno: ahí se ve si se encontraron.
        const cambio = auto === 1 && s.lleva[0] === 1 && !cambiados;
        setAnuncio(`${movio}${cambio ? ` Se encontraron en ${en(lugar)} y se cambiaron los pasajeros.` : ""}${turno >= nivel.turnos ? " Se acabaron los turnos." : ` Ahora mueve el ${leToca(p) + 1}.`}`);
    };
    const volver = () => {
        if (!nivel || gano || !partio) return;
        const p = deshacer(nivel, planes);
        setPlanes(p); setPedida(null); setAnuncio(`Deshecho. Mueve el ${leToca(p) + 1}, turno ${turnosHechos(p) + 1}.`);
    };
    const pista = () => {
        if (!nivel || gano) return;
        if (!leccion) setPistas((x) => x + 1);
        const sigue = resolverDesde(nivel, planes[0], planes[1])?.[auto][planes[auto].length];
        const dice = sigue === undefined ? "Por aquí no alcanzan a llegar. Deshaz la última jugada y prueba otra." : sigue === aqui ? `Que el ${auto + 1} espere un turno donde está.` : `Lleva el ${auto + 1} ${hacia(nivel.lugares[sigue].nombre)}.`;
        setPedida({ lugar: sigue ?? null, dice }); setAnuncio(dice);
    };
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (!nivel || aqui === undefined) return;
        const k = e.key.toLowerCase();
        if (k === "z" && !e.altKey) { e.preventDefault(); volver(); return; }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
        if (d) {
            e.preventDefault();
            const l = nivel.lugares[aqui], i = nivel.lugares.findIndex((x) => x.x === l.x + d[0] && x.y === l.y + d[1]);
            if (i >= 0) mover(i);
        } else if (k === " " && e.target === e.currentTarget) { e.preventDefault(); mover(aqui); }
        else if (k === "p") { e.preventDefault(); pista(); }
    };

    const punto = (i: number): [number, number] => [MX + nivel!.lugares[i].x * PX, MY + nivel!.lugares[i].y * PY];
    const ancho = nivel ? 2 * MX + Math.max(...nivel.lugares.map((l) => l.x)) * PX : 400, alto = nivel ? 2 * MY + 22 + Math.max(...nivel.lugares.map((l) => l.y)) * PY : 300;
    /** Las dos líneas van lado a lado cuando comparten calle. */
    const via = (v: Auto, a: number, b: number) => {
        const [x1, y1] = punto(a), [x2, y2] = punto(b), ambas = nivel!.recorridos[1 - v].some(([c, d]) => (c === a && d === b) || (c === b && d === a)), k = ambas ? (v ? 4.5 : -4.5) : 0;
        const dx = y1 === y2 ? 0 : k, dy = y1 === y2 ? k : 0;
        return { x1: x1 + dx, y1: y1 + dy, x2: x2 + dx, y2: y2 + dy };
    };
    /** Dónde se dibuja cada auto: lado a lado si están en el mismo lugar. */
    const lado = (v: Auto): [number, number] => { const [x, y] = punto(ahora!.posiciones[v]); return [x + (ahora!.posiciones[0] === ahora!.posiciones[1] ? (v ? 27 : -27) : 0), y]; };
    const estado = !nivel || !ahora ? "Armando el barrio" : gano ? "Llegaron los dos" : agotado ? "Se acabaron los turnos" : `Turno ${t + 1} de ${nivel.turnos}: mueve el ${auto + 1}`;
    const tablero = (
        <div ref={refTablero} className="co-mapa" tabIndex={0} role="group" aria-label={`Mapa del barrio. ${estado}. Flechas para avanzar, Espacio para esperar.`} onKeyDown={alTeclear}
            data-modo={modo} data-semilla={nivel?.semilla} data-auto={auto} data-turno={t} data-fin={gano || undefined} data-planes={planes.map((p) => p.join("-")).join("|")}>
            <svg viewBox={`0 0 ${ancho} ${alto}`}>
                {nivel && ahora && <>
                    {nivel.recorridos.map((r, v) => <g key={v} className={`co-via co-via${v}`} data-actual={v === auto || undefined}>{r.map(([a, b]) => <line key={`${a}-${b}`} {...via(v as Auto, a, b)} />)}</g>)}
                    {nivel.cierres.map((c) => {
                        const [x1, y1] = punto(c.a), [x2, y2] = punto(c.b);
                        return <g key={`${c.a}-${c.b}-${c.turno}`} className="co-cierre" data-ahora={c.turno === t + 1 || undefined} data-paso={c.turno <= t || undefined} transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2 + (x1 === x2 ? 9 : 0)})`}><title>{`Cerrada en el turno ${c.turno}`}</title><rect x="-17" y="-11" width="34" height="22" rx="4" /><text y="6">T{c.turno}</text></g>;
                    })}
                    {nivel.lugares.map((l, i) => {
                        const [x, y] = punto(i), usa = nivel.recorridos.some((r) => r.some((c) => c.includes(i)));
                        if (!usa) return null;
                        const puede = libres.includes(i), va = nivel.pasajeros.findIndex((p) => p.destino === i);
                        const accion = puede ? { role: "button", tabIndex: 0, "aria-label": i === aqui ? `Esperar en ${en(l.nombre)}` : `Ir ${hacia(l.nombre)}`, onClick: () => mover(i), onKeyDown: (e: KeyboardEvent<SVGGElement>) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); mover(i); } } } : {};
                        return (
                            <g key={l.nombre} className="co-lugar" data-lugar={i} data-puede={puede || undefined} data-combina={nivel.paraderos.includes(i) || undefined} data-sugerido={(i === sugerido && puede) || undefined} transform={`translate(${x} ${y})`} {...accion}>
                                <rect className="co-toque" x={-PX / 2 + 4} y={-PY / 2 + 8} width={PX - 8} height={PY - 10} rx="12" />
                                {nivel.paraderos.includes(i) ? <><rect className="co-nodo" x="-13" y="-13" width="26" height="26" rx="6" /><path className="co-flechas" d="M-7-3H6M2-7l4 4M7 4H-6M-2 8l-4-4" /></> : <circle className="co-nodo" r="8" />}
                                {va >= 0 && <g className={`co-destino co-p${va}`} data-llego={ahora.llegadas[va] !== null || undefined} transform="translate(0 -28)"><path d="M0 12-5 5H5Z" /><circle r="10" /><text y="5">{ahora.llegadas[va] !== null ? "✓" : gente[va][0]}</text></g>}
                                <text className="co-nombre" y="33">{l.nombre}</text>
                            </g>
                        );
                    })}
                    {/* Primero los autos y encima sus pasajeros: al cambiarse, cada uno se ve pasar de un auto al otro. */}
                    {([0, 1] as const).map((v) => <g key={v} className={`co-auto co-auto${v}`} data-actual={(v === auto && !gano && !agotado) || undefined} style={{ transform: `translate(${lado(v)[0]}px, ${lado(v)[1]}px)` }}>
                        <path d="M-24 8V-1q0-4 4-4h3l5-9h17l8 9h7q4 0 4 4V8Z" /><circle cx="-14" cy="9" r="4.5" /><circle cx="14" cy="9" r="4.5" /><text y="6">{v + 1}</text>
                    </g>)}
                    {([0, 1] as const).map((p) => {
                        const v = ahora.lleva.indexOf(p), [x, y] = v < 0 ? punto(nivel.pasajeros[p].destino) : lado(v as Auto);
                        return <g key={p} className={`co-viajero co-p${p}`} data-llego={v < 0 || undefined} style={{ transform: `translate(${x}px, ${y - (v < 0 ? 28 : 14)}px)` }}><circle r="9.5" /><text y="5">{gente[p][0]}</text></g>;
                    })}
                </>}
            </svg>
        </div>
    );
    const sitio = (p: Auto) => nivel!.lugares[nivel!.pasajeros[p].destino].nombre;
    const falta = ([0, 1] as const).filter((p) => ahora?.llegadas[p] === null).map((p) => gente[p]).join(" y ");
    const ayuda = !nivel || !ahora ? "" : pedida?.dice ?? paso?.dice ?? (gano ? "Partida resuelta." : agotado ? `${falta.includes(" y ") ? "Faltaron" : "Faltó"} ${falta}. Deshaz jugadas o parte de nuevo.`
        : leccion ? "Vas por otro camino, y puede servir. Si te pierdes, pide una pista o deshaz." : cambiados ? "Ya se cambiaron. Lleva a cada uno a su lugar."
            : `Que los dos terminen un turno en ${lista(nivel.paraderos.map((i) => en(nivel.lugares[i].nombre)))}: ahí se cambian de auto. Para esperar, toca donde está.`);
    return (
        <Solitario juego="¿Me deja en la esquina?" enVentana={enVentana} tablero={tablero} refTablero={refTablero} niveles={MODOS} nivel={modo} alNivel={(v) => empezar(v as Modo)}
            marcador={leccion ? [{ nombre: "Lección", valor: `${nivel!.semilla + 1} de ${LECCIONES.length}` }, { nombre: "Turno", valor: `${Math.min(t + 1, nivel!.turnos)} de ${nivel!.turnos}` }] : [{ nombre: "Turno", valor: nivel ? `${Math.min(t + 1, nivel.turnos)} de ${nivel.turnos}` : "–" }, { nombre: "Resueltos", valor: cuentas.resueltos }, { nombre: "Sin pistas", valor: cuentas.solos }]}
            estado={estado} anuncio={anuncio} nueva={leccion ? "Repetir la lección" : undefined} nuevaSuave={!!leccion} alNueva={() => (leccion ? empezar("aprender", nivel!.semilla) : empezar(modo === "dia" ? "facil" : modo))} fin={fin}
            alJugarOtra={() => (!leccion ? empezar(modo === "dia" ? "medio" : modo) : nivel!.semilla + 1 < LECCIONES.length ? empezar("aprender", nivel!.semilla + 1) : empezar("facil"))}
            acciones={<>
                <button type="button" className="boton" onClick={() => mover(aqui!)} disabled={!libres.length}>Esperar</button>
                <button type="button" className="boton" onClick={volver} disabled={gano || !partio}>Deshacer</button>
                <button type="button" className="boton" onClick={pista} disabled={!nivel || gano || agotado}>Pista</button>
            </>}
            dice={<p className="co-ayuda">{ayuda}</p>}
            antes={nivel && ahora && <>
                <ul className="co-encargo">{([0, 1] as const).map((p) => (
                    <li key={p}><span className="co-chapa" data-p={p} aria-hidden="true">{gente[p][0]}</span><span><b>{gente[p]}</b> {ahora.llegadas[p] !== null ? `llegó ${hacia(sitio(p))}.` : cambiados ? `ya va en el ${2 - p}, camino ${hacia(sitio(p))}.` : `va en el ${p + 1} y quiere ir ${hacia(sitio(p))}. Ahí solo llega el ${2 - p}.`}</span></li>
                ))}</ul>
                <table className="co-turnos"><caption className="pt-anuncio">Dónde ha estado cada colectivo</caption>
                    <thead><tr><th scope="col">Turno</th><th scope="col"><span className="co-chapa" data-auto="0">1</span></th><th scope="col"><span className="co-chapa" data-auto="1">2</span></th></tr></thead>
                    <tbody>{Array.from({ length: nivel.turnos }, (_, i) => <tr key={i} data-ahora={(i === t && !gano) || undefined}><th scope="row">{i + 1}</th>{planes.map((p, v) => <td key={v}>{p[i + 1] === undefined ? "" : p[i + 1] === p[i] ? "Espera" : nivel.lugares[p[i + 1]].nombre}</td>)}</tr>)}</tbody>
                </table>
            </>}
            avisoAjustes={nivel?.cierres.length ? `Por la calle del cartel T${nivel.cierres[0].turno} no se pasa en el turno ${nivel.cierres[0].turno}.` : `Hay ${cuantos(nivel?.turnos ?? 0)}. En cada uno se mueven los dos.`} />
    );
}
