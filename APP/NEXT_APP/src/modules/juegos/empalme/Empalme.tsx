"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Opcion } from "../comun/Partida";
import { Solitario } from "../comun/Solitario";
import { almacenSeguro, guardarEstado, leerEstado, leerMarcador, sumarResultado, type Almacen } from "../comun/marcador";
import { anotarReto, pideReto } from "../comun/retos";
import { fechaChile } from "../sudoku/motor";
import type { PropsEscena } from "../registro";
import type { AlDibujante, DelDibujante } from "./escena.worker";
import { cerca, delDia, gana, GRADOS, LIMITE, MARCO, nuevoNivel, proyectar, puedeUnir, REPOSO, resolver, semillaDelDia, TOLERANCIA, type ModoEmpalme, type NivelGuardable, type V3, type Vista } from "./motor";
import { acorde, nota, roce } from "./sonido";
import "./empalme.css";

/**
 * Empalme: la maqueta de la portada, apagada, y una chispa que pasa de un punto a otro solo cuando desde donde se mira los
 * dos se tocan. Se gira arrastrando (o con las flechas) y al soltar con dos puntos juntos quedan unidos.
 * La maqueta la dibuja un Worker con WebGL2; los volantines, los bornes y el cobre van encima en SVG, en metros de la
 * maqueta, y se colocan con la misma mirada de cada cuadro. Sin WebGL2, la maqueta se reemplaza por sus volúmenes.
 */
type Modo = ModoEmpalme | "dia";
const MODOS: Opcion<Modo>[] = [{ valor: "facil", nombre: "Fácil" }, { valor: "medio", nombre: "Medio" }, { valor: "dificil", nombre: "Difícil" }, { valor: "dia", nombre: "Del día" }];
interface Guardado { v: 1; modo: Modo; fecha: string | null; semilla: number; camino: number[]; ayudas: number; sonido: boolean; lista: boolean }

const esModo = (x: unknown): x is Modo => x === "facil" || x === "medio" || x === "dificil" || x === "dia";
const esEntero = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0;
function esGuardado(x: unknown): x is Guardado {
    if (typeof x !== "object" || x === null) return false;
    const g = x as Record<string, unknown>;
    const fecha = g.modo === "dia" ? typeof g.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(g.fecha) && g.semilla === semillaDelDia(g.fecha) : g.fecha === null;
    return g.v === 1 && esModo(g.modo) && fecha && esEntero(g.semilla) && g.semilla < 2 ** 32 && Array.isArray(g.camino) && g.camino.length < 20 && g.camino.every(esEntero)
        && esEntero(g.ayudas) && typeof g.sonido === "boolean" && typeof g.lista === "boolean";
}
const armar = (modo: Modo, semilla: number, fecha: string | null) => (modo === "dia" ? delDia(fecha!) : nuevoNivel(modo, semilla));
/** El camino guardado, hasta donde cumpla las reglas. */
function caminoValido(n: NivelGuardable, camino: number[]): number[] {
    const c = [n.inicio];
    for (const d of camino.slice(1)) { if (!puedeUnir(n, c, d)) break; c.push(d); }
    return c;
}

const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const acotar = (v: Vista): Vista => ({ giro: entre(v.giro, -LIMITE.giro, LIMITE.giro), alto: entre(v.alto, LIMITE.altoMin, LIMITE.altoMax) });
const mayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
const al = (t: string) => `a ${t}`.replace(/^a el /, "al ");
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Los volúmenes de la maqueta, para cuando no se puede dibujar: oficina, florería, taller y el suelo. */
const VOLUMENES: { clase: string; puntos: V3[] }[] = [
    { clase: "em-suelo", puntos: [[-12, 0, 5.5], [5, 0, 2], [2, 0, 5.5], [5, 0, -12], [-12, 0, -12]] },
    ...([["em-oficina", -11, -5.2, -9.4, -3.8, 8.3], ["em-taller", -4.6, 0.4, -10.6, -5, 4.4], ["em-tienda", -5.9, -0.2, -4.9, -0.3, 3.8]] as const).map(([clase, x0, x1, z0, z1, h]) => ({
        clase, puntos: [x0, x1].flatMap((x) => [0, h].flatMap((y) => [z0, z1].map((z): V3 => [x, y, z]))),
    })),
];
/** Contorno convexo (cadena monótona) de unos puntos de la pantalla. */
function contorno(p: [number, number][]): string {
    p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const media = (q: [number, number][]) => {
        const h: [number, number][] = [];
        for (const v of q) {
            while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (v[1] - a[1]) > (b[1] - a[1]) * (v[0] - a[0])) break; h.pop(); }
            h.push(v);
        }
        return h.slice(0, -1);
    };
    return [...media(p), ...media([...p].reverse())].map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
}
/** El dibujo dentro de cada volantín: además del color, los distingue. */
const DIBUJOS = ["M0-1L0 1", "M-1 0H1M0-1V1", "M-.62-.38H.62M-.62.38H.62", "M0-.5L.5 0 0 .5-.5 0Z", "M-.5-.5L.5.5", "M0-.28a.28.28 0 1 0 .01 0"];

const enPantalla = (p: V3, v: Vista): [number, number] => { const [x, y] = proyectar(p, v); return [x, -y]; };

export function Empalme({ enVentana }: PropsEscena) {
    const [modo, setModo] = useState<Modo>("facil");
    const [fecha, setFecha] = useState<string | null>(null);
    const [nivel, setNivel] = useState<NivelGuardable | null>(null);
    const [camino, setCamino] = useState<number[]>([]);
    const [ayudas, setAyudas] = useState(0);
    const [sonido, setSonido] = useState(false);
    const [lista, setLista] = useState(false);
    const [frente, setFrente] = useState<number | null>(null);
    const [pista, setPista] = useState<number | null>(null);
    const [anuncio, setAnuncio] = useState("");
    const [fin, setFin] = useState<{ titulo: string; detalle: string } | null>(null);
    const [cuentas, setCuentas] = useState({ resueltos: 0, directos: 0 });
    const [dibujo, setDibujo] = useState<"cargando" | "lista" | "volumenes">("cargando");
    const almacen = useRef<Almacen | null>(null);
    const refTablero = useRef<HTMLDivElement>(null);
    const svg = useRef<SVGSVGElement>(null);
    const trabajador = useRef<Worker | null>(null);
    /** Hacia dónde quiere mirar la persona, y hacia dónde se mira (el imán las separa un poco cerca de una unión). */
    const cruda = useRef<Vista>(REPOSO), vista = useRef<Vista>(REPOSO);
    const gesto = useRef<{ id: number; x: number; y: number } | null>(null);
    const vuelo = useRef(0);
    const juego = useRef<{ nivel: NivelGuardable | null; camino: number[]; sonido: boolean }>({ nivel: null, camino: [], sonido: false });
    const acabado = !!nivel && gana(nivel, camino);

    // ——— Colocar lo de encima ———
    const colocar = useCallback((v: Vista) => {
        const s = svg.current, n = juego.current.nivel;
        if (!s) return;
        s.querySelectorAll<SVGPolygonElement>("[data-volumen]").forEach((e) => e.setAttribute("points", contorno(VOLUMENES[Number(e.dataset.volumen)].puntos.map((p) => enPantalla(p, v)))));
        if (!n) return;
        const donde = n.puntos.map((p) => enPantalla(p.p, v));
        const poner = (e: Element, i: number, j: number) => { const [a, b] = [donde[i], donde[j]]; if (!a || !b) return; e.setAttribute("x1", a[0].toFixed(3)); e.setAttribute("y1", a[1].toFixed(3)); e.setAttribute("x2", b[0].toFixed(3)); e.setAttribute("y2", b[1].toFixed(3)); };
        s.querySelectorAll<SVGGElement>("[data-punto]").forEach((e) => { const d = donde[Number(e.dataset.punto)]; if (d) e.setAttribute("transform", `translate(${d[0].toFixed(3)} ${d[1].toFixed(3)})`); });
        s.querySelectorAll<SVGLineElement>("[data-cobre]").forEach((e) => { const [i, j] = e.dataset.cobre!.split("-").map(Number); poner(e, i, j); });
        s.querySelectorAll<SVGLineElement>("[data-hilo]").forEach((e) => {
            const k = Number(e.dataset.hilo), p = n.puntos[k]; if (!p) return;
            const a = donde[k], b = enPantalla([p.p[0], 0, p.p[2]], v);
            e.setAttribute("x1", a[0].toFixed(3)); e.setAttribute("y1", a[1].toFixed(3)); e.setAttribute("x2", b[0].toFixed(3)); e.setAttribute("y2", b[1].toFixed(3));
        });
    }, []);

    /** Mira hacia `v`: con el imán, cerca de una unión posible la vista se deja llevar hasta que los dos puntos calzan. */
    const mirar = useCallback((v: Vista) => {
        cruda.current = acotar(v);
        const { nivel: n, camino: c, sonido: suena } = juego.current;
        const u = n ? cerca(n, c, cruda.current) : null;
        let m = cruda.current;
        if (u) {
            const t = entre((TOLERANCIA * 1.8 - u.distancia) / (TOLERANCIA * 1.3), 0, 1), f = t * t * (3 - 2 * t);
            m = { giro: m.giro + (u.vista.giro - m.giro) * f, alto: m.alto + (u.vista.alto - m.alto) * f };
        }
        vista.current = m;
        const listo = u && u.distancia <= TOLERANCIA ? u.punto : null;
        setFrente((antes) => { if (listo !== null && listo !== antes && suena) roce(); return listo; });
        const t = refTablero.current;
        if (t) { t.dataset.giro = (m.giro / GRADOS).toFixed(2); t.dataset.alto = (m.alto / GRADOS).toFixed(2); }
        if (trabajador.current) trabajador.current.postMessage({ t: "mirada", vista: m } satisfies AlDibujante);
        else colocar(m);
    }, [colocar]);

    /** Lleva la mirada hasta `v` con calma; de una vez si se pidió menos movimiento. */
    const llevar = useCallback((v: Vista, alTerminar?: () => void) => {
        cancelAnimationFrame(vuelo.current);
        const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-pausa");
        const desde = cruda.current, t0 = performance.now(), dura = 480;
        if (quieto) { mirar(v); alTerminar?.(); return; }
        const paso = (t: number) => {
            const k = entre((t - t0) / dura, 0, 1), f = 1 - (1 - k) ** 3;
            mirar({ giro: desde.giro + (v.giro - desde.giro) * f, alto: desde.alto + (v.alto - desde.alto) * f });
            if (k < 1) vuelo.current = requestAnimationFrame(paso); else alTerminar?.();
        };
        vuelo.current = requestAnimationFrame(paso);
    }, [mirar]);

    // ——— Partida ———
    const poner = useCallback((m: Modo, semilla: number, f: string | null, c?: number[], a = 0) => {
        const n = armar(m, semilla, f), cam = c ? caminoValido(n, c) : [n.inicio];
        juego.current = { ...juego.current, nivel: n, camino: cam };
        setModo(m); setFecha(f); setNivel(n); setCamino(cam); setAyudas(a); setFin(null); setPista(null); setFrente(null);
        trabajador.current?.postMessage({ t: "encender", si: gana(n, cam), vivo: false } satisfies AlDibujante);
        cancelAnimationFrame(vuelo.current);
        cruda.current = REPOSO;
        requestAnimationFrame(() => mirar(REPOSO));
        return n;
    }, [mirar]);
    const empezar = useCallback((m: Modo) => {
        const f = m === "dia" ? fechaChile() : null;
        const n = poner(m, f ? semillaDelDia(f) : crypto.getRandomValues(new Uint32Array(1))[0], f);
        setAnuncio(`Partida nueva. La chispa parte en ${n.puntos[n.inicio].nombre}.`);
    }, [poner]);

    useEffect(() => {
        const a = almacenSeguro();
        almacen.current = a;
        const g = leerEstado(a, "empalme", esGuardado);
        if (g) { setSonido(g.sonido); setLista(g.lista); }
        if (g && (g.modo === "dia" ? g.fecha === fechaChile() : !pideReto())) {
            const n = armar(g.modo, g.semilla, g.fecha);
            if (g.modo === "dia" || !gana(n, caminoValido(n, g.camino))) { poner(g.modo, g.semilla, g.fecha, g.camino, g.ayudas); return; }
        }
        empezar(pideReto() ? "dia" : g?.modo ?? "facil");
    }, [empezar, poner]);
    useEffect(() => { juego.current = { nivel, camino, sonido }; if (trabajador.current === null) colocar(vista.current); }, [nivel, camino, sonido, colocar]);
    useEffect(() => { if (nivel) guardarEstado<Guardado>(almacen.current, "empalme", { v: 1, modo, fecha, semilla: nivel.semilla, camino, ayudas, sonido, lista }); }, [nivel, modo, fecha, camino, ayudas, sonido, lista]);
    useEffect(() => {
        const leer = () => setCuentas({ resueltos: leerMarcador(almacen.current, "empalme", modo).ganadas, directos: leerMarcador(almacen.current, "empalme", `${modo}:directo`).ganadas });
        leer();
        const alGuardar = (e: StorageEvent) => { if (e.key?.startsWith("juegos:empalme:")) leer(); };
        addEventListener("storage", alGuardar);
        return () => removeEventListener("storage", alGuardar);
    }, [modo]);

    // ——— La maqueta ———
    useEffect(() => {
        const t = refTablero.current;
        if (!t) return;
        const tema = () => (document.documentElement.dataset.tema === "claro" ? "claro" : "oscuro") as "claro" | "oscuro";
        const medida = () => { const z = (t as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1; return { ancho: Math.max(1, Math.round(t.clientWidth * z)), alto: Math.max(1, Math.round(t.clientHeight * z)), dpr: Math.min(2, devicePixelRatio || 1) }; };
        const sinMaqueta = () => { trabajador.current?.terminate(); trabajador.current = null; t.querySelector("canvas")?.remove(); setDibujo("volumenes"); requestAnimationFrame(() => colocar(vista.current)); };
        // Los bornes no pueden achicarse con la maqueta: en un celular hay menos píxeles por metro.
        const escala = () => svg.current?.style.setProperty("--k", String(entre(25 / (t.clientWidth / MARCO.ancho), 1, 1.9)));
        let pedido = 0;
        const medir = new ResizeObserver(() => { escala(); clearTimeout(pedido); pedido = window.setTimeout(() => { trabajador.current?.postMessage({ t: "medida", ...medida() } satisfies AlDibujante); if (!trabajador.current) colocar(vista.current); }, 120); });
        escala();
        if (typeof HTMLCanvasElement.prototype.transferControlToOffscreen !== "function") sinMaqueta();
        else try {
            const c = document.createElement("canvas");
            c.className = "em-maqueta"; c.setAttribute("aria-hidden", "true");
            t.prepend(c);
            const w = new Worker(new URL("./escena.worker.ts", import.meta.url), { type: "module" });
            trabajador.current = w;
            w.onmessage = (e: MessageEvent<DelDibujante>) => {
                if (trabajador.current !== w) return;
                if (e.data.t === "vista") colocar(e.data.vista);
                else if (e.data.t === "lista") { setDibujo("lista"); mirar(cruda.current); const { nivel: n, camino: cam } = juego.current; if (n && gana(n, cam)) w.postMessage({ t: "encender", si: true, vivo: false } satisfies AlDibujante); }
                else sinMaqueta();
            };
            w.onerror = sinMaqueta;
            const lienzo = c.transferControlToOffscreen();
            w.postMessage({ t: "iniciar", lienzo, ...medida(), modesto: (navigator.hardwareConcurrency ?? 8) <= 4, tema: tema() } satisfies AlDibujante, [lienzo]);
        } catch { sinMaqueta(); }
        medir.observe(t);
        const alTema = new MutationObserver(() => trabajador.current?.postMessage({ t: "tema", tema: tema() } satisfies AlDibujante));
        alTema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
        return () => { medir.disconnect(); alTema.disconnect(); clearTimeout(pedido); cancelAnimationFrame(vuelo.current); trabajador.current?.terminate(); trabajador.current = null; t.querySelector("canvas")?.remove(); };
    }, [colocar, mirar]);

    // ——— Jugadas ———
    const unir = (destino: number) => {
        if (!nivel || !puedeUnir(nivel, camino, destino)) return;
        const aqui = camino[camino.length - 1], u = nivel.uniones.find((x) => (x.a === aqui && x.b === destino) || (x.b === aqui && x.a === destino))!;
        const c = [...camino, destino], nombre = nivel.puntos[destino].nombre;
        juego.current = { ...juego.current, camino: c };
        setCamino(c); setPista(null); setFrente(null);
        if (sonido) nota(c.length - 2);
        llevar(u.vista);
        if (!gana(nivel, c)) {
            const quedan = nivel.energia - (c.length - 1), sigue = resolver(nivel, c) !== null;
            setAnuncio(`Unidos. La chispa está en ${nombre}. ${sigue || quedan ? `${quedan === 1 ? "Queda" : "Quedan"} ${plural(quedan, "unión", "uniones")}.` : "Se acabó la energía: deshaz la última unión."}`);
            return;
        }
        const usadas = c.length - 1, directo = usadas === nivel.optimo && !ayudas && !lista;
        const r = sumarResultado(almacen.current, "empalme", modo, "ganada").ganadas;
            if (modo === "dia" && fecha) anotarReto(almacen.current, "empalme", fecha, `En ${plural(usadas, "unión", "uniones")}`);
        const d = directo ? sumarResultado(almacen.current, "empalme", `${modo}:directo`, "ganada").ganadas : cuentas.directos;
        setCuentas({ resueltos: r, directos: d });
        const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-pausa");
        trabajador.current?.postMessage({ t: "encender", si: true, vivo: !quieto } satisfies AlDibujante);
        if (sonido) acorde(usadas);
        const detalle = `En ${plural(usadas, "unión", "uniones")}${usadas === nivel.optimo ? ", el camino más corto" : `; se podía en ${nivel.optimo}`}.${directo ? " Sin ayuda y sin deshacer." : ""}`;
        setAnuncio(`Se encendió Las Camelias. ${detalle}`);
        window.setTimeout(() => setFin({ titulo: modo === "dia" ? "Encendiste el del día" : "Se encendió Las Camelias", detalle }), quieto ? 0 : 1900);
    };
    const deshacer = () => {
        if (!nivel || camino.length < 2 || acabado) return;
        const c = camino.slice(0, -1);
        juego.current = { ...juego.current, camino: c };
        setCamino(c); setPista(null); setAyudas((a) => a + 1);
        setAnuncio(`Deshecho. La chispa volvió ${al(nivel.puntos[c[c.length - 1]].nombre)}.`);
        mirar(cruda.current);
    };
    const pedirPista = () => {
        if (!nivel || acabado) return;
        const sigue = resolver(nivel, camino);
        setAyudas((a) => a + 1);
        if (!sigue) { setPista(null); setAnuncio("Desde aquí no se llega: deshaz la última unión."); return; }
        const aqui = camino[camino.length - 1], u = nivel.uniones.find((x) => (x.a === aqui && x.b === sigue[0]) || (x.b === aqui && x.a === sigue[0]))!;
        const g = u.vista.giro - cruda.current.giro, h = u.vista.alto - cruda.current.alto;
        setPista(sigue[0]);
        setAnuncio(`Busca ${nivel.puntos[sigue[0]].nombre}: arrastra hacia ${g > 0 ? "la derecha" : "la izquierda"}${Math.abs(h) > 4 * GRADOS ? ` y hacia ${h > 0 ? "abajo" : "arriba"}` : ""}.`);
    };

    const alBajar = (e: PointerEvent<HTMLDivElement>) => {
        if (gesto.current || e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        cancelAnimationFrame(vuelo.current);
        cruda.current = vista.current;
        gesto.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const alMover = (e: PointerEvent<HTMLDivElement>) => {
        const g = gesto.current;
        if (g?.id !== e.pointerId) return;
        const ancho = e.currentTarget.getBoundingClientRect().width, dx = e.clientX - g.x, dy = e.clientY - g.y;
        g.x = e.clientX; g.y = e.clientY;
        mirar({ giro: cruda.current.giro + (dx / ancho) * 150 * GRADOS, alto: cruda.current.alto + (dy / ancho) * 70 * GRADOS });
    };
    const alSoltar = (e: PointerEvent<HTMLDivElement>) => {
        if (gesto.current?.id !== e.pointerId) return;
        gesto.current = null;
        if (e.type === "pointerup" && frente !== null) unir(frente);
    };
    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key.toLowerCase() === "z" && !e.altKey) { e.preventDefault(); deshacer(); return; }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const paso = (e.shiftKey ? 8 : 2) * GRADOS;
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (d) { e.preventDefault(); cancelAnimationFrame(vuelo.current); mirar({ giro: cruda.current.giro + d[0] * paso, alto: cruda.current.alto + d[1] * paso }); }
        else if ((e.key === "Enter" || e.key === " ") && frente !== null) { e.preventDefault(); unir(frente); }
        else if (e.key.toLowerCase() === "p") { e.preventDefault(); pedirPista(); }
    };

    const aqui = nivel ? camino[camino.length - 1] : -1;
    const energia = nivel ? nivel.energia - (camino.length - 1) : 0;
    const perdido = useMemo(() => !!nivel && !gana(nivel, camino) && resolver(nivel, camino) === null, [nivel, camino]);
    const faltan = nivel ? nivel.obligatorios.filter((o) => !camino.includes(o)) : [];
    const estado = !nivel ? "Armando el circuito"
        : acabado ? "Las Camelias está encendida"
            : energia === 0 ? "Se acabó la energía"
                : frente !== null ? `${mayuscula(nivel.puntos[frente].nombre)} calza: suelta para unir`
                    : `La chispa está en ${nivel.puntos[aqui].nombre}`;
    const mision = !nivel || acabado ? "" : perdido ? "Desde aquí ya no se llega. Deshaz y prueba otro camino."
        : faltan.length ? `Antes de encender el letrero hay que pasar por ${nivel.puntos[faltan[0]].nombre}.`
            : camino.length === 1 ? "Gira la esquina hasta que otro borne toque la chispa, y suelta." : "Llévala hasta el letrero de Las Camelias.";

    const tablero = (
        <div ref={refTablero} className="em-escenario" tabIndex={0} role="application" aria-roledescription="maqueta que se gira"
            aria-label={`La esquina. ${estado}. Flechas para girar, Enter para unir.`} data-dibujo={dibujo} data-alineado={frente !== null || undefined} data-fin={acabado || undefined}
            data-modo={modo} data-semilla={nivel?.semilla} data-camino={camino.join("-")}
            onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} onLostPointerCapture={alSoltar} onKeyDown={alTeclear}>
            <svg ref={svg} className="em-encima" viewBox={`${-MARCO.ancho / 2} ${-MARCO.alto / 2} ${MARCO.ancho} ${MARCO.alto}`} aria-hidden="true" focusable="false">
                {dibujo === "volumenes" && VOLUMENES.map((v, i) => <polygon key={v.clase} className={v.clase} data-volumen={i} />)}
                {nivel?.puntos.map((p, k) => p.color !== undefined && <line key={`h${p.id}`} className="em-hilo" data-hilo={k} />)}
                {nivel && camino.slice(1).map((d, i) => <g key={`${camino[i]}-${d}`}><line className="em-brillo" data-cobre={`${camino[i]}-${d}`} /><line className="em-cobre" data-cobre={`${camino[i]}-${d}`} /></g>)}
                {nivel?.puntos.map((p, k) => (
                    <g key={p.id} data-punto={k} className="em-punto" data-usado={camino.includes(k) || undefined} data-aqui={k === aqui || undefined} data-meta={k === nivel.meta || undefined}
                        data-obligatorio={nivel.obligatorios.includes(k) || undefined} data-frente={k === frente || undefined} data-pista={k === pista || undefined}>
                        <g className="em-crece">
                            {p.color !== undefined && (
                                <g className={`em-volantin em-v${p.color}`}>
                                    <path className="em-papel" d="M0-1.25L1 0 0 1.25-1 0Z" /><path className="em-dibujo" d={DIBUJOS[p.color]} />
                                    <path className="em-cola" d="M0 1.25q.5.45 0 .9t0 .9" />
                                </g>
                            )}
                            {k === nivel.meta && <circle className="em-halo" r="1.05" />}
                            {nivel.obligatorios.includes(k) && <circle className="em-paso" r=".92" />}
                            <circle className="em-borne" r=".46" />
                            {k === aqui && <path className="em-chispa" d="M.16-.95L-.5.16H-.06L-.18.95.5-.2H.06Z" />}
                        </g>
                    </g>
                ))}
            </svg>
            {/* Un solo aviso a la vez: si ya se puede unir, eso importa más que la maqueta que sigue cargando. */}
            {frente !== null && nivel
                ? <p className="em-aviso" aria-hidden="true">Suelta para unir {nivel.puntos[aqui].nombre} con {nivel.puntos[frente].nombre}</p>
                : dibujo === "cargando" && <p className="em-aviso" aria-hidden="true">Encendiendo la maqueta</p>}
        </div>
    );

    return (
        <Solitario juego="Empalme" enVentana={enVentana} tablero={tablero} refTablero={refTablero} niveles={MODOS} nivel={modo} alNivel={(v) => empezar(v as Modo)}
            marcador={[{ nombre: "Energía", valor: nivel ? energia : "–" }, { nombre: "Encendidos", valor: cuentas.resueltos }, { nombre: "Directos", valor: cuentas.directos }]}
            estado={estado} anuncio={anuncio} alNueva={() => empezar(modo === "dia" ? "facil" : modo)} fin={fin} alJugarOtra={() => empezar(modo === "dia" ? "medio" : modo)}
            acciones={<>
                <button type="button" className="boton" onClick={() => frente !== null && unir(frente)} disabled={frente === null}>Unir</button>
                <button type="button" className="boton" onClick={deshacer} disabled={camino.length < 2 || acabado}>Deshacer</button>
                <button type="button" className="boton" onClick={pedirPista} disabled={!nivel || acabado}>Pista</button>
            </>}
            antes={<>
                <p className="em-mision">{pista !== null || anuncio.startsWith("Desde aquí") ? anuncio : mision}</p>
                {lista && nivel && !acabado && (
                    <ul className="em-lista" aria-label={`Desde ${nivel.puntos[aqui].nombre}`}>
                        {nivel.puntos.map((p, k) => k !== aqui && (
                            <li key={p.id}><button type="button" disabled={!puedeUnir(nivel, camino, k)} onClick={() => unir(k)}>{mayuscula(p.nombre)}{camino.includes(k) ? ", ya usado" : puedeUnir(nivel, camino, k) ? "" : ", no se alcanza"}</button></li>
                        ))}
                    </ul>
                )}
            </>}
            ajustes={<div className="em-ajustes">
                <label><input type="checkbox" checked={sonido} onChange={(e) => { setSonido(e.target.checked); if (e.target.checked) nota(0); }} /> Sonido</label>
                <label><input type="checkbox" checked={lista} onChange={(e) => setLista(e.target.checked)} /> Lista de uniones, para jugar sin girar</label>
            </div>}
            avisoAjustes="«Directos» cuenta los resueltos por el camino más corto, sin pistas, sin lista y sin deshacer." />
    );
}
