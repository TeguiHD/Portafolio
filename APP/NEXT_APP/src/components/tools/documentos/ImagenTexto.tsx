"use client";

import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolTracking } from "@/hooks/useDebounce";
import { descargarTexto, nombreArchivo } from "@/lib/tools/descargar";
import { ordenarTexto } from "@/lib/tools/texto-leido";
import { cuantas, PedirClave, useAbrirPdf } from "./abrir";
import { pintarPagina } from "./vista";
import { ZonaArchivos, type Recibido } from "./ZonaArchivos";

const SLUG = "imagen-a-texto", BASE = "/ia/documentos/tesseract-7.0.0";

export function ImagenTexto() {
    const { abrir, cerrar, espera } = useAbrirPdf(), { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false }), { copiado, copiar } = useCopiarHerramienta(SLUG);
    const [vista, setVista] = useState<{ url: string; nombre: string } | null>(null), [texto, setTexto] = useState(""), [avance, setAvance] = useState<{ que: string; v: number } | null>(null), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" });
    const lector = useRef<Promise<Worker> | null>(null), turno = useRef(0), url = useRef<string | null>(null);
    useEffect(() => () => { turno.current++; void lector.current?.then((w) => w.terminate()); if (url.current) URL.revokeObjectURL(url.current); }, []);

    /** El lector se arma una vez y se reutiliza: la primera vez baja unos 6 MB, que después quedan guardados en el navegador. */
    const pedirLector = () => {
        lector.current ??= import("tesseract.js").then(({ createWorker }) => createWorker("spa", 1, {
            workerPath: `${BASE}/worker.min.js`, corePath: BASE, langPath: BASE, workerBlobURL: false, gzip: true,
            logger: (m) => { if (m.status === "recognizing text") setAvance((a) => (a ? { ...a, v: m.progress } : a)); },
        }));
        lector.current.catch(() => { lector.current = null; });
        return lector.current;
    };
    const mostrar = (b: Blob, nombre: string) => { if (url.current) URL.revokeObjectURL(url.current); url.current = URL.createObjectURL(b); setVista({ url: url.current, nombre }); };

    const leer = async (r: Recibido[]) => {
        const mio = ++turno.current, partes: string[] = [];
        let dudas = 0, hojas = 0, copiadas = 0;
        setTexto(""); setDicho({ texto: "" }); setAvance({ que: "Preparando el lector…", v: 0 });
        const reconocer = async (imagen: Blob | HTMLCanvasElement, que: string) => {
            const w = await pedirLector(); if (mio !== turno.current) return;
            setAvance({ que, v: 0 });
            const { data } = await w.recognize(imagen);
            hojas++; if (data.confidence < 70) dudas++;
            const t = ordenarTexto(data.text); if (t) partes.push(t);
            if (mio === turno.current) setTexto(partes.join("\n\n"));
        };
        try {
            for (const { archivo, clase } of r) {
                if (clase === "imagen") { mostrar(archivo, archivo.name); await reconocer(archivo, `Leyendo ${archivo.name}…`); }
                else {
                    const d = await abrir(archivo);
                    if (!d || d === "danado") { if (d) setDicho({ texto: `No se pudo abrir ${archivo.name}: viene dañado.`, mal: true }); continue; }
                    for (let p = 1; p <= d.paginas && mio === turno.current; p++) {
                        const que = `Página ${p} de ${d.paginas}…`, c = await (await d.vista.getPage(p)).getTextContent();
                        const ya = c.items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("");
                        const lienzo = await pintarPagina(d.vista, p, 2000);
                        lienzo.toBlob((b) => { if (b && mio === turno.current) mostrar(b, archivo.name); }, "image/webp", 0.8);
                        // Si la página ya trae su texto, se copia tal cual: es exacto y no hace falta adivinar letras.
                        if (ya.replace(/\s/g, "").length > 20) { copiadas++; partes.push(ordenarTexto(ya)); setTexto(partes.join("\n\n")); } else await reconocer(lienzo, que);
                    }
                    cerrar(d);
                }
                if (mio !== turno.current) return;
            }
            setDicho(partes.length ? { texto: `${copiadas && !hojas ? "Ese PDF ya traía el texto: se copió exacto." : dudas ? "Hay partes que costó leer: revísalas antes de usarlas." : "Listo. Revisa los números y los nombres propios."}` } : (v) => v.mal ? v : { texto: "No se encontró texto. Prueba con una foto más derecha, con buena luz y más de cerca.", mal: true });
            trackImmediate("process", { type: hojas ? "ocr" : "pdf" });
        } catch { if (mio === turno.current) setDicho({ texto: "No se pudo leer. Revisa tu conexión: la primera vez hay que bajar el lector.", mal: true }); } finally { if (mio === turno.current) setAvance(null); }
    };
    const ejemplo = async () => {
        const c = Object.assign(document.createElement("canvas"), { width: 1100, height: 620 }), g = c.getContext("2d")!;
        g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 1100, 620); g.fillStyle = "#1c2433"; g.font = "700 46px Archivo, Arial"; g.fillText("Panadería La Esquina", 70, 110);
        g.font = "34px Archivo, Arial"; ["Marraqueta, 1 kilo   $2.190", "Hallulla, media docena   $1.450", "Pan de Pascua   $6.990", "", "Abrimos de lunes a sábado, de 7:30 a 20:00.", "¡Mañana también hay empanadas!"].forEach((l, i) => g.fillText(l, 70, 200 + i * 62));
        const b = await new Promise<Blob>((si) => c.toBlob((x) => si(x!), "image/png"));
        await leer([{ archivo: new File([b], "letrero-de-ejemplo.png", { type: "image/png" }), clase: "imagen" }]);
    };
    const palabras = texto.trim() ? texto.trim().split(/\s+/).length : 0;

    const entrada = (
        <>
            <LadoCabecera titulo={vista ? vista.nombre : "Tu imagen o PDF"} />
            {vista ? <img className="do-foto" src={vista.url} alt="Lo que se está leyendo" /> : null}
            {espera ? <PedirClave espera={espera} /> : <ZonaArchivos clases={["imagen", "pdf"]} varios chica={!!vista} titulo={vista ? "Leer otra" : "Elegir una imagen o un PDF"} alRecibir={(r) => void leer(r)} />}
            {vista || avance ? null : <><p className="cl-nota">También puedes pegar una captura con Ctrl V.</p><div className="md-fila-acciones"><Accion onClick={() => void ejemplo()}>Probar con un ejemplo</Accion></div></>}
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="El texto"><Accion disabled={!texto} onClick={() => void copiar(texto, "texto")}>{copiado === "texto" ? "Copiado" : "Copiar"}</Accion><Accion disabled={!texto} onClick={() => descargarTexto(texto, `${nombreArchivo(vista?.nombre ?? "texto", "texto")}.txt`)}>Bajar .txt</Accion></LadoCabecera>
            <textarea className="md-texto do-leido" aria-label="Texto leído; lo puedes corregir" value={texto} spellCheck lang="es" placeholder="Aquí aparece el texto, listo para corregir y copiar." onChange={(e) => setTexto(e.target.value)} />
            {avance ? <progress className="do-avance" value={avance.v || undefined} max={1} aria-label={avance.que} /> : null}
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{avance ? avance.que : dicho.texto}</p>
            <Estado partes={[palabras ? cuantas(palabras, "palabra", "palabras") : null, dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Imagen a texto" entrada={entrada} resultado={resultado} />;
}
