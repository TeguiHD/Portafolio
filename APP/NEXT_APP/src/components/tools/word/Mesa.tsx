"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";
import { descargarBlob } from "@/lib/tools/descargar";
import { comoDireccion, contarPalabras, enEspanol } from "@/lib/tools/word/avisos";
import { guardarBorrador, quitarBorrador } from "@/lib/tools/word/borrador";
import { paraWord } from "@/lib/tools/word/imagen";
import { abrir, aPdf, armar, type Abierto } from "@/lib/tools/word/motor";
import { Barra, OpcionesTabla } from "./Barra";
import { Icono } from "./iconos";
import { acomodar, Menu, Opcion, sinRobar } from "./Menu";
import { mirar, VACIA, type Mirada } from "./mirada";
import { Buscar, Describir, Enlazar } from "./Paneles";

type Manilla = FileSystemFileHandle & { requestPermission?(o: { mode: "readwrite" }): Promise<PermissionState> };
type ConGuardar = typeof window & { showSaveFilePicker?(o: { suggestedName: string; types: object[] }): Promise<Manilla> };
export interface Doc { /** También nombra su borrador. */ id: string; blob: Blob; nombre: string; /** El archivo del equipo, si el navegador deja escribir en él. */ manilla?: Manilla; /** Viene de un borrador o de otra herramienta: todavía no está en ningún archivo. */ sucio?: boolean; /** Con qué parte un documento nuevo. */ inicial?: { texto: string; html?: string } }

const TIPO = "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ANGOSTO = 700, BORDE = 16;
const hora = (ms: number) => new Date(ms).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });

interface Aviso { t: string; mal?: boolean; fijo?: boolean; /** Lo escrito no tiene copia en el navegador: se avisa la primera vez, y al cerrar además se pregunta. */ sinCopia?: "aviso" | "al cerrar" }

/** La mesa de trabajo: arriba el nombre y guardar, luego la barra y la hoja. El motor es dueño de lo que hay dentro de `lugar`; React no lo toca. */
export function Mesa({ doc, alCerrar, alFallar, alUsar }: { doc: Doc; alCerrar: () => void; alFallar: (mensaje: string) => void; alUsar: (que: string) => void }) {
    const caja = useRef<HTMLDivElement>(null), lugar = useRef<HTMLDivElement>(null), menu = useRef<HTMLDivElement>(null), foto = useRef<HTMLInputElement>(null);
    const abierto = useRef<Abierto | null>(null), manilla = useRef(doc.manilla), rev = useRef(doc.sucio ? 1 : 0), enBorrador = useRef(doc.sucio && !doc.inicial ? 1 : 0), enArchivo = useRef(0), relojes = useRef<Record<string, number>>({}), tocoZoom = useRef(false), salida = useRef(false), turno = useRef(Promise.resolve()), sinCopia = useRef(false), cerrando = useRef(false), quitarAviso = useRef<HTMLButtonElement>(null);
    const [listo, setListo] = useState(false), [nombre, setNombre] = useState(doc.nombre), [m, setM] = useState<Mirada>(VACIA), [cambio, setCambio] = useState(0), [palabras, setPalabras] = useState(0), [zoom, setZoom] = useState(1);
    const [sucio, setSucio] = useState(!!doc.sucio), [guardado, setGuardado] = useState(0), [ocupado, setOcupado] = useState(""), [aviso, setAviso] = useState<Aviso | null>(null);
    const [panel, setPanel] = useState<"buscar" | "enlace" | "imagen" | null>(null), [ajustada, setAjustada] = useState(false), [clic, setClic] = useState<{ x: number; y: number } | null>(null), [lector, setLector] = useState(false);
    const editor = useCallback(() => abierto.current?.editor ?? null, []), nombreAhora = useRef(nombre);
    useEffect(() => { nombreAhora.current = nombre; }, [nombre]);

    const avisar = useCallback((t: string, o: Omit<Aviso, "t"> = {}) => {
        setAviso({ t, ...o }); clearTimeout(relojes.current.aviso);
        if (!o.fijo) relojes.current.aviso = window.setTimeout(() => { setAviso(null); sinCopia.current = false; }, o.mal ? 9000 : 5000);
    }, []);

    /** Guarda el trabajo en este navegador. El paquete se arma igual que el archivo final, así que lo que se recupera es lo mismo que se veía. Van de a uno: si no, una copia lenta podría quedar encima de otra más nueva. */
    const borrador = useCallback(() => (turno.current = turno.current.then(async () => {
        const a = abierto.current, r = rev.current; clearTimeout(relojes.current.borrador);
        if (!a || r === enBorrador.current || r === enArchivo.current || a.paquete.readOnly) return;
        try { await guardarBorrador({ id: doc.id, nombre: nombreAhora.current, blob: await a.editor.exportAsync(a.paquete), cuando: Date.now() }); enBorrador.current = r; sinCopia.current = false; setAviso((v) => (v?.sinCopia ? null : v)); if (enArchivo.current === rev.current) void quitarBorrador(doc.id); }
        catch { if (!sinCopia.current) avisar("No quedó una copia en este navegador. Guarda el archivo para no perder lo que escribes.", { mal: true, fijo: true, sinCopia: "aviso" }); sinCopia.current = true; }
    })), [doc.id, avisar]);

    /* Abrir: el motor se trae recién ahora. */
    useEffect(() => {
        const donde = lugar.current!, r = relojes.current; let vivo = true, cuadro = 0;
        const mirada = () => { cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(() => { const e = abierto.current?.editor; if (e) setM(mirar(e)); }); };
        void abrir(donde, doc.blob, "Texto del documento", {
            onChange: () => {
                rev.current++; setSucio(true); setCambio((n) => n + 1); mirada();
                clearTimeout(r.palabras); r.palabras = window.setTimeout(() => { const e = abierto.current?.editor; if (e) setPalabras(contarPalabras(e.exportText())); }, 400);
                clearTimeout(r.borrador); r.borrador = window.setTimeout(() => void borrador(), 2000);
            },
            onSelection: mirada, onSave: () => void acciones.current.guardar(), onLink: () => setPanel("enlace"),
            onError: (e) => avisar(enEspanol(e.message), { mal: true }), onNotice: (t) => avisar(enEspanol(t)),
            onLinkClick: () => undefined, onOpenLink: (d) => { const u = comoDireccion(d); if (u) window.open(u, "_blank", "noopener,noreferrer"); },
            onContextMenu: ({ event }) => setClic({ x: event.clientX, y: event.clientY }), preparePicture: paraWord,
            // «- » y «1. » al comienzo de un párrafo empiezan una lista, como en Word.
            correctTyping: (antes, tecla, { list }) => (list || tecla !== " " ? null : /^[*\-•] $/.test(antes) ? { back: 2, text: "", list: "bullet" } : /^1[.)] $/.test(antes) ? { back: 3, text: "", list: "number" } : null),
        }).then((a) => {
            if (!vivo) return a.editor.destroy();
            abierto.current = a;
            const antes = rev.current;
            if (doc.inicial) { a.editor.pasteData(doc.inicial.texto, doc.inicial.html ?? ""); a.editor.model.select(0); a.editor.session.history.length = 0; if (!doc.sucio) { enArchivo.current = rev.current; setSucio(false); } }
            if (doc.inicial && rev.current === antes) return alFallar("Ese texto es demasiado largo para abrirlo aquí.");
            setM(mirar(a.editor)); setPalabras(contarPalabras(a.editor.exportText())); setListo(true);
            if (donde.clientWidth < ANGOSTO) setAjustada(true); else a.editor.focus();
            if (a.paquete.readOnly) avisar("Tiene partes que aquí no se pueden cambiar sin dañarlas: se abrió solo para leer, copiar e imprimir.", { fijo: true });
            else if (a.ausentes.length) avisar(`Usa ${a.ausentes.slice(0, 2).join(" y ")}, que no ${a.ausentes.length > 1 ? "están" : "está"} en este equipo. Se ve con otra letra, pero al guardar no se pierde.`, { fijo: true });
        }).catch((e: unknown) => { if (vivo) alFallar(enEspanol(e instanceof Error ? e.message : "")); });
        return () => { vivo = false; cancelAnimationFrame(cuadro); for (const k of Object.values(r)) clearTimeout(k); abierto.current?.editor.destroy(); abierto.current = null; };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- se abre una sola vez: para otro documento se monta otra mesa
    }, []);

    /* La página entera es el editor. En un teléfono, el alto es el que deja el teclado. */
    useLayoutEffect(() => {
        const h = document.documentElement, v = window.visualViewport, c = caja.current!;
        const medir = () => { if ((v?.scale ?? 1) > 1.02) return; /* está mirando de cerca con los dedos */ c.style.setProperty("--wd-alto", `${Math.round(v?.height ?? innerHeight)}px`); c.style.setProperty("--wd-arriba", `${Math.round(v?.offsetTop ?? 0)}px`); };
        // Lo demás de la página queda debajo: ni el teclado ni un lector de pantalla llegan ahí.
        const debajo = [...document.body.children].filter((x): x is HTMLElement => x instanceof HTMLElement && x !== c && !x.inert); for (const x of debajo) x.inert = true;
        h.dataset.editando = ""; c.focus({ preventScroll: true }); medir(); v?.addEventListener("resize", medir); v?.addEventListener("scroll", medir);
        return () => { for (const x of debajo) x.inert = false; delete h.dataset.editando; v?.removeEventListener("resize", medir); v?.removeEventListener("scroll", medir); };
    }, []);

    /* El ancho: la hoja entera si cabe; en un teléfono, el texto se acomoda a la pantalla. */
    useEffect(() => {
        const donde = lugar.current; if (!listo || !donde) return;
        let ancho = 0;
        const acomoda = () => {
            const e = abierto.current?.editor, w = donde.clientWidth; if (!e || !w || w === ancho) return;
            ancho = w;
            try { e.setView(ajustada ? { kind: "web", width: Math.max(280, w) } : null); } catch { setAjustada(false); avisar("Este documento no se puede acomodar al ancho: se ve como hoja."); return; }
            if (ajustada) e.setZoom(1); else if (!tocoZoom.current) e.setZoom(Math.min(1, (w - 2 * BORDE) / (e.layout.pages[0]?.width ?? 816)));
            setZoom(e.zoom); setM(mirar(e));
        };
        acomoda(); const o = new ResizeObserver(() => requestAnimationFrame(acomoda)); o.observe(donde);
        return () => o.disconnect();
    }, [listo, ajustada, avisar]);

    /* «Atrás» cierra el documento en vez de salirse de la página: en un teléfono es lo primero que se aprieta. */
    useEffect(() => {
        const titulo = document.title; history.pushState(history.state, "");
        const atras = () => { salida.current = true; void acciones.current.cerrar(); };
        addEventListener("popstate", atras);
        return () => { document.title = titulo; removeEventListener("popstate", atras); if (!salida.current) history.back(); };
    }, []);
    useEffect(() => { document.title = nombre || "Documento"; }, [nombre]);

    /* Que nada se pierda: al irse a otra aplicación se guarda el borrador, y el navegador pregunta solo si todavía no alcanzó. */
    useEffect(() => {
        const oculto = () => { if (document.visibilityState === "hidden") void borrador(); };
        const salir = (e: BeforeUnloadEvent) => { if (rev.current !== enBorrador.current && rev.current !== enArchivo.current) e.preventDefault(); };
        document.addEventListener("visibilitychange", oculto); addEventListener("beforeunload", salir);
        return () => { document.removeEventListener("visibilitychange", oculto); removeEventListener("beforeunload", salir); };
    }, [borrador]);

    const archivo = () => `${nombre.trim().replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ").slice(0, 120) || "Documento"}.docx`;
    const con = async (que: string, f: (a: Abierto) => Promise<void>) => {
        const a = abierto.current; if (!a || ocupado) return;
        setOcupado(que);
        try { await f(a); }
        catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) avisar(e instanceof Error && e.message === "revisión" ? "El archivo no quedó igual a lo que ves, así que no se guardó. Tu trabajo sigue aquí: copia el texto antes de cerrar." : que === "Guardando" ? "No se pudo guardar. Revisa que el archivo no esté abierto en otro programa." : "No se pudo preparar el documento.", { mal: true }); }
        finally { setOcupado(""); }
    };
    const hecho = (r: number) => { enArchivo.current = r; setSucio(rev.current !== r); setGuardado(Date.now()); if (rev.current === r) void quitarBorrador(doc.id); alUsar("guardar"); };
    const guardar = () => con("Guardando", async (a) => {
        const w = window as ConGuardar, r = rev.current; let h = manilla.current;
        // Los permisos se piden antes de armar el archivo: después, el navegador ya no lo cuenta como un clic.
        if (h) { if ((await h.requestPermission?.({ mode: "readwrite" })) !== "granted") h = undefined; }
        if (!h && w.showSaveFilePicker) h = await w.showSaveFilePicker({ suggestedName: archivo(), types: [{ description: "Documento de Word", accept: { [TIPO]: [".docx"] } }] });
        const b = await armar(a);
        if (h) { const s = await h.createWritable(); await s.write(b); await s.close(); manilla.current = h; setNombre(h.name.replace(/\.docx$/i, "")); avisar(`Guardado en ${h.name}.`); }
        else { descargarBlob(b, archivo()); avisar(`Se descargó ${archivo()}.`); }
        hecho(r);
    });
    const copia = () => con("Guardando", async (a) => { const r = rev.current; descargarBlob(await armar(a), archivo()); hecho(r); });
    const pdf = () => con("Armando el PDF", async (a) => { descargarBlob(await aPdf(a.editor, nombre), archivo().replace(/docx$/, "pdf")); alUsar("pdf"); });
    const imprimir = () => con("Preparando la impresión", async (a) => {
        const p = a.editor.model.pageSettings, hojas = document.createElement("div"), regla = document.createElement("style"), titulo = document.title;
        hojas.className = "wd-impresion"; regla.textContent = `@page { size: ${p.width / 1440}in ${p.height / 1440}in; margin: 0 }`; regla.nonce = document.querySelector<HTMLElement>("script[nonce], style[nonce]")?.nonce ?? "";
        for (const c of a.editor.printSheets()) if (c) hojas.append(c);
        document.body.append(regla, hojas); document.title = nombre;
        const fin = () => { hojas.remove(); regla.remove(); document.title = titulo; removeEventListener("afterprint", fin); };
        addEventListener("afterprint", fin); print(); setTimeout(fin, 60_000); alUsar("imprimir");
    });
    /** Cierra cuando lo escrito está en un archivo o en este navegador. Si no se pudo, pregunta: el botón queda en otro lugar, para que tocar dos veces la flecha no decida nada. */
    const cerrar = async () => {
        if (cerrando.current) return;
        cerrando.current = true; let r: number;
        do { r = rev.current; await borrador(); } while (r !== rev.current);
        cerrando.current = false;
        if (!abierto.current || r === enBorrador.current || r === enArchivo.current) return alCerrar();
        if (salida.current) { salida.current = false; history.pushState(history.state, ""); }
        avisar("No quedó una copia en este navegador. Si cierras, pierdes lo que escribiste.", { mal: true, fijo: true, sinCopia: "al cerrar" });
    };
    const pregunta = aviso?.sinCopia === "al cerrar";
    useEffect(() => { if (pregunta) quitarAviso.current?.focus(); }, [aviso, pregunta]);
    const acciones = useRef({ guardar, cerrar }); useEffect(() => { acciones.current = { guardar, cerrar }; });

    const portapapeles = async (que: "cut" | "copy" | "paste") => {
        const e = editor(); if (!e) return;
        e.focus();
        if (que !== "paste") { document.execCommand(que); return; }
        try {
            let texto = "", html = "";
            for (const i of await navigator.clipboard.read()) {
                const img = i.types.find((t) => t === "image/png"), tiene = (t: string) => i.types.includes(t);
                if (tiene("text/plain")) texto = await (await i.getType("text/plain")).text();
                if (tiene("text/html")) html = await (await i.getType("text/html")).text();
                if (img && !texto && !html) return void ponerFoto(new File([await i.getType(img)], "imagen.png", { type: img }));
            }
            if (texto || html) e.pasteData(texto, html);
        } catch { avisar("El navegador no dejó leer lo copiado: pega con Ctrl+V."); }
    };
    const ponerFoto = async (f?: File) => {
        const e = editor(); if (!e || !f) return;
        try { e.focus(); await e.insertImageFile(f); e.focus(); } catch (x) { avisar(enEspanol(x instanceof Error ? x.message : ""), { mal: true }); }
    };
    /** Con el documento abierto, una imagen soltada se inserta donde va el cursor. Otro documento no lo reemplaza. */
    const soltar = (e: DragEvent) => {
        const f = [...e.dataTransfer.files]; if (!f.length) return;
        const fotos = f.filter((x) => x.type.startsWith("image/") || /\.hei[cf]$/i.test(x.name));
        if (!fotos.length || abierto.current?.paquete.readOnly) return avisar("Para abrir otro archivo, cierra primero este documento: lo que no guardes queda en este navegador.");
        void (async () => { for (const x of fotos) await ponerFoto(x); })();
    };
    const cambiarZoom = (v: number) => { const e = editor(); if (!e) return; tocoZoom.current = true; e.setZoom(v); setZoom(e.zoom); };
    const cerrarPanel = () => { setPanel(null); editor()?.focus(); };

    useLayoutEffect(() => { const c = menu.current; if (!clic || !c) return; c.showPopover(); acomodar(c, clic.x, clic.y, clic.y); }, [clic]);
    const elegir = (f: () => void) => () => { menu.current?.hidePopover(); f(); };
    const teclas = (e: KeyboardEvent) => {
        const c = e.ctrlKey || e.metaKey, t = e.key.toLowerCase();
        if (e.key === "Escape" && panel) { e.preventDefault(); cerrarPanel(); }
        else if (c && !e.altKey && (t === "f" || t === "h")) { e.preventDefault(); setPanel("buscar"); }
        else if (c && !e.altKey && t === "p") { e.preventDefault(); void imprimir(); }
        else if (c && !e.altKey && t === "s" && !(e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); void guardar(); }
    };
    const leer = !!abierto.current?.paquete.readOnly, cuantas = palabras === 1 ? "1 palabra" : `${palabras.toLocaleString("es-CL")} palabras`;

    return (
        <div ref={caja} className="wd" data-ajustada={ajustada || undefined} data-ancha={m.ancha || undefined} data-lector={lector || undefined} role="region" aria-label="Editor de Word" tabIndex={-1} onKeyDownCapture={teclas} onDrop={soltar}>
            <div className="wd-cabeza">
                <button type="button" className="wd-boton" aria-label="Cerrar el documento" title="Cerrar el documento" onClick={() => void cerrar()}><Icono n="volver" /></button>
                <input className="wd-nombre" type="text" aria-label="Nombre del documento" autoComplete="off" spellCheck={false} maxLength={120} size={Math.max(6, Math.min(44, nombre.length + 1))} value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") editor()?.focus(); }} />
                <span className="wd-estado" role="status">{ocupado ? `${ocupado}…` : !listo ? "Abriendo…" : leer ? "Solo lectura" : sucio ? "Sin guardar" : guardado ? `Guardado a las ${hora(guardado)}` : ""}</span>
                <Menu nombre="Más opciones" icono="opciones" apagado={!listo}>{(fin) => <>
                    <Opcion hacer={() => { fin(); void pdf(); }}>Descargar en PDF</Opcion>
                    <Opcion hacer={() => { fin(); void imprimir(); }}>Imprimir</Opcion>
                    <Opcion hacer={() => { fin(); void copia(); }}>Descargar una copia</Opcion>
                    {ajustada ? <p className="wd-dato">{cuantas}</p> : null}
                    <hr />
                    <Opcion hacer={() => { fin(); tocoZoom.current = false; setAjustada((v) => !v); }}>{ajustada ? "Ver como hoja" : "Acomodar al ancho"}</Opcion>
                    {leer ? null : <Opcion hacer={() => { fin(); editor()?.insertPageBreak(); }}>Empezar otra página</Opcion>}
                    <Opcion hacer={() => { fin(); editor()?.setAccessible(!lector); setLector(!lector); }}>{lector ? "Volver a la hoja" : "Texto para lector de pantalla"}</Opcion>
                </>}</Menu>
                {leer ? <button type="button" className="wd-guardar" disabled={!listo || !!ocupado} onClick={() => void pdf()}>PDF</button> : <button type="button" className="wd-guardar" disabled={!listo || !!ocupado} onClick={() => void guardar()}>Guardar</button>}
            </div>
            {leer ? null : <Barra editor={editor} m={m} enlazar={() => setPanel("enlace")} imagen={() => foto.current?.click()} buscar={() => setPanel("buscar")} />}
            <div className="wd-medio">
                <div ref={lugar} className="wd-hojas canvas-host" data-usa-k={leer ? undefined : ""} />
                {listo ? null : <p className="wd-abriendo" aria-hidden="true">Abriendo {doc.nombre}…</p>}
                {panel === "buscar" ? <Buscar editor={editor} cambio={cambio} leer={leer} cerrar={cerrarPanel} avisar={avisar} /> : panel === "enlace" ? <Enlazar editor={editor} cerrar={cerrarPanel} /> : panel === "imagen" ? <Describir editor={editor} cerrar={cerrarPanel} /> : null}
                <div className="wd-aviso" role="status" data-mal={aviso?.mal || undefined} data-pregunta={pregunta || undefined}>{aviso ? <>
                    <p id="wd-aviso">{aviso.t}</p>
                    {pregunta ? <button type="button" className="wd-chico" onClick={alCerrar}>Cerrar sin guardar</button> : null}
                    <button ref={quitarAviso} type="button" className="wd-boton" aria-label="Cerrar el aviso" aria-describedby="wd-aviso" onClick={() => { setAviso(null); if (pregunta) editor()?.focus(); }}><Icono n="cerrar" t={16} /></button>
                </> : null}</div>
            </div>
            <div className="wd-pie">
                <span>{ajustada ? null : `Página ${m.hoja} de ${m.hojas}`}</span><span>{cuantas}</span>
                {ajustada ? null : <span className="wd-zoom" style={{ "--z": zoom } as CSSProperties}>
                    <button type="button" className="wd-boton" aria-label="Alejar" title="Alejar" onClick={() => cambiarZoom(Math.max(0.25, Math.round(zoom * 10 - 1) / 10))} {...sinRobar}><Icono n="quitar" t={16} /></button>
                    <button type="button" className="wd-chico" title="Volver al tamaño que cabe" onClick={() => { tocoZoom.current = false; const e = editor(), w = lugar.current?.clientWidth ?? 0; if (e) { e.setZoom(Math.min(1, (w - 2 * BORDE) / (e.layout.pages[0]?.width ?? 816))); setZoom(e.zoom); } }} {...sinRobar}>{Math.round(zoom * 100)}&nbsp;%</button>
                    <button type="button" className="wd-boton" aria-label="Acercar" title="Acercar" onClick={() => cambiarZoom(Math.min(2, Math.round(zoom * 10 + 1) / 10))} {...sinRobar}><Icono n="agregar" t={16} /></button>
                </span>}
            </div>
            <input ref={foto} type="file" hidden accept="image/*,.heic,.heif" aria-label="Elegir una imagen" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void ponerFoto(f); }} />
            <div ref={menu} popover="auto" className="wd-menu" role="group" aria-label="Opciones del texto" onToggle={(e) => { if (e.newState === "closed") setClic(null); }}>
                {clic ? <>
                    <Opcion apagada={!m.marcado || leer} hacer={elegir(() => void portapapeles("cut"))}>Cortar</Opcion>
                    <Opcion apagada={!m.marcado} hacer={elegir(() => void portapapeles("copy"))}>Copiar</Opcion>
                    <Opcion apagada={leer} hacer={elegir(() => void portapapeles("paste"))}>Pegar</Opcion>
                    {leer ? null : <><hr />
                        {m.imagen !== null ? <Opcion hacer={elegir(() => setPanel("imagen"))}>Describir la imagen</Opcion> : <Opcion hacer={elegir(() => setPanel("enlace"))}>{m.enlace ? "Cambiar el enlace" : "Poner un enlace"}</Opcion>}
                        {m.enlace ? <Opcion hacer={elegir(() => { const u = comoDireccion(m.enlace!); if (u) window.open(u, "_blank", "noopener,noreferrer"); })}>Abrir el enlace</Opcion> : null}
                        {m.enTabla ? <><hr /><OpcionesTabla editor={editor} m={m} cerrar={() => menu.current?.hidePopover()} /></> : null}</>}
                </> : null}
            </div>
        </div>
    );
}
