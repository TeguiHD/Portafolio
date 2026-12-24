"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { claveNota, relacionadas } from "@/modules/pulse/lib/nota-texto";
import { titular } from "@/modules/pulse/lib/titular";
import type { PulseNewsItem } from "@/modules/pulse/types";

interface Reciente { titulo: string; url: string; fecha?: string; idioma: "es" | "en" }
type Lectura = "leyendo" | "sin" | string[];
/** Lo ya pedido en esta visita: volver a una nota no la pide de nuevo. */
const leidas = new Map<string, string[]>(), deFuente = new Map<string, Reciente[]>();

/** «21 dic», en la hora de Chile. */
const dia = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "America/Santiago" }).format(new Date(iso)).replace(".", "");
const pedir = async <T,>(ruta: string, señal: AbortSignal): Promise<T | null> => {
    try { const r = await fetch(ruta, { signal: señal }); const d = (await r.json()) as T; return r.ok ? d : null; } catch { return null; }
};

/**
 * Lo que la ficha agrega al resumen del medio: lo esencial del artículo (lo lee el servidor y lo comprueba contra el
 * texto), otras notas de hoy sobre lo mismo y lo último que publicó esa fuente. Si algo no llega, simplemente no aparece.
 */
export function MasDeLaNota({ nota, todas, alAbrir }: { nota: PulseNewsItem; todas: PulseNewsItem[]; alAbrir: (n: PulseNewsItem) => void }) {
    const [lectura, setLectura] = useState<Lectura>(() => leidas.get(nota.id) ?? "leyendo");
    const [ultimas, setUltimas] = useState<Reciente[]>(() => deFuente.get(nota.id) ?? []);
    const mismas = useMemo(() => relacionadas(nota, todas), [nota, todas]);
    // Sin lo del servidor, al menos lo que ya está en la tanda de hoy.
    const deLaFuente = useMemo(() => {
        const lista: Reciente[] = ultimas.length ? ultimas : todas.filter((n) => n.source === nota.source && n.id !== nota.id).slice(0, 4).map((n) => ({ titulo: titular(n).texto, url: n.url, idioma: titular(n).lang ?? "es", ...(n.publishedAt.startsWith("2000-") ? {} : { fecha: n.publishedAt }) }));
        return lista.filter((r) => !mismas.some((m) => m.url === r.url));
    }, [ultimas, todas, nota, mismas]);

    useEffect(() => {
        const corte = new AbortController(), ruta = `/api/pulse/nota?n=${claveNota(nota.id)}`;
        if (!deFuente.has(nota.id)) void pedir<{ recientes: Reciente[] }>(ruta, corte.signal).then((d) => { if (d?.recientes?.length) { deFuente.set(nota.id, d.recientes); if (!corte.signal.aborted) setUltimas(d.recientes); } });
        if (!leidas.has(nota.id)) void pedir<{ puntos: string[] }>(`${ruta}&leer=1`, corte.signal).then((d) => {
            if (d?.puntos?.length) leidas.set(nota.id, d.puntos);
            if (!corte.signal.aborted) setLectura(d?.puntos?.length ? d.puntos : "sin");
        });
        return () => corte.abort();
    }, [nota]);

    return (
        <>
            <div className="bp-esencial" aria-busy={lectura === "leyendo" || undefined} hidden={lectura === "sin"}>
                <h3>Lo esencial</h3>
                {Array.isArray(lectura) ? (
                    <>
                        <ul>{lectura.map((p, i) => <li key={p} style={{ "--k": i } as CSSProperties}>{p}</li>)}</ul>
                        <p className="bp-esencial-nota">Lo resumió una IA a partir del artículo. Ante la duda, vale el original.</p>
                    </>
                ) : <><p className="sr-only" role="status">{lectura === "leyendo" ? "Leyendo el artículo" : ""}</p><div className="bp-leyendo" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div></>}
            </div>
            {mismas.length || deLaFuente.length ? (
                <div className="bp-seguir">
                    {mismas.length ? (
                        <div role="group" aria-labelledby="bp-mismas"><h3 id="bp-mismas">Sobre lo mismo</h3>
                            <ul>{mismas.map((n) => <li key={n.id}><button type="button" lang={titular(n).lang} onClick={() => { alAbrir(n); requestAnimationFrame(() => document.getElementById("bp-ficha-titulo")?.focus({ preventScroll: true })); }}>{titular(n).texto}</button><small>{n.source}</small></li>)}</ul>
                        </div>
                    ) : null}
                    {deLaFuente.length ? (
                        <div role="group" aria-labelledby="bp-ultimas"><h3 id="bp-ultimas">Lo último de {nota.source}</h3>
                            <ul>{deLaFuente.map((r) => <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer nofollow" lang={r.idioma === "en" ? "en" : undefined}>{r.titulo}</a>{r.fecha ? <small><time dateTime={r.fecha}>{dia(r.fecha)}</time></small> : null}</li>)}</ul>
                        </div>
                    ) : null}
                </div>
            ) : null}
        </>
    );
}
