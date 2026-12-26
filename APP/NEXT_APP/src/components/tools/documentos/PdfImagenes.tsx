"use client";

import { useRef, useState } from "react";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { leerRango } from "@/lib/tools/pdf/documento";
import { crearZip } from "@/lib/tools/zip";
import { cuantas, Miniatura, PedirClave, peso, useAbrirPdf, type DocAbierto } from "./abrir";
import { pdfDeEjemplo } from "./ejemplo";
import { aBlob, pintarPagina } from "./vista";
import { ZonaArchivos } from "./ZonaArchivos";

const SLUG = "pdf-a-imagenes";
type Formato = "png" | "jpeg" | "webp";
const EXT: Record<Formato, string> = { png: "png", jpeg: "jpg", webp: "webp" };

export function PdfImagenes() {
    const { abrir, cerrar, espera } = useAbrirPdf(), { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const [doc, setDoc] = useState<DocAbierto | null>(null), [formato, setFormato] = useState<Formato>("jpeg"), [ppp, setPpp] = useState<"96" | "150" | "300">("150"), [rango, setRango] = useState("");
    const [avance, setAvance] = useState<number | null>(null), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" }), seguir = useRef(true);
    const elegidas = doc ? (rango.trim() ? leerRango(rango, doc.paginas) : Array.from({ length: doc.paginas }, (_, i) => i)) : [], unicas = elegidas ? [...new Set(elegidas)] : [];

    const recibir = async (archivo: File) => {
        setDicho({ texto: "" });
        const d = await abrir(archivo);
        if (d === "danado") return setDicho({ texto: `No se pudo abrir ${archivo.name}: el archivo viene dañado.`, mal: true });
        if (d) { if (doc) cerrar(doc); setDoc(d); setRango(""); }
    };
    const sacar = async () => {
        if (!doc || !unicas.length) return;
        seguir.current = true; setAvance(0); setDicho({ texto: "" });
        const base = nombreArchivo(doc.nombre, "documento"), cifras = String(doc.paginas).length, salen: { nombre: string; blob: Blob }[] = [], lienzo = document.createElement("canvas");
        try {
            for (const [k, p] of unicas.entries()) {
                if (!seguir.current) return;
                const ancho = ((await doc.vista.getPage(p + 1)).getViewport({ scale: 1 }).width / 72) * Number(ppp);
                salen.push({ nombre: `${base}-${String(p + 1).padStart(cifras, "0")}.${EXT[formato]}`, blob: await aBlob(await pintarPagina(doc.vista, p + 1, ancho, lienzo), `image/${formato}`, formato === "png" ? undefined : 0.9) });
                setAvance((k + 1) / unicas.length);
            }
            const uno = salen.length === 1, final = uno ? salen[0]!.blob : await crearZip(salen);
            descargarBlob(final, uno ? salen[0]!.nombre : `${base}-imagenes.zip`);
            setDicho({ texto: `Listo: ${cuantas(salen.length, "imagen", "imágenes")}, ${peso(final.size)}.` }); trackImmediate("download", { type: formato, count: salen.length });
        } catch { setDicho({ texto: "No se pudo dibujar alguna página. Prueba con menos resolución.", mal: true }); } finally { lienzo.width = 0; setAvance(null); }
    };
    const entrada = !doc ? (
        <>
            <LadoCabecera titulo="Tu PDF" />
            {espera ? <PedirClave espera={espera} /> : <ZonaArchivos clases={["pdf"]} titulo="Elegir un PDF" alRecibir={(r) => void recibir(r[0]!.archivo)} />}
            <div className="md-fila-acciones"><Accion onClick={async () => void recibir(await pdfDeEjemplo())}>Probar con un ejemplo</Accion></div>
        </>
    ) : (
        <>
            <LadoCabecera titulo={doc.nombre}><Accion onClick={() => { seguir.current = false; cerrar(doc); setDoc(null); setDicho({ texto: "" }); }}>Cambiar archivo</Accion></LadoCabecera>
            <ul className="do-hojas">{Array.from({ length: doc.paginas }, (_, i) => <li key={i} data-apagada={!unicas.includes(i) || undefined}><Miniatura vista={doc.vista} pagina={i} /><span className="do-hoja-pie"><b>{i + 1}</b></span></li>)}</ul>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Las imágenes" />
            <Selector etiqueta="Formato" valor={formato} alCambiar={setFormato} opciones={[{ valor: "jpeg", texto: "JPG" }, { valor: "png", texto: "PNG" }, { valor: "webp", texto: "WebP" }]} />
            <Selector etiqueta="Resolución" valor={ppp} alCambiar={setPpp} opciones={[{ valor: "96", texto: "Pantalla" }, { valor: "150", texto: "Buena" }, { valor: "300", texto: "Imprimir" }]} />
            <div className="md-campo"><label className="md-etiqueta" htmlFor="pi-rango">Páginas <small>vacío son todas; por ejemplo 1-3, 7</small></label><input id="pi-rango" className="cl-entrada cl-chica" value={rango} disabled={!doc} autoComplete="off" aria-invalid={(doc && !elegidas) || undefined} onChange={(e) => setRango(e.target.value)} /></div>
            {doc ? <div className="md-cifra"><p className="md-rotulo">A {ppp} puntos por pulgada</p><p className="md-grande">{cuantas(unicas.length, "imagen", "imágenes")}</p></div> : <p className="cl-nota">Salen a {ppp} puntos por pulgada, una imagen por página.</p>}
            {avance !== null ? <progress className="do-avance" value={avance} max={1} aria-label="Avance" /> : null}
            <div className="md-fila-acciones">{avance === null ? <Accion principal disabled={!unicas.length} onClick={() => void sacar()}>Descargar</Accion> : <Accion onClick={() => { seguir.current = false; }}>Detener</Accion>}</div>
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{avance !== null ? "Dibujando…" : doc && !elegidas ? `Escribe números entre 1 y ${doc.paginas}.` : dicho.texto}</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="PDF a imágenes" entrada={entrada} resultado={resultado} />;
}
