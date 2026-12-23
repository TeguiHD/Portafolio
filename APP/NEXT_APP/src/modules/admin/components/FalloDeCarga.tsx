"use client";

import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

/** El motivo de una carga que falló, en palabras. `que` va con su artículo: «los mensajes». */
export function motivoDeFallo(estado: number | null, que: string): string {
    if (estado === 429) return "Hiciste muchas consultas seguidas. Espera un minuto.";
    if (estado === 401) return "Tu sesión terminó. Vuelve a entrar para verlo.";
    if (estado === 403) return `Tu cuenta no tiene permiso para ver ${que}.`;
    return estado === null ? `No se pudieron cargar ${que}. Revisa tu conexión.` : `No se pudieron cargar ${que}.`;
}

/** Lo que se muestra en lugar de los datos cuando no llegaron: nunca ceros ni «no hay nada». */
export function FalloDeCarga({ children, alReintentar, className }: { children: string; alReintentar: () => void; className?: string }) {
    return (
        <p role="alert" className={cn("flex flex-wrap items-center gap-x-2 text-sm text-[var(--error)]", className)}>
            <AlertTriangle size={16} aria-hidden="true" className="shrink-0" />
            {children}
            <button type="button" onClick={alReintentar} className="min-h-10 max-sm:min-h-11 rounded px-2 font-semibold text-[var(--txt)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--acento)]">Reintentar</button>
        </p>
    );
}
