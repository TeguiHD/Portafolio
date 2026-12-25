"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Search } from "lucide-react";

/** El campo de la página Buscar: busca al dejar de escribir y deja la dirección lista para guardarla o volver atrás. */
export function Campo({ q, en }: { q: string; en: string }) {
    const router = useRouter(), [v, setV] = useState(q), [buscando, empezar] = useTransition(), pedido = useRef(q);
    useEffect(() => {
        const t = v.trim(); if (t === pedido.current) return;
        const id = setTimeout(() => { pedido.current = t; empezar(() => router.replace(t ? `/admin/buscar?${new URLSearchParams({ q: t, ...(en ? { en } : {}) })}` : "/admin/buscar", { scroll: false })); }, 300);
        return () => clearTimeout(id);
    }, [v, en, router]);
    return (
        <form action="/admin/buscar" role="search" className="bu-campo" aria-busy={buscando || undefined} onSubmit={(e) => e.preventDefault()}>
            <Search size={20} aria-hidden="true" />
            <input type="search" name="q" value={v} onChange={(e) => setV(e.target.value)} aria-label="Buscar en todo el panel" placeholder="Nombre, folio, monto o fecha" autoComplete="off" spellCheck={false} enterKeyHint="search" autoFocus={!q} />
        </form>
    );
}
