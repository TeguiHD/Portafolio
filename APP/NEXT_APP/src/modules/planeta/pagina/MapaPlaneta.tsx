"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import costa from "../datos/costa.json";
import { parDeDecadas } from "../decadas";
import { enMapa, mapaEpoca, promedioMapa, resta, type Archivo, type Mapa, type Periodo } from "../lector/lector";
import { escrito, type Lugar } from "../lugares";
import { num, periodo } from "../tiras";
import { archivo, type Version } from "../trae";

const NORTE = 84, SUR = -60;
type Que = "temperatura" | "lluvia";
/** Frío y seco a un lado, calor y agua al otro. El medio es casi el fondo: donde no cambió, el mapa se apaga. */
const COLORES: Record<Que, { claro: [string, string, string]; oscuro: [string, string, string]; tope: number; unidad: string; texto: [string, string] }> = {
    temperatura: { claro: ["#2166ac", "#f3f1ec", "#b2182b"], oscuro: ["#5aa2e6", "#27324a", "#f0705a"], tope: 3, unidad: "°C", texto: ["más frío", "más calor"] },
    lluvia: { claro: ["#8c510a", "#f3f1ec", "#01665e"], oscuro: ["#d99a4e", "#27324a", "#3fc1b0"], tope: 50, unidad: "puntos", texto: ["llueve menos", "llueve más"] },
};
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const oscuro = () => document.documentElement.dataset.tema !== "claro" && (document.documentElement.dataset.tema === "oscuro" || !matchMedia("(prefers-color-scheme: light)").matches);

function pinta(tela: HTMLCanvasElement, m: Mapa, que: Que, en: Lugar | null) {
    const c = tela.getContext("2d")!, ancho = tela.clientWidth, alto = tela.clientHeight, z = Math.min(2, devicePixelRatio || 1), noche = oscuro(), k = COLORES[que], [a, b, d] = (noche ? k.oscuro : k.claro).map(rgb);
    tela.width = Math.round(ancho * z); tela.height = Math.round(alto * z); c.scale(z, z);
    const X = (lo: number) => ((lo + 180) / 360) * ancho, Y = (la: number) => ((NORTE - la) / (NORTE - SUR)) * alto, linea = noche ? "#f3efe4" : "#14233b";
    const tierra = new Path2D();
    for (const r of costa as number[][]) { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; if (i) tierra.lineTo(X(x / 10), Y(y / 10)); else tierra.moveTo(X(x / 10), Y(y / 10)); } tierra.closePath(); }
    // Sin dato: tramado. La lluvia se mide solo en tierra firme, y ahí el mar va liso.
    c.save(); if (que === "lluvia") c.clip(tierra); c.strokeStyle = linea; c.globalAlpha = 0.28; c.lineWidth = 1; c.beginPath();
    for (let x = -alto; x < ancho; x += 6) { c.moveTo(x, alto); c.lineTo(x + alto, 0); }
    c.stroke(); c.restore();
    const chico = document.createElement("canvas"); chico.width = m.columnas; chico.height = m.filas;
    const p = chico.getContext("2d")!, img = p.createImageData(m.columnas, m.filas);
    m.v.forEach((v, i) => {
        if (v !== v) return;
        const t = Math.max(-1, Math.min(1, v / k.tope)), q = t < 0 ? a : d, f = Math.abs(t);
        for (let j = 0; j < 3; j++) img.data[i * 4 + j] = b[j] + (q[j] - b[j]) * f;
        img.data[i * 4 + 3] = 255;
    });
    p.putImageData(img, 0, 0); c.imageSmoothingEnabled = false;
    c.drawImage(chico, 0, (90 - NORTE) / m.paso, m.columnas, (NORTE - SUR) / m.paso, 0, 0, ancho, alto);
    c.strokeStyle = linea; c.lineWidth = 0.8; c.globalAlpha = 0.75; c.stroke(tierra); c.globalAlpha = 1;
    if (en) { c.beginPath(); c.arc(X(en.lon), Y(en.lat), 6, 0, 7); c.fillStyle = "#ffc65c"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#14233b"; c.stroke(); }
}

export function MapaPlaneta({ antes, despues, en, nombre, v, elige }: { antes: Periodo; despues: Periodo; en: Lugar | null; nombre: string; v: Version; elige: (lat: number, lon: number) => void }) {
    const [que, setQue] = useState<Que>("temperatura"), [abiertos, setAbiertos] = useState<Partial<Record<Que, Archivo>>>({}), [cerca, setCerca] = useState(false), [falla, setFalla] = useState(false), [intento, setIntento] = useState(0), [punto, setPunto] = useState<{ lat: number; lon: number } | null>(null);
    const tela = useRef<HTMLCanvasElement>(null), a = abiertos[que], k = COLORES[que];
    const decadas = (a?.cabecera.decadas ?? []) as [number, number][], par = parDeDecadas(antes, despues, decadas);
    const mx = a && par && mapaEpoca(a, par[0]), my = a && par && mapaEpoca(a, par[1]), m = mx && my ? resta(my, mx) : null;
    // Se baja recién cuando está por verse.
    useEffect(() => { const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setCerca(true); o.disconnect(); } }, { rootMargin: "400px" }); o.observe(tela.current!); return () => o.disconnect(); }, []);
    useEffect(() => {
        if (!cerca || abiertos[que]) return;
        let vivo = true;
        archivo(`mapa/${que}-decadas.gz`, v.base).then((f) => { if (vivo) { setFalla(false); setAbiertos((l) => ({ ...l, [que]: f })); } }, () => { if (vivo) setFalla(true); });
        return () => { vivo = false; };
    }, [cerca, que, abiertos, v.base, intento]);
    const clave = m ? `${que}${periodo(par![0])}${periodo(par![1])}` : "";
    useEffect(() => {
        const t = tela.current!;
        if (!m) { t.width = 1; return; }
        const hace = () => pinta(t, m, que, en), o = new ResizeObserver(hace), tema = new MutationObserver(hace);
        o.observe(t); tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
        return () => { o.disconnect(); tema.disconnect(); };
        // `m` se arma de nuevo en cada vuelta: lo que manda es qué épocas son.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave, en?.lat, en?.lon]);
    const lee = (e: MouseEvent) => { const r = tela.current!.getBoundingClientRect(); return { lat: NORTE - ((e.clientY - r.top) / r.height) * (NORTE - SUR), lon: ((e.clientX - r.left) / r.width) * 360 - 180 }; };
    const mira = punto ?? en, valor = m && mira ? enMapa(m, mira.lat, mira.lon) : NaN, todo = m && que === "temperatura" ? promedioMapa(m).valor : NaN;
    const dice = (n: number) => `${n > 0 ? "+" : ""}${num(n, que === "temperatura" ? 1 : 0)} ${k.unidad}`;
    return (
        <section className="pl-planeta">
            <h2 id="pl-planeta">En todo el planeta</h2>
            <div className="pl-planeta-mando">
                <div role="group" aria-label="Qué se muestra en el mapa">{(["temperatura", "lluvia"] as const).map((q) => <button key={q} type="button" aria-pressed={que === q} onClick={() => { setQue(q); setFalla(false); }}>{q === "temperatura" ? "Temperatura" : "Lluvia"}</button>)}</div>
                <p role="status">{m ? `${periodo(par![1])} contra ${periodo(par![0])}` : falla ? <>No se pudo bajar el mapa. <button type="button" onClick={() => { setFalla(false); setIntento((n) => n + 1); }}>Volver a intentar</button></> : a ? `El mapa va por décadas desde ${decadas[0][0]}: no alcanza para esas épocas.` : "Bajando el mapa…"}</p>
            </div>
            <canvas ref={tela} role="img" data-sin-punto="" aria-label={m ? `Mapa del planeta. ${todo === todo ? `En promedio, ${dice(todo)}.` : "Cambio de la lluvia respecto de lo normal."}` : "Mapa del planeta"} onPointerMove={(e) => setPunto(lee(e))} onPointerLeave={() => setPunto(null)} onClick={(e) => { const p = lee(e); elige(p.lat, p.lon); }} />
            <div className="pl-leyenda">
                <span>{k.texto[0]}</span>
                <i className={`pl-rampa pl-rampa-${que}`} aria-hidden="true" />
                <span>{k.texto[1]}</span>
                <output>{m && mira ? `${punto ? escrito(mira.lat, mira.lon) : nombre}: ${valor === valor ? dice(valor) : "sin dato"}` : ""}</output>
            </div>
            <p className="pl-aclara">{que === "lluvia" ? "En puntos de porcentaje de lo que llovía entre 1951 y 1980. " : ""}Va por décadas enteras: los años pueden no ser los mismos. Tramado: sin datos suficientes.</p>
        </section>
    );
}
