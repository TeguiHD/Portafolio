"use client";

import { useEffect, useRef, useState } from "react";
import { abrirVista, pintarPagina, type Vista } from "@/components/tools/documentos/vista";
import { leerPagina } from "./documentos";
import type { Tramo } from "./pasajes";

/** Los PDF abiertos para mostrar sus hojas: uno por archivo, mientras dure la página. */
const abiertos = new WeakMap<Blob, Promise<Vista>>();
const vistaDe = (pdf: Blob) => { let v = abiertos.get(pdf); if (!v) { v = pdf.arrayBuffer().then((b) => abrirVista(new Uint8Array(b))); v.catch(() => abiertos.delete(pdf)); abiertos.set(pdf, v); } return v; };

interface Marca { x: number; y: number; ancho: number; alto: number }

/** La hoja del PDF con la frase marcada encima, en el lugar donde está. `pagina` parte en 0. */
export function Hoja({ pdf, nombre, pagina, tramo }: { pdf: Blob; nombre: string; pagina: number; tramo: Tramo }) {
    const caja = useRef<HTMLDivElement>(null), [hoja, setHoja] = useState<{ marcas: Marca[]; de: number; total: number } | "error" | null>(null);
    const { de, a } = tramo;
    useEffect(() => {
        const el = caja.current; if (!el) return;
        let vigente = true;
        void (async () => {
            try {
                const vista = await vistaDe(pdf), p = await vista.getPage(pagina + 1), { trozos } = await leerPagina(p), v = p.getViewport({ scale: 1 }), marcas: Marca[] = [];
                for (const t of trozos) {
                    const desde = Math.max(t.de, de), hasta = Math.min(t.a, a); if (hasta <= desde) continue;
                    // El trozo parte en (e, f) y avanza en la dirección de la letra: sirve también para una hoja girada.
                    const [m0, m1, m2, m3, e, f] = t.matriz as [number, number, number, number, number, number], lx = Math.hypot(m0, m1) || 1, ly = Math.hypot(m2, m3) || 1, largo = t.a - t.de;
                    const x0 = t.ancho * (desde - t.de) / largo, x1 = t.ancho * (hasta - t.de) / largo, esquinas = [[x0, -0.24], [x1, -0.24], [x0, 0.92], [x1, 0.92]].map(([x, y]) => v.convertToViewportPoint(e + (m0 / lx) * x! + (m2 / ly) * y! * t.alto, f + (m1 / lx) * x! + (m3 / ly) * y! * t.alto) as [number, number]);
                    const xs = esquinas.map((q) => q[0]), ys = esquinas.map((q) => q[1]), x = Math.min(...xs), y = Math.min(...ys);
                    marcas.push({ x: x / v.width * 100, y: y / v.height * 100, ancho: (Math.max(...xs) - x) / v.width * 100, alto: (Math.max(...ys) - y) / v.height * 100 });
                }
                const lienzo = await pintarPagina(vista, pagina + 1, Math.round(Math.min(1400, Math.max(320, el.clientWidth) * Math.min(3, devicePixelRatio || 1))));
                if (!vigente) return;
                lienzo.setAttribute("role", "img"); lienzo.setAttribute("aria-label", `Página ${pagina + 1} de ${nombre}, con la frase marcada`);
                el.querySelector("canvas")?.remove(); el.prepend(lienzo);
                setHoja({ marcas, de: pagina + 1, total: vista.numPages });
            } catch { if (vigente) setHoja("error"); }
        })();
        return () => { vigente = false; };
    }, [pdf, nombre, pagina, de, a]);
    return (
        <figure className="su-hoja">
            <div className="su-papel" ref={caja}>{hoja && hoja !== "error" && hoja.marcas.map((m, i) => <span key={i} aria-hidden="true" style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.ancho}%`, height: `${m.alto}%` }} />)}</div>
            <figcaption>{hoja === "error" ? "No se pudo dibujar esta hoja." : hoja ? `Página ${hoja.de} de ${hoja.total}` : `Abriendo la página ${pagina + 1}`}</figcaption>
        </figure>
    );
}
