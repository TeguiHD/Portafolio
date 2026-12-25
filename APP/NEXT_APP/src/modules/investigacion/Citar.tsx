"use client";

import { useState } from "react";
import { apa, bibtex, fechaApa, type Cita } from "./citas";

/** «Para citarlo»: la cita a la vista y dos botones que la copian. Si el navegador no deja copiar, muestra el texto para hacerlo a mano. */
export function Citar({ cita }: { cita: Cita }) {
    const [aviso, setAviso] = useState(""), [aMano, setAMano] = useState("");
    const copiar = async (formato: "APA" | "BibTeX") => {
        const texto = formato === "APA" ? apa(cita) : bibtex(cita);
        try { await navigator.clipboard.writeText(texto); setAMano(""); setAviso(`Cita en ${formato} copiada`); }
        catch { setAMano(texto); setAviso("El navegador no dejó copiar. Aquí está para copiarla a mano:"); }
    };
    return (
        <>
            <h3>Para citarlo</h3>
            <p>Lopetegui, N. ({fechaApa(cita.fecha)}). <cite>{cita.titulo}</cite> devnico.cl. <span>{cita.url}</span></p>
            <div className="inv-copiar"><button type="button" onClick={() => void copiar("APA")}>Copiar en APA</button><button type="button" onClick={() => void copiar("BibTeX")}>Copiar en BibTeX</button><span role="status">{aviso}</span></div>
            {aMano && <pre className="inv-a-mano" tabIndex={0}>{aMano}</pre>}
        </>
    );
}
