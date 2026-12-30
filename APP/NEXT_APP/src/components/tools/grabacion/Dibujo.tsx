"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { curva, sonido } from "@/lib/tools/grabacion/doppler";
import type { Medido } from "@/lib/tools/grabacion/escucha";

/** `rgb(…)` o `#rrggbb`, a tres números. */
const tres = (c: string) => (c.startsWith("#") ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : (c.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number));

/** El sonido en el tiempo, con la línea que el avión dibuja al pasar encima: se ve si calza o no. */
export function Dibujo({ m: { paso, dibujo: d }, va, dura, alIr }: { m: Medido; va: number; dura: number; alIr: (s: number) => void }) {
    const lienzo = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const c = lienzo.current, g = c?.getContext("2d"); if (!c || !g) return;
        const pinta = () => {
            const [r, v, b] = tres(getComputedStyle(c).color), im = g.createImageData(d.T, d.alto);
            for (let t = 0; t < d.T; t++) for (let y = 0; y < d.alto; y++) { const o = ((d.alto - 1 - y) * d.T + t) * 4; im.data[o] = r!; im.data[o + 1] = v!; im.data[o + 2] = b!; im.data[o + 3] = d.px[t * d.alto + y]!; }
            g.putImageData(im, 0, 0);
        };
        c.width = d.T; c.height = d.alto; pinta();
        const o = new MutationObserver(pinta); o.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-tema", "style"] }); return () => o.disconnect();
    }, [d]);
    const lineas = useMemo(() => [1, 2, 3].map((h) => {
        const p: string[] = []; for (let t = 0; t < d.T; t += 2) { const [s] = curva(d.t0 + t * d.dt - paso.tc, paso.V, paso.R / paso.V, sonido(15)), y = (Math.log(paso.f0 * h) + s - d.de) / (d.a - d.de); if (y >= 0 && y <= 1) p.push(`${p.length ? "L" : "M"}${t} ${((1 - y) * 100).toFixed(2)}`); }
        return p.join("");
    }), [d, paso]);
    const parte = (s: number) => Math.min(1, Math.max(0, (s - d.t0) / (d.T * d.dt)));
    return (
        <figure className="pg-dibujo" style={{ "--va": parte(va), "--pasa": parte(paso.tc) } as CSSProperties}>
            <div className="pg-lienzo" onClick={(e) => { const c = e.currentTarget.getBoundingClientRect(); alIr(Math.min(dura || Infinity, d.t0 + ((e.clientX - c.left) / c.width) * d.T * d.dt)); }}>
                <canvas ref={lienzo} aria-hidden="true" />
                <svg viewBox={`0 0 ${d.T} 100`} preserveAspectRatio="none" aria-hidden="true">{lineas.map((l, i) => <path key={i} d={l} vectorEffect="non-scaling-stroke" />)}</svg>
            </div>
            <figcaption>El tono del motor: agudo cuando se acerca, grave cuando se aleja. La línea es la que dejaría un avión con esa velocidad y a esa distancia.</figcaption>
        </figure>
    );
}
