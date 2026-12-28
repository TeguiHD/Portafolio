"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCopiar } from "@/lib/tools/copiar";
import { fechaChile } from "./comun/fecha";
import { almacenSeguro } from "./comun/marcador";
import { leerRetos, rachaDe, RETOS, textoRetos, type Dias } from "./comun/retos";

const Ampolleta = () => (
    <svg viewBox="0 0 40 64" aria-hidden="true" focusable="false">
        <path className="rt-casquillo" d="M15 6h10v11H15z" />
        <path className="rt-vidrio" d="M15 17c0 6-8 9-8 20a13 13 0 0 0 26 0c0-11-8-14-8-20Z" />
        <path className="rt-hilo" d="M15 38c1.5-6 4-6 5 0 1-6 3.5-6 5 0" />
    </svg>
);

/** Los siete retos de hoy: una guirnalda que se enciende a medida que los resuelves. Lo hecho se lee del navegador. */
export function RetosDelDia() {
    const [hoy, setHoy] = useState(""), [dias, setDias] = useState<Dias>({}), { copiado, copiar } = useCopiar();
    useEffect(() => {
        const leer = () => { setHoy(fechaChile()); setDias(leerRetos(almacenSeguro())); };
        // Al volver con «atrás» la página puede salir de la memoria del navegador tal como estaba.
        const mirar = () => { if (!document.hidden) leer(); };
        leer(); addEventListener("pageshow", leer); addEventListener("storage", leer); document.addEventListener("visibilitychange", mirar);
        return () => { removeEventListener("pageshow", leer); removeEventListener("storage", leer); document.removeEventListener("visibilitychange", mirar); };
    }, []);
    const hechos = dias[hoy] ?? {}, n = RETOS.filter((r) => hechos[r.slug]).length, racha = hoy ? rachaDe(dias, hoy) : 0;
    const mandar = async () => {
        const text = textoRetos(dias, hoy, location.origin);
        if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ text }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
        void copiar(text, "retos");
    };
    return (
        <div className="rt" data-completa={n === RETOS.length || undefined}>
            <div className="rt-tira">
                {[0, 1].map((k) => <svg key={k} className="rt-cable" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4Q500 58 1000 4" /></svg>)}
                <ul>
                    {RETOS.map((r, i) => {
                        const hecho = hechos[r.slug];
                        return (
                            <li key={r.slug} style={{ "--i": i } as React.CSSProperties} data-hecho={hecho ? "" : undefined}>
                                <Link href={`/juegos/${r.slug}?reto#jugar`} prefetch={false}>
                                    <Ampolleta />
                                    <strong>{r.nombre}</strong>
                                    <span>{hecho ?? r.que}</span>
                                    {hecho ? <span className="pt-anuncio">, resuelto</span> : null}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
            <p className="rt-pie">
                <span>{n === RETOS.length ? "Encendiste los siete. Mañana hay otros." : racha > 1 ? `Llevas ${racha} días seguidos${n ? "" : ". Resuelve uno hoy para no cortar la racha"}.` : "Cambian a medianoche y son iguales para todo el mundo."}</span>
                {n ? <button type="button" className="boton linea" onClick={() => void mandar()}>{copiado === "retos" ? "Copiado" : "Compartir"}</button> : null}
            </p>
        </div>
    );
}
