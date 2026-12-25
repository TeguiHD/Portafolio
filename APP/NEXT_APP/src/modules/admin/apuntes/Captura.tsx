"use client";

import { useId, useState } from "react";
import type { ApunteEntero } from "./datos.server";
import { TOPES, capturar } from "./texto";

const COMO = { NOTA: "nota", ENLACE: "enlace", CODIGO: "código" } as const;

/** La caja para anotar: de lo escrito salen el título, el enlace y las etiquetas, y se dice antes de guardar. */
export function Captura({ inicial = "", clientId, alGuardar, foco = false }: { inicial?: string; clientId?: string; alGuardar: (a: ApunteEntero) => void; foco?: boolean }) {
    const [v, setV] = useState(inicial), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false), id = useId();
    const c = v.trim() ? capturar(v) : null;
    async function guardar() {
        if (!c || ocupado) return;
        setOcupado(true); setError("");
        try {
            const r = await fetch("/api/admin/apuntes", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ escrito: v, clientId }) }), d = await r.json() as { apunte?: ApunteEntero; error?: string };
            if (!r.ok || !d.apunte) { setError(d.error ?? "No se pudo guardar. Lo escrito sigue aquí."); return; }
            setV(""); alGuardar(d.apunte);
        } catch { setError("Sin conexión. Lo escrito sigue aquí: guarda de nuevo cuando vuelva."); } finally { setOcupado(false); }
    }
    return (
        <form className="ap-captura" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
            <label htmlFor={id}>Anota algo, pega un enlace o un comando</label>
            <textarea id={id} value={v} maxLength={TOPES.texto} rows={3} autoFocus={foco} aria-describedby={`${id}-p`} onChange={(e) => setV(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void guardar(); } }} />
            <div>
                <p id={`${id}-p`} role={error ? "alert" : undefined} data-error={error ? "" : undefined}>{error || (c ? <>Se guarda como {COMO[c.tipo]}{c.titulo ? <>: «{c.titulo.length > 60 ? `${c.titulo.slice(0, 59)}…` : c.titulo}»</> : null}{c.etiquetas.length ? <>, con {c.etiquetas.map((e) => `#${e}`).join(" ")}</> : null}</> : "La primera línea es el título. Con #etiqueta lo agrupas.")}</p>
                <button type="submit" className="ap-principal" disabled={!c || ocupado}>{ocupado ? "Guardando…" : "Guardar"}</button>
            </div>
        </form>
    );
}
