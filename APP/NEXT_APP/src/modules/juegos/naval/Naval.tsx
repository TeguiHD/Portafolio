"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { voz, type Comun, type Contra } from "../comun/duelo";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen, type Cuenta } from "../comun/marcador";
import { Partida, type Opcion } from "../comun/Partida";
import { moverEnRejilla } from "../comun/rejilla";
import { codigoInvitado, useDuelo } from "../comun/useDuelo";
import type { PropsEscena } from "../registro";
import { Barco } from "./Barco";
import { acomodar, apuntar, BARCOS, calza, casillas, comprometer, esFlota, flotaAlAzar, flotaDe, LADO, leer, mostrar, nombre, nuevaSal, responder, type Estado, type Flota, type Lado, type Mar, type NivelNaval } from "./motor";
import { despertar, sonarAgua, sonarFin, sonarHundido, sonarPone, sonarTocado } from "./sonido";
import "./naval.css";

/**
 * Batalla naval. Primero se acomodan los barcos (arrastrar, tocar para girar o al azar) y después se dispara al mar del frente. Contra
 * el bot y por enlace corre la misma lista de jugadas (motor.ts); lo que no es un tiro lo contesta solo el equipo de cada quien.
 */
type Quien = "persona" | "bot";
interface Ajustes { nivel: NivelNaval; empieza: Quien }
interface Juego { nivel: NivelNaval; /** La posición de la persona en la lista de jugadas: 0 si abre. */ par: Lado; jugadas: string[]; mia: Flota; bot: Flota; /** Los barcos ya zarparon: no se mueven más. */ lista: boolean }
interface Guardado { v: 1; ajustes: Ajustes; juego: Juego }
interface MiFlota { n: number; mia: Flota; sal: string }
const NIVELES: Opcion<NivelNaval>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }];
const esNivel = (x: unknown): x is NivelNaval => NIVELES.some((n) => n.valor === x), esF = (x: unknown): x is Flota => Array.isArray(x) && esFlota(x as number[]);
const esGuardado = (x: unknown): x is Guardado => { const g = x as Guardado | null, a = g?.ajustes, j = g?.juego; return !!g && g.v === 1 && !!a && esNivel(a.nivel) && (a.empieza === "persona" || a.empieza === "bot") && !!j && esNivel(j.nivel) && (j.par === 0 || j.par === 1) && esF(j.mia) && esF(j.bot) && typeof j.lista === "boolean" && Array.isArray(j.jugadas) && j.jugadas.every((t) => typeof t === "string") && leer(j.jugadas) !== null; };
const esMiFlota = (x: unknown): x is MiFlota => { const g = x as MiFlota | null; return !!g && Number.isInteger(g.n) && esF(g.mia) && /^[a-z0-9]{16}$/.test(g.sal); };
const azar = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32, SIN = `c${"0".repeat(40)}`, SAL = "a".repeat(16), CERO: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };
const INICIAL: Flota = [22, 70 * 2, 9 * 2 + 1 + 40, 46 * 2 + 1, 94 * 2], VACIO = leer([])!;
const juegoDe = (a: Ajustes): Juego => ({ nivel: a.nivel, par: a.empieza === "persona" ? 0 : 1, jugadas: [], mia: flotaAlAzar(azar), bot: flotaAlAzar(azar), lista: false });
/** Contra el bot, todo lo que no es un tiro se contesta al tiro. */
function seguir(j: Juego, mas: string[]): string[] {
    const js = [...j.jugadas, ...mas];
    for (;;) { const e = leer(js)!, f = e.turno === j.par ? j.mia : j.bot; if (e.espera === "tiro" || e.espera === "nada") return js; js.push(e.espera === "compromiso" ? SIN : e.espera === "respuesta" ? responder(f, e) : e.espera === "pase" ? "p" : mostrar(f, SAL)); }
}
const caja = (b: number, l: number): CSSProperties => ({ left: `${((l >> 1) % LADO) * 10}%`, top: `${Math.floor((l >> 1) / LADO) * 10}%`, width: `${l & 1 ? 10 : BARCOS[b]!.largo * 10}%`, height: `${l & 1 ? BARCOS[b]!.largo * 10 : 10}%` });

const Marca = ({ r }: { r: 0 | 1 }) => <svg className="nv-marca" data-r={r} viewBox="0 0 24 24" aria-hidden="true">{r ? <path d="M12 1.500l2.600 5.200 5.400-2-2 5.400 5 2.900-5.600 1.500 1.400 5.700-5-3-3.400 5-1.500-5.700-5.700 1.300 3-4.900L2 9.700l5.700-.6L6.400 3.600l4.200 3.500Z" /> : <><circle cx="12" cy="12" r="4.500" /><circle cx="12" cy="12" r="9" /></>}</svg>;
/** Un mar: los barcos que se ven, lo que le han disparado y, encima, lo que se puede tocar. */
function Sea({ mar, barcos, ultima, cayendo, children, ...resto }: { mar: Mar; barcos: { b: number; l: number; mal?: boolean }[]; ultima: number; cayendo: number; children?: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
    const hundidas = new Set([...mar.hundidos].flatMap(([b, l]) => casillas(b, l)));
    return (
        <div {...resto}>
            <span className="nv-ejes" aria-hidden="true">{Array.from({ length: LADO }, (_, i) => <i key={i} style={{ top: `${i * 10}%` }}>{"ABCDEFGHIJ"[i]}</i>)}{Array.from({ length: LADO }, (_, i) => <b key={i} style={{ left: `${i * 10}%` }}>{i + 1}</b>)}</span>
            {barcos.map(({ b, l }) => <span key={b} className="nv-barco" data-hundido={mar.hundidos.has(b) || undefined} style={caja(b, l)}><Barco b={b} abajo={!!(l & 1)} /></span>)}
            {[...mar.tiros].map(([c, r]) => <span key={c} className="nv-tiro" data-hundida={hundidas.has(c) || undefined} data-nuevo={c === ultima || undefined} style={{ left: `${(c % LADO) * 10}%`, top: `${Math.floor(c / LADO) * 10}%` }}><Marca r={r} /></span>)}
            {cayendo >= 0 ? <span className="nv-tiro nv-cae" style={{ left: `${(cayendo % LADO) * 10}%`, top: `${Math.floor(cayendo / LADO) * 10}%` }}><i /></span> : null}
            {children}
        </div>
    );
}

export function Naval({ enVentana }: PropsEscena) {
    const [ajustes, setAjustes] = useState<Ajustes>({ nivel: "medio", empieza: "persona" }), [j, setJ] = useState<Juego>({ nivel: "medio", par: 0, jugadas: [], mia: INICIAL, bot: INICIAL, lista: false }), [listo, setListo] = useState(false), [contra, setContra] = useState<Contra>("bot");
    const [cuenta, setCuenta] = useState<Cuenta>(CERO), [anuncio, setAnuncio] = useState(""), [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null), [foco, setFoco] = useState(44), [elegido, setElegido] = useState(0), [trampa, setTrampa] = useState(false);
    const almacen = useRef<Almacen | null>(null), refMar = useRef<HTMLDivElement>(null), propio = useRef<HTMLDivElement>(null), sal = useRef(SAL), lleva = useRef<{ b: number; id: number; x: number; y: number; dc: number; df: number; mueve: boolean } | null>(null), solto = useRef(false), oidas = useRef(0), contada = useRef(false), espera = useRef<ReturnType<typeof setTimeout>>(undefined);

    const e: Estado = useMemo(() => leer(j.jugadas) ?? VACIO, [j.jugadas]), par = j.par, otro = (1 - par) as Lado;
    const cargar = useCallback((c: Contra) => { const g = c === "bot" ? leerEstado(almacen.current, "batalla-naval", esGuardado) : null, a = g?.ajustes ?? { nivel: "medio", empieza: "persona" } as Ajustes; if (g) setAjustes(a); const s = g && leer(g.juego.jugadas)!.gana === null ? g.juego : juegoDe(a); contada.current = false; oidas.current = s.jugadas.length; setJ(s); setFin(null); setTrampa(false); setAnuncio(""); }, []);
    const duelo = useDuelo({
        slug: "batalla-naval", nombre: "Batalla naval", invita: "Te invito a una batalla naval", contra, terminada: e.gana !== null, vale: (c: Comun) => !c.modo && leer(c.jugadas) !== null,
        alPoner(c, ultima) {
            if (ultima) { setJ((v) => ({ ...v, jugadas: c.jugadas })); return; }
            // Una partida nueva parte por acomodar los barcos; una que se recupera necesita los que se guardaron aquí.
            const p: Lado = c.abre === (duelo.red?.yo === 0 ? 0 : 1) ? 0 : 1, g = leerEstado(almacen.current, "batalla-naval", esMiFlota, ":enlace"), mia = g?.n === c.n ? g : null;
            sal.current = mia?.sal ?? nuevaSal(); contada.current = false; oidas.current = c.jugadas.length; setFin(null); setTrampa(false);
            setJ((v) => ({ ...v, par: p, jugadas: c.jugadas, mia: mia?.mia ?? flotaAlAzar(azar), lista: !!mia })); setAnuncio(c.jugadas.length ? "Partida recuperada." : "Partida nueva. Acomoda tus barcos.");
        },
        alRendirse(q) { const mio = q === duelo.yo; contada.current = true; duelo.contar(mio ? "perdida" : "ganada"); setFin({ titulo: mio ? "Ganó tu rival" : "Ganaste", detalle: mio ? "Te rendiste." : "Tu rival se rindió." }); },
        alInvitar: () => pasarA("enlace"),
    });
    const enlace = contra === "enlace", rendido = enlace && duelo.rendido !== null, n = duelo.comun?.n, abierta = !enlace || !!duelo.comun, terminada = e.gana !== null || rendido, v = voz(contra, enlace ? duelo.yo : 0);
    const miTurno = listo && j.lista && abierta && !terminada && e.espera === "tiro" && e.turno === par, poniendo = !j.lista && !terminada, perdida = enlace && poniendo && !!e.compromisos[par];

    useEffect(() => { almacen.current = almacenSeguro(); const c: Contra = codigoInvitado() ? "enlace" : "bot"; cargar(c); setListo(true); return () => clearTimeout(espera.current); }, [cargar]);
    useEffect(() => { if (listo && !enlace) guardarEstado<Guardado>(almacen.current, "batalla-naval", { v: 1, ajustes, juego: j }); }, [listo, enlace, ajustes, j]);
    useEffect(() => { if (listo) setCuenta(leerMarcador(almacen.current, "batalla-naval", j.nivel)); }, [listo, j.nivel]);

    function pasarA(c: Contra) { if (enlace && c !== "enlace") duelo.salir(); setContra(c); cargar(c); }
    const jugar = (t: string) => { if (enlace) { duelo.jugar(t); setJ((v) => ({ ...v, jugadas: [...v.jugadas, t] })); } else setJ((v) => ({ ...v, jugadas: seguir(v, [t]) })); };
    const mandar = useRef(jugar); useEffect(() => { mandar.current = jugar; });

    // Por enlace, lo que le toca contestar a este equipo sin que nadie apriete nada.
    useEffect(() => {
        if (!enlace || !j.lista || rendido || n === undefined || e.turno !== par || e.espera === "tiro" || e.espera === "nada") return;
        if (e.espera !== "compromiso") { mandar.current(e.espera === "respuesta" ? responder(j.mia, e) : e.espera === "pase" ? "p" : mostrar(j.mia, sal.current)); return; }
        let sigue = true; void comprometer(j.mia, sal.current).then((c) => { if (sigue) mandar.current(c); }); return () => { sigue = false; };
    }, [enlace, j.lista, j.mia, rendido, n, e, par]);
    // El bot apunta sin apuro: se alcanza a ver qué pasó antes.
    const pensando = !enlace && listo && j.lista && e.espera === "tiro" && e.turno === otro;
    useEffect(() => { if (!pensando) return; const t = setTimeout(() => mandar.current(String(apuntar(e.mares[par], j.nivel, azar))), 1050); return () => clearTimeout(t); }, [pensando, e, par, j.nivel]);

    // Contar y hacer sonar cada tiro contestado.
    useEffect(() => {
        const desde = oidas.current; if (j.jugadas.length <= desde) { oidas.current = j.jugadas.length; return; } oidas.current = j.jugadas.length;
        const k = j.jugadas.findLastIndex((t, i) => i >= desde && /^(a|t|h\d-\d+)$/.test(t)); if (k < 0) return;
        const r = j.jugadas[k]!, mio = k % 2 === otro, c = Number(j.jugadas[k - 1]), b = r[0] === "h" ? BARCOS[Number(r[1])]!.nombre : "";
        if (r === "a") sonarAgua(); else if (r === "t") sonarTocado(); else sonarHundido();
        setAnuncio(`${mio ? "Disparas a" : `${enlace ? "Tu rival" : "El bot"} dispara a`} ${nombre(c)}: ${r === "a" ? "agua" : r === "t" ? "tocado" : mio ? `hundiste ${b}` : `hundió ${b}`}.`);
    }, [j.jugadas, otro, enlace]);
    useEffect(() => {
        if (e.gana === null || contada.current || !listo) return; contada.current = true; const bien = e.gana === par, tiros = e.mares[(1 - e.gana) as Lado].tiros.size; sonarFin(bien);
        if (enlace) duelo.contar(bien ? "ganada" : "perdida"); else setCuenta(sumarResultado(almacen.current, "batalla-naval", j.nivel, bien ? "ganada" : "perdida"));
        espera.current = setTimeout(() => setFin({ titulo: bien ? "Ganaste" : enlace ? "Ganó tu rival" : "Ganó el bot", detalle: bien ? `Hundiste los cinco barcos con ${tiros} tiros.` : `Hundió tus cinco barcos con ${tiros} tiros.` }), 1300);
    }, [e, par, enlace, listo, j.nivel, duelo]);
    useEffect(() => { if (!enlace || e.espera !== "nada") return; let sigue = true; void calza(e, otro).then((ok) => { if (sigue) setTrampa(!ok); }); return () => { sigue = false; }; }, [enlace, e, otro]);

    // ——— Acomodar los barcos ———
    const poner = (b: number, fila: number, columna: number, abajo: boolean) => { const l = acomodar(j.mia, b, fila, columna, abajo); if (l === null || l === j.mia[b]) return; setJ((x) => ({ ...x, mia: x.mia.map((y, i) => (i === b ? l : y)) })); sonarPone(); setAnuncio(`${BARCOS[b]!.nombre}, en ${nombre(l >> 1)}, ${abajo ? "hacia abajo" : "hacia la derecha"}.`); };
    const girar = (b: number) => { const l = j.mia[b]!, c = l >> 1; poner(b, Math.floor(c / LADO), c % LADO, !(l & 1)); };
    const zarpar = () => { despertar(); if (enlace) { guardarEstado<MiFlota>(almacen.current, "batalla-naval", { n: n!, mia: j.mia, sal: sal.current }, ":enlace"); setJ((x) => ({ ...x, lista: true })); } else setJ((x) => ({ ...x, lista: true, jugadas: seguir(x, []) })); setAnuncio("Barcos listos."); };
    const enMar = (ev: { clientX: number; clientY: number }) => { const r = propio.current!.getBoundingClientRect(); return { f: ((ev.clientY - r.top) / r.height) * LADO, c: ((ev.clientX - r.left) / r.width) * LADO }; };
    const toma = (ev: PointerEvent<HTMLButtonElement>, b: number) => { solto.current = false; if (ev.button || !ev.isPrimary) return; const q = enMar(ev), l = j.mia[b]!; lleva.current = { b, id: ev.pointerId, x: ev.clientX, y: ev.clientY, dc: q.c - ((l >> 1) % LADO), df: q.f - Math.floor((l >> 1) / LADO), mueve: false }; ev.currentTarget.setPointerCapture(ev.pointerId); };
    const arrastra = (ev: PointerEvent<HTMLButtonElement>) => { const t = lleva.current; if (!t || t.id !== ev.pointerId) return; const z = ev.currentTarget.getBoundingClientRect().width / (ev.currentTarget.offsetWidth || 1) || 1, dx = ev.clientX - t.x, dy = ev.clientY - t.y; if (!t.mueve && Math.hypot(dx, dy) < 6) return; t.mueve = true; setElegido(t.b); ev.currentTarget.dataset.arrastra = ""; ev.currentTarget.style.translate = `${dx / z}px ${dy / z}px`; };
    const suelta = (ev: PointerEvent<HTMLButtonElement>, vale: boolean) => { const t = lleva.current; if (!t || t.id !== ev.pointerId) return; lleva.current = null; if (!t.mueve) return; solto.current = true; delete ev.currentTarget.dataset.arrastra; ev.currentTarget.style.translate = ""; if (!vale) return; const q = enMar(ev); poner(t.b, Math.round(q.f - t.df), Math.round(q.c - t.dc), !!(j.mia[t.b]! & 1)); };
    const tecla = (ev: KeyboardEvent<HTMLButtonElement>, b: number) => { const d = ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] } as Record<string, [number, number]>)[ev.key]; if (!d) return; ev.preventDefault(); const l = j.mia[b]!, c = l >> 1; poner(b, Math.floor(c / LADO) + d[0], (c % LADO) + d[1], !!(l & 1)); };

    // ——— Disparar ———
    const rival = e.mares[otro], mio = e.mares[par], cayendo = e.espera === "respuesta" && e.ultimo ? e.ultimo : null, ult = (m: Lado) => (e.ultimo?.mar === m && !cayendo ? e.ultimo.casilla : -1);
    const tirar = (c: number) => { despertar(); if (!miTurno) return; if (rival.tiros.has(c)) { setAnuncio(`A ${nombre(c)} ya disparaste.`); return; } jugar(String(c)); };
    const alTecla = (ev: KeyboardEvent<HTMLDivElement>) => { const k = moverEnRejilla(foco, ev.key, LADO, LADO); if (k === null) return; ev.preventDefault(); setFoco(k); refMar.current?.querySelector<HTMLButtonElement>(`[data-casilla="${k}"]`)?.focus(); };
    const suyos = terminada ? (enlace ? flotaDe(e.muestras[otro]) : j.bot) : null, vistos = suyos ? suyos.map((l, b) => ({ b, l })) : [...rival.hundidos].map(([b, l]) => ({ b, l })), hundidas = new Map([...rival.hundidos].flatMap(([b, l]) => casillas(b, l).map((c) => [c, b] as const)));

    const tablero = poniendo ? (
        <div className="nv" data-fase="poner">
            <Sea mar={mio} barcos={[]} ultima={-1} cayendo={-1} className="nv-mar nv-grande" role="group" aria-label="Tu mar. Arrastra cada barco, o usa las flechas para moverlo y Enter para girarlo">
                <div ref={propio} className="nv-astillero" onClick={(ev) => { if (ev.target !== ev.currentTarget) return; const q = enMar(ev); poner(elegido, Math.floor(q.f), Math.floor(q.c), !!(j.mia[elegido]! & 1)); }}>
                    {j.mia.map((l, b) => <button key={b} type="button" className="nv-barco nv-barco-casilla" style={caja(b, l)} data-elegido={elegido === b || undefined} aria-label={`${BARCOS[b]!.nombre}, ${BARCOS[b]!.largo} casillas, en ${nombre(l >> 1)} ${l & 1 ? "hacia abajo" : "hacia la derecha"}`} onFocus={() => setElegido(b)} onKeyDown={(ev) => tecla(ev, b)} onPointerDown={(ev) => toma(ev, b)} onPointerMove={arrastra} onPointerUp={(ev) => suelta(ev, true)} onPointerCancel={(ev) => suelta(ev, false)} onLostPointerCapture={(ev) => suelta(ev, false)} onClick={() => { if (solto.current) { solto.current = false; return; } setElegido(b); girar(b); }}><Barco b={b} abajo={!!(l & 1)} /></button>)}
                </div>
            </Sea>
            <div className="nv-lado">
                <button type="button" className="boton lleno" onClick={zarpar} disabled={!listo || perdida}>Listo, a jugar</button>
                <button type="button" className="boton" onClick={() => { setJ((x) => ({ ...x, mia: flotaAlAzar(azar) })); sonarPone(); setAnuncio("Barcos repartidos al azar."); }}>Otro orden</button>
            </div>
        </div>
    ) : (
        <div className="nv" data-fase="jugar" data-mio={miTurno || undefined}>
            <Sea mar={rival} barcos={vistos} ultima={ult(otro)} cayendo={cayendo?.mar === otro ? cayendo.casilla : -1} className="nv-mar nv-grande" role="group" aria-label={enlace ? "El mar de tu rival" : "El mar del bot"} onKeyDown={alTecla}>
                <div ref={refMar} className="nv-casillas">
                    {Array.from({ length: LADO * LADO }, (_, c) => { const r = rival.tiros.get(c), h = hundidas.get(c); return <button key={c} type="button" className="nv-casilla" data-casilla={c} tabIndex={c === foco ? 0 : -1} data-libre={(r === undefined && miTurno) || undefined} aria-label={`${nombre(c)}, ${r === undefined ? "sin disparar" : r === 0 ? "agua" : h !== undefined ? `${BARCOS[h]!.nombre}, hundido` : "tocado"}`} onFocus={() => setFoco(c)} onClick={() => tirar(c)} />; })}
                </div>
            </Sea>
            <div className="nv-lado">
                <Sea mar={mio} barcos={j.mia.map((l, b) => ({ b, l }))} ultima={ult(par)} cayendo={cayendo?.mar === par ? cayendo.casilla : -1} className="nv-mar" role="img" aria-label={`Tu mar. Te quedan ${5 - mio.hundidos.size} de 5 barcos`} />
                <ul className="nv-faltan" aria-label="Los barcos que buscas">
                    {BARCOS.map((x, b) => <li key={b} data-hundido={rival.hundidos.has(b) || undefined} style={{ "--n": x.largo } as CSSProperties} aria-label={`${x.nombre}, ${x.largo} casillas${rival.hundidos.has(b) ? ", hundido" : ""}`}><Barco b={b} /></li>)}
                </ul>
            </div>
        </div>
    );

    const estado = rendido ? (duelo.rendido === duelo.yo ? "Ganó tu rival." : "Ganaste.") : e.gana !== null ? (e.gana === par ? "Ganaste." : enlace ? "Ganó tu rival." : "Ganó el bot.") : poniendo ? "Acomoda tus barcos" : e.espera === "compromiso" ? "Tu rival está acomodando sus barcos" : miTurno ? "Te toca disparar" : v.turno(enlace ? (1 - duelo.yo) as Lado : 1);
    const suTurno = j.jugadas.at(-1), dice = perdida ? "Esta partida empezó en otro navegador, y tus barcos quedaron allá. Síguela ahí, o ríndete y pide la revancha." : trampa ? "Ojo: los barcos que mostró tu rival no calzan con lo que respondió." : terminada ? null : poniendo ? "Arrástralos donde quieras y tócalos para girarlos." : !j.jugadas.some((t) => /^\d{1,2}$/.test(t)) ? "Toca una casilla del mar grande. Si aciertas, sigues disparando." : anuncio && suTurno !== undefined ? anuncio : null;
    const empezar = (a: Ajustes) => { contada.current = false; oidas.current = 0; clearTimeout(espera.current); setJ(juegoDe(a)); setFin(null); setAnuncio("Partida nueva. Acomoda tus barcos."); };
    const cambiar = (c: Partial<Ajustes>) => { const a = { ...ajustes, ...c }; setAjustes(a); if (!j.jugadas.length || e.gana !== null) empezar(a); };
    const distintos = !enlace && j.lista && e.gana === null && (ajustes.nivel !== j.nivel || (ajustes.empieza === "persona" ? 0 : 1) !== par);

    return (
        <Partida
            juego="Batalla naval" enVentana={enVentana} contra={contra} alContra={pasarA} duelo={duelo} aEscondidas tablero={tablero} refTablero={refMar}
            niveles={NIVELES} nivel={ajustes.nivel} alNivel={(x) => cambiar({ nivel: x as NivelNaval })} empieza={ajustes.empieza} alEmpieza={(empieza) => cambiar({ empieza })}
            cuenta={cuenta} estado={estado} anuncio={anuncio} pensando={pensando} puedeDeshacer={false} alDeshacer={() => undefined} alNueva={() => empezar(ajustes)} termino={e.gana !== null} fin={fin} alJugarOtra={() => empezar(ajustes)}
            dice={<p className="nv-dice">{dice}</p>} avisoAjustes={distintos ? "El cambio vale desde la próxima partida." : undefined}
        />
    );
}
