"use client";

import { useEffect, useRef, useState } from "react";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import type { LecturaIA } from "@/services/empleos/lectura";
import { LecturaHecha } from "./LecturaHecha";
import { pedir, TRASPASO } from "./pedir";

const TOPE = 30_000;
/** Pegar el CV y el aviso, y leer la respuesta. Nada queda guardado: ni aquí ni en el servidor. */
export function Leer({ quedan: alPartir, deTantas }: { quedan: number; deTantas: number }) {
    const [cv, setCv] = useState(""), [aviso, setAviso] = useState(""), [quedan, setQuedan] = useState(alPartir), [lectura, setLectura] = useState<LecturaIA | null>(null), [leyendo, setLeyendo] = useState(false), [abriendo, setAbriendo] = useState(false);
    const [mal, setMal] = useState<{ texto: string; campo?: string } | null>(null), [dicho, setDicho] = useState(""), archivo = useRef<HTMLInputElement>(null), eCv = useRef<HTMLTextAreaElement>(null), eAviso = useRef<HTMLTextAreaElement>(null), resultado = useRef<HTMLDivElement>(null);
    useEffect(() => {
        try {
            const t = JSON.parse(sessionStorage.getItem(TRASPASO) ?? "null") as { cv?: unknown; aviso?: unknown } | null; sessionStorage.removeItem(TRASPASO);
            // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage solo existe en el navegador
            if (typeof t?.cv === "string" && typeof t.aviso === "string") { setCv(t.cv.slice(0, TOPE)); setAviso(t.aviso.slice(0, TOPE)); }
        } catch { /* sin permiso de almacenamiento: se pega a mano */ }
    }, []);
    const abrir = async (f: File | undefined) => {
        if (!f || abriendo) return; setAbriendo(true); setDicho(`Leyendo ${f.name}…`);
        try { const { abrirDocumento } = await import("@/modules/ia/subraya/documentos"), d = await abrirDocumento(f, f.name); setCv(d.paginas.join("\n").slice(0, TOPE)); setDicho(""); setMal(null); }
        catch { setDicho("Ese archivo no se pudo leer. Copia el texto de tu CV y pégalo aquí."); } finally { setAbriendo(false); }
    };
    const leer = async () => {
        const falla = (texto: string, campo?: string) => { setMal({ texto, campo }); (campo === "aviso" ? eAviso : campo === "cv" ? eCv : null)?.current?.focus(); };
        if (cv.trim().length < 80) { falla("Pega tu CV completo.", "cv"); return; }
        if (aviso.trim().length < 80) { falla("Pega el aviso completo.", "aviso"); return; }
        setMal(null); setLeyendo(true); const r = await pedir<{ lectura: LecturaIA; quedan: number }>("/api/plan/leer", { cv, aviso }); setLeyendo(false);
        if (r.ok) { setLectura(r.d.lectura); setQuedan(r.d.quedan); requestAnimationFrame(() => resultado.current?.focus()); } else falla(r.error, r.campo);
    };
    const de = (c: string) => (mal?.campo === c ? { "aria-invalid": true, "aria-describedby": `leer-${c}-mal` } as const : {}), error = (c: string) => (mal?.campo === c ? <p className="pl-mal" id={`leer-${c}-mal`}>{mal.texto}</p> : null);
    return (
        <MesaDos etiqueta="Leer mi CV frente a un aviso" entrada={
            <>
                <LadoCabecera titulo="Tu CV"><Accion disabled={abriendo} onClick={() => archivo.current?.click()}>Abrir PDF o Word</Accion><Accion disabled={!cv} onClick={() => { setCv(""); setDicho(""); }}>Borrar</Accion></LadoCabecera>
                <input ref={archivo} type="file" name="cv" accept=".pdf,.docx,.txt,application/pdf,text/plain" className="sr-only" tabIndex={-1} aria-label="Elegir el archivo de tu CV" onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = ""; }} />
                <textarea ref={eCv} className="md-texto pl-texto" aria-label="Tu CV" value={cv} maxLength={TOPE} placeholder="Pega aquí el texto de tu CV, o abre el archivo." {...de("cv")} onChange={(e) => { setCv(e.target.value); setMal(null); }} />
                <p className="cl-estado" role="status">{dicho}</p>{error("cv")}
                <LadoCabecera titulo="El aviso"><Accion disabled={!aviso} onClick={() => setAviso("")}>Borrar</Accion></LadoCabecera>
                <textarea ref={eAviso} className="md-texto pl-texto" aria-label="El aviso de trabajo" value={aviso} maxLength={TOPE} placeholder="Copia el aviso entero desde el portal y pégalo aquí." {...de("aviso")} onChange={(e) => { setAviso(e.target.value); setMal(null); }} />
                {error("aviso")}
            </>
        } resultado={
            <>
                <LadoCabecera titulo="La lectura"><Accion principal disabled={leyendo || !quedan} onClick={() => void leer()}>{leyendo ? "Leyendo…" : lectura ? "Leer de nuevo" : "Leer con IA"}</Accion></LadoCabecera>
                <p className="cl-estado" role="status">{leyendo ? "Está leyendo tu CV frente al aviso. Tarda entre 10 y 50 segundos." : ""}</p>
                <div role="alert">{mal && !mal.campo ? <p className="pl-mal">{mal.texto}</p> : null}</div>
                <div ref={resultado} tabIndex={-1} aria-label="Respuesta" role="group" className="pl-resultado" aria-busy={leyendo}>
                    {lectura ? <LecturaHecha lectura={lectura} /> : leyendo ? null : <p className="cl-nota">{quedan ? "Pega tu CV y el aviso, y pide la lectura." : "Ya usaste las lecturas de este mes. El día 1 parten de nuevo."}</p>}
                </div>
                <Estado partes={[`Quedan ${quedan} de ${deTantas} lecturas este mes`, "No se guarda: copia lo que te sirva antes de cerrar"]} />
            </>
        } />
    );
}
