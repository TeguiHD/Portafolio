"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export interface Pestana { nombre: string; href: string }

/**
 * Secciones de un módulo del panel en una sola fila (Finanzas, Postulaciones). Son páginas, no pestañas ARIA: por eso
 * es un `nav` con enlaces. La primera es la portada del módulo y solo se marca cuando la ruta es exactamente esa.
 * En el teléfono la fila se desliza, y los bordes se desvanecen donde queda más por ver (`.ad-pestanas`).
 */
export function Pestanas({ etiqueta, secciones, className = "" }: { etiqueta: string; secciones: readonly Pestana[]; className?: string }) {
    const ruta = usePathname() ?? "", franja = useRef<HTMLUListElement>(null), portada = secciones[0]?.href;
    const actual = (href: string) => ruta === href || (href !== portada && ruta.startsWith(`${href}/`));
    // La actual puede quedar fuera de la vista: se corre solo la fila, nunca la página.
    useEffect(() => {
        const f = franja.current, a = f?.querySelector<HTMLElement>("[aria-current]");
        if (f && a) f.scrollLeft += a.getBoundingClientRect().left - f.getBoundingClientRect().left - (f.clientWidth - a.offsetWidth) / 2;
    }, [ruta]);
    return (
        <nav aria-label={etiqueta} className={`border-b border-[var(--linea)] ${className}`}>
            <ul ref={franja} className="ad-pestanas">
                {secciones.map((s) => (
                    <li key={s.href}><Link href={s.href} aria-current={actual(s.href) ? "page" : undefined}>{s.nombre}</Link></li>
                ))}
            </ul>
        </nav>
    );
}
