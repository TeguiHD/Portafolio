"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { registrarReceptor, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";
import { useToolTracking } from "@/hooks/useDebounce";
import { NO_ES, queEs } from "@/lib/tools/word/avisos";
import { leerBorradores, quitarBorrador, tomarTexto, type Borrador } from "@/lib/tools/word/borrador";
import { enBlanco, traerMotor } from "@/lib/tools/word/motor";
import { Mesa, type Doc } from "./Mesa";
import "@/components/tools/documentos/documentos.css";
import "./word.css";

const SLUG = "editar-word", MAX = 50 * 1024 * 1024, REPOSITORIO = "https://github.com/HeyPuter/everything";
type Manilla = NonNullable<Doc["manilla"]>;
type ConAbrir = typeof window & { showOpenFilePicker?(o: { types: object[] }): Promise<Manilla[]> };
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const EJEMPLO = {
    texto: "Reunión de vecinos\nNos juntamos el sábado a las 11:00 en la sede para ver tres cosas:\nArreglo de la multicancha\nLuces del pasaje\nFecha de la próxima feria\nSi no puedes venir, avísale a la directiva.",
    html: "<h1>Reunión de vecinos</h1><p>Nos juntamos el <b>sábado a las 11:00</b> en la sede para ver tres cosas:</p><ul><li>Arreglo de la multicancha</li><li>Luces del pasaje</li><li>Fecha de la próxima feria</li></ul><p>Si no puedes venir, avísale a la directiva.</p>",
};

/** Editar un Word sin instalar nada: se elige, se escribe y se guarda, todo en el equipo de quien lo abre. */
export function EditarWord() {
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const [doc, setDoc] = useState<Doc | null>(null), [pendientes, setPendientes] = useState<Borrador[]>([]), [mal, setMal] = useState(""), [encima, setEncima] = useState(false), [ocupado, setOcupado] = useState(false);
    const raiz = useRef<HTMLDivElement>(null), entrada = useRef<HTMLInputElement>(null), abierto = useRef(false), sinVentana = useRef(false);
    useSinAbrirArchivoSoltado();

    const mostrar = (d: Omit<Doc, "id"> & { id?: string }) => { if (abierto.current) return; abierto.current = true; setMal(""); setDoc({ ...d, id: d.id ?? crypto.randomUUID() }); };
    const recibir = async (f: File, manilla?: Manilla) => {
        if (f.size > MAX) return setMal("Pesa más de 50 MB: es demasiado para abrirlo aquí.");
        const es = queEs(new Uint8Array(await f.slice(0, 1024).arrayBuffer()));
        if (es !== "docx") return setMal(NO_ES[es]);
        // Se copia a la memoria: si el archivo cambia o se borra mientras se edita, lo que está abierto no se rompe.
        mostrar({ blob: new Blob([await f.arrayBuffer()], { type: DOCX }), nombre: f.name.replace(/\.docx$/i, ""), manilla }); trackImmediate("process", { type: "abrir" });
    };
    /** Donde el navegador deja escribir de vuelta en el mismo archivo, se elige con su ventana; en los demás, con la de siempre. */
    const conElegir = (e: MouseEvent<HTMLInputElement>) => {
        const w = window as ConAbrir; if (!w.showOpenFilePicker || sinVentana.current) return;
        e.preventDefault();
        void w.showOpenFilePicker({ types: [{ description: "Documento de Word", accept: { [DOCX]: [".docx"] } }] }).then(async ([h]) => { if (h) await recibir(await h.getFile(), h); })
            .catch((x: unknown) => { if (!(x instanceof DOMException && x.name === "AbortError")) { sinVentana.current = true; setMal("No se pudo abrir ese archivo. Elígelo otra vez."); } });
    };
    const nuevo = async (nombre: string, inicial?: Doc["inicial"], sucio = false) => {
        setOcupado(true);
        try { mostrar({ blob: await enBlanco(), nombre, sucio, inicial }); trackImmediate("process", { type: inicial ? "texto" : "nuevo" }); } catch { setMal("No se pudo cargar el editor. Revisa tu conexión y prueba otra vez."); }
        setOcupado(false);
    };

    const ultimo = useRef(recibir), crear = useRef(nuevo);
    useEffect(() => { ultimo.current = recibir; crear.current = nuevo; });
    useEffect(() => registrarReceptor({ raiz, enPagina: () => !abierto.current, recibir: (a) => { if (a[0]) void ultimo.current(a[0]); }, resaltar: setEncima }), []);
    useEffect(() => {
        void (async () => {
            const t = location.hash === "#texto" ? await tomarTexto() : undefined;
            if (t) { history.replaceState(history.state, "", location.pathname); return crear.current(t.nombre, { texto: t.texto }, true); }
            setPendientes(await leerBorradores());
        })();
    }, []);
    const cerrar = async (mensaje = "") => { abierto.current = false; setDoc(null); setMal(mensaje); setPendientes(await leerBorradores()); requestAnimationFrame(() => entrada.current?.focus()); };

    // Sale de la lista recién cuando se borró: si no, quien recarga enseguida lo ve volver.
    const descartar = async (id: string) => { if (!(await quitarBorrador(id))) return setMal("No se pudo borrar. Inténtalo otra vez."); setPendientes((v) => v.filter((x) => x.id !== id)); entrada.current?.focus(); };

    return (
        <div ref={raiz} className="wd-inicio">
            {pendientes.length ? (
                <ul className="wd-pendientes" aria-label="Sin guardar">{pendientes.map((b) => (
                    <li key={b.id} className="wd-sigue">
                        <p><b>{b.nombre || "Documento"}</b><small>Sin guardar, del {new Date(b.cuando).toLocaleString("es-CL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</small></p>
                        <button type="button" className="md-accion" data-principal aria-label={`Seguir con ${b.nombre || "el documento"}`} onClick={() => mostrar({ id: b.id, blob: b.blob, nombre: b.nombre, sucio: true })}>Seguir</button>
                        <button type="button" className="md-accion" aria-label={`Descartar ${b.nombre || "el documento"}`} onClick={() => void descartar(b.id)}>Descartar</button>
                    </li>
                ))}</ul>
            ) : null}
            <div className="do-zona" data-encima={encima || undefined}>
                <input ref={entrada} id="wd-archivo" className="sr-only" type="file" name="documento" accept={`.docx,${DOCX}`} onClick={conElegir} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void recibir(f); }} />
                <label htmlFor="wd-archivo" onPointerEnter={() => void traerMotor().catch(() => undefined)}>
                    <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 11.5l1.3 5.5L12 13l1.7 4 1.3-5.5" /></svg>
                    <b>Elegir un Word</b><span className="do-soltar">O suéltalo en cualquier parte de la página</span>
                </label>
                <p className="do-aviso" role="alert">{mal}</p>
            </div>
            <div className="do-barra">
                <button type="button" className="md-accion" disabled={ocupado} onClick={() => void nuevo("Documento")}>Empezar en blanco</button>
                <button type="button" className="md-accion" disabled={ocupado} onClick={() => void nuevo("Reunión de vecinos", EJEMPLO)}>Probar con un ejemplo</button>
            </div>
            <p className="wd-credito">El documento no sale de tu equipo. El motor que lo dibuja es de <a href={REPOSITORIO} rel="noopener">Documents, de Puter</a>, con <a href="/ia/documentos/word-29453ae/LICENCIAS.txt">licencia MIT</a>.</p>
            {doc ? createPortal(<Mesa key={doc.id} doc={doc} alCerrar={() => void cerrar()} alFallar={(m) => void cerrar(m)} alUsar={(que) => trackImmediate("download", { type: que })} />, document.body) : null}
        </div>
    );
}
