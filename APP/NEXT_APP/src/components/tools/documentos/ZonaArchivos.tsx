"use client";

import { useEffect, useId, useRef, useState } from "react";
import { registrarReceptor } from "@/components/tools/ImageDropzone";
import { BYTES_CABECERA, formatoPorBytes } from "@/lib/tools/firmas-imagen";
import { convierteSolo, heicAJpg } from "@/lib/tools/heic";

export type Clase = "pdf" | "imagen";
export interface Recibido { archivo: File; clase: Clase }

const MAX = 150 * 1024 * 1024, IMAGENES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp", "image/avif"];

/** Qué es de verdad, por sus primeros bytes: la extensión no manda. Un PDF puede traer basura antes de «%PDF-». */
async function claseDe(f: File): Promise<Clase | "heic" | null> {
    const cabeza = new Uint8Array(await f.slice(0, 1024).arrayBuffer());
    if (new TextDecoder("latin1").decode(cabeza).includes("%PDF-")) return "pdf";
    const tipo = formatoPorBytes(cabeza.subarray(0, BYTES_CABECERA));
    return tipo === "image/heic" ? "heic" : tipo && IMAGENES.includes(tipo) ? "imagen" : null;
}

/** Elegir, soltar (en cualquier parte de la página) o pegar. `chica`: ya hay algo cargado y esto es para agregar más. `todo`: recibe cualquier archivo, sin mirarlo. */
export function ZonaArchivos({ clases, varios = false, chica = false, titulo, alRecibir, todo }: { todo?: (archivos: File[]) => void; clases: Clase[]; varios?: boolean; chica?: boolean; titulo: string; alRecibir: (r: Recibido[]) => void }) {
    const raiz = useRef<HTMLDivElement>(null), entrada = useRef<HTMLInputElement>(null), id = useId();
    const [encima, setEncima] = useState(false), [aviso, setAviso] = useState("");
    const recibir = async (archivos: File[]) => {
        if (todo) { if (archivos.length) todo(varios ? archivos : archivos.slice(0, 1)); return; }
        const buenos: Recibido[] = [], malos: string[] = [];
        for (const archivo of varios ? archivos : archivos.slice(0, 1)) {
            if (archivo.size > MAX) { malos.push(`${archivo.name} pesa más de 150 MB`); continue; }
            const clase = await claseDe(archivo);
            if (clase === "heic" && clases.includes("imagen")) {
                setAviso("Pasando la foto HEIC a JPG…");
                try { buenos.push({ archivo: await heicAJpg(archivo), clase: "imagen" }); } catch { malos.push(`${archivo.name} no se pudo abrir`); }
                continue;
            }
            if (clase && clase !== "heic" && clases.includes(clase)) buenos.push({ archivo, clase }); else malos.push(`${archivo.name} no es ${clases.length > 1 ? "un PDF ni una imagen" : clases[0] === "pdf" ? "un PDF" : "una imagen"}`);
        }
        setAviso(malos.length ? `${malos.slice(0, 3).join(". ")}${malos.length > 3 ? ` y ${malos.length - 3} más` : ""}.` : "");
        if (buenos.length) alRecibir(buenos);
    };
    const ultimo = useRef(recibir);
    useEffect(() => { ultimo.current = recibir; });
    useEffect(() => registrarReceptor({ raiz, enPagina: () => true, recibir: (a) => void ultimo.current(a), resaltar: setEncima }), []);
    const [conHeic, setConHeic] = useState(false);
    useEffect(() => { setConHeic(!convierteSolo()); }, []);
    const acepta = [...(clases.includes("pdf") ? [".pdf", "application/pdf"] : []), ...(clases.includes("imagen") ? [...IMAGENES, ...(conHeic ? [".heic", ".heif"] : [])] : [])].join(",");
    return (
        <div ref={raiz} className="do-zona" data-chica={chica || undefined} data-encima={encima || undefined}>
            <input ref={entrada} id={id} className="sr-only" type="file" name="archivos" accept={todo ? undefined : acepta} multiple={varios} onChange={(e) => { const a = [...(e.target.files ?? [])]; e.target.value = ""; void recibir(a); }} />
            <label htmlFor={id}>
                <svg viewBox="0 0 24 24" width={chica ? 20 : 34} height={chica ? 20 : 34} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>
                <b>{titulo}</b>
                {chica ? null : <span className="do-soltar">O suéltalo en cualquier parte de la página</span>}
            </label>
            <p className="do-aviso" role="status">{aviso}</p>
        </div>
    );
}
