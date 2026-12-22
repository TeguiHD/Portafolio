"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { cuantas, nuevoId, PedirClave, useAbrirPdf, type DocAbierto } from "./abrir";
import { pdfDeEjemplo } from "./ejemplo";
import { Derecha, Izquierda, Quitar } from "./iconos";
import { dibujarTrazo, firmaDeFoto, recortar, textoComoSello, type Punto } from "./trazo";
import { aBlob, pintarPagina } from "./vista";
import { ZonaArchivos } from "./ZonaArchivos";

const SLUG = "firmar-pdf";
const TINTAS = [["#14233b", "Negra"], ["#1b3fa0", "Azul"]] as const;
/** Un sello puesto: x, y y ancho en fracciones de la página; `forma` es ancho partido por alto de la imagen. */
interface Puesto { id: string; pagina: number; url: string; png: Uint8Array; que: string; x: number; y: number; ancho: number; forma: number }

export function FirmarPdf() {
    const { abrir, cerrar, espera } = useAbrirPdf(), { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const [doc, setDoc] = useState<DocAbierto | null>(null), [pagina, setPagina] = useState(0), [medida, setMedida] = useState(0.77), [puestos, setPuestos] = useState<Puesto[]>([]), [activo, setActivo] = useState<string | null>(null);
    const [modo, setModo] = useState<"dibujar" | "escribir" | "foto">("dibujar"), [tinta, setTinta] = useState<string>(TINTAS[1][0]), [nombre, setNombre] = useState(""), [hayTrazo, setHayTrazo] = useState(false);
    const [ocupado, setOcupado] = useState(false), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" });
    const hoja = useRef<HTMLCanvasElement>(null), papel = useRef<HTMLDivElement>(null), tablero = useRef<HTMLCanvasElement>(null), trazos = useRef<Punto[][]>([]), vivo = useRef<number | null>(null), agarre = useRef<{ id: number; dx: number; dy: number; talla: boolean } | null>(null), urls = useRef(new Set<string>());
    useEffect(() => { const u = urls.current; return () => { for (const x of u) URL.revokeObjectURL(x); }; }, []);

    useEffect(() => {
        const c = hoja.current; if (!doc || !c) return;
        let vigente = true; const suelto = document.createElement("canvas");
        void pintarPagina(doc.vista, pagina + 1, Math.min(1600, (papel.current?.clientWidth ?? 600) * Math.min(2, devicePixelRatio || 1)), suelto).then(() => {
            if (!vigente) return;
            c.width = suelto.width; c.height = suelto.height; c.getContext("2d")!.drawImage(suelto, 0, 0); setMedida(suelto.width / suelto.height);
        }).catch(() => { if (vigente) setDicho({ texto: "No se pudo dibujar esta página.", mal: true }); });
        return () => { vigente = false; };
    }, [doc, pagina]);

    /* El tablero donde se dibuja la firma. */
    const repintar = (color = tinta) => { const c = tablero.current, g = c?.getContext("2d"); if (!c || !g) return; g.clearRect(0, 0, c.width, c.height); g.strokeStyle = g.fillStyle = color; g.lineCap = g.lineJoin = "round"; for (const t of trazos.current) dibujarTrazo(g, t, 7); };
    const punto = (e: PointerEvent<HTMLCanvasElement>): Punto => { const r = e.currentTarget.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height, t: e.timeStamp }; };
    const elegirTinta = (t: string) => { setTinta(t); repintar(t); };

    const poner = async (c: HTMLCanvasElement | null, que: string, ancho = 0.3) => {
        if (!doc) return setDicho({ texto: "Primero elige el PDF.", mal: true });
        if (!c) return setDicho({ texto: que === "firma" ? "Todavía no hay nada que poner: dibuja, escribe o elige una foto." : "No hay nada que poner.", mal: true });
        const blob = await aBlob(c, "image/png"), url = URL.createObjectURL(blob); urls.current.add(url);
        const forma = c.width / c.height, alto = (ancho * medida) / forma, p: Puesto = { id: nuevoId(), pagina, url, png: new Uint8Array(await blob.arrayBuffer()), que, x: 0.5 - ancho / 2, y: Math.min(0.72, 0.98 - alto), ancho, forma };
        setPuestos((v) => [...v, p]); setActivo(p.id); setDicho({ texto: `Pusiste la ${que} en la página ${pagina + 1}. Arrástrala a su lugar.` });
        papel.current?.scrollIntoView({ block: "nearest" });
    };
    const ponerFirma = async (foto?: File) => {
        try {
            if (foto) return await poner(await firmaDeFoto(foto, tinta), "firma");
            if (modo === "escribir") return await poner(nombre.trim() ? await textoComoSello(nombre.trim(), tinta, true) : null, "firma");
            await poner(hayTrazo && tablero.current ? recortar(tablero.current) : null, "firma");
        } catch { setDicho({ texto: "No se pudo leer esa imagen.", mal: true }); }
    };
    const cambiar = (id: string, f: (p: Puesto) => Partial<Puesto>) => setPuestos((v) => v.map((p) => {
        if (p.id !== id) return p;
        const n = { ...p, ...f(p) }; n.ancho = Math.min(1, Math.max(0.04, n.ancho));
        const alto = (n.ancho * medida) / n.forma;
        return { ...n, x: Math.min(1 - n.ancho, Math.max(0, n.x)), y: Math.min(Math.max(0, 1 - alto), Math.max(0, n.y)) };
    }));
    const bajarSello = (e: PointerEvent<HTMLElement>, p: Puesto, talla: boolean) => {
        if (e.button || agarre.current) return;
        e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); setActivo(p.id);
        const r = papel.current!.getBoundingClientRect(); agarre.current = { id: e.pointerId, talla, dx: (e.clientX - r.left) / r.width - p.x, dy: (e.clientY - r.top) / r.height - p.y };
    };
    const moverSello = (e: PointerEvent<HTMLElement>, p: Puesto) => {
        const a = agarre.current; if (a?.id !== e.pointerId) return;
        const r = papel.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        cambiar(p.id, () => (a.talla ? { ancho: x - p.x } : { x: x - a.dx, y: y - a.dy }));
    };
    const sueltaSello = (e: PointerEvent<HTMLElement>) => { if (agarre.current?.id === e.pointerId) agarre.current = null; };
    const quitar = (id: string) => setPuestos((v) => v.filter((p) => p.id !== id));
    const teclas = (e: KeyboardEvent, p: Puesto) => {
        const paso = e.shiftKey ? 0.05 : 0.01, d = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
        if (d) cambiar(p.id, (q) => ({ x: q.x + d[0]!, y: q.y + d[1]! })); else if (e.key === "+" || e.key === "=") cambiar(p.id, (q) => ({ ancho: q.ancho * 1.08 })); else if (e.key === "-") cambiar(p.id, (q) => ({ ancho: q.ancho / 1.08 })); else if (e.key === "Delete" || e.key === "Backspace") quitar(p.id); else return;
        e.preventDefault();
    };

    const recibir = async (archivo: File) => {
        setDicho({ texto: "" });
        const d = await abrir(archivo);
        if (d === "danado") return setDicho({ texto: `No se pudo abrir ${archivo.name}: el archivo viene dañado.`, mal: true });
        if (d) { if (doc) cerrar(doc); setDoc(d); setPagina(0); setPuestos([]); }
    };
    const guardar = async () => {
        if (!doc) return;
        setOcupado(true); setDicho({ texto: "" });
        try {
            const { abrirPdf, armarPdf, estamparPdf } = await import("@/lib/tools/pdf/documento"), proporcion = new Map<number, number>();
            for (const n of new Set(puestos.map((p) => p.pagina))) { const v = (await doc.vista.getPage(n + 1)).getViewport({ scale: 1 }); proporcion.set(n, v.width / v.height); }
            const copia = await abrirPdf(await armarPdf([doc.doc], Array.from({ length: doc.paginas }, (_, i) => ({ doc: 0, pagina: i }))));
            const bytes = await estamparPdf(copia, puestos.map((p) => ({ pagina: p.pagina, png: p.png, x: p.x, y: p.y, ancho: p.ancho, alto: (p.ancho * proporcion.get(p.pagina)!) / p.forma })));
            descargarBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), `${nombreArchivo(doc.nombre, "documento")}-firmado.pdf`);
            setDicho({ texto: "Listo: el PDF firmado quedó en tus descargas." }); trackImmediate("download", { type: modo, count: puestos.length });
        } catch { setDicho({ texto: "No se pudo guardar el PDF firmado.", mal: true }); } finally { setOcupado(false); }
    };

    const entrada = !doc ? (
        <>
            <LadoCabecera titulo="El documento" />
            {espera ? <PedirClave espera={espera} /> : <ZonaArchivos clases={["pdf"]} titulo="Elegir un PDF" alRecibir={(r) => void recibir(r[0]!.archivo)} />}
            <div className="md-fila-acciones"><Accion onClick={async () => void recibir(await pdfDeEjemplo())}>Probar con un ejemplo</Accion></div>
        </>
    ) : (
        <>
            <LadoCabecera titulo={doc.nombre}><Accion onClick={() => { cerrar(doc); setDoc(null); setPuestos([]); setDicho({ texto: "" }); }}>Cambiar archivo</Accion></LadoCabecera>
            <div className="do-firma-hoja" ref={papel} style={{ aspectRatio: medida }} onPointerDown={() => setActivo(null)}>
                <canvas ref={hoja} role="img" aria-label={`Página ${pagina + 1} de ${doc.paginas}`} />
                {puestos.filter((p) => p.pagina === pagina).map((p) => (
                    <div key={p.id} className="do-sello" role="group" tabIndex={0} data-activo={activo === p.id || undefined} aria-label={`La ${p.que}. Flechas para moverla, más y menos para el tamaño, Suprimir para quitarla.`}
                        style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.ancho * 100}%`, aspectRatio: p.forma }} onKeyDown={(e) => teclas(e, p)} onFocus={() => setActivo(p.id)}
                        onPointerDown={(e) => bajarSello(e, p, false)} onPointerMove={(e) => moverSello(e, p)} onPointerUp={sueltaSello} onPointerCancel={sueltaSello} onLostPointerCapture={sueltaSello}>
                        <img src={p.url} alt="" draggable={false} />
                        <button type="button" className="do-sello-quitar" aria-label={`Quitar la ${p.que}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => quitar(p.id)}><Quitar /></button>
                        <span className="do-sello-talla" aria-hidden="true" onPointerDown={(e) => bajarSello(e, p, true)} onPointerMove={(e) => { e.stopPropagation(); moverSello(e, p); }} onPointerUp={sueltaSello} onPointerCancel={sueltaSello} />
                    </div>
                ))}
            </div>
            {doc.paginas > 1 ? <div className="do-paginador"><button type="button" aria-label="Página anterior" disabled={!pagina} onClick={() => setPagina(pagina - 1)}><Izquierda /></button><span aria-live="polite">Página {pagina + 1} de {doc.paginas}</span><button type="button" aria-label="Página siguiente" disabled={pagina === doc.paginas - 1} onClick={() => setPagina(pagina + 1)}><Derecha /></button></div> : null}
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Tu firma" />
            <Selector etiqueta="Cómo la quieres hacer" valor={modo} alCambiar={setModo} opciones={[{ valor: "dibujar", texto: "Dibujar" }, { valor: "escribir", texto: "Escribir" }, { valor: "foto", texto: "Desde una foto" }]} />
            <div className="do-tintas" role="group" aria-label="Color de la tinta">{TINTAS.map(([c, n]) => <button key={c} type="button" aria-pressed={tinta === c} style={{ "--c": c } as React.CSSProperties} onClick={() => elegirTinta(c)}>{n}</button>)}</div>
            <div hidden={modo !== "dibujar"}>
                <canvas ref={tablero} className="do-tablero" width={1000} height={380} role="img" aria-label="Espacio para dibujar la firma con el dedo, el lápiz o el mouse. Si no puedes dibujar, usa Escribir."
                    onPointerDown={(e) => { if (e.button || vivo.current !== null) return; vivo.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); trazos.current.push([punto(e)]); repintar(); setHayTrazo(true); }}
                    onPointerMove={(e) => { if (vivo.current !== e.pointerId) return; trazos.current.at(-1)!.push(punto(e)); repintar(); }}
                    onPointerUp={(e) => { if (vivo.current === e.pointerId) vivo.current = null; }} onPointerCancel={(e) => { if (vivo.current === e.pointerId) vivo.current = null; }} />
                <div className="md-fila-acciones"><Accion disabled={!hayTrazo} onClick={() => { trazos.current.pop(); setHayTrazo(trazos.current.length > 0); repintar(); }}>Borrar el último trazo</Accion><Accion disabled={!hayTrazo} onClick={() => { trazos.current = []; setHayTrazo(false); repintar(); }}>Empezar de nuevo</Accion></div>
            </div>
            {modo === "escribir" ? <div className="md-campo"><label className="md-etiqueta" htmlFor="fi-nombre">Tu nombre</label><input id="fi-nombre" className="cl-entrada do-manuscrita" value={nombre} maxLength={60} autoComplete="name" style={{ color: `color-mix(in srgb, ${tinta} 40%, var(--txt))` }} onChange={(e) => setNombre(e.target.value)} /></div> : null}
            {modo === "foto" ? <><ZonaArchivos clases={["imagen"]} chica titulo="Elegir la foto de tu firma" alRecibir={(r) => void ponerFirma(r[0]!.archivo)} /><p className="cl-nota">Firma en una hoja blanca y sácale una foto: el papel se vuelve transparente.</p></> : null}
            <div className="md-fila-acciones">
                {modo === "foto" ? null : <Accion disabled={!doc} onClick={() => void ponerFirma()}>Poner en la página {pagina + 1}</Accion>}
                <Accion disabled={!doc} onClick={async () => poner(await textoComoSello(new Date().toLocaleDateString("es-CL"), tinta, false), "fecha", 0.16)}>Agregar la fecha</Accion>
            </div>
            <div className="md-fila-acciones"><Accion principal disabled={!puestos.length || ocupado} onClick={() => void guardar()}>Descargar firmado</Accion></div>
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{ocupado ? "Trabajando…" : dicho.texto}</p>
            <p className="cl-nota">Es una firma electrónica simple. Si te piden firma avanzada (algunos trámites y escrituras), tiene que emitirla un prestador acreditado.</p>
            <Estado partes={[puestos.length ? cuantas(puestos.length, "sello puesto", "sellos puestos") : null, dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Firmar PDF" entrada={entrada} resultado={resultado} />;
}
