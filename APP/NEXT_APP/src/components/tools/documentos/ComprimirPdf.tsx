"use client";

import { useRef, useState } from "react";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import type { Recodificar } from "@/lib/tools/pdf/comprimir";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { cuantas, Miniatura, PedirClave, peso, useAbrirPdf, type DocAbierto } from "./abrir";
import { pdfDeEjemplo } from "./ejemplo";
import { abrirVista, type Vista } from "./vista";
import { ZonaArchivos } from "./ZonaArchivos";

const SLUG = "comprimir-pdf";
const NIVELES = { poco: { maxLado: 2200, calidad: 0.82 }, medio: { maxLado: 1500, calidad: 0.7 }, mucho: { maxLado: 1000, calidad: 0.5 } } as const;
type Nivel = keyof typeof NIVELES;
const DICE: Record<Nivel, string> = { poco: "Casi no se nota: para imprimir o archivar.", medio: "Se ve bien en pantalla: para mandar por correo.", mucho: "Las fotos pierden detalle: para subir a un trámite con límite de peso." };

/** Achica y vuelve a codificar con el canvas del navegador. Lo que no sabe leer, lo deja como estaba. */
const recodificar: Recodificar = async (img, maxLado, calidad) => {
    let mapa: ImageBitmap;
    if (img.formato === "jpg") mapa = await createImageBitmap(new Blob([img.bytes as BlobPart], { type: "image/jpeg" }));
    else {
        const d = new ImageData(img.ancho, img.alto), n = img.ancho * img.alto;
        for (let i = 0; i < n; i++) { const o = i * 4; if (img.formato === "rgb") { d.data[o] = img.bytes[i * 3]!; d.data[o + 1] = img.bytes[i * 3 + 1]!; d.data[o + 2] = img.bytes[i * 3 + 2]!; } else d.data[o] = d.data[o + 1] = d.data[o + 2] = img.bytes[i]!; d.data[o + 3] = 255; }
        mapa = await createImageBitmap(d);
    }
    const e = Math.min(1, maxLado / Math.max(mapa.width, mapa.height)), ancho = Math.max(1, Math.round(mapa.width * e)), alto = Math.max(1, Math.round(mapa.height * e));
    const c = Object.assign(document.createElement("canvas"), { width: ancho, height: alto }), g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high"; g.drawImage(mapa, 0, 0, ancho, alto); mapa.close();
    const b = await new Promise<Blob | null>((si) => c.toBlob(si, "image/jpeg", calidad));
    c.width = 0;
    return b ? { jpg: new Uint8Array(await b.arrayBuffer()), ancho, alto } : null;
};

export function ComprimirPdf() {
    const { abrir, cerrar, espera } = useAbrirPdf(), { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const [doc, setDoc] = useState<{ d: DocAbierto; archivo: File } | null>(null), [nivel, setNivel] = useState<Nivel>("medio"), [ocupado, setOcupado] = useState(false), [avance, setAvance] = useState<number | null>(null);
    const [hecho, setHecho] = useState<{ bytes: Uint8Array; achicadas: number; imagenes: number; vista: Vista } | null>(null), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" }), turno = useRef(0);

    const comprimir = async (d: DocAbierto, n: Nivel) => {
        const mio = ++turno.current;
        void hecho?.vista.loadingTask.destroy();
        setOcupado(true); setHecho(null); setAvance(0); setDicho({ texto: "" });
        try {
            const [{ comprimirPdf }, { armarPdf, abrirPdf }] = await Promise.all([import("@/lib/tools/pdf/comprimir"), import("@/lib/tools/pdf/documento")]);
            // Comprimir cambia el documento por dentro: se trabaja sobre una copia para poder probar otro nivel.
            const copia = await abrirPdf(await armarPdf([d.doc], Array.from({ length: d.paginas }, (_, pagina) => ({ doc: 0, pagina }))));
            const r = await comprimirPdf(copia, d.bytes, NIVELES[n], recodificar, (h, t) => { if (mio === turno.current) setAvance(h / t); });
            if (mio !== turno.current) return;
            const vista = await abrirVista(r.bytes);
            if (mio !== turno.current) { void vista.loadingTask.destroy(); return; }
            setHecho({ ...r, vista });
            setDicho({ texto: r.bytes === d.bytes ? "Este PDF ya está ajustado: no hay nada que achicar sin arruinarlo." : r.achicadas ? `Se achicaron ${cuantas(r.achicadas, "imagen", "imágenes")} de ${r.imagenes}. El texto sigue igual: se puede buscar y copiar.` : "No tenía imágenes que achicar; se ordenó por dentro." });
            trackImmediate("process", { type: n });
        } catch { if (mio === turno.current) setDicho({ texto: "No se pudo comprimir este PDF. El original no cambió.", mal: true }); } finally { if (mio === turno.current) { setOcupado(false); setAvance(null); } }
    };
    const recibir = async (archivo: File) => {
        setOcupado(true); setDicho({ texto: "" });
        const d = await abrir(archivo);
        setOcupado(false);
        if (d === "danado") return setDicho({ texto: `No se pudo abrir ${archivo.name}: el archivo viene dañado.`, mal: true });
        if (!d) return;
        if (doc) cerrar(doc.d);
        setDoc({ d, archivo }); await comprimir(d, nivel);
    };
    const antes = doc?.d.bytes.length ?? 0, ahora = hecho?.bytes.length ?? 0, baja = antes ? Math.max(0, Math.round((1 - ahora / antes) * 100)) : 0;

    const entrada = (
        <>
            <LadoCabecera titulo={doc ? doc.d.nombre : "Tu PDF"}>{doc ? <Accion onClick={() => { turno.current++; cerrar(doc.d); setDoc(null); setHecho(null); setOcupado(false); setDicho({ texto: "" }); }}>Cambiar archivo</Accion> : null}</LadoCabecera>
            {espera ? <PedirClave espera={espera} /> : doc ? (
                <div className="do-comparar">
                    <figure><Miniatura vista={doc.d.vista} pagina={0} ancho={520} /><figcaption>Antes, {peso(antes)}</figcaption></figure>
                    <figure>{hecho ? <Miniatura key={ahora} vista={hecho.vista} pagina={0} ancho={520} /> : <span className="do-mini" />}<figcaption>{hecho ? `Después, ${peso(ahora)}` : "Después"}</figcaption></figure>
                </div>
            ) : <ZonaArchivos clases={["pdf"]} titulo="Elegir un PDF" alRecibir={(r) => void recibir(r[0]!.archivo)} />}
            {doc || ocupado || espera ? null : <div className="md-fila-acciones"><Accion onClick={async () => void recibir(await pdfDeEjemplo())}>Probar con un ejemplo</Accion></div>}
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Más liviano" />
            <Selector etiqueta="Cuánto achicar" valor={nivel} alCambiar={(n) => { setNivel(n); if (doc) void comprimir(doc.d, n); }} opciones={[{ valor: "poco", texto: "Poco" }, { valor: "medio", texto: "Medio" }, { valor: "mucho", texto: "Mucho" }]} />
            <p className="cl-nota">{DICE[nivel]}</p>
            {doc ? <div className="md-cifra"><p className="md-rotulo">{hecho ? `De ${peso(antes)} a ${peso(ahora)}` : "Pesa"}</p><p className="md-grande">{hecho ? (baja ? `${baja} % menos` : "Igual") : peso(antes)}</p></div> : null}
            {avance !== null ? <progress className="do-avance" value={avance} max={1} aria-label="Avance" /> : null}
            <div className="md-fila-acciones"><Accion principal disabled={!hecho || ocupado} onClick={() => { descargarBlob(new Blob([hecho!.bytes as BlobPart], { type: "application/pdf" }), `${nombreArchivo(doc!.d.nombre, "documento")}-liviano.pdf`); trackImmediate("download", { type: nivel }); }}>Descargar</Accion></div>
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{ocupado && !espera ? "Trabajando…" : dicho.texto}</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Comprimir PDF" entrada={entrada} resultado={resultado} />;
}
