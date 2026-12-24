"use client";

import { usePathname } from "next/navigation";

/** La frase del módulo va solo en su resumen: cada sección ya abre con la suya y en el teléfono tapaba el contenido. */
export function BajadaPostulaciones() {
    if (usePathname() !== "/admin/jobs") return null;
    return <p className="mt-3 max-w-[60ch] text-base text-[var(--mut)]">Encuentra ofertas, entiende qué piden de verdad y sigue cada proceso hasta la oferta.</p>;
}
