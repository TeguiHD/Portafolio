import Link from "next/link";
import type { ReactNode } from "react";
import { TITULO } from "@/app/admin/jobs/estilos";
import { RANGOS } from "./datos";

export const numero = new Intl.NumberFormat("es-CL");
export const cien = (n: number, de: number) => (de > 0 ? Math.round((n / de) * 100) : 0);
const NOMBRES: Record<number, string> = { 1: "Hoy", 7: "7 días", 30: "30 días", 90: "90 días" };
export const DETALLE: Record<number, string> = { 1: "hoy", 7: "los últimos 7 días", 30: "los últimos 30 días", 90: "los últimos 90 días" };

/** Título de la sección y su rango. El rango va en la dirección: se puede guardar y compartir. */
export function Cabecera({ titulo, children, dias, ruta, otros = {} }: { titulo: string; children: ReactNode; dias: number; ruta: string; otros?: Record<string, string> }) {
    return (
        <header className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div><h1 className="ad-titulo">{titulo}</h1><p className="mt-1 max-w-[62ch] text-[15px] text-[var(--mut)]">{children}</p></div>
            <nav aria-label="Rango de fechas" className="vi-rango">{RANGOS.map((d) => <Link key={d} href={`${ruta}?${new URLSearchParams({ ...otros, dias: String(d) })}`} aria-current={d === dias ? "true" : undefined} scroll={false}>{NOMBRES[d]}</Link>)}</nav>
        </header>
    );
}

export function Seccion({ id, titulo, nota, children, className = "" }: { id: string; titulo: string; nota?: ReactNode; children: ReactNode; className?: string }) {
    return <section aria-labelledby={id} className={`min-w-0 ${className}`}><h2 id={id} className={TITULO}>{titulo}</h2>{nota ? <p className="m-0 mt-0.5 max-w-[62ch] text-[13.5px] text-[var(--mut)]">{nota}</p> : null}<div className="mt-2 border-t border-[var(--linea)]">{children}</div></section>;
}

export interface Barra { clave: string; nombre: ReactNode; detalle?: ReactNode; n: number; /** Lo que va a la derecha; si falta, la cifra. */ dice?: ReactNode; href?: string }
/** Una lista ordenada con su barra. `total` es el 100 %; sin él, manda la mayor. */
export function Barras({ filas, total, vacio, porciento = true }: { filas: Barra[]; total?: number; vacio: string; porciento?: boolean }) {
    const tope = total ?? Math.max(1, ...filas.map((f) => f.n));
    if (!filas.length) return <p className="vi-vacio">{vacio}</p>;
    return (
        <ul className="vi-barras">
            {filas.map((f) => (
                <li key={f.clave}>
                    <p><span>{f.href ? <Link href={f.href}>{f.nombre}</Link> : f.nombre}{f.detalle ? <small>{f.detalle}</small> : null}</span><b>{f.dice ?? <>{numero.format(f.n)}{porciento && total ? <i>{cien(f.n, total)}&nbsp;%</i> : null}</>}</b></p>
                    <s aria-hidden="true"><i style={{ inlineSize: `${Math.min(100, Math.max(f.n ? 1.5 : 0, (f.n / Math.max(1, tope)) * 100))}%` }} /></s>
                </li>
            ))}
        </ul>
    );
}

export function Cifras({ nombre, lista }: { nombre: string; lista: [etiqueta: string, valor: ReactNode, detalle?: ReactNode][] }) {
    return <dl aria-label={nombre} className="vi-cifras" style={{ "--n": lista.length } as React.CSSProperties}>{lista.map(([t, v, d]) => <div key={t}><dt>{t}</dt><dd>{v}{d ? <small>{d}</small> : null}</dd></div>)}</dl>;
}
