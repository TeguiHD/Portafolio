"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { PDFDocument } from "@cantoo/pdf-lib";
import { Accion } from "@/components/tools/mesa/MesaDos";
import { ErrorPdf } from "@/lib/tools/pdf/liviano";
import { abrirVista, pintarPagina, type Vista } from "./vista";

export interface DocAbierto { id: string; nombre: string; bytes: Uint8Array; doc: PDFDocument; vista: Vista; paginas: number }
interface Espera { nombre: string; mal: boolean; responder: (clave: string | null) => void }

let cuenta = 0;
export const nuevoId = () => `d${++cuenta}`;

/** Abre PDF uno por uno. Si alguno pide contraseña, `espera` trae el nombre para mostrar el formulario (PedirClave). */
export function useAbrirPdf() {
    const [espera, setEspera] = useState<Espera | null>(null), vivos = useRef(new Set<Vista>()), desmontado = useRef(false);
    useEffect(() => { const v = vivos.current; desmontado.current = false; return () => { desmontado.current = true; for (const x of v) void x.loadingTask.destroy(); }; }, []);
    /** Null si no se pudo (dañado) o si se canceló la contraseña. */
    const abrir = useCallback(async (archivo: File): Promise<DocAbierto | "danado" | null> => {
        const { abrirPdf } = await import("@/lib/tools/pdf/documento");
        const bytes = new Uint8Array(await archivo.arrayBuffer());
        let clave: string | undefined, mal = false;
        for (;;) {
            try {
                const doc = await abrirPdf(bytes, clave), vista = await abrirVista(bytes, clave);
                if (desmontado.current) { void vista.loadingTask.destroy(); return null; }
                vivos.current.add(vista);
                return { id: nuevoId(), nombre: archivo.name, bytes, doc, vista, paginas: doc.getPageCount() };
            } catch (e) {
                if (!(e instanceof ErrorPdf) || e.falla === "danado") return "danado";
                mal = e.falla === "clave-mala";
                const dada = await new Promise<string | null>((responder) => setEspera({ nombre: archivo.name, mal, responder }));
                setEspera(null);
                if (dada === null) return null;
                clave = dada;
            }
        }
    }, []);
    const cerrar = useCallback((d: DocAbierto) => { vivos.current.delete(d.vista); void d.vista.loadingTask.destroy(); }, []);
    return { abrir, cerrar, espera };
}

export function PedirClave({ espera }: { espera: Espera }) {
    const [clave, setClave] = useState("");
    const enviar = (e: FormEvent) => { e.preventDefault(); if (clave) { espera.responder(clave); setClave(""); } };
    return (
        <form className="do-clave" onSubmit={enviar}>
            <label htmlFor="do-clave">{espera.nombre} pide una contraseña para abrirse</label>
            <div><input id="do-clave" className="cl-entrada cl-chica" type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} aria-invalid={espera.mal || undefined} aria-describedby="do-clave-aviso" autoFocus /><Accion principal type="submit" disabled={!clave}>Abrir</Accion><Accion onClick={() => espera.responder(null)}>Cancelar</Accion></div>
            <p id="do-clave-aviso" className={espera.mal ? "cl-mal" : "cl-nota"} role="status">{espera.mal ? "Esa no es la contraseña." : "Se usa aquí mismo para abrir el archivo; no se guarda ni se envía."}</p>
        </form>
    );
}

/** Una página en chico. Se dibuja recién cuando se acerca a la pantalla: un PDF de 300 hojas no se dibuja entero. */
export function Miniatura({ vista, pagina, giro = 0, ancho = 220 }: { vista: Vista; pagina: number; giro?: number; ancho?: number }) {
    const caja = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        const el = caja.current; if (!el) return;
        let vigente = true;
        const ojo = new IntersectionObserver((es) => {
            if (!es.some((e) => e.isIntersecting)) return;
            ojo.disconnect();
            void pintarPagina(vista, pagina + 1, ancho, document.createElement("canvas")).then((c) => { if (vigente) { c.setAttribute("aria-hidden", "true"); el.replaceChildren(c); el.dataset.lista = ""; } }).catch(() => { if (vigente) el.dataset.mala = ""; });
        }, { rootMargin: "400px" });
        ojo.observe(el);
        return () => { vigente = false; ojo.disconnect(); };
    }, [vista, pagina, ancho]);
    return <span className="do-mini" ref={caja} style={{ rotate: `${giro}deg` }} />;
}

export const peso = (b: number) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1000)).toLocaleString("es-CL")} KB` : `${(b / 1e6).toLocaleString("es-CL", { maximumFractionDigits: 1 })} MB`);
export const cuantas = (n: number, una: string, varias: string) => `${n.toLocaleString("es-CL")} ${n === 1 ? una : varias}`;
