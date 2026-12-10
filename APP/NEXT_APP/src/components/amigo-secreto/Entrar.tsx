"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { leerFragmento } from "@/lib/amigo-secreto/enlaces";

const NO_SIRVE = "Este enlace no sirve o el grupo ya se borró.";

/**
 * Canjea el secreto del enlace. Lo primero es sacarlo de la barra de direcciones (y del historial); después viaja una
 * sola vez, en el cuerpo de un POST, y la sesión queda en una cookie.
 */
export function Entrar() {
    const router = useRouter();
    const [mensaje, setMensaje] = useState("Abriendo tu enlace…");
    const [fallo, setFallo] = useState(false);
    const hecho = useRef(false);

    useEffect(() => {
        const procesar = () => {
            const fragmento = leerFragmento(window.location.hash);
            history.replaceState(null, "", "/amigo-secreto/entrar");
            const canjear = async () => {
                if (!fragmento) throw new Error(NO_SIRVE);
                const r = await fetch("/api/amigo-secreto/entrar", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ secreto: `${fragmento.tipo}.${fragmento.secreto}` }),
                });
                const cuerpo = (await r.json().catch(() => null)) as { grupo?: string; error?: string } | null;
                if (!r.ok || !cuerpo?.grupo) throw new Error(cuerpo?.error ?? NO_SIRVE);
                router.replace(`/amigo-secreto/${cuerpo.grupo}`);
            };
            canjear().catch((e: unknown) => {
                setFallo(true);
                // Un fallo de red llega como TypeError: no se muestra su texto en inglés.
                setMensaje(e instanceof TypeError ? "No se pudo abrir el enlace. Revisa tu conexión y vuelve a abrirlo." : e instanceof Error && e.message ? e.message : NO_SIRVE);
            });
        };
        // Otro enlace pegado en esta misma pestaña solo cambia el #: no recarga la página.
        const alCambiar = () => { setFallo(false); setMensaje("Abriendo tu enlace…"); procesar(); };
        if (!hecho.current) { hecho.current = true; procesar(); }
        window.addEventListener("hashchange", alCambiar);
        return () => window.removeEventListener("hashchange", alCambiar);
    }, [router]);

    return (
        <>
            <p role="status" className="as-meta as-grande">{mensaje}</p>
            {fallo ? (
                <div className="as-acciones">
                    <Link className="as-boton" data-principal href="/herramientas/amigo-secreto">Crear un amigo secreto</Link>
                    <Link className="as-boton" href="/amigo-secreto">Mis amigos secretos</Link>
                </div>
            ) : null}
        </>
    );
}
