"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Lienzo, type Pintura } from "@/modules/mapa/pagina/lienzo";
import { pintaMarca } from "@/modules/mapa/pagina/pinturas";
import { parDeDecadas } from "../decadas";
import { enMapa, mapaEpoca, resta, sismosDelMapa, type Archivo, type Periodo, type Sismo } from "../lector/lector";
import type { Lugar } from "../lugares";
import { num, RADIO_POZOS, RADIO_SISMOS, type Id } from "../tiras";
import { archivo, type Version } from "../trae";
import { anioEn, DESDE, pintaPaisaje } from "./pintaPaisaje";
import { CAMBIOS, pintaCambio, pintaTerremotos, type ConMapa } from "./pinturas";

/** De qué tan lejos sale cada dato, en metros: el círculo lo muestra. El agua la mide un satélite que ve manchas de unos 300 km. */
const ALCANCE: Partial<Record<Id, number>> = { paisaje: 1000, sismos: RADIO_SISMOS * 1000, pozos: RADIO_POZOS * 1000, agua: 150_000 };
const CERCA: Record<Id, number> = { paisaje: 13.4, temperatura: 4, lluvia: 4, fuego: 6, sismos: 5.2, agua: 5.8, pozos: 7.6 };
const DECADAS = [1900, 1911, 1921, 1931, 1941, 1951, 1961, 1971, 1981, 1991, 2001, 2011, 2021];
export const tieneMapa = (id: Id | null): id is ConMapa => id === "temperatura" || id === "lluvia";

/** Los años que de verdad compara el mapa: se guarda por décadas enteras. */
export function useCambio(ver: ConMapa | null, antes: Periodo, despues: Periodo, v: Version, listo: boolean) {
    const [abiertos, setAbiertos] = useState<Partial<Record<ConMapa, Archivo>>>({}), [falla, setFalla] = useState(false), [intento, setIntento] = useState(0), a = ver ? abiertos[ver] : undefined;
    useEffect(() => {
        if (!listo || !ver || abiertos[ver]) return;
        let vivo = true;
        archivo(`mapa/${ver}-decadas.gz`, v.base).then((f) => { if (vivo) { setFalla(false); setAbiertos((l) => ({ ...l, [ver]: f })); } }, () => { if (vivo) setFalla(true); });
        return () => { vivo = false; };
    }, [listo, ver, abiertos, v.base, intento]);
    const [d1, a1, d2, a2] = [antes.de, antes.a, despues.de, despues.a];
    return useMemo(() => {
        const par = a ? parDeDecadas({ de: d1, a: a1 }, { de: d2, a: a2 }, a.cabecera.decadas as [number, number][]) : null, x = a && par && mapaEpoca(a, par[0]), y = a && par && mapaEpoca(a, par[1]);
        return { par, mapa: x && y ? resta(y, x) : null, /** Bajó, pero esas épocas no tienen décadas que calcen. */ sinPar: !!a && !(x && y), falla: falla && !a, deNuevo: () => { setFalla(false); setIntento((n) => n + 1); } };
    }, [a, d1, a1, d2, a2, falla]);
}

export function MapaCambio({ ver, cambio, en, punto, nombre, sismos, desde, usa, v, alTocar }: {
    ver: Id | null; cambio: ReturnType<typeof useCambio>; en: Lugar | null; /** El punto exacto que se marca. */ punto: readonly [number, number] | null; nombre: string; /** Los cercanos al lugar; de todo el planeta se bajan aquí. */ sismos: readonly Sismo[] | null; desde: number; usa: [Periodo, Periodo]; v: Version; alTocar: (la: number, lo: number) => void;
}) {
    const tela = useRef<HTMLCanvasElement>(null), mapa = useRef<Lienzo | null>(null), lectura = useRef<HTMLOutputElement>(null), como = useRef<HTMLParagraphElement>(null), lejos = useRef<HTMLParagraphElement>(null), paisaje = useRef(false), toca = useRef(alTocar), pasa = useRef<(la: number, lo: number) => void>(() => {});
    const [mundo, setMundo] = useState<{ de: string; l: Sismo[] } | null>(null), [{ de: d1, a: a1 }, { de: d2, a: a2 }] = usa, clave = `${d1},${a1},${d2},${a2}`, quiere = ver === "sismos" && !en;
    useEffect(() => { toca.current = alTocar; });
    useEffect(() => {
        let avisos = 0, oculta: ReturnType<typeof setTimeout> | undefined;
        const l = tela.current!, m = new Lienzo(l, {
            centro: [-33.45, -70.67], zoom: CERCA.temperatura, url: (parte, z, x, y) => `/api/mapa/mundo/${parte}/${z}/${x}/${y}.gz`, alTocar: (la, lo) => toca.current(la, lo), alPasar: (la, lo) => pasa.current(la, lo), alMover: (x) => { if (lejos.current) lejos.current.hidden = !paisaje.current || x.z >= DESDE; },
            alSeguir: (con) => { const p = como.current; if (!p || avisos++ > 1) return; p.textContent = con === "rueda" ? "Haz clic en el mapa para acercar con la rueda" : "Toca el mapa para moverlo con un dedo"; p.dataset.ve = ""; clearTimeout(oculta); oculta = setTimeout(() => { delete p.dataset.ve; }, 1600); },
        });
        mapa.current = m;
        const sale = () => { if (lectura.current) lectura.current.textContent = ""; };
        l.addEventListener("pointerleave", sale);
        return () => { l.removeEventListener("pointerleave", sale); clearTimeout(oculta); m.cierra(); mapa.current = null; };
    }, []);
    // Todos los de magnitud 6 o más del planeta vienen por décadas: se bajan solo las que tocan a estas épocas.
    useEffect(() => {
        if (!quiere) return;
        let vivo = true;
        const cuales = DECADAS.filter((d, i) => [[d1, a1], [d2, a2]].some(([x, y]) => d <= y! && (DECADAS[i + 1] ?? 9999) > x!));
        Promise.all(cuales.map((d) => archivo(`mapa/sismos-${d}.gz`, v.base))).then((l) => { if (vivo) setMundo({ de: clave, l: l.flatMap(sismosDelMapa) }); }, () => {});
        return () => { vivo = false; };
    }, [quiere, clave, d1, a1, d2, a2, v.base]);

    const la = punto?.[0], lo = punto?.[1], campo = useMemo(() => (tieneMapa(ver) && cambio.mapa ? pintaCambio(cambio.mapa, CAMBIOS[ver].rampa) : null), [ver, cambio.mapa]);
    const todos = quiere ? (mundo?.de === clave ? mundo.l : null) : sismos, temblores = useMemo(() => (ver === "sismos" && todos ? pintaTerremotos(todos, [{ de: d1, a: a1 }, { de: d2, a: a2 }], desde) : null), [ver, todos, d1, a1, d2, a2, desde]);
    const manchas = useMemo(() => (ver === "paisaje" ? pintaPaisaje(() => mapa.current?.pinta()) : null), [ver]);
    useEffect(() => {
        const m = mapa.current;
        if (!m) return;
        paisaje.current = manchas !== null; if (lejos.current) lejos.current.hidden = !manchas || m.z >= DESDE;
        m.capas = [campo, manchas, temblores, la !== undefined && lo !== undefined ? pintaMarca(la, lo, (ver && ALCANCE[ver]) || 0) : null].filter((x): x is Pintura => x !== null);
        m.pinta();
    }, [campo, manchas, temblores, la, lo, ver]);
    const z = CERCA[ver ?? "temperatura"];
    useEffect(() => { const m = mapa.current; if (!m) return; if (la === undefined || lo === undefined) m.va(18, 8, 0); else m.va(la, lo, z); }, [la, lo, z]);
    useEffect(() => {
        let ultimo = "";
        pasa.current = (a, b) => {
            if (ver === "paisaje") {
                const k = `${a.toFixed(3)},${b.toFixed(3)}`; if (k === ultimo) return; ultimo = k;
                void anioEn(a, b).then((y) => { if (ultimo === k && lectura.current) lectura.current.textContent = y ? `Cambió cerca de ${y}` : ""; }, () => {});
                return;
            }
            const x = tieneMapa(ver) && cambio.mapa ? enMapa(cambio.mapa, a, b) : NaN;
            if (lectura.current) lectura.current.textContent = x === x ? `${x > 0 ? "+" : ""}${num(x, ver === "lluvia" ? 0 : 1)} ${ver === "lluvia" ? "%" : "°C"}` : "";
        };
    }, [ver, cambio.mapa]);
    return (
        <div className="mp-marco">
            <canvas ref={tela} className="mp-tela" tabIndex={0} role="application" aria-label={`Mapa del cambio${en ? ` alrededor de ${nombre}` : " en todo el planeta"}. Flechas para moverse, más y menos para acercar, Intro para elegir el centro.`} />
            <output ref={lectura} className="mp-lectura" aria-hidden="true" />
            <div className="mp-zoom"><button type="button" onClick={() => mapa.current?.acerca(1)} aria-label="Acercar">+</button><button type="button" onClick={() => mapa.current?.acerca(-1)} aria-label="Alejar">−</button></div>
            <p ref={como} className="mp-como" aria-hidden="true" />
            <div className="mp-pie"><p ref={lejos} className="mp-sin" hidden>Acerca el mapa para ver lo que cambió.</p><p className="mp-osm"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p></div>
        </div>
    );
}
