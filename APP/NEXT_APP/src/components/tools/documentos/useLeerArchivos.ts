"use client";

import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";
import { armarLector } from "@/lib/tools/lector";
import { ordenarTexto } from "@/lib/tools/texto-leido";
import { useAbrirPdf } from "./abrir";
import { pintarPagina } from "./vista";
import type { Recibido } from "./ZonaArchivos";

/** El texto de unas fotos o de un PDF, leído en el equipo: lo usan «Imagen a texto» y «Entender una carta». `alTerminar` dice si hubo que reconocer letras. */
export function useLeerArchivos(alTerminar: (como: "ocr" | "pdf") => void) {
    const { abrir, cerrar, espera } = useAbrirPdf();
    const [vista, setVista] = useState<{ url: string; nombre: string } | null>(null), [texto, setTexto] = useState(""), [avance, setAvance] = useState<{ que: string; v: number } | null>(null), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" });
    const lector = useRef<Promise<Worker> | null>(null), turno = useRef(0), url = useRef<string | null>(null);
    useEffect(() => () => { turno.current++; void lector.current?.then((w) => w.terminate()); if (url.current) URL.revokeObjectURL(url.current); }, []);

    /** El lector se arma una vez y se reutiliza: la primera vez baja unos 6 MB, que después quedan guardados en el navegador. */
    const pedirLector = () => {
        lector.current ??= armarLector((v) => setAvance((a) => (a ? { ...a, v } : a)));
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
            alTerminar(hojas ? "ocr" : "pdf");
        } catch { if (mio === turno.current) setDicho({ texto: "No se pudo leer. Revisa tu conexión: la primera vez hay que bajar el lector.", mal: true }); } finally { if (mio === turno.current) setAvance(null); }
    };
    /** Deja todo como al entrar; si estaba leyendo, para. */
    const soltar = () => { turno.current++; if (url.current) { URL.revokeObjectURL(url.current); url.current = null; } setVista(null); setTexto(""); setDicho({ texto: "" }); setAvance(null); };
    return { leer, soltar, vista, texto, setTexto, avance, dicho, espera };
}
