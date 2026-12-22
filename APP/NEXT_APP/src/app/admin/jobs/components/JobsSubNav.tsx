"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const TABS = [
    { href: "/admin/jobs", label: "Resumen" },
    { href: "/admin/jobs/portales", label: "Buscar" },
    { href: "/admin/jobs/search", label: "Guardadas" },
    { href: "/admin/jobs/analysis", label: "Análisis" },
    { href: "/admin/jobs/pipeline", label: "Seguimiento" },
    { href: "/admin/jobs/sueldos", label: "Sueldos" },
    { href: "/admin/jobs/empresas", label: "Empresas" },
    { href: "/admin/jobs/aprender", label: "Aprender" },
];

export function JobsSubNav() {
    const pathname = usePathname(), activa = useRef<HTMLAnchorElement>(null), franja = useRef<HTMLElement>(null);
    // En celular la pestaña actual puede quedar fuera de la franja: se corre solo la franja, no la página.
    useEffect(() => { const a = activa.current, f = franja.current; if (a && f) f.scrollLeft = a.offsetLeft - (f.clientWidth - a.offsetWidth) / 2; }, [pathname]);
    return (
        <nav ref={franja} aria-label="Secciones de postulaciones" className="relative overflow-x-auto border-b border-[var(--linea)] [scrollbar-width:thin]">
            <ul className="flex min-w-max items-stretch gap-1">
                {TABS.map((tab) => {
                    const esta = tab.href === "/admin/jobs" ? pathname === tab.href : pathname.startsWith(tab.href);
                    return (
                        <li key={tab.href} className="flex">
                            <Link ref={esta ? activa : undefined} href={tab.href} aria-current={esta ? "page" : undefined}
                                className="-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-[var(--mut)] transition-colors duration-150 hover:text-[var(--txt)] aria-[current=page]:border-[var(--acento)] aria-[current=page]:text-[var(--txt)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--acento)]">
                                {tab.label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
