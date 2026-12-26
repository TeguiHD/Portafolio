"use client";

import { useRef, useState } from "react";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { crearZip } from "@/lib/tools/zip";
import { cuantas, Miniatura, nuevoId, PedirClave, useAbrirPdf, type DocAbierto } from "./abrir";
import { reubicar, useArrastre } from "./arrastre";
import { pdfDeEjemplo } from "./ejemplo";
import { Asa, Derecha, Girar, Izquierda, Quitar } from "./iconos";
import { ZonaArchivos } from "./ZonaArchivos";

const SLUG = "organizar-pdf";
interface HojaPdf { id: string; pagina: number; giro: number }
type Salida = "todo" | "marcadas" | "separar";

export function OrganizarPdf() {
    const { abrir, cerrar, espera } = useAbrirPdf(), { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const [doc, setDoc] = useState<DocAbierto | null>(null), [hojas, setHojas] = useState<HojaPdf[]>([]), [pasado, setPasado] = useState<HojaPdf[][]>([]), [sel, setSel] = useState<ReadonlySet<string>>(new Set());
    const [salida, setSalida] = useState<Salida>("todo"), [cada, setCada] = useState("1"), [rango, setRango] = useState(""), [ocupado, setOcupado] = useState(false), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" });
    const lista = useRef<HTMLUListElement>(null), orden = hojas.map((h) => h.id);
    const cambiar = (nuevas: HojaPdf[]) => { setPasado((p) => [...p.slice(-49), hojas]); setHojas(nuevas); };
    const { asa, mover, marcaDe, recordar } = useArrastre(lista, orden, (de, a) => { cambiar(reubicar(hojas, de, a)); setDicho({ texto: `La página ${hojas[de]!.pagina + 1} quedó en el lugar ${a + 1}.` }); }, true);

    const recibir = async (archivo: File) => {
        setOcupado(true); setDicho({ texto: "" });
        const d = await abrir(archivo);
        setOcupado(false);
        if (d === "danado") return setDicho({ texto: `No se pudo abrir ${archivo.name}: el archivo viene dañado.`, mal: true });
        if (!d) return;
        if (doc) cerrar(doc);
        setDoc(d); setPasado([]); setSel(new Set()); setRango(""); setHojas(Array.from({ length: d.paginas }, (_, pagina) => ({ id: nuevoId(), pagina, giro: 0 })));
    };
    const marcar = (id: string) => setSel((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); if (n.size && salida === "todo") setSalida("marcadas"); return n; });
    const marcarRango = async (texto: string) => {
        setRango(texto);
        const { leerRango } = await import("@/lib/tools/pdf/documento"), r = leerRango(texto, doc?.paginas ?? 0);
        if (r) { const s = new Set(r); setSel(new Set(hojas.filter((h) => s.has(h.pagina)).map((h) => h.id))); setSalida((v) => (v === "todo" ? "marcadas" : v)); }
        setDicho(r || !texto.trim() ? { texto: "" } : { texto: `Escribe números entre 1 y ${doc?.paginas}, como 1-3, 7.`, mal: true });
    };
    const tocadas = sel.size ? hojas.filter((h) => sel.has(h.id)) : hojas;
    const girar = (solo?: string) => cambiar(hojas.map((h) => ((solo ? h.id === solo : !sel.size || sel.has(h.id)) ? { ...h, giro: h.giro + 90 } : h)));
    const quitar = (solo?: string) => {
        const quedan = hojas.filter((h) => (solo ? h.id !== solo : !sel.has(h.id)));
        if (!quedan.length) return setDicho({ texto: "Tiene que quedar al menos una página.", mal: true });
        recordar(); cambiar(quedan); setSel((s) => new Set([...s].filter((id) => quedan.some((h) => h.id === id)))); setDicho({ texto: `Quitaste ${cuantas(hojas.length - quedan.length, "página", "páginas")}.` });
    };

    const n = Math.max(1, Math.min(hojas.length || 1, Math.floor(Number(cada)) || 1)), partes = Math.ceil(hojas.length / n);
    const guardar = async () => {
        if (!doc) return;
        setOcupado(true); setDicho({ texto: "" });
        try {
            const { armarPdf } = await import("@/lib/tools/pdf/documento"), base = nombreArchivo(doc.nombre, "documento");
            const armar = (hs: HojaPdf[]) => armarPdf([doc.doc], hs.map((h) => ({ doc: 0, pagina: h.pagina, giro: h.giro })));
            if (salida === "separar" && partes > 1) {
                const archivos: { nombre: string; blob: Blob }[] = [], cifras = String(partes).length;
                for (let i = 0; i < partes; i++) archivos.push({ nombre: `${base}-${String(i + 1).padStart(cifras, "0")}.pdf`, blob: new Blob([await armar(hojas.slice(i * n, (i + 1) * n)) as BlobPart], { type: "application/pdf" }) });
                descargarBlob(await crearZip(archivos), `${base}-separado.zip`);
                setDicho({ texto: `Listo: ${partes} PDF en un ZIP.` });
            } else {
                const hs = salida === "marcadas" ? hojas.filter((h) => sel.has(h.id)) : hojas;
                descargarBlob(new Blob([await armar(hs) as BlobPart], { type: "application/pdf" }), `${base}-${salida === "marcadas" ? "extracto" : "ordenado"}.pdf`);
                setDicho({ texto: `Listo: un PDF de ${cuantas(hs.length, "página", "páginas")}.` });
            }
            trackImmediate("download", { type: salida });
        } catch { setDicho({ texto: "No se pudo armar el PDF: trae páginas que no se pueden copiar.", mal: true }); } finally { setOcupado(false); }
    };

    const entrada = !doc ? (
        <>
            <LadoCabecera titulo="Tu PDF" />
            {espera ? <PedirClave espera={espera} /> : <ZonaArchivos clases={["pdf"]} titulo="Elegir un PDF" alRecibir={(r) => void recibir(r[0]!.archivo)} />}
            {ocupado ? null : <div className="md-fila-acciones"><Accion onClick={async () => void recibir(await pdfDeEjemplo())}>Probar con un ejemplo</Accion></div>}
        </>
    ) : (
        <>
            <LadoCabecera titulo={doc.nombre}><Accion onClick={() => { cerrar(doc); setDoc(null); setHojas([]); setDicho({ texto: "" }); }}>Cambiar archivo</Accion></LadoCabecera>
            <div className="do-barra">
                <Accion onClick={() => girar()}>{sel.size ? "Girar las marcadas" : "Girar todas"}</Accion>
                <Accion disabled={!sel.size} onClick={() => quitar()}>Quitar las marcadas</Accion>
                <Accion onClick={() => { recordar(); cambiar([...hojas].reverse()); }}>Invertir el orden</Accion>
                <Accion disabled={!pasado.length} onClick={() => { recordar(); setHojas(pasado.at(-1)!); setPasado(pasado.slice(0, -1)); }}>Deshacer</Accion>
            </div>
            <ul className="do-hojas" ref={lista}>
                {hojas.map((h, i) => (
                    <li key={h.id} data-marca={marcaDe(i)} data-marcada={sel.has(h.id) || undefined}>
                        <button type="button" className="do-hoja" aria-pressed={sel.has(h.id)} aria-label={`Marcar la página ${h.pagina + 1}`} onClick={() => marcar(h.id)}><Miniatura vista={doc.vista} pagina={h.pagina} giro={h.giro} /></button>
                        <span className="do-hoja-pie">
                            <span className="do-asa" {...asa(i)} title="Arrastra para cambiar el orden"><Asa /></span><b>{h.pagina + 1}</b>
                            <button type="button" aria-label={`Llevar antes la página ${h.pagina + 1}`} disabled={!i} onClick={() => mover(i, i - 1)}><Izquierda /></button>
                            <button type="button" aria-label={`Llevar después la página ${h.pagina + 1}`} disabled={i === hojas.length - 1} onClick={() => mover(i, i + 1)}><Derecha /></button>
                            <button type="button" aria-label={`Girar la página ${h.pagina + 1}`} onClick={() => girar(h.id)}><Girar /></button>
                            <button type="button" aria-label={`Quitar la página ${h.pagina + 1}`} onClick={() => quitar(h.id)}><Quitar /></button>
                        </span>
                    </li>
                ))}
            </ul>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Lo que vas a bajar" />
            <Selector etiqueta="Qué guardar" valor={salida} alCambiar={setSalida} opciones={[{ valor: "todo", texto: "Todo" }, { valor: "marcadas", texto: "Lo marcado" }, { valor: "separar", texto: "Separado" }]} />
            {salida === "separar"
                ? <div className="md-campo"><label className="md-etiqueta" htmlFor="or-cada">Un PDF cada tantas páginas</label><input id="or-cada" className="cl-entrada cl-chica" type="number" inputMode="numeric" min={1} max={hojas.length || 1} value={cada} onChange={(e) => setCada(e.target.value)} /></div>
                : <div className="md-campo"><label className="md-etiqueta" htmlFor="or-rango">Marcar por número <small>por ejemplo 1-3, 7</small></label><input id="or-rango" className="cl-entrada cl-chica" value={rango} disabled={!doc} autoComplete="off" onChange={(e) => void marcarRango(e.target.value)} /></div>}
            {doc ? <div className="md-cifra"><p className="md-rotulo">{salida === "separar" ? "Van a salir" : "Va a tener"}</p><p className="md-grande">{salida === "separar" ? cuantas(partes, "archivo", "archivos") : cuantas(salida === "marcadas" ? sel.size : hojas.length, "página", "páginas")}</p></div> : null}
            <div className="md-fila-acciones"><Accion principal disabled={!doc || ocupado || (salida === "marcadas" && !tocadas.some((h) => sel.has(h.id)))} onClick={() => void guardar()}>Descargar</Accion></div>
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{ocupado && !espera ? "Trabajando…" : dicho.texto}</p>
            <Estado partes={[doc ? "El archivo original no cambia" : null, dondeSeProcesa(SLUG)]} />
        </>
    );
    return <div className="do-ancha"><MesaDos etiqueta="Ordenar y dividir PDF" entrada={entrada} resultado={resultado} /></div>;
}
