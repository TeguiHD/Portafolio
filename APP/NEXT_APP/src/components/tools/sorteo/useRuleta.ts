"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { enteroSeguro } from "@/lib/tools/numeros";
import { posicionesSinRepetir } from "@/lib/tools/sorteo";

// Tamaño lógico del dibujo; el lienzo lleva al menos el triple de puntos para verse nítido a pantalla completa.
const LADO = 300;
const COLORES = ["#5eead4", "#fdba74", "#c4b5fd", "#7dd3fc", "#f9a8d4", "#bef264"];
/** Porciones vecinas nunca del mismo color: si la última calza con la primera, toma otro. */
const colorDe = (i: number, n: number) => COLORES[i === n - 1 && i % COLORES.length === 0 ? 2 : i % COLORES.length]!;
const sinMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * La ruleta: el sorteo se decide antes de girar y el giro solo llega hasta quien salió. Con varios ganadores gira una vez
 * por cada uno; el que sale queda apagado. El giro se aplica directo al estilo del lienzo, sin volver a dibujar React.
 */
export function useRuleta(nombres: string[], alTerminar: (ganadores: string[]) => void) {
    const lienzo = useRef<HTMLCanvasElement>(null);
    const grados = useRef(0), cuadro = useRef<number | null>(null), pausa = useRef<number | null>(null), sesion = useRef(0);
    const enCurso = useRef<{ orden: number[]; elegidos: string[] } | null>(null);
    const terminar = useRef(alTerminar);
    useEffect(() => { terminar.current = alTerminar; });
    const [girando, setGirando] = useState(false);
    const [ganadores, setGanadores] = useState<string[]>([]);
    const [fuera, setFuera] = useState<number[]>([]); // posiciones que ya salieron: quedan apagadas
    const [vuelta, setVuelta] = useState<{ actual: number; total: number } | null>(null);

    const girarA = useCallback((g: number) => { grados.current = g; if (lienzo.current) lienzo.current.style.transform = `rotate(${g}deg)`; }, []);
    const cortar = useCallback(() => {
        sesion.current++;
        if (cuadro.current !== null) cancelAnimationFrame(cuadro.current);
        if (pausa.current !== null) clearTimeout(pausa.current);
        cuadro.current = null; pausa.current = null; enCurso.current = null;
    }, []);
    useEffect(() => cortar, [cortar]);
    // Otra lista = otra ruleta: nada queda apagado y un sorteo a medias se cancela.
    useEffect(() => { cortar(); setFuera([]); setVuelta(null); setGirando(false); }, [nombres, cortar]);

    /** Dibuja solo cuando cambia la lista o quién salió, no en cada cuadro del giro. */
    const dibujar = useCallback((canvas: HTMLCanvasElement | null) => {
        lienzo.current = canvas;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        const densidad = Math.max(3, Math.min(window.devicePixelRatio || 1, 4)), n = nombres.length;
        canvas.width = canvas.height = LADO * densidad;
        ctx.setTransform(densidad, 0, 0, densidad, 0, 0);
        canvas.style.transform = `rotate(${grados.current}deg)`;
        if (n < 2) return;
        const centro = LADO / 2, radio = centro - 4, porcion = (2 * Math.PI) / n, turnos = new Map(fuera.map((p, k) => [p, k + 1]));
        const letra = Math.max(7, Math.min(15, 230 / n));
        nombres.forEach((nombre, i) => {
            const desde = i * porcion - Math.PI / 2, turno = turnos.get(i);
            ctx.beginPath(); ctx.moveTo(centro, centro); ctx.arc(centro, centro, radio, desde, desde + porcion); ctx.closePath();
            ctx.fillStyle = turno ? "#334155" : colorDe(i, n); ctx.fill();
            if (n <= 120) { ctx.strokeStyle = "#0b1220"; ctx.lineWidth = n > 40 ? .5 : 1.5; ctx.stroke(); }
            if (n > 90) return; // con más, los nombres se montan: la lista de quienes salen los muestra completos
            ctx.save();
            ctx.translate(centro, centro); ctx.rotate(desde + porcion / 2);
            ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillStyle = turno ? "#cbd5e1" : "#0b1220"; ctx.font = `600 ${letra}px system-ui`;
            const texto = turno ? `${turno}.º ${nombre}` : nombre, tope = radio - 42;
            let corto = texto;
            while (corto.length > 2 && ctx.measureText(corto === texto ? corto : `${corto}…`).width > tope) corto = corto.slice(0, -1);
            ctx.fillText(corto === texto ? texto : `${corto.trimEnd()}…`, radio - 10, 0);
            ctx.restore();
        });
        ctx.beginPath(); ctx.arc(centro, centro, 16, 0, 2 * Math.PI); ctx.fillStyle = "#0b1220"; ctx.fill();
    }, [nombres, fuera]);

    /** Cuánto girar para que la porción `i` quede bajo el puntero, que está arriba. Cae entre el 15 % y el 85 % de ella. */
    const giroHacia = useCallback((i: number, n: number) => {
        const porcion = 360 / n, destino = i * porcion + porcion * (.15 + enteroSeguro(70) / 100), inicio = ((grados.current % 360) + 360) % 360;
        return (720 - destino - inicio) % 360;
    }, []);
    const mostrarTodo = useCallback((orden: number[], elegidos: string[], n: number) => {
        girarA(grados.current + giroHacia(orden[orden.length - 1]!, n));
        setFuera(orden); setGirando(false); setVuelta(null); setGanadores(elegidos);
        terminar.current(elegidos);
    }, [girarA, giroHacia]);

    /** Todos los ganadores se eligen al empezar. Sin `animar`, o con «reducir movimiento», el resultado sale al tiro. */
    const sortear = useCallback((cuantos: number, animar: boolean) => {
        const n = nombres.length, orden = posicionesSinRepetir(n, cuantos), elegidos = orden.map((i) => nombres[i]!);
        if (!elegidos.length) return;
        cortar();
        if (n < 2 || !animar || sinMovimiento()) { mostrarTodo(orden, elegidos, n); return; }
        const mia = sesion.current;
        enCurso.current = { orden, elegidos };
        setGirando(true); setGanadores([]); setFuera([]);
        const girar = (paso: number) => {
            setVuelta({ actual: paso + 1, total: orden.length });
            // El primer giro es el largo (4,5 a 6 s); los siguientes, más cortos para no hacer esperar.
            const vueltas = paso === 0 ? 8 + enteroSeguro(4) : 4 + enteroSeguro(3);
            const duracion = paso === 0 ? 4500 + enteroSeguro(1500) : orden.length > 8 ? 1800 + enteroSeguro(400) : 2800 + enteroSeguro(800);
            const desde = grados.current, recorrido = vueltas * 360 + giroHacia(orden[paso]!, n);
            let inicio: number | null = null;
            const mover = (ahora: number) => {
                if (mia !== sesion.current) return;
                inicio ??= ahora;
                const t = Math.min((ahora - inicio) / duracion, 1);
                girarA(desde + recorrido * (1 - (1 - t) ** 5));
                if (t < 1) { cuadro.current = requestAnimationFrame(mover); return; }
                cuadro.current = null;
                setFuera(orden.slice(0, paso + 1)); setGanadores(elegidos.slice(0, paso + 1));
                if (paso + 1 < orden.length) {
                    setVuelta({ actual: paso + 2, total: orden.length }); // el botón ya anuncia el giro que viene
                    pausa.current = window.setTimeout(() => { pausa.current = null; girar(paso + 1); }, 900);
                    return;
                }
                enCurso.current = null; setGirando(false); setVuelta(null);
                terminar.current(elegidos);
            };
            cuadro.current = requestAnimationFrame(mover);
        };
        girar(0);
    }, [nombres, cortar, girarA, giroHacia, mostrarTodo]);

    /** Corta los giros que faltan y muestra a todos. */
    const terminarYa = useCallback(() => {
        const e = enCurso.current;
        if (!e) return;
        cortar(); mostrarTodo(e.orden, e.elegidos, nombres.length);
    }, [cortar, mostrarTodo, nombres.length]);
    const limpiar = useCallback(() => { cortar(); setFuera([]); setGanadores([]); setVuelta(null); setGirando(false); }, [cortar]);

    return { dibujar, girando, ganadores, vuelta, sortear, terminarYa, limpiar };
}
