"use client";

import { useEffect, useState } from "react";
import { noContar, pideNoContar } from "@/modules/medidas/propio";

/** Este navegador es de quien administra el sitio: por defecto no suma (lo deja marcado el armazón del panel). */
export function NoContarme() {
    const [fuera, setFuera] = useState<boolean | null>(null);
    useEffect(() => { const id = requestAnimationFrame(() => setFuera(pideNoContar())); return () => cancelAnimationFrame(id); }, []);
    return (
        <footer className="vi-pie">
            <label><input type="checkbox" checked={fuera ?? true} disabled={fuera === null} onChange={(e) => { const si = e.target.checked; if (noContar(si)) setFuera(si); }} />No contar lo que hago yo en este navegador</label>
            <p>No se cuentan robots ni pruebas automáticas. La ubicación es aproximada: <a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB‑IP</a>.</p>
        </footer>
    );
}
