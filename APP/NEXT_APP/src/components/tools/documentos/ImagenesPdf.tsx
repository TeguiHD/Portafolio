"use client";

import { useEffect, useRef, useState } from "react";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { descargarBlob } from "@/lib/tools/descargar";
import type { Hoja } from "@/lib/tools/pdf/documento";
import { cuantas, nuevoId, peso } from "./abrir";
import { reubicar, useArrastre } from "./arrastre";
import { Asa, Derecha, Girar, Izquierda, Quitar } from "./iconos";
import { prepararImagen } from "./imagenes";
import { ZonaArchivos, type Recibido } from "./ZonaArchivos";

const SLUG = "imagenes-a-pdf";
interface Foto { id: string; archivo: File; url: string; giro: number; ancho: number; alto: number }

export function ImagenesPdf() {
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false }), lista = useRef<HTMLUListElement>(null), urls = useRef(new Set<string>());
    const [fotos, setFotos] = useState<Foto[]>([]), [hoja, setHoja] = useState<Hoja>("carta"), [margen, setMargen] = useState<"0" | "10" | "20">("10"), [ocupado, setOcupado] = useState(false), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" });
    useEffect(() => { const u = urls.current; return () => { for (const x of u) URL.revokeObjectURL(x); }; }, []);
    const { asa, mover, marcaDe, recordar } = useArrastre(lista, fotos.map((f) => f.id), (de, a) => { setFotos((v) => reubicar(v, de, a)); setDicho({ texto: `${fotos[de]!.archivo.name} quedó en la página ${a + 1}.` }); }, true);

    const recibir = async (r: Recibido[]) => {
        const malas: string[] = [];
        for (const { archivo } of r) try {
            const m = await createImageBitmap(archivo, { imageOrientation: "from-image" }), url = URL.createObjectURL(archivo);
            urls.current.add(url); const f = { id: nuevoId(), archivo, url, giro: 0, ancho: m.width, alto: m.height }; m.close(); setFotos((v) => [...v, f]);
        } catch { malas.push(archivo.name); }
        setDicho(malas.length ? { texto: `No se pudo abrir ${malas.join(", ")}.`, mal: true } : { texto: "" });
    };
    const quitar = (f: Foto) => { recordar(); URL.revokeObjectURL(f.url); urls.current.delete(f.url); setFotos((v) => v.filter((x) => x !== f)); };
    const armar = async () => {
        setOcupado(true); setDicho({ texto: "" });
        try {
            const { imagenesAPdf } = await import("@/lib/tools/pdf/documento"), listas = [];
            for (const f of fotos) listas.push(await prepararImagen(f.archivo, { giro: f.giro % 360 }));
            const bytes = await imagenesAPdf(listas, { hoja, margen: Number(margen) });
            descargarBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), "imagenes.pdf");
            setDicho({ texto: `Listo: ${cuantas(fotos.length, "página", "páginas")}, ${peso(bytes.length)}.` }); trackImmediate("download", { type: hoja, count: fotos.length });
        } catch { setDicho({ texto: "No se pudo armar el PDF: alguna imagen es demasiado grande para la memoria de este equipo.", mal: true }); } finally { setOcupado(false); }
    };
    /** La forma de la hoja en la vista previa. */
    const forma = (f: Foto) => { const de = f.giro % 180 ? [f.alto, f.ancho] : [f.ancho, f.alto], [w, h] = hoja === "foto" ? de : hoja === "carta" ? [215.9, 279.4] : hoja === "oficio" ? [216, 330] : [210, 297]; return hoja !== "foto" && de[0]! > de[1]! ? `${h}/${w}` : `${w}/${h}`; };

    const entrada = (
        <>
            <LadoCabecera titulo={fotos.length ? "Una por página" : "Tus imágenes"} />
            {fotos.length ? (
                <ul className="do-hojas" ref={lista}>
                    {fotos.map((f, i) => (
                        <li key={f.id} data-marca={marcaDe(i)}>
                            <span className="do-papel" style={{ aspectRatio: forma(f), padding: `${Number(margen) / 2.2}%` }}><img src={f.url} alt="" style={f.giro % 180 ? { rotate: `${f.giro}deg`, scale: String(Math.min(f.ancho, f.alto) / Math.max(f.ancho, f.alto)) } : { rotate: `${f.giro}deg` }} /></span>
                            <span className="do-hoja-pie">
                                <span className="do-asa" {...asa(i)} title="Arrastra para cambiar el orden"><Asa /></span><b>{i + 1}</b>
                                <button type="button" aria-label={`Llevar antes ${f.archivo.name}`} disabled={!i} onClick={() => mover(i, i - 1)}><Izquierda /></button>
                                <button type="button" aria-label={`Llevar después ${f.archivo.name}`} disabled={i === fotos.length - 1} onClick={() => mover(i, i + 1)}><Derecha /></button>
                                <button type="button" aria-label={`Girar ${f.archivo.name}`} onClick={() => setFotos((v) => v.map((x) => (x === f ? { ...x, giro: x.giro + 90 } : x)))}><Girar /></button>
                                <button type="button" aria-label={`Quitar ${f.archivo.name}`} onClick={() => quitar(f)}><Quitar /></button>
                            </span>
                        </li>
                    ))}
                </ul>
            ) : null}
            <ZonaArchivos clases={["imagen"]} varios chica={fotos.length > 0} titulo={fotos.length ? "Agregar más" : "Elegir imágenes"} alRecibir={(r) => void recibir(r)} />
            {fotos.length ? null : <div className="md-fila-acciones"><Accion onClick={async () => { const { fotoDeEjemplo } = await import("@/lib/tools/foto-ejemplo"); await recibir([{ archivo: await fotoDeEjemplo(), clase: "imagen" }]); }}>Probar con un ejemplo</Accion></div>}
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="El PDF" />
            <Selector etiqueta="Hoja" valor={hoja} alCambiar={setHoja} opciones={[{ valor: "carta", texto: "Carta" }, { valor: "oficio", texto: "Oficio" }, { valor: "a4", texto: "A4" }, { valor: "foto", texto: "Como la foto" }]} />
            <Selector etiqueta="Margen" valor={margen} alCambiar={setMargen} opciones={[{ valor: "0", texto: "Sin margen" }, { valor: "10", texto: "1 cm" }, { valor: "20", texto: "2 cm" }]} />
            {hoja === "oficio" ? <p className="cl-nota">El oficio que se usa en Chile: 216 × 330&nbsp;mm.</p> : null}
            {fotos.length ? <div className="md-cifra"><p className="md-rotulo">Va a tener</p><p className="md-grande">{cuantas(fotos.length, "página", "páginas")}</p></div> : null}
            <div className="md-fila-acciones"><Accion principal disabled={!fotos.length || ocupado} onClick={() => void armar()}>Descargar PDF</Accion></div>
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{ocupado ? "Trabajando…" : dicho.texto}</p>
            <Estado partes={["Un JPG derecho entra sin perder calidad", dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Imágenes a PDF" entrada={entrada} resultado={resultado} />;
}
