"use client";

import { useCallback, useEffect, useState } from "react";
import type { Tarjeta } from "@/lib/repaso/calendario";
import { guardar, mazos as leerMazos, quitarMazo, quitarTarjeta, tarjetas as leerTarjetas, type Mazo } from "@/lib/repaso/mazo";

/** Los mazos guardados en este navegador. La pantalla cambia primero y se escribe detrás; si no se pudo escribir, `mal` lo dice. */
export function useMazos() {
    const [mazos, setMazos] = useState<Mazo[] | null>(null), [tarjetas, setTarjetas] = useState<Tarjeta[]>([]), [mal, setMal] = useState(false);
    useEffect(() => { let vivo = true; Promise.all([leerMazos(), leerTarjetas()]).then(([m, t]) => { if (vivo) { setTarjetas(t); setMazos(m.sort((x, y) => y.creado - x.creado)); } }, () => { if (vivo) { setMal(true); setMazos([]); } }); return () => { vivo = false; }; }, []);
    const escribir = useCallback((p: Promise<unknown>) => { p.then(() => setMal(false), () => setMal(true)); }, []);
    const poner = useCallback((m: readonly Mazo[], l: readonly Tarjeta[]) => {
        const ids = new Set(l.map((x) => x.id)), suyos = new Set(m.map((x) => x.id));
        setTarjetas((t) => [...t.filter((x) => !ids.has(x.id)), ...l]); setMazos((t) => [...m, ...(t ?? []).filter((x) => !suyos.has(x.id))].sort((x, y) => y.creado - x.creado)); escribir(guardar(m, l));
    }, [escribir]);
    const sacar = useCallback((id: string) => { setTarjetas((t) => t.filter((x) => x.id !== id)); escribir(quitarTarjeta(id)); }, [escribir]);
    const borrar = useCallback((id: string) => { setMazos((m) => (m ?? []).filter((x) => x.id !== id)); setTarjetas((t) => t.filter((x) => x.mazo !== id)); escribir(quitarMazo(id)); }, [escribir]);
    return { mazos, tarjetas, mal, poner, sacar, borrar };
}
