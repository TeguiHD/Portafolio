"use client";

import { memo, useId, useMemo, useState } from "react";
import { Astro } from "./Astro";
import { ECLIPSES, pasoEn, proximos, vistaEn, type DeSol, type Eclipse, type VistaLuna, type VistaSol } from "./cuenta";
import { dura, fechaCorta, hora, resumen, tramo, type Sitio } from "./texto";

const PRIMEROS = 8;
interface Linea { e: Eclipse; dibujo: VistaSol | VistaLuna; que: string; hora: string }
/** Los que se ven desde ahí. Quedan fuera los que casi no se notan. */
const deAqui = (s: Sitio, ahora: number): Linea[] => proximos(s, ahora, 200, ({ visto: v }) => v.clase !== "penumbral" && v.vista.tapado >= 0.01 && tramo(v)[1] > ahora).map(({ eclipse: e, visto: v }) => ({ e, dibujo: v.vista, que: resumen(v), hora: hora(v.mejor, s.zona) }));
/** Los de Sol que en alguna parte de la Tierra lo tapan entero o dejan un anillo, vistos desde el centro de la sombra. */
const delMundo = (s: Sitio, ahora: number): Linea[] => ECLIPSES.flatMap((e): Linea[] => {
    const p = e.de === "sol" && e.maximo > ahora ? pasoEn(e, e.maximo) : null; if (!p) return [];
    return [{ e, dibujo: vistaEn(e as DeSol, p, e.maximo), que: `${p.clase === "total" ? "El Sol entero" : "Anillo de Sol"}, ${dura(p.dura)}`, hora: hora(e.maximo, s.zona) }];
});

/** Los que vienen. Tocar uno lo muestra arriba, en el cielo y en el mapa. */
export const Proximos = memo(function Proximos({ sitio, en, ahora, puesto, alElegir }: { sitio: Sitio; en: string; ahora: number; puesto: string; alElegir: (e: Eclipse) => void }) {
    const id = useId(), [mundo, setMundo] = useState(false), [todos, setTodos] = useState(false), lineas = useMemo(() => (mundo ? delMundo : deAqui)(sitio, ahora), [mundo, sitio, ahora]);
    const hasta = Math.max(PRIMEROS, lineas.findIndex((x) => x.e.clave === puesto) + 1), ve = todos ? lineas : lineas.slice(0, hasta);
    return (
        <div className="ec-vienen">
            <h2 id={id}>Los que vienen</h2>
            <div className="ec-cuales" role="group" aria-labelledby={id}>
                <button type="button" aria-pressed={!mundo} onClick={() => setMundo(false)}>{en.replace(/^./, (c) => c.toUpperCase())}</button>
                <button type="button" aria-pressed={mundo} onClick={() => setMundo(true)}>En todo el mundo</button>
            </div>
            <ol>
                {ve.map((x) => (
                    <li key={x.e.clave}>
                        <button type="button" aria-current={x.e.clave === puesto || undefined} onClick={() => alElegir(x.e)}>
                            <Astro v={x.dibujo} /><span><b>{fechaCorta(x.e.maximo, sitio.zona)}</b><span>{x.que}</span></span><span className="ec-hora">{x.hora}</span>
                        </button>
                    </li>
                ))}
            </ol>
            {lineas.length > hasta || todos ? <button type="button" className="ec-todos" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? "Ver menos" : `Ver los ${lineas.length} que hay hasta 2075`}</button> : null}
        </div>
    );
});
