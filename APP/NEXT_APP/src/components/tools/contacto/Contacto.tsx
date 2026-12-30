"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ToolPageHeader } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Accion, Campo, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { enLista, traeLista } from "@/lib/tools/contacto/billetera";
import { diceBilletera, diceDominio, diceNumero, type Dicho } from "@/lib/tools/contacto/dice";
import type { FichaDominio } from "@/lib/tools/contacto/dominio.server";
import { queEs } from "@/lib/tools/contacto/entrada";
import { partirDominio } from "@/lib/tools/dominio-parecidos";
import "@/components/tools/chile/chile.css";
import "./contacto.css";

const SLUG = "quien-me-contacta";
type Fase = { t: "nada" } | { t: "espera" } | { t: "listo"; de: string; d: Dicho } | { t: "falla"; que: string };

async function pideFicha(dominio: string, signal: AbortSignal): Promise<FichaDominio> {
    const r = await fetch("/api/tools/contacto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dominio }), signal }), j = (await r.json().catch(() => null)) as (FichaDominio & { error?: string }) | null;
    if (!r.ok || !j) throw new Error(j?.error ?? "No se pudo consultar. Prueba de nuevo."); return j;
}

export function Contacto() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG);
    const [texto, setTexto] = useState(""), [fase, setFase] = useState<Fase>({ t: "nada" }), corta = useRef<AbortController | null>(null);
    useEffect(() => () => corta.current?.abort(), []);

    const revisa = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault(); corta.current?.abort(); const c = corta.current = new AbortController(), hoy = Date.now();
        // Se lee del campo: si alguien escribió antes de que la página despertara, su texto está ahí y no en el estado.
        const dado = String(new FormData(e.currentTarget).get("quien") ?? ""), q = queEs(dado, hoy), pone = (f: Fase) => { if (!c.signal.aborted) setFase(f); };
        if (q.t === "nada") { pone({ t: "falla", que: dado.trim() ? "No reconozco eso. Pega un teléfono con su código, un correo, la dirección de un sitio o una billetera." : "Escribe o pega lo que quieras revisar." }); return; }
        trackImmediate("process", { type: q.t });
        if (q.t === "numero") { pone({ t: "listo", de: q.n.escrito, d: diceNumero(q.n) }); return; }
        pone({ t: "espera" });
        try {
            if (q.t === "billetera") { const l = await traeLista(c.signal); pone({ t: "listo", de: q.dir, d: diceBilletera(q.red, enLista(q.dir, l), l.fecha) }); return; }
            const host = q.t === "correo" ? q.dominio : q.host, dominio = partirDominio(host)!.dominio;
            pone({ t: "listo", de: host, d: diceDominio({ host, dominio, correo: q.t === "correo", hoy, ficha: await pideFicha(host, c.signal) }) });
        } catch (x) { pone({ t: "falla", que: x instanceof Error && x.message && !(x instanceof TypeError) && !/^\d+$/.test(x.message) ? x.message : "No se pudo consultar. Revisa tu conexión." }); }
    };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "¿Quién me contacta?"} />;

    const entrada = (
        <>
            <LadoCabecera titulo="Quién te escribió o llamó" />
            <form className="qm-forma" onSubmit={(e) => void revisa(e)} noValidate>
                <Campo htmlFor="qm-quien" etiqueta="Teléfono, correo, sitio o billetera"><input id="qm-quien" name="quien" className="cl-entrada" type="text" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" aria-describedby="qm-aviso" aria-invalid={fase.t === "falla" || undefined} /></Campo>
                <div className="md-fila-acciones"><Accion principal type="submit">Revisar</Accion></div>
            </form>
            <p id="qm-aviso" className="cl-estado cl-mal" role="alert">{fase.t === "falla" ? fase.que : ""}</p>
            <p className="cl-nota">De un correo o un sitio solo viaja el dominio, lo que va después de la arroba. Un teléfono o una billetera se revisan aquí mismo.</p>
        </>
    );
    const resultado = fase.t === "listo" ? (
        <>
            <LadoCabecera titulo="Lo que se sabe" />
            {fase.d.titulo.startsWith(fase.de) ? null : <p className="qm-revisado">{fase.de}</p>}
            <div className="qm-forma" role="status">
                <h3 className="qm-titulo">{fase.d.titulo}</h3>
                <ul className="qm-lineas">{fase.d.lineas.map((l) => <li key={l}>{l}</li>)}</ul>
            </div>
            {fase.d.enlace ? <p className="qm-enlace"><a href={fase.d.enlace.url} target="_blank" rel="noopener noreferrer">{fase.d.enlace.texto}</a></p> : null}
            {fase.d.nota ? <p className="cl-nota">{fase.d.nota}</p> : null}
        </>
    ) : (
        <>
            <LadoCabecera titulo={fase.t === "espera" ? "Consultando…" : "Qué te dice"} />
            <ul className="dn-lectura">
                <li>De un teléfono: el país y para qué se usa ese tipo de número en Chile.</li>
                <li>De un correo o un sitio: si es el de una empresa conocida o uno que se le parece, y desde cuándo existe.</li>
                <li>De una billetera: si está en la lista de sanciones de Estados Unidos.</li>
            </ul>
            <p className="cl-nota">No dice quién es la persona.</p>
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="¿Quién me contacta?" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
