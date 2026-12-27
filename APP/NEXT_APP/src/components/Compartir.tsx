"use client";

import { useEffect, useRef, useState } from "react";

const TEXTOS = {
    es: { boton: "Compartir", listo: "Enlace copiado", mano: "Copia el enlace a mano:" },
    en: { boton: "Share", listo: "Link copied", mano: "Copy the link by hand:" },
};

/**
 * Compartir la página: en el teléfono abre las aplicaciones del equipo y en el computador copia el enlace. Sin botones de
 * redes ni código de terceros. La dirección va escrita (no se lee de la barra) para no llevar parámetros de quien comparte.
 */
export function Compartir({ ruta, titulo, idioma = "es" }: { ruta: string; titulo: string; idioma?: "es" | "en" }) {
    const t = TEXTOS[idioma], url = `https://devnico.cl${ruta}`;
    const [estado, setEstado] = useState<"" | "listo" | "mano">(""), reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(reloj.current), []);
    const compartir = async () => {
        clearTimeout(reloj.current);
        if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
            try { await navigator.share({ title: titulo, url }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
        }
        try { await navigator.clipboard.writeText(url); setEstado("listo"); reloj.current = setTimeout(() => setEstado(""), 3000); } catch { setEstado("mano"); }
    };
    return (
        <span className="compartir">
            <button type="button" onClick={() => void compartir()}>{t.boton}</button>
            <span role="status">{estado === "listo" ? t.listo : estado === "mano" ? `${t.mano} ${url}` : ""}</span>
        </span>
    );
}
