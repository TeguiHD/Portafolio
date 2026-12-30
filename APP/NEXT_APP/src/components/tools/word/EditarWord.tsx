"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { registrarReceptor, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";
import { useToolTracking } from "@/hooks/useDebounce";
import { NO_ES, queEs } from "@/lib/tools/word/avisos";
import { cuantoOcupan, leerPendientes, quitarBorrador, TOPE, type Pendiente } from "@/lib/tools/word/borrador";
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
    const { trackImmediate } = useToolTracking(SLUG);
    const [doc, setDoc] = useState<Doc | null>(null), [pendientes, setPendientes] = useState<Pendiente[]>([]), [mal, setMal] = useState(""), [encima, setEncima] = useState(false), [ocupado, setOcupado] = useState(false);
    const raiz = useRef<HTMLDivElement>(null), entrada = useRef<HTMLInputElement>(null), abierto = useRef(false), sinVentana = useRef(false), descarte = useRef(-Infinity);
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
    /** Con `id`, el texto viene de otra herramienta y nadie más lo tiene: sigue pendiente hasta que el documento que lo lleva quede guardado. */
    const nuevo = async (nombre: string, inicial?: Doc["inicial"], id?: string) => {
        setOcupado(true);
        try { const blob = await enBlanco(); if (id && location.hash === "#texto") history.replaceState(history.state, "", location.pathname); mostrar({ id, blob, nombre, sucio: !!id, inicial }); trackImmediate("process", { type: inicial ? "texto" : "nuevo" }); } catch { setMal("No se pudo cargar el editor. Revisa tu conexión y prueba otra vez."); }
        setOcupado(false);
    };

    const seguir = (p: Pendiente) => ("blob" in p ? mostrar({ id: p.id, blob: p.blob, nombre: p.nombre, sucio: true }) : void nuevo(p.nombre, { texto: p.texto }, p.id));

    const ultimo = useRef(recibir), abrirlo = useRef(seguir);
    useEffect(() => { ultimo.current = recibir; abrirlo.current = seguir; });
    useEffect(() => registrarReceptor({ raiz, enPagina: () => !abierto.current, recibir: (a) => { if (a[0]) void ultimo.current(a[0]); }, resaltar: setEncima }), []);
    useEffect(() => {
        void (async () => {
            const p = await leerPendientes(), t = location.hash === "#texto" ? p.find((x) => "texto" in x) : undefined;
            setPendientes(p); if (t) abrirlo.current(t);
        })();
    }, []);
    const cerrar = async (mensaje = "") => { abierto.current = false; setDoc(null); setMal(mensaje); setPendientes(await leerPendientes()); requestAnimationFrame(() => entrada.current?.focus()); };

    // Sale de la lista recién cuando se borró: si no, quien recarga enseguida lo ve volver.
    const descartar = async (id: string, e: MouseEvent<HTMLButtonElement>) => {
        // Al salir una fila sube la de abajo: el segundo toque de un doble clic caería en su «Descartar».
        if (e.timeStamp - descarte.current < 700) return;
        const li = e.currentTarget.closest("li"), vecina = (li?.nextElementSibling ?? li?.previousElementSibling)?.id ?? ""; descarte.current = e.timeStamp;
        if (!(await quitarBorrador(id))) return setMal("No se pudo borrar. Inténtalo otra vez.");
        setPendientes((v) => v.filter((x) => x.id !== id)); requestAnimationFrame(() => (document.getElementById(vecina)?.querySelector("button") ?? entrada.current)?.focus());
    };
    const fila = (b: Pendiente) => (
        <li key={b.id} id={`wd-${b.id}`} className="wd-sigue">
            <p><b>{b.nombre || "Documento"}</b><small>Sin guardar, del {new Date(b.cuando).toLocaleString("es-CL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</small></p>
            <button type="button" className="md-accion" data-principal disabled={ocupado} aria-label={`Seguir con ${b.nombre || "el documento"}`} onClick={() => seguir(b)}>Seguir</button>
            <button type="button" className="md-accion" aria-label={`Descartar ${b.nombre || "el documento"}`} onClick={(e) => void descartar(b.id, e)}>Descartar</button>
        </li>
    );
    // Con muchos, los más antiguos quedan plegados: si no, «Elegir un Word» termina varias pantallas más abajo.
    const aLaVista = pendientes.length > 4 ? pendientes.slice(0, 3) : pendientes, plegados = pendientes.slice(aLaVista.length), ocupan = cuantoOcupan(pendientes);

    return (
        <div ref={raiz} className="wd-inicio">
            {pendientes.length ? <ul className="wd-pendientes" aria-label="Sin guardar">{aLaVista.map(fila)}</ul> : null}
            {plegados.length ? <details className="wd-mas"><summary>Otros {plegados.length} sin guardar</summary><ul className="wd-pendientes" aria-label="Los más antiguos">{plegados.map(fila)}</ul></details> : null}
            {ocupan >= TOPE ? <p className="wd-lleno">Lo que tienes sin guardar ya ocupa {Math.round(ocupan / 1e6).toLocaleString("es-CL")}&nbsp;MB. De un documento nuevo no quedará copia aquí hasta que descartes alguno.</p> : null}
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
