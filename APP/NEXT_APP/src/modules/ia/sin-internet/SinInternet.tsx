"use client";

import { useEffect, useRef, useState } from "react";
import type { SlugIA } from "@/lib/ia";
import { megas } from "../comun";
import { dejarListo, faltan, quitar, sePuede } from "./guardar";

/** Lo que un caso carga recién al usarse (no al abrir la página): hay que traerlo antes para que también quede guardado. */
const PRECARGAR: Partial<Record<SlugIA, () => Promise<unknown>>> = {
    "letra-chica": () => Promise.all([import("../letra-chica/pesos.json"), import("pdfjs-dist/legacy/build/pdf.mjs"), import("jszip")]),
    subraya: () => Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), import("jszip")]),
    titere: () => Promise.all([import("../titere/cara"), import("@mediapipe/tasks-vision")]),
    "sin-manos": () => Promise.all([import("../titere/cara"), import("@mediapipe/tasks-vision")]),
};
const NO_DEJA = "Este navegador no deja guardar páginas (pasa en algunas ventanas privadas).";
type Estado = { t: "no" } | { t: "bajando"; listo: number; total: number } | { t: "si" } | { t: "error"; mensaje: string };

/** «Dejar listo sin internet»: una línea bajo el caso. El peso se sabe de antes, así que nada se mueve al cargar. */
export function SinInternet({ caso, bytes }: { caso: SlugIA; bytes: number }) {
    const [estado, setEstado] = useState<Estado>({ t: "no" });
    const corte = useRef<AbortController | null>(null);
    useEffect(() => {
        let vivo = true;
        if (sePuede()) void faltan(caso).then((f) => { if (vivo && !f.length) setEstado({ t: "si" }); }).catch(() => {});
        return () => { vivo = false; corte.current?.abort(); };
    }, [caso]);
    const dejar = async () => {
        if (!sePuede()) return setEstado({ t: "error", mensaje: NO_DEJA });
        const c = (corte.current = new AbortController());
        try {
            await dejarListo(caso, PRECARGAR[caso], c.signal, (listo, total) => { if (!c.signal.aborted) setEstado({ t: "bajando", listo, total }); });
            if (!c.signal.aborted) setEstado({ t: "si" });
        } catch (e) {
            if (c.signal.aborted) return;
            const n = (e as DOMException)?.name;
            setEstado({ t: "error", mensaje: n === "QuotaExceededError" ? "No queda espacio para guardarlo en este navegador." : n === "NotSupportedError" || n === "SecurityError" ? NO_DEJA : "Se cortó la descarga. Lo que alcanzó a bajar queda para el próximo intento." });
        }
    };
    const sacar = async () => { await quitar(caso).catch(() => {}); setEstado({ t: "no" }); };
    return (
        <div className="ia-sin-red" role="group" aria-label="Usarlo sin internet">
            <p role="status">
                {estado.t === "si" ? "Listo para usarse sin internet en este navegador."
                    : estado.t === "bajando" ? `Dejándolo listo: ${megas(estado.listo)} de ${megas(estado.total)}`
                        : estado.t === "error" ? <span className="ia-error">{estado.mensaje}</span>
                            : `También funciona sin internet, si lo dejas guardado (${megas(bytes)}).`}
            </p>
            {estado.t === "bajando" && <progress max={estado.total} value={estado.listo} aria-label="Descarga para usarlo sin internet" />}
            {estado.t === "si" ? <button type="button" onClick={() => void sacar()}>Quitarlo</button>
                : estado.t === "bajando" ? <button type="button" onClick={() => { corte.current?.abort(); setEstado({ t: "no" }); }}>Cancelar</button>
                    : <button type="button" onClick={() => void dejar()}>{estado.t === "error" ? "Intentar de nuevo" : "Dejarlo listo"}</button>}
        </div>
    );
}
