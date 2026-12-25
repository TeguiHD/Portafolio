"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FALTA_IDENTIDAD } from "@/lib/identidad";
import { pedirIdentidad } from "@/modules/admin/confirmar/identidad";
import type { ApunteEntero, ApunteGuardado } from "./datos.server";
import type { TipoApunte } from "./texto";

export interface Campos { titulo?: string; texto?: string; url?: string | null; tipo?: TipoApunte; etiquetas?: string[]; fijado?: boolean; archivado?: boolean; reservado?: boolean; clientId?: string | null; conservar?: boolean }
export type Estado = { que: "al-dia" | "pendiente" | "guardando" | "sin-red" | "cambio" } | { que: "error"; error: string };

const PAUSA = 1000, REINTENTO = 8000;

/**
 * Guarda solo, un segundo después de dejar de escribir, de a un envío y en orden. Lo que falla vuelve a la cola: sin conexión se
 * reintenta, y si el apunte cambió en otra parte se detiene hasta que la persona decida.
 */
export function useGuardado(inicial: ApunteEntero, alGuardar: (a: ApunteGuardado) => void) {
    const revision = useRef(inicial.revision), otra = useRef(0), cola = useRef<Campos>({}), enviando = useRef(false), reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [estado, setEstado] = useState<Estado>({ que: "al-dia" }), avisar = useRef(alGuardar), mandarRef = useRef<() => Promise<void>>(async () => {});
    useEffect(() => { avisar.current = alGuardar; });

    const mandar = useCallback(async () => {
        clearTimeout(reloj.current);
        if (enviando.current || !Object.keys(cola.current).length || otra.current) return;
        const va = cola.current, luego = (ms: number) => { reloj.current = setTimeout(() => void mandarRef.current(), ms); }; cola.current = {}; enviando.current = true; setEstado({ que: "guardando" });
        try {
            const r = await fetch(`/api/admin/apuntes/${inicial.id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...va, revision: revision.current }) });
            const d = await r.json().catch(() => ({})) as { apunte?: ApunteGuardado; error?: string; codigo?: string; revision?: number };
            if (r.ok && d.apunte) { revision.current = d.apunte.revision; avisar.current(d.apunte); if (Object.keys(cola.current).length) { setEstado({ que: "pendiente" }); luego(PAUSA); } else setEstado({ que: "al-dia" }); return; }
            cola.current = { ...va, ...cola.current };
            if (r.status === 409 && d.revision) { otra.current = d.revision; setEstado({ que: "cambio" }); }
            else if (r.status === 428 && d.codigo === FALTA_IDENTIDAD) {
                if (await pedirIdentidad("dejar de reservar este apunte")) luego(0); else { delete cola.current.reservado; setEstado({ que: "al-dia" }); avisar.current({ ...inicial, revision: revision.current }); }
            } else if (r.status === 429 || r.status >= 500) { setEstado({ que: "sin-red" }); luego(REINTENTO); }
            else setEstado({ que: "error", error: d.error ?? "No se pudo guardar." });
        } catch { cola.current = { ...va, ...cola.current }; setEstado({ que: "sin-red" }); luego(REINTENTO); } finally { enviando.current = false; }
    }, [inicial]);
    useEffect(() => { mandarRef.current = mandar; }, [mandar]);

    /** Anota un cambio. Los que son un toque (fijar, archivar) van al momento; lo escrito espera una pausa. */
    const cambiar = useCallback((c: Campos, ya = false) => {
        cola.current = { ...cola.current, ...c }; if (otra.current) return;
        setEstado({ que: "pendiente" }); clearTimeout(reloj.current); reloj.current = setTimeout(() => void mandarRef.current(), ya ? 0 : PAUSA);
    }, []);
    /** Quedarse con lo de aquí: se guarda encima, y lo de la otra parte queda entre las versiones. */
    const imponer = useCallback(() => { revision.current = otra.current; otra.current = 0; cola.current = { ...cola.current, conservar: true }; void mandarRef.current(); }, []);

    useEffect(() => {
        const alVolver = () => void mandarRef.current(), alEsconder = () => { if (document.visibilityState === "hidden") void mandarRef.current(); };
        const alSalir = (e: BeforeUnloadEvent) => { if (enviando.current || Object.keys(cola.current).length) { void mandarRef.current(); e.preventDefault(); } };
        addEventListener("online", alVolver); addEventListener("beforeunload", alSalir); document.addEventListener("visibilitychange", alEsconder);
        return () => { removeEventListener("online", alVolver); removeEventListener("beforeunload", alSalir); document.removeEventListener("visibilitychange", alEsconder); void mandarRef.current(); };
    }, []);
    return { estado, cambiar, imponer, guardarYa: useCallback(() => void mandarRef.current(), []) };
}
