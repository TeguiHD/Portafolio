"use client";

import { useState } from "react";
import { LIMITES, limpiarTexto } from "@/lib/amigo-secreto/validar";
import { Globo, type Especie } from "./Personaje";

/** Los deseos de quien mira: el globo que verá quien le regala y el campo para cambiarlos. */
export function MisDeseos({ grupo, inicial, cara }: { grupo: string; inicial: string; cara: { especie: Especie; color: string } }) {
    const [guardado, setGuardado] = useState(inicial);
    const [borrador, setBorrador] = useState(inicial);
    const [estado, setEstado] = useState("");
    const [enviando, setEnviando] = useState(false);
    const limpio = limpiarTexto(borrador, LIMITES.deseos, true);

    async function guardar(e: React.FormEvent) {
        e.preventDefault();
        setEnviando(true);
        setEstado("");
        try {
            const r = await fetch(`/api/amigo-secreto/grupos/${grupo}/deseos`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ deseos: borrador }) });
            if (r.status === 204) { setGuardado(limpio); setBorrador(limpio); setEstado("Guardado."); }
            else setEstado(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "No se pudo guardar. Prueba de nuevo.");
        } catch {
            setEstado("No se pudo guardar. Revisa tu conexión y prueba de nuevo.");
        } finally {
            setEnviando(false);
        }
    }

    return (
        <>
            <Globo cara={cara} mio>
                <p className="as-quien">Tus deseos, para quien te regala</p>
                {guardado ? <p className="as-texto">{guardado}</p> : <p>Todavía no escribes tus deseos.</p>}
            </Globo>
            <form className="as-campo" onSubmit={(e) => { void guardar(e); }}>
                <label htmlFor="as-deseos">Tus deseos</label>
                <textarea id="as-deseos" rows={3} maxLength={LIMITES.deseos} value={borrador} aria-describedby="as-deseos-ayuda as-deseos-cuenta"
                    placeholder="Libros, algo para la casa, un color que te guste…" onChange={(e) => { setBorrador(e.target.value); setEstado(""); }} />
                <div className="as-acciones">
                    <p id="as-deseos-ayuda" className="as-meta">Solo los ve quien te regala.</p>
                    <p id="as-deseos-cuenta" className="as-meta">{borrador.length} de {LIMITES.deseos}</p>
                    <button type="submit" className="as-boton" data-principal disabled={enviando || limpio === guardado}>{enviando ? "Guardando…" : "Guardar"}</button>
                </div>
                <p id="as-deseos-estado" role="status" className="as-meta">{estado}</p>
            </form>
        </>
    );
}
