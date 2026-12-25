"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

/** El nombre de lo que se está viendo (un cliente, un contrato), para que las migas no digan «Detalle». */
let puesto: { ruta: string; nombre: string } | null = null;
const oyentes = new Set<() => void>(), avisar = () => { for (const f of oyentes) f(); };
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

export function useMigaDe(ruta: string): string | null {
    const p = useSyncExternalStore(suscribir, () => puesto, () => null);
    return p?.ruta === ruta ? p.nombre : null;
}

/** Va en la página, con el nombre ya leído de la base. */
export function Miga({ nombre }: { nombre: string }) {
    const ruta = usePathname();
    useEffect(() => { puesto = { ruta, nombre }; avisar(); return () => { puesto = null; avisar(); }; }, [ruta, nombre]);
    return null;
}
