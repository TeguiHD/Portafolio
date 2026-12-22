"use client";

import { createElement, useEffect, useRef, useState } from "react";
import { Box, RotateCcw, LoaderCircle, X } from "lucide-react";
import type { ArModel } from "@/lib/ar-launch";
import "@/modules/ar/ar.css";

export function ModelPreview({ model, autoLoad = false }: { model: ArModel; autoLoad?: boolean }) {
    const [active, setActive] = useState(autoLoad);
    const [ready, setReady] = useState(false);
    const [status, setStatus] = useState<"idle" | "loading" | "loaded" | "error">("idle");
    const [attempt, setAttempt] = useState(0);
    const viewer = useRef<HTMLElement | null>(null);
    const loadButton = useRef<HTMLButtonElement>(null);
    const restoreFocus = useRef(false);

    useEffect(() => {
        if (!active && restoreFocus.current) {
            loadButton.current?.focus();
            restoreFocus.current = false;
        }
    }, [active]);

    useEffect(() => {
        if (!active || !model.glb) return;
        let cancelled = false;
        const timer = window.setTimeout(() => { cancelled = true; setStatus("error"); }, 30_000);
        setStatus("loading");
        import("@google/model-viewer").then(() => {
            window.clearTimeout(timer);
            if (!cancelled) setReady(true);
        }).catch(() => { window.clearTimeout(timer); if (!cancelled) setStatus("error"); });
        return () => { cancelled = true; window.clearTimeout(timer); };
    }, [active, model.glb, attempt]);

    useEffect(() => {
        const element = viewer.current;
        if (!ready || !active || !model.glb || !element) return;
        setStatus("loading");
        let timer: number | null = null;
        const loaded = () => { if (timer !== null) window.clearTimeout(timer); setStatus("loaded"); };
        const failed = () => { if (timer !== null) window.clearTimeout(timer); setStatus("error"); setReady(false); };
        element.addEventListener("load", loaded);
        element.addEventListener("error", failed);
        timer = window.setTimeout(failed, 45_000);
        element.setAttribute("src", model.glb);
        return () => {
            if (timer !== null) window.clearTimeout(timer);
            element.removeEventListener("load", loaded);
            element.removeEventListener("error", failed);
        };
    }, [ready, active, model.glb, attempt]);

    if (!model.glb) return <div className="ar-visor"><p>La vista 3D del navegador necesita un archivo GLB o glTF. Tu USDZ se puede abrir en el visor de un iPhone o iPad.</p></div>;

    return (
        <div className="ar-visor">
            <div className="ar-visor-caja">
                {active && ready && createElement("model-viewer", {
                    key: `${model.glb}-${attempt}`, ref: viewer, alt: model.title,
                    "camera-controls": true, "touch-action": "pan-y", "shadow-intensity": "1",
                    "environment-image": "neutral", "interaction-prompt": "none",
                    style: { width: "100%", height: "100%", backgroundColor: "transparent" },
                })}
                {!active && <div className="ar-visor-centro"><Box size={64} strokeWidth={1} aria-hidden="true" /><p>Gíralo aquí antes de ponerlo en tu espacio.</p><button ref={loadButton} type="button" onClick={() => setActive(true)} className="ar-visor-boton">Cargar vista 3D</button></div>}
                {active && status === "loading" && <div role="status" className="ar-visor-carga"><LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />Cargando modelo…</div>}
                {status === "error" && <div role="alert" className="ar-visor-centro"><p><strong>No pudimos mostrar este modelo.</strong></p><p>Revisa la dirección, que el alojamiento permita cargarlo desde otra página (CORS) y que tu navegador tenga WebGL. Los GLB con las texturas adentro dan menos problemas.</p><button type="button" className="ar-visor-boton" onClick={() => { setReady(false); setAttempt(attempt + 1); }}><RotateCcw size={16} aria-hidden="true" />Reintentar</button></div>}
                {active && <button type="button" aria-label="Cerrar vista 3D" className="ar-visor-cerrar" onClick={() => { restoreFocus.current = true; setActive(false); setReady(false); setStatus("idle"); }}><X size={16} aria-hidden="true" />Cerrar</button>}
            </div>
            <p role="status">{status === "loaded" ? "Arrastra para girar. Pellizca o usa la rueda para acercar. También sirven las flechas del teclado." : "El modelo se descarga desde su alojamiento al cargar esta vista. No pasa por nuestro servidor."}</p>
        </div>
    );
}
