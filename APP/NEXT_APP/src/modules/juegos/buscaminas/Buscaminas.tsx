"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as EventoPuntero } from "react";
import { Segmentos, type Opcion } from "../comun/Partida";
import { Reloj, Solitario } from "../comun/Solitario";
import { almacenSeguro, anotarTiempo, formatoTiempo, guardarEstado, leerEstado, leerMarcador, mejorTiempo, sumarResultado, type Almacen } from "../comun/marcador";
import { moverEnRejilla } from "../comun/rejilla";
import type { PropsEscena } from "../registro";
import { abrir, acorde, alternarBandera, esEstadoBuscaminas, NIVELES_BUSCAMINAS, nuevo, vecinos, type EstadoBuscaminas, type NivelBuscaminas } from "./motor";
import "./buscaminas.css";

/**
 * Buscaminas «sin adivinar»: el primer toque nunca es mina y el tablero siempre se resuelve con lógica. Bandera con clic
 * derecho, toque largo o el modo bandera; tocar un número con sus banderas puestas abre las vecinas (acorde). En
 * contenedores angostos el experto va en vertical (30 × 16).
 */
const NIVELES: Opcion<NivelBuscaminas>[] = [{ valor: "principiante", nombre: "Principiante" }, { valor: "intermedio", nombre: "Intermedio" }, { valor: "experto", nombre: "Experto" }];
const NOMBRE: Record<NivelBuscaminas, string> = { principiante: "Principiante", intermedio: "Intermedio", experto: "Experto" };
const TOQUE_LARGO_MS = 450;

type Toque = "abrir" | "bandera";
interface Guardado { v: 1; nivel: NivelBuscaminas; partida: EstadoBuscaminas; ms: number; toque: Toque }

const esNivel = (x: unknown): x is NivelBuscaminas => x === "principiante" || x === "intermedio" || x === "experto";
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const g = x as Record<string, unknown>;
    return g.v === 1 && esNivel(g.nivel) && esEstadoBuscaminas(g.partida) && typeof g.ms === "number" && g.ms >= 0 && (g.toque === "abrir" || g.toque === "bandera");
}

/** Un tablero nuevo del nivel; el experto, en vertical si el tablero es angosto. */
function partidaDe(nivel: NivelBuscaminas, angosto: boolean): EstadoBuscaminas {
    const { filas, columnas, minas } = NIVELES_BUSCAMINAS[nivel];
    return angosto && columnas > filas ? nuevo(columnas, filas, minas) : nuevo(filas, columnas, minas);
}

function Mina() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="bm-mina">
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8" />
            <circle cx="12" cy="12" r="6" /><circle cx="10" cy="10" r="1.6" className="bm-brillo" />
        </svg>
    );
}

function Bandera() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="bm-bandera">
            <path d="M7 21V4" className="bm-asta" /><path d="M7 4h11l-3 4 3 4H7Z" />
        </svg>
    );
}

export function Buscaminas({ enVentana }: PropsEscena) {
    const [nivel, setNivel] = useState<NivelBuscaminas>("principiante");
    const [partida, setPartida] = useState<EstadoBuscaminas>(() => partidaDe("principiante", false));
    const [ms, setMs] = useState(0);
    const [desde, setDesde] = useState<number | null>(null);
    const [toque, setToque] = useState<Toque>("abrir");
    const [listo, setListo] = useState(false);
    const [ganadas, setGanadas] = useState(0);
    const [mejor, setMejor] = useState<number | null>(null);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const [foco, setFoco] = useState(0);
    /** De dónde partió la última apertura: las casillas nuevas aparecen en onda desde ahí. */
    const [onda, setOnda] = useState<{ desde: number; nuevas: ReadonlySet<number> } | null>(null);
    const almacen = useRef<Almacen | null>(null);
    const refTablero = useRef<HTMLDivElement>(null);
    const largo = useRef<{ t: number; i: number; x: number; y: number; hecho: boolean } | null>(null);

    const { filas, columnas } = partida;
    const minas = useMemo(() => new Set(partida.mapa ?? []), [partida.mapa]);
    const abiertas = useMemo(() => new Set(partida.abiertas), [partida.abiertas]);
    const banderas = useMemo(() => new Set(partida.banderas), [partida.banderas]);
    const numeros = useMemo(() => Array.from({ length: filas * columnas }, (_, i) => vecinos(filas, columnas, i).filter((v) => minas.has(v)).length), [filas, columnas, minas]);
    const angosto = () => (refTablero.current?.closest(".pt-cuerpo")?.clientWidth ?? innerWidth) < 640;

    useEffect(() => {
        const a = almacenSeguro();
        almacen.current = a;
        const g = leerEstado(a, "buscaminas", esGuardado);
        if (g) {
            setNivel(g.nivel);
            setToque(g.toque);
            if (g.partida.fin) setPartida(partidaDe(g.nivel, angosto()));
            else {
                setPartida(g.partida);
                setMs(g.ms);
                // Una partida empezada sigue contando desde que se vuelve a ver.
                if (g.partida.mapa) setDesde(Date.now());
            }
        } else setPartida(partidaDe("principiante", angosto()));
        setListo(true);
    }, []);

    useEffect(() => {
        if (!listo) return;
        const total = ms + (desde ? Date.now() - desde : 0);
        guardarEstado<Guardado>(almacen.current, "buscaminas", { v: 1, nivel, partida, ms: total, toque });
    }, [listo, nivel, partida, ms, desde, toque]);

    useEffect(() => {
        if (!listo) return;
        const leer = () => { setGanadas(leerMarcador(almacen.current, "buscaminas", nivel).ganadas); setMejor(mejorTiempo(almacen.current, "buscaminas", nivel)); };
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key?.startsWith("juegos:buscaminas:")) leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [listo, nivel]);

    const nombreCasilla = (i: number) => `Fila ${Math.floor(i / columnas) + 1}, columna ${(i % columnas) + 1}`;

    function aplicar(nueva: EstadoBuscaminas, i: number, accion: string) {
        if (nueva === partida) return;
        const antes = abiertas;
        const nuevas = new Set(nueva.abiertas.filter((x) => !antes.has(x)));
        if (nuevas.size) setOnda({ desde: i, nuevas });
        const empieza = !partida.mapa && nueva.mapa;
        const ahora = Date.now();
        const inicio = empieza ? ahora : desde;
        if (empieza) setDesde(ahora);
        setPartida(nueva);
        if (nueva.fin) {
            const total = ms + (inicio ? ahora - inicio : 0);
            setMs(total);
            setDesde(null);
            const seg = Math.round(total / 1000);
            if (nueva.fin === "ganada") {
                const cuenta = sumarResultado(almacen.current, "buscaminas", nivel, "ganada");
                const t = anotarTiempo(almacen.current, "buscaminas", nivel, seg);
                setGanadas(cuenta.ganadas);
                setMejor(t.mejor);
                const detalle = t.nuevo ? `En ${formatoTiempo(seg)}: tu mejor tiempo en ${NOMBRE[nivel]}.` : `En ${formatoTiempo(seg)}. Tu mejor tiempo en ${NOMBRE[nivel]} es ${formatoTiempo(t.mejor)}.`;
                setFin({ titulo: "Despejaste el tablero", detalle });
                setAnuncio(`Ganaste. ${detalle}`);
            } else {
                sumarResultado(almacen.current, "buscaminas", nivel, "perdida");
                const seguras = filas * columnas - partida.minas;
                const detalle = `Abriste ${nueva.abiertas.length} de ${seguras} casillas seguras.`;
                setFin({ titulo: "Pisaste una mina", detalle });
                setAnuncio(`Mina en ${nombreCasilla(i).toLowerCase()}. ${detalle}`);
            }
            return;
        }
        setAnuncio(accion === "bandera"
            ? `${nueva.banderas.includes(i) ? "Bandera puesta" : "Bandera quitada"} en ${nombreCasilla(i).toLowerCase()}.`
            : nuevas.size === 1 ? `${nombreCasilla(i)}: ${descripcion(nueva, i)}.` : `Se abrieron ${nuevas.size} casillas.`);
    }

    function descripcion(e: EstadoBuscaminas, i: number): string {
        const n = vecinos(e.filas, e.columnas, i).filter((v) => (e.mapa ?? []).includes(v)).length;
        return n === 0 ? "vacía" : n === 1 ? "1 mina cerca" : `${n} minas cerca`;
    }

    const tocar = (i: number, como: Toque = toque) => {
        if (!listo || partida.fin) return;
        if (abiertas.has(i)) { aplicar(acorde(partida, i), i, "abrir"); return; }
        if (como === "bandera") { aplicar(alternarBandera(partida, i), i, "bandera"); return; }
        aplicar(abrir(partida, i), i, "abrir");
    };

    // Toque largo en pantallas táctiles: bandera, y el clic que sigue no abre.
    const alBajar = (e: EventoPuntero<HTMLButtonElement>, i: number) => {
        if (e.pointerType !== "touch") return;
        const t = window.setTimeout(() => {
            if (largo.current?.i !== i) return;
            largo.current.hecho = true;
            navigator.vibrate?.(15);
            tocar(i, toque === "bandera" ? "abrir" : "bandera");
        }, TOQUE_LARGO_MS);
        largo.current = { t, i, x: e.clientX, y: e.clientY, hecho: false };
    };
    const alMover = (e: EventoPuntero<HTMLButtonElement>) => {
        const l = largo.current;
        if (l && !l.hecho && Math.hypot(e.clientX - l.x, e.clientY - l.y) > 10) { clearTimeout(l.t); largo.current = null; }
    };
    const alSoltar = () => { const l = largo.current; if (l && !l.hecho) { clearTimeout(l.t); largo.current = null; } };

    const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "f" || e.key === "F" || e.key === "b" || e.key === "B") { e.preventDefault(); tocar(foco, "bandera"); return; }
        const n = moverEnRejilla(foco, e.key, filas, columnas);
        if (n === null) return;
        e.preventDefault();
        setFoco(n);
        refTablero.current?.querySelectorAll<HTMLButtonElement>(".bm-celda")[n]?.focus();
    };

    const empezar = (n: NivelBuscaminas, texto: string) => {
        setPartida(partidaDe(n, angosto()));
        setMs(0);
        setDesde(null);
        setFin(null);
        setOnda(null);
        setFoco(0);
        setAnuncio(texto);
    };

    const quedan = partida.minas - partida.banderas.length;
    const perdida = partida.fin === "perdida";
    const tablero = (
        <div
            ref={refTablero}
            className="bm"
            role="group"
            aria-label={`Tablero de buscaminas, ${filas} por ${columnas}, ${partida.minas} minas`}
            data-fin={partida.fin ?? undefined}
            style={{ "--columnas": columnas, "--filas": filas } as CSSProperties}
            onKeyDown={alTecla}
            onContextMenu={(e) => e.preventDefault()}
        >
            {Array.from({ length: filas * columnas }, (_, i) => {
                const abierta = abiertas.has(i), bandera = banderas.has(i), mina = minas.has(i);
                const verMina = perdida && mina && !bandera;
                const malPuesta = perdida && bandera && !mina;
                const n = numeros[i];
                const nueva = onda?.nuevas.has(i);
                const origen = nueva ? onda!.desde : verMina && partida.explotada !== undefined ? partida.explotada : null;
                const d = origen === null ? 0 : Math.max(Math.abs(Math.floor(i / columnas) - Math.floor(origen / columnas)), Math.abs((i % columnas) - (origen % columnas)));
                const texto = abierta ? (n === 0 ? "vacía" : n === 1 ? "1 mina cerca" : `${n} minas cerca`) : verMina ? "mina" : malPuesta ? "bandera mal puesta" : bandera ? "con bandera" : "cerrada";
                return (
                    <button
                        key={i}
                        type="button"
                        className="bm-celda"
                        tabIndex={i === foco ? 0 : -1}
                        aria-label={`${nombreCasilla(i)}, ${texto}`}
                        data-abierta={abierta || undefined}
                        data-n={abierta && n ? n : undefined}
                        data-bandera={bandera || undefined}
                        data-mina={verMina || undefined}
                        data-explotada={partida.explotada === i || undefined}
                        data-mal={malPuesta || undefined}
                        data-nueva={nueva || undefined}
                        style={nueva || verMina ? ({ "--d": Math.min(d, 16) } as CSSProperties) : undefined}
                        onFocus={() => setFoco(i)}
                        onClick={() => { if (largo.current?.hecho) { largo.current = null; return; } tocar(i); }}
                        onContextMenu={(e) => { e.preventDefault(); tocar(i, "bandera"); }}
                        onPointerDown={(e) => alBajar(e, i)}
                        onPointerMove={alMover}
                        onPointerUp={alSoltar}
                        onPointerCancel={alSoltar}
                    >
                        {abierta ? (n ? n : null) : verMina ? <Mina /> : bandera ? <Bandera /> : null}
                    </button>
                );
            })}
        </div>
    );

    const estado = partida.fin === "ganada" ? "Despejaste el tablero."
        : perdida ? "Pisaste una mina."
        : !partida.mapa ? "Toca cualquier casilla para empezar."
        : quedan === 1 ? "Queda 1 mina." : quedan >= 0 ? `Quedan ${quedan} minas.` : `Sobran ${-quedan} banderas.`;

    return (
        <Solitario
            juego="Buscaminas"
            enVentana={enVentana}
            tablero={tablero}
            refTablero={refTablero}
            niveles={NIVELES}
            nivel={nivel}
            alNivel={(v) => { setNivel(v as NivelBuscaminas); empezar(v as NivelBuscaminas, `Partida nueva en ${NOMBRE[v as NivelBuscaminas]}.`); }}
            marcador={[
                { nombre: "Tiempo", valor: <Reloj ms={ms} desde={desde} /> },
                { nombre: "Mejor", valor: mejor === null ? "Aún no" : formatoTiempo(mejor) },
                { nombre: "Ganadas", valor: ganadas },
            ]}
            ajustes={<Segmentos nombre="Al tocar una casilla" opciones={[{ valor: "abrir", nombre: "Abrir" }, { valor: "bandera", nombre: "Poner bandera" }]} valor={toque} alCambiar={(v) => setToque(v as Toque)} />}
            estado={estado}
            anuncio={anuncio}
            alNueva={() => empezar(nivel, "Partida nueva.")}
            fin={fin}
            alJugarOtra={() => empezar(nivel, "Partida nueva.")}
            pie={<p className="pt-nota">Bandera: clic derecho, toque largo o la tecla F. Tocar un número con sus banderas puestas abre las vecinas.</p>}
        />
    );
}
