"use client";

import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import { Maqueta } from "@/modules/barrio/Maqueta";
import { Letrero } from "@/modules/letrero/Letrero";
import "./herramientas.css";

export interface Familia { id: string; tools: { slug: string; name: string; description: string }[] }

/** El nombre de cada familia y su cajón en la ferretería (la pieza de la maqueta y el color de su etiqueta). */
const CAJON: Record<string, { nombre: string; pieza: string; color: string; icono: string }> = {
    "imágenes": { nombre: "Imágenes", pieza: "cajon:imagenes", color: "#1c7d76", icono: "M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9h.01" },
    documentos: { nombre: "Documentos", pieza: "cajon:documentos", color: "#a4552f", icono: "M7 3.5h7l4 4V20.5H7zM14 3.5v4h4M10 12.5h5M10 16h5" },
    "generación": { nombre: "Generación", pieza: "cajon:generacion", color: "#4d61b3", icono: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6h-6v-2" },
    "conversión": { nombre: "Conversión", pieza: "cajon:conversion", color: "#b05c16", icono: "M4 9h14l-4-4M20 15H6l4 4" },
    chile: { nombre: "Chile", pieza: "cajon:chile", color: "#bd3233", icono: "m12 3.5 2.5 5.4 5.9.7-4.4 4 1.2 5.8L12 16.5l-5.2 2.9L8 13.6l-4.4-4 5.9-.7Z" },
    productividad: { nombre: "Productividad", pieza: "cajon:productividad", color: "#2a74a8", icono: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M12 7.5V12l3 2" },
    seguridad: { nombre: "Seguridad", pieza: "cajon:seguridad", color: "#66781f", icono: "M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3" },
    redes: { nombre: "Redes", pieza: "cajon:redes", color: "#8a448a", icono: "M6 12h.01M18 6h.01M18 18h.01M7.6 11.2 16.4 6.8M7.6 12.8l8.8 4.4" },
};

/** La ferretería: un cajón por familia. Se abre tocándolo en la maqueta o en la fila de etiquetas, que es lo mismo con teclado. */
export function CajonesHerramientas({ familias, total }: { familias: Familia[]; total: number }) {
    const [sel, setSel] = useState(0), [golpe, setGolpe] = useState<{ pieza: string; golpe: number } | null>(null), [senalada, setSenalada] = useState<string | null>(null);
    const abrir = (k: number, enMaqueta = true) => { setSel(k); if (enMaqueta) setGolpe((g) => ({ pieza: CAJON[familias[k]!.id]!.pieza, golpe: (g?.golpe ?? 0) + 1 })); };
    const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const k = (sel + d + familias.length) % familias.length; abrir(k);
        e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[k]?.focus();
    };
    return (
        <section id="herramientas" className="par" data-parada="" aria-labelledby="he-titulo">
            <div className="ancho">
                <div className="par-rejilla">
                    <div className="par-texto">
                        <Letrero id="he-titulo" lineas={[`${total} herramientas`, "gratis, sin cuenta"]} tope={92} className="par-titulo" />
                        <p>Cada cajón es una familia. Ábrelo y usa lo que necesites: casi todo se procesa en tu propio equipo, y cuando no es así, la herramienta lo dice.</p>
                        <form className="he-buscar" action="/herramientas" role="search">
                            <label htmlFor="he-q">¿Qué necesitas hacer?</label>
                            <div><input id="he-q" name="q" type="search" placeholder="Comprimir una foto, calcular IVA…" autoComplete="off" enterKeyHint="search" /><button className="boton lleno" type="submit">Buscar</button></div>
                        </form>
                    </div>
                    <Maqueta nombre="ferreteria" className="par-maqueta" acciona={golpe} senalada={senalada}
                        onPieza={(id) => { const k = familias.findIndex((f) => CAJON[f.id]!.pieza === id); if (k >= 0) abrir(k, false); }} />
                </div>
                <div className="he-cajones" role="tablist" aria-label="Familias de herramientas" onKeyDown={teclas}>
                    {familias.map((f, k) => {
                        const c = CAJON[f.id]!;
                        return (
                            <button key={f.id} id={`he-tab-${k}`} type="button" role="tab" aria-selected={k === sel} aria-controls={`he-panel-${k}`} tabIndex={k === sel ? 0 : -1} style={{ "--c": c.color } as React.CSSProperties}
                                onClick={() => abrir(k)} onPointerEnter={() => setSenalada(c.pieza)} onPointerLeave={() => setSenalada(null)}>
                                <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d={c.icono} /></svg>
                                <span>{c.nombre}</span><small>{f.tools.length}</small>
                            </button>
                        );
                    })}
                </div>
                {familias.map((f, k) => (
                    <div key={f.id} id={`he-panel-${k}`} className="he-panel" role="tabpanel" aria-labelledby={`he-tab-${k}`} hidden={k !== sel}>
                        <ul>{f.tools.map((t) => <li key={t.slug}><Link href={`/herramientas/${t.slug}`} prefetch={false}><b>{t.name}</b><span>{t.description}</span></Link></li>)}</ul>
                    </div>
                ))}
                <p className="par-fin"><Link className="enlace-ir" href="/herramientas">Ver todas las herramientas</Link></p>
            </div>
        </section>
    );
}
