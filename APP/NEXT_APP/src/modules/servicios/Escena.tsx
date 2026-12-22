"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Maqueta } from "@/modules/barrio/Maqueta";
import { EsquinaViva } from "@/modules/esquina/EsquinaViva";
import { sinMovimiento } from "@/lib/movimiento";

const TAMANOS = "(max-width: 900px) 92vw, 640px";

/** Lo que se levanta en cada servicio, en el orden de SERVICIOS: la tienda y la oficina de la esquina, y la ferretería. */
export function EscenaServicio({ figura }: { figura: number }) {
    return <div className="sv-escena">{figura === 2 ? <Maqueta nombre="ferreteria" sizes={TAMANOS} /> : <EsquinaViva sel={figura} sizes={TAMANOS} />}</div>;
}

/**
 * El índice de servicios: al señalar o enfocar uno se enciende su local en la esquina, y al tocar un local se marca su servicio. Sin cursor (celular) va cambiando
 * solo cada 5 s mientras la lista está a la vista, salvo con «menos movimiento».
 */
export function ListaServicios({ servicios }: { servicios: { slug: string; nombre: string; pregunta: string }[] }) {
    const [sel, setSel] = useState(0);
    const caja = useRef<HTMLDivElement>(null), atento = useRef(false);
    useEffect(() => {
        const c = caja.current;
        if (!c || matchMedia("(hover: hover)").matches) return;
        let enVista = false;
        const ojo = new IntersectionObserver((es) => { enVista = es[es.length - 1]!.isIntersecting; }, { threshold: 0.3 });
        ojo.observe(c);
        const id = setInterval(() => { if (enVista && !atento.current && !document.hidden && !sinMovimiento()) setSel((s) => (s + 1) % servicios.length); }, 5000);
        return () => { clearInterval(id); ojo.disconnect(); };
    }, [servicios.length]);
    const elegir = (k: number) => { atento.current = true; setSel(k); };

    return (
        <div className="sv-indice" ref={caja}>
            <ul className="sv-filas" onPointerLeave={() => { atento.current = false; }}>
                {servicios.map((s, k) => (
                    <li key={s.slug} data-activa={k === sel ? "" : undefined}>
                        <Link href={`/servicios/${s.slug}`} onPointerEnter={() => elegir(k)} onFocus={() => elegir(k)} onBlur={() => { atento.current = false; }}>
                            <span className="sv-fila-nombre">{s.nombre}</span>
                            <span className="sv-fila-pregunta">{s.pregunta}</span>
                        </Link>
                    </li>
                ))}
            </ul>
            <div className="sv-escena"><EsquinaViva sel={sel} onElegir={elegir} sizes={TAMANOS} /></div>
        </div>
    );
}
