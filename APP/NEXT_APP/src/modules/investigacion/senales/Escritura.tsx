"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { comparar, medir, type Trazo } from "./trazo";

/** Escribir dos veces lo mismo y ver qué se repite: la forma, el ritmo, la presión. Las muestras viven en esta pestaña. */
const num = (x: number, d = 1) => new Intl.NumberFormat("es-CL", { maximumFractionDigits: d }).format(x);
function trazar(c: CanvasRenderingContext2D, t: Trazo, hasta = Infinity) {
    for (let i = 1; i < t.length && t[i].t <= hasta; i++) {
        c.lineWidth = 1.5 + 5 * (t[i].p ?? 0.35);
        c.beginPath(); c.moveTo(t[i - 1].x, t[i - 1].y); c.lineTo(t[i].x, t[i].y); c.stroke();
    }
}
export function Escritura() {
    const lienzo = useRef<HTMLCanvasElement>(null), actual = useRef<Trazo[]>([]), lapiz = useRef<number | null>(null), cuadro = useRef(0);
    const [muestras, setMuestras] = useState<Trazo[][]>([]);
    const [hay, setHay] = useState(false);

    const preparar = () => {
        const l = lienzo.current!, c = l.getContext("2d")!, d = devicePixelRatio || 1;
        l.width = l.clientWidth * d; l.height = l.clientHeight * d;
        c.setTransform(d, 0, 0, d, 0, 0); c.lineCap = "round"; c.strokeStyle = getComputedStyle(l).color;
        return c;
    };
    useEffect(() => {
        const r = new ResizeObserver(() => { const c = preparar(); actual.current.forEach((t) => trazar(c, t)); });
        r.observe(lienzo.current!);
        return () => { r.disconnect(); cancelAnimationFrame(cuadro.current); };
    }, []);
    const bajar = (e: PointerEvent<HTMLCanvasElement>) => {
        if (lapiz.current !== null || e.button > 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        lapiz.current = e.pointerId; cancelAnimationFrame(cuadro.current);
        actual.current.push([]); mover(e); setHay(true);
    };
    const mover = (e: PointerEvent<HTMLCanvasElement>) => {
        if (lapiz.current !== e.pointerId) return;
        const b = e.currentTarget.getBoundingClientRect(), k = e.currentTarget.clientWidth / b.width, t = actual.current[actual.current.length - 1];
        // Un lápiz informa más puntos que cuadros tiene la pantalla: vienen agrupados en el mismo evento.
        const todos = e.nativeEvent.getCoalescedEvents?.() ?? [];
        for (const x of todos.length ? todos : [e.nativeEvent]) t.push({ x: (x.clientX - b.left) * k, y: (x.clientY - b.top) * k, t: x.timeStamp, p: x.pointerType === "pen" ? x.pressure : null });
        const c = e.currentTarget.getContext("2d")!;
        trazar(c, t.slice(-(todos.length + 2)));
    };
    const subir = (e: PointerEvent<HTMLCanvasElement>) => { if (lapiz.current === e.pointerId) lapiz.current = null; };
    const limpiar = () => { cancelAnimationFrame(cuadro.current); actual.current = []; setHay(false); preparar(); };
    const guardar = () => { setMuestras((m) => [...m, actual.current].slice(-6)); limpiar(); };
    const repetir = (m: Trazo[]) => {
        limpiar();
        const t0 = m[0][0].t, fin = m[m.length - 1].at(-1)!.t, quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
        let inicio = 0;
        const paso = (t: number) => {
            inicio ||= t;
            const hasta = quieto ? Infinity : t0 + t - inicio, c = preparar();
            m.forEach((x) => trazar(c, x, hasta));
            if (hasta < fin) cuadro.current = requestAnimationFrame(paso);
        };
        cuadro.current = requestAnimationFrame(paso);
    };
    return (
        <div className="se-escritura">
            <canvas ref={lienzo} className="se-papel" aria-label="Papel para escribir con lápiz, dedo o mouse" role="img" onPointerDown={bajar} onPointerMove={mover} onPointerUp={subir} onPointerCancel={subir} />
            <div className="hm-botones">
                <button type="button" className="boton lleno" disabled={!hay} onClick={guardar}>Guardar esta muestra</button>
                <button type="button" className="boton linea chico" disabled={!hay} onClick={limpiar}>Borrar el papel</button>
                {muestras.length > 0 && <button type="button" className="boton linea chico" onClick={() => setMuestras([])}>Borrar las muestras</button>}
            </div>
            {muestras.length === 0 ? <p className="hm-nota">Escribe una palabra corta, guárdala y escríbela otra vez. Después pídele a alguien que intente imitarla.</p> : (
                <div className="hm-tabla"><table>
                    <thead><tr><td /><th scope="col">Duración</th><th scope="col">En el aire</th><th scope="col">Trazos</th><th scope="col">Presión</th><th scope="col">Frente a la primera</th><td /></tr></thead>
                    <tbody>{muestras.map((m, i) => {
                        const x = medir(m), c = i ? comparar(muestras[0], m) : null;
                        return (
                            <tr key={i}><th scope="row">Muestra {i + 1}</th><td>{num(x.duracion / 1000, 2)} s</td><td>{num(x.enElAire / 1000, 2)} s</td><td>{x.trazos}</td><td>{x.presion === null ? "sin dato" : `${num(x.presion * 100, 0)} %`}</td>
                                <td>{c ? `la forma se separa ${num(c.forma * 100)} % y el ritmo ${num(c.ritmo * 100, 0)} %` : "es la referencia"}</td><td><button type="button" onClick={() => repetir(m)}>Ver cómo se escribió</button></td></tr>
                        );
                    })}</tbody>
                </table></div>
            )}
        </div>
    );
}
