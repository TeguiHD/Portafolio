"use client";

import { useEffect, useRef, useState } from "react";
import type { SlugIA } from "@/lib/ia";
import { NOMBRES_IA } from "@/lib/ia-nombres";
import { dejar, guardar, tomar, type Llegada } from "./base";
import { HACIA_TEXTO, nombreBase, sigueEn, sigueTexto, type Pieza } from "./pieza";

/**
 * Lo que se puede hacer con un resultado además de bajarlo: guardarlo en este equipo o seguir con él en otro caso. `pieza` se arma recién al
 * pulsar. `resultado` es de qué se trata; `version` cambia si la persona lo edita: así volver a guardar reemplaza lo guardado en vez de repetirlo.
 * `ficha` es la que ya estaba guardada, si el caso se abrió desde ahí.
 */
export function Despues({ caso, pieza, tipo, resultado, version = resultado, ficha }: { caso: SlugIA; pieza: () => Pieza | null | Promise<Pieza | null>; tipo?: string; resultado: unknown; version?: unknown; ficha?: string }) {
    type Estado = { de: unknown; origen: unknown; t: "guardando" | "guardado" | "yendo" | "error"; id?: string; mensaje?: string };
    const [estado, setEstado] = useState<Estado | null>(() => (ficha ? { de: version, origen: resultado, t: "guardado", id: ficha } : null));
    const vale = estado?.de === version ? estado : null, ocupado = vale?.t === "guardando" || vale?.t === "yendo", id = estado?.origen === resultado ? estado?.id : undefined;
    const hacer = async (t: "guardando" | "yendo", f: (p: Pieza) => Promise<Estado | null>) => {
        setEstado({ de: version, origen: resultado, t, id });
        try {
            const p = await pieza();
            if (!p) throw new Error("vacía");
            setEstado(await f(p));
        } catch (e) {
            const lleno = (e as DOMException)?.name === "QuotaExceededError";
            setEstado({ de: version, origen: resultado, t: "error", id, mensaje: lleno ? "No queda espacio en el navegador. Borra algo de lo guardado y vuelve a intentarlo." : "Este navegador no deja guardar (pasa en algunas ventanas privadas). Puedes bajar el archivo." });
        }
    };
    const destinos = tipo ? sigueEn(caso, tipo) : [];
    return (
        <div className="ia-despues">
            <div className="ia-acciones">
                <button type="button" className="boton linea chico" disabled={ocupado || vale?.t === "guardado"}
                    onClick={() => void hacer("guardando", async (p) => ({ de: version, origen: resultado, t: "guardado", id: (await guardar(caso, p, id)).id }))}>
                    {vale?.t === "guardado" ? "Guardado en este equipo" : id ? "Guardar los cambios" : "Guardar en este equipo"}
                </button>
                {destinos.map((d) => (
                    <button key={d} type="button" className="boton linea chico" disabled={ocupado}
                        onClick={() => void hacer("yendo", async (p) => { if (!p.archivo) throw new Error("sin archivo"); await dejar({ a: d, de: caso, archivo: p.archivo, nombre: p.nombre ?? p.titulo }); location.assign(`/ia/${d}`); return null; })}>
                        Seguir en {NOMBRES_IA[d]}
                    </button>
                ))}
                {sigueTexto(caso).map((d) => (
                    <button key={d} type="button" className="boton linea chico" disabled={ocupado}
                        onClick={() => void hacer("yendo", async (p) => { if (!p.texto) throw new Error("sin texto"); await dejar({ a: d, de: caso, archivo: new Blob([p.texto], { type: "text/plain" }), nombre: `${nombreBase(p.titulo)}.txt` }); location.assign(`/ia/${d}`); return null; })}>
                        {HACIA_TEXTO[d]}
                    </button>
                ))}
            </div>
            <p className="ia-nota" role="status">
                {vale?.t === "guardado" && <>Quedó solo en este navegador. <a href="/ia/guardado">Ver lo guardado</a></>}
                {vale?.t === "error" && <span className="ia-error">{vale.mensaje}</span>}
            </p>
        </div>
    );
}

/** Una foto de una lista, para seguir con ella en otro caso: el botón se abre recién al pulsarlo, para no repetir tres por foto. */
export function SeguirCon({ de, archivo, nombre }: { de: SlugIA; archivo: Blob; nombre: string }) {
    const [abierto, setAbierto] = useState(false), [error, setError] = useState(false), destinos = sigueEn(de, archivo.type || "image/jpeg");
    const ir = async (a: SlugIA) => { try { await dejar({ a, de, archivo, nombre }); location.assign(`/ia/${a}`); } catch { setError(true); } };
    return (
        <div className="ia-seguir">
            <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>Seguir en otro caso<span className="ia-oculto"> con {nombre}</span></button>
            {abierto && <p>{destinos.map((d) => <button key={d} type="button" onClick={() => void ir(d)}>{NOMBRES_IA[d]}</button>)}</p>}
            {error && <p className="ia-error" role="alert">Este navegador no deja pasarla. Bájala y ábrela en el otro caso.</p>}
        </div>
    );
}

/** Lo que otro caso (o la página de lo guardado) dejó para este: se toma una vez, al abrir. */
export function useLlegada(caso: SlugIA, alLlegar: (l: Llegada) => void) {
    const f = useRef(alLlegar);
    useEffect(() => { f.current = alLlegar; });
    useEffect(() => {
        // Si la página se va a recargar para tener sus permisos (useDocumentoPropio), lo toma el documento nuevo.
        const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        if (nav && new URL(nav.name).pathname !== `/ia/${caso}`) return;
        let vivo = true;
        void tomar(caso).then((l) => { if (l && vivo) f.current(l); }).catch(() => {});
        return () => { vivo = false; };
    }, [caso]);
}
