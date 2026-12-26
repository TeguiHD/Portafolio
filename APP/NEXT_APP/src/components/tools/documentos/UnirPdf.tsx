"use client";

import { useRef, useState } from "react";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { cuantas, Miniatura, nuevoId, PedirClave, peso, useAbrirPdf, type DocAbierto } from "./abrir";
import { reubicar, useArrastre } from "./arrastre";
import { pdfDeEjemplo } from "./ejemplo";
import { Abajo, Arriba, Asa, Quitar } from "./iconos";
import { fotoAPdf } from "./imagenes";
import { ZonaArchivos, type Recibido } from "./ZonaArchivos";

const SLUG = "unir-pdf";

export function UnirPdf() {
    const { abrir, cerrar, espera } = useAbrirPdf(), { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const [docs, setDocs] = useState<DocAbierto[]>([]), [ocupado, setOcupado] = useState(false), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" });
    const [parejas, setParejas] = useState<"no" | "si">("no"), [nombre, setNombre] = useState("documento-unido"), lista = useRef<HTMLUListElement>(null);
    const orden = docs.map((d) => d.id);
    const alMover = (de: number, a: number) => { setDocs((v) => reubicar(v, de, a)); setDicho({ texto: `${docs[de]!.nombre} quedó en el lugar ${a + 1} de ${docs.length}.` }); };
    const { asa, mover, marcaDe, recordar } = useArrastre(lista, orden, alMover);

    const recibir = async (r: Recibido[]) => {
        if (ocupado) return;
        setOcupado(true); setDicho({ texto: "" });
        const malos: string[] = [];
        for (const { archivo, clase } of r) {
            const pdf = clase === "imagen" ? await fotoAPdf(archivo).catch(() => null) : archivo, d = pdf ? await abrir(pdf) : "danado";
            if (d === "danado") malos.push(archivo.name); else if (d) setDocs((v) => [...v, { ...d, id: nuevoId(), nombre: archivo.name }]);
        }
        if (malos.length) setDicho({ texto: `No se pudo abrir ${malos.join(", ")}: el archivo viene dañado.`, mal: true });
        setOcupado(false);
    };
    const quitar = (d: DocAbierto) => { recordar(); cerrar(d); setDocs((v) => v.filter((x) => x !== d)); setDicho({ texto: `Quitaste ${d.nombre}.` }); };
    const total = docs.reduce((s, d) => s + d.paginas, 0);
    const unir = async () => {
        setOcupado(true); setDicho({ texto: "" });
        try {
            const { armarPdf } = await import("@/lib/tools/pdf/documento");
            const bytes = await armarPdf(docs.map((d) => d.doc), docs.flatMap((d, doc) => d.vista ? Array.from({ length: d.paginas }, (_, pagina) => ({ doc, pagina })) : []));
            const final = parejas === "si" ? await conHojasParejas(bytes) : bytes;
            descargarBlob(new Blob([final as BlobPart], { type: "application/pdf" }), `${nombreArchivo(nombre, "documento-unido")}.pdf`);
            setDicho({ texto: `Listo: un PDF de ${cuantas(total, "página", "páginas")} y ${peso(final.length)}.` });
            trackImmediate("download", { type: "pdf", count: docs.length });
        } catch { setDicho({ texto: "No se pudo unir: alguno de los archivos trae páginas que no se pueden copiar.", mal: true }); } finally { setOcupado(false); }
    };

    const entrada = (
        <>
            <LadoCabecera titulo={docs.length ? "En este orden" : "Tus archivos"}>{docs.length > 1 ? <Accion onClick={() => { recordar(); setDocs((v) => [...v].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }))); }}>Ordenar por nombre</Accion> : null}</LadoCabecera>
            {docs.length ? (
                <ul className="do-lista" ref={lista}>
                    {docs.map((d, i) => (
                        <li key={d.id} data-marca={marcaDe(i)}>
                            <span className="do-asa" {...asa(i)} title="Arrastra para cambiar el orden"><Asa /></span>
                            <Miniatura vista={d.vista} pagina={0} ancho={96} />
                            <span className="do-que"><b>{d.nombre}</b><small>{cuantas(d.paginas, "página", "páginas")}, {peso(d.bytes.length)}</small></span>
                            <span className="do-mandos">
                                <button type="button" aria-label={`Subir ${d.nombre}`} disabled={!i} onClick={() => mover(i, i - 1)}><Arriba /></button>
                                <button type="button" aria-label={`Bajar ${d.nombre}`} disabled={i === docs.length - 1} onClick={() => mover(i, i + 1)}><Abajo /></button>
                                <button type="button" aria-label={`Quitar ${d.nombre}`} onClick={() => quitar(d)}><Quitar /></button>
                            </span>
                        </li>
                    ))}
                </ul>
            ) : null}
            {espera ? <PedirClave espera={espera} /> : <ZonaArchivos clases={["pdf", "imagen"]} varios chica={docs.length > 0} titulo={docs.length ? "Agregar más" : "Elegir PDF o imágenes"} alRecibir={(r) => void recibir(r)} />}
            {docs.length || ocupado ? null : <div className="md-fila-acciones"><Accion onClick={async () => { const e = await pdfDeEjemplo(); await recibir([{ archivo: e, clase: "pdf" }, { archivo: new File([e], "otro-ejemplo.pdf", { type: e.type }), clase: "pdf" }]); }}>Probar con un ejemplo</Accion></div>}
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="El PDF unido" />
            {docs.length ? <div className="md-cifra"><p className="md-rotulo">De {cuantas(docs.length, "archivo", "archivos")}</p><p className="md-grande">{cuantas(total, "página", "páginas")}</p></div> : <p className="cl-nota">Agrega dos o más archivos: salen uno detrás de otro, en el orden que los dejes.</p>}
            <div className="md-campo"><label className="md-etiqueta" htmlFor="un-nombre">Nombre del archivo</label><input id="un-nombre" className="cl-entrada cl-chica" value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} /></div>
            <Selector etiqueta="Tamaño de las hojas" valor={parejas} alCambiar={setParejas} opciones={[{ valor: "no", texto: "Como vienen" }, { valor: "si", texto: "Todas carta" }]} />
            <div className="md-fila-acciones"><Accion principal disabled={ocupado || docs.length < 2} onClick={() => void unir()}>Unir y descargar</Accion></div>
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{ocupado && !espera ? "Trabajando…" : dicho.texto}</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Unir PDF" entrada={entrada} resultado={resultado} />;
}

/** Lleva cada página a una hoja carta, centrada y sin deformarla: útil cuando se mezclan escaneos, fotos y documentos. */
async function conHojasParejas(bytes: Uint8Array): Promise<Uint8Array> {
    const { hojasParejas } = await import("@/lib/tools/pdf/documento");
    return hojasParejas(bytes);
}
