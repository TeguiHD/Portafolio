"use client";

import { useEffect, useState } from "react";
import { noContar, pideNoContar } from "./propio";

/** En la página de privacidad: quien no quiera sumar a las cifras del sitio lo decide aquí, en este navegador. */
export function BotonNoContar() {
    const [fuera, setFuera] = useState<boolean | null>(null), [fallo, setFallo] = useState(false);
    useEffect(() => { const id = requestAnimationFrame(() => setFuera(pideNoContar())); return () => cancelAnimationFrame(id); }, []);
    return (
        <p className="lg-decide">
            <button type="button" aria-pressed={fuera === true} disabled={fuera === null} onClick={() => { const si = !fuera; if (noContar(si)) { setFuera(si); setFallo(false); } else setFallo(true); }}>{fuera ? "Volver a contar mis visitas" : "No contar mis visitas"}</button>
            <span role="status">{fallo ? "Tu navegador no deja guardar la preferencia." : fuera ? "Listo: este navegador ya no se cuenta." : ""}</span>
        </p>
    );
}
