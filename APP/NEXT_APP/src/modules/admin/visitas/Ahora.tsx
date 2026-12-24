"use client";

import { useEffect, useState } from "react";
import type { EnElSitio } from "./datos";
import { EQUIPOS, nombrePais, nombreRuta, rato } from "./nombres";

const TOPE = 6;
/** Quién está mirando el sitio en este momento. Se vuelve a pedir cada 15 segundos, solo con esta pestaña a la vista. */
export function Ahora({ inicial, herramientas }: { inicial: EnElSitio[]; herramientas: [string, string][] }) {
    const [lista, setLista] = useState(inicial), nombres = new Map(herramientas);
    useEffect(() => {
        let vivo = true;
        const pedir = async () => {
            if (document.visibilityState !== "visible") return;
            const r = await fetch("/api/analytics/ahora", { cache: "no-store" }).catch(() => null), d = r?.ok ? ((await r.json().catch(() => null)) as { lista?: EnElSitio[] } | null) : null;
            if (vivo && d?.lista) setLista(d.lista);
        };
        const reloj = setInterval(() => void pedir(), 15_000), alVolver = () => void pedir();
        document.addEventListener("visibilitychange", alVolver);
        return () => { vivo = false; clearInterval(reloj); document.removeEventListener("visibilitychange", alVolver); };
    }, []);
    return (
        <section className="vi-ahora" data-hay={lista.length ? "" : undefined} aria-label="Ahora en el sitio">
            <p role="status">{lista.length === 0 ? "Nadie en el sitio ahora" : lista.length === 1 ? "Una persona en el sitio" : `${lista.length} personas en el sitio`}</p>
            {lista.length ? <ul>{lista.slice(0, TOPE).map((v, i) => <li key={`${v.ruta}-${i}`}><b>{nombreRuta(v.ruta, nombres)}</b> desde {[v.ciudad, v.pais && v.pais !== "CL" ? nombrePais(v.pais) : null].filter(Boolean).join(", ") || (v.pais ? nombrePais(v.pais) : "un lugar sin identificar")}{v.equipo ? `, en ${(EQUIPOS[v.equipo] ?? v.equipo).toLowerCase()}` : ""}, hace {rato(v.desde)}</li>)}{lista.length > TOPE ? <li>y {lista.length - TOPE} más</li> : null}</ul> : null}
        </section>
    );
}
