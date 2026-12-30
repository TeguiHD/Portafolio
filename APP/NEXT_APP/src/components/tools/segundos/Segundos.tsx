"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Accion, Campo, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { enLugar, SISMOS, type Paso, type Sismo } from "@/lib/tools/segundos/ondas";
import centros from "@/modules/mapa/datos/centros.json";
import type { Lugar } from "./MapaOndas";
import "@/components/tools/chile/chile.css";
import "./segundos.css";

const SLUG = "segundos-temblor";
const MapaOndas = dynamic(() => import("./MapaOndas").then((m) => m.MapaOndas), { ssr: false, loading: () => <div className="sg-mapa" /> });
const LUGARES: (Lugar & { c: number })[] = (centros as unknown as [number, string, number, number][]).map(([c, n, la, lo]) => ({ c, n, la, lo })).sort((a, b) => a.n.localeCompare(b.n, "es"));
const DE_ENTRADA = LUGARES.find((l) => l.n === "Valparaíso")!;
const seg = (n: number) => { const r = Math.round(n); return `${r}\u00a0${r === 1 ? "segundo" : "segundos"}`; };

export function diceSegundos(l: string, p: Paso | null): string {
    if (!p) return `${l} queda a más de 1.000\u00a0km: ahí casi no se habría sentido.`;
    if (p.suave) return `En ${l} casi no se habría sentido: queda a ${Math.round(p.km).toLocaleString("es-CL")}\u00a0km.`;
    return `En ${l} pasaron unos ${seg(p.aviso)} entre el primer golpe y lo fuerte.`;
}
export const cuandoLlego = (p: Paso | null) => (p && !p.suave ? `El primer golpe llegó a los ${seg(p.p)} de partir el terremoto, y lo fuerte, a los ${Math.round(p.s)}.` : "");
type Va = "" | "p" | "s";
const VOZ: Record<Va, string> = { "": "Todavía no se siente", p: "Primer golpe: protégete", s: "Llegó lo fuerte" };

export function Segundos() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG);
    const [q, setQ] = useState<Sismo>(SISMOS[1]!), [l, setL] = useState(DE_ENTRADA), [corre, setCorre] = useState(false), [va, setVa] = useState<{ s: number; e: Va }>({ s: 0, e: "" });
    const reloj = useRef<number | null>(null), p = useMemo(() => enLugar(q, l.la, l.lo), [q, l]), dice = diceSegundos(l.n, p), cuando = cuandoLlego(p);
    const para = useCallback(() => { reloj.current = null; setCorre(false); setVa({ s: 0, e: "" }); }, []);
    useEffect(() => {
        if (!corre || !p) return; let cuadro = 0, visto = -1; const parte = performance.now();
        const paso = () => {
            const t = (performance.now() - parte) / 1000; reloj.current = t; const s = Math.floor(t);
            if (s !== visto) { visto = s; setVa({ s, e: t >= p.s ? "s" : t >= p.p ? "p" : "" }); }
            if (t > p.s + 12) { para(); return; } cuadro = requestAnimationFrame(paso);
        };
        cuadro = requestAnimationFrame(paso); return () => cancelAnimationFrame(cuadro);
    }, [corre, p, para]);

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "¿Cuántos segundos tendrías?"} />;

    const entrada = (
        <>
            <LadoCabecera titulo="Elige" />
            <Campo htmlFor="sg-sismo" etiqueta="Un terremoto que ya ocurrió"><select id="sg-sismo" className="cl-entrada" value={q.id} onChange={(e) => { para(); setQ(SISMOS.find((x) => x.id === e.target.value)!); }}>{SISMOS.map((s) => <option key={s.id} value={s.id}>{s.nombre}, magnitud {s.m.toLocaleString("es-CL", { minimumFractionDigits: 1 })}</option>)}</select></Campo>
            <Campo htmlFor="sg-lugar" etiqueta="Tu comuna"><select id="sg-lugar" className="cl-entrada" value={l.c} onChange={(e) => { para(); setL(LUGARES.find((x) => x.c === Number(e.target.value))!); }}>{LUGARES.map((x) => <option key={x.c} value={x.c}>{x.n}</option>)}</select></Campo>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Los segundos" />
            <p className="sg-dice" role="status">{dice}</p>
            <MapaOndas q={q} l={l} reloj={reloj} corre={corre} dice={`${dice} ${cuando}`} />
            <p className="sg-reloj" data-va={corre ? va.e : undefined}>{corre ? <><b>{Math.floor(va.s / 60)}:{String(va.s % 60).padStart(2, "0")}</b><span aria-live="polite">{VOZ[va.e]}</span></> : <span>Las líneas marcan dónde iba lo fuerte cada 30&nbsp;segundos.</span>}</p>
            <div className="md-fila-acciones"><Accion principal disabled={!p || p.suave} onClick={() => { if (corre) { para(); return; } setVa({ s: 0, e: "" }); setCorre(true); trackImmediate("process", { type: q.id }); }}>{corre ? "Parar" : "Verlo en tiempo real"}</Accion></div>
            {cuando ? <p className="sg-texto">{cuando}</p> : null}
            <p className="cl-nota">No es una alerta ni dice cuándo habrá otro. Se comparó con lo que midieron las estaciones en 42 sismos: el error típico de esa espera es de 0,8&nbsp;segundos. En un terremoto grande, lo peor puede venir después de que llega lo fuerte.</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="¿Cuántos segundos tendrías?" entrada={entrada} resultado={resultado} />
                <div className="sg-consejos">
                    <section>
                        <h2>Qué hacer en esos segundos</h2>
                        <ul className="sg-pasos">
                            <li>«Protégete y afírmate debajo de un elemento firme. Si no es posible ubicarte debajo, ubícate junto a él.»</li>
                            <li>«Si estás en la calle, aléjate de los edificios, postes y cables eléctricos.»</li>
                        </ul>
                        <p className="cl-nota"><a href="https://senapred.cl/sismos" target="_blank" rel="noopener noreferrer">SENAPRED</a>. Si vives en la costa y cuesta mantenerse en pie, después evacúa: <a href="/emergencia">qué hacer en un tsunami</a>.</p>
                    </section>
                    <section>
                        <h2>Que el teléfono te avise</h2>
                        <p className="sg-texto">En Android, Chile está entre los países con alertas de terremotos: «Ajustes &gt; Seguridad y emergencias &gt; Alertas de terremotos».</p>
                        <p className="cl-nota">Google advierte que pueden llegar «antes, durante o después de que empiecen los temblores». <a href="https://support.google.com/android/answer/9319337?hl=es" target="_blank" rel="noopener noreferrer">Cómo funcionan</a>.</p>
                    </section>
                </div>
            </main>
        </div>
    );
}
