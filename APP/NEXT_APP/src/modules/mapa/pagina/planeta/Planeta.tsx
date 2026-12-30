"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode, type RefObject } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import { km } from "../../geo";
import type { DeTiempo } from "../../planeta/tiempo-capas";
import type { PaisAhora, Vigente } from "../../planeta/tipos";
import type { Minuto } from "../../tipos";
import { cambio } from "../comparado";
import { DE_CERCA, escribeMundo, escribePunto, leeMundo, type VerMundoTodo } from "../enlace";
import { fichaDeItem, type DatosFicha } from "../fichas";
import { BAJANDO, cuando, deAhora, hace, num } from "../filas";
import { Horas, type Escala } from "../Horas";
import { Lista } from "../Lista";
import type { Lienzo, Pintura } from "../lienzo";
import type { Campo } from "../malla";
import type { Marca } from "../marcas";
import { pintaCampoMundo, pintaFlechas, RAMPA_LLUVIA, RAMPA_TEMPERATURA_MUNDO } from "../pinturas";
import { campoMundo, traeCuadro, useAurora, useCampoMundo, useLecturas, usePais, usePlaneta, useTiempoMundo } from "./datos";
import { diceCifra, diceTiempo, esDeTiempo, filasDelMundo, itemCerca, loUltimo, marcasDelMundo, type FilaMundo, type VerMundo } from "./filas";
import { FocosMundo } from "./focos";
import { esDeAmbiente } from "./ambiente";
import { filasDePais, loQueFalta } from "./pais";
import { diceAurora, RAMPA_AURORA } from "./solar";
import { encuadra, traePaises, type Pais } from "./paises";
import { pintaCortes, pintaGraves, pintaSismosMundo } from "./pinturas";
import "./planeta.css";

/** Desde aquí se ven a la vez América, África, Europa y casi toda Asia. */
const MUNDO = { la: 20, lo: 20, z: 1 };
const ahoraMin = () => Math.floor(Date.now() / 60_000);

/** Un punto exacto: escrito, de un enlace, tocado de cerca o el de quien mira. */
export interface Punto { la: number; lo: number; z: number; /** Su nombre, si se eligió de una lista. */ n?: string; /** Radio en metros, si lo dio el equipo de la persona. */ gps?: number }

type Desde = "lista" | "mapa";
export interface Mundo {
    /** Null: se ve Chile. «Todo»: ninguna línea abierta. */
    ver: VerMundoTodo | null;
    /** Un solo país, o null si es el mundo entero. */
    iso: string | null; pais: Pais | null;
    filas: FilaMundo[]; ultimos: ReturnType<typeof loUltimo>; punto: Punto | null; avisos: readonly Vigente[]; sinTsunami: string;
    /** Los países con más focos, con los de ayer. */
    conFuego: { pais: Pais; hoy: number; ayer: number | null }[];
    /** Lo que ese país no publica. */
    sin: string;
    /** El país que se mira, entero. */
    suyo: PaisAhora | null;
    /** Lo que se tocó, y si fue en la lista: ahí su ficha va bajo la línea. */
    ficha: DatosFicha | null; desde: Desde;
    /** Hay una parte de lo que se ve cuyos focos no bajaron. */
    faltan: boolean;
    pinturas: Pintura[]; marcas: Marca[]; /** Los puntos ya van dibujados. */ dibujado: boolean; marca: { la: number; lo: number; gps?: number } | null; enlace: string;
    /** Lee la dirección. Devuelve si pide el mundo o un país. */
    lee: (hash: string) => boolean;
    ve: (v: VerMundo | null) => void; elige: (i: { la: number; lo: number; id: string }, desde: Desde) => void; toca: (la: number, lo: number) => void; llega: (p: Punto, pais?: Pais | null) => void; suelta: () => void;
    /** Lo que se pronostica, si es lo que se ve: las horas desde ahora, cuál se mira y qué hay en cada punto. */
    tiempo: { horas: number[]; paso: number; corre: boolean; escala?: Escala; campo: Campo | null; mueve: (paso: number) => void; corra: () => void } | null;
    /** El título del punto elegido y lo que se pronostica ahí. */
    dicePunto: { titulo: string; detalle: string } | null;
    /** Pasar a un país, o a todo el mundo con null. */
    abre: (p: Pais | null) => void; cierra: () => void;
}

/** Hoy y dos días más, de tres en tres horas, como en Chile. */
const DOS_DIAS = 17;
const ESCALAS: Partial<Record<DeTiempo, Escala>> = {
    temperatura: { rampa: RAMPA_TEMPERATURA_MUNDO, desde: -50, hasta: 45, marcas: [-40, -20, 0, 20, 40], unidad: "°" },
    lluvia: { rampa: RAMPA_LLUVIA, desde: 0, hasta: 40, marcas: [0, 10, 20, 30, 40], unidad: " mm" },
};
/** Lo que hace falta para ver el mundo en el mapa de siempre. Mientras `ver` es null solo mira si hay un aviso de tsunami. */
export function useMundo(mapa: RefObject<Lienzo | null>, quieto: boolean, paises: readonly Pais[] | null, /** El minuto que corre: lo que no se renueva envejece a la vista. */ ahora: Minuto): Mundo {
    const [ver, setVer] = useState<VerMundoTodo | null>(null), [iso, setIso] = useState<string | null>(null), [en, setEn] = useState<{ la: number; lo: number; z?: number; gps?: number; n?: string; id?: string } | null>(null), [desde, setDesde] = useState<Desde>("mapa"), [tarde, setTarde] = useState(false);
    const lecturas = useLecturas(esDeAmbiente(ver) ? ver : null), { campo: aurora, para } = useAurora(ver === "solar" && !iso);
    const datos = usePlaneta((ver !== null && (!iso || ver === "fuego")) || tarde), suyo = usePais(ver === null ? null : iso), pais = useMemo(() => paises?.find((p) => p.iso === iso) ?? null, [paises, iso]);
    // Quien mira Chile también tiene que ver un aviso de tsunami. Se pide al final, cuando lo suyo ya bajó.
    useEffect(() => { const t = setTimeout(() => setTarde(true), 4000); return () => clearTimeout(t); }, []);
    const conTiempo = esDeTiempo(ver as VerMundo | null) ? (ver as DeTiempo) : null, pronostico = useTiempoMundo(ver !== null), [paso, setPaso] = useState(0), [corre, setCorre] = useState(false);
    // La corrida trae horas que ya pasaron: se parte en la de ahora, que en la lluvia no es la misma.
    const t = pronostico?.tiempo ?? null, deCual = (k: VerMundoTodo | null) => deAhora(t?.horas ?? [], ahoraMin(), k ?? ""), base = deCual(ver), horas = useMemo(() => t?.horas.slice(base, base + DOS_DIAS) ?? [], [t, base]), cual = Math.min(paso, Math.max(0, horas.length - 1));
    const campo = useCampoMundo(t?.v ?? null, conTiempo, base + cual) ?? null, ultimo = horas.length - 1, andando = corre && cual < ultimo;
    useEffect(() => {
        if (!andando || !t || !conTiempo) return;
        for (let i = cual; i <= ultimo; i++) campoMundo(t.v, conTiempo, base + i).catch(() => {});
        const r = setInterval(() => setPaso((p) => Math.min(ultimo, p + 1)), 900);
        return () => clearInterval(r);
        // Solo al partir: después, cada paso ya está pedido.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [andando, conTiempo, ultimo]);
    // La fila que se mira y su lista son de la hora elegida; las demás, de ahora.
    const viene = useMemo(() => (iso && conTiempo && cual && campo ? { id: conTiempo, campo, hora: horas[cual]! } : null), [iso, conTiempo, cual, campo, horas]);
    const filas = useMemo(() => (!ver ? [] : iso ? filasDePais(suyo, ahora, viene, lecturas) : filasDelMundo(datos, ahora, pronostico, undefined, lecturas, { campo: aurora, para }).map((f) => (f.id === conTiempo && cual ? filasDelMundo(datos, ahora, pronostico, base + cual).find((x) => x.id === f.id)! : f))), [ahora, ver, iso, suyo, viene, datos, lecturas, pronostico, base, conTiempo, cual, aurora, para]);
    const fila = filas.find((f) => f.id === ver), ultimos = useMemo(() => (ver === "todo" ? loUltimo(filas, ahora) : []), [ver, filas, ahora]), items = ver === "todo" ? ultimos.map((u) => u.x) : fila?.items;
    // El enlace lleva el punto y no el nombre: al abrirlo, vale lo que haya ahí. Un ciclón pudo moverse.
    const punto = en?.z ? (en as Punto) : null, elegido = en && !en.z && items ? (items.find((x) => x.id === en.id) ?? itemCerca(items, (x) => km(en.la, en.lo, x.la, x.lo), ver === "graves" ? 300 : iso ? 25 : 60)) : null;
    const hecho0 = iso ? (suyo?.hecho ?? null) : (datos?.hecho ?? null), ficha = elegido ? fichaDeItem(elegido, { id: ver === "todo" ? ultimos.find((u) => u.x === elegido)!.de : (ver as VerMundo) }, hecho0) : null;

    const v = datos?.fuego.v ?? null, hecho = datos?.fuego.hecho ?? 0, [focos, setFocos] = useState<FocosMundo | null>(null), [faltan, setFaltan] = useState(false);
    useEffect(() => {
        if (ver !== "fuego" || !v) return;
        const f = new FocosMundo((k, s) => traeCuadro(v, k, s), hecho, ahoraMin, () => mapa.current?.pinta(), setFaltan);
        setFocos(f);
        return () => { f.cierra(); setFocos(null); setFaltan(false); };
    }, [ver, v, hecho, mapa]);
    const graves = iso ? suyo?.graves : datos?.graves, sismos = iso ? suyo?.sismos : datos?.sismos, cortes = iso ? suyo?.cortes : datos?.cortes;
    const pinturas = useMemo((): Pintura[] => {
        if (ver === "todo") return [pintaGraves(graves?.lista ?? []), ...(iso ? [pintaCortes((cortes?.lista ?? []).filter((c) => c.e === "cerrado"))] : [])];
        if (ver === "graves") return [pintaGraves(graves?.lista ?? [])];
        if (ver === "sismos") return [pintaSismosMundo(sismos?.lista ?? [], ahoraMin())];
        if (ver === "cortes") return [pintaCortes(cortes?.lista ?? [])];
        if (ver === "solar") return aurora ? [pintaCampoMundo(aurora, RAMPA_AURORA)] : [];
        return ver === "fuego" && focos ? [focos.pintura] : [];
    }, [ver, iso, graves, sismos, cortes, focos, aurora]);
    const delCampo = useMemo((): Pintura[] => (!campo || !conTiempo ? [] : conTiempo === "viento" ? (quieto ? [pintaFlechas(campo)] : []) : [pintaCampoMundo(campo, ESCALAS[conTiempo]!.rampa)]), [campo, conTiempo, quieto]);

    const encuadrado = useCallback((p: Pais, alInstante?: boolean) => { const m = mapa.current; if (!m) return; const q = encuadra(p.caja, m.w, m.h); m.va(q.la, q.lo, q.z, alInstante); }, [mapa]);
    const lee = useCallback((hash: string) => {
        const w = leeMundo(hash);
        setVer(w?.ver ?? null); setIso(w?.pais ?? null); setEn(w?.en ?? null); setDesde("mapa"); setPaso(w?.paso ?? 0); setCorre(false);
        if (!w) return false;
        if (w.en || !w.pais) mapa.current?.va(w.en?.la ?? MUNDO.la, w.en?.lo ?? MUNDO.lo, w.en ? (w.en.z ?? (w.pais ? 7 : 5.5)) : MUNDO.z, true);
        // Un país que no está en la lista abre el mundo.
        if (w.pais) traePaises().then((l) => { const p = l.find((x) => x.iso === w.pais); if (!p) { setIso(null); if (!w.en) mapa.current?.va(MUNDO.la, MUNDO.lo, MUNDO.z, true); } else if (!w.en) encuadrado(p, true); }, () => {});
        return true;
    }, [mapa, encuadrado]);
    const abre = useCallback((p: Pais | null) => { setVer("todo"); setIso(p?.iso ?? null); setEn(null); setPaso(0); setCorre(false); if (p) encuadrado(p); else mapa.current?.va(MUNDO.la, MUNDO.lo, MUNDO.z); }, [mapa, encuadrado]);
    const llega = useCallback((p: Punto, q?: Pais | null) => { setVer((x) => x ?? "todo"); if (q !== undefined) setIso(q?.iso ?? null); setEn(p); mapa.current?.va(p.la, p.lo, p.z); }, [mapa]);
    const toca = useCallback((la: number, lo: number) => {
        const m = mapa.current;
        if (!m) return;
        setDesde("mapa");
        // El pronóstico cubre todo: donde se toque hay algo que decir.
        if (conTiempo || ver === "solar") { setEn({ la, lo, z: Math.min(18, Math.max(1, Math.round(m.z))) }); return; }
        // En el fuego, la zona entera; en lo demás, lo que quede bajo el dedo.
        const [x, y] = m.aPantalla(la, lo), dedo = ver === "fuego" ? Math.max(24, (100 / 40_075) * m.escala) : 24, i = items && itemCerca(items, (q) => { const [a, b] = m.aPantalla(q.la, q.lo); return Math.hypot(a - x, b - y); }, dedo);
        // Con calles a la vista, donde no hay nada marcado se elige el punto: dice la esquina y se puede mandar.
        setEn(i ? { la: i.la, lo: i.lo, id: i.id } : m.z >= DE_CERCA ? { la, lo, z: Math.min(18, Math.round(m.z)) } : null);
    }, [mapa, items, ver, conTiempo]);
    const dicePunto = useMemo(() => {
        if (!punto) return null;
        const vecina = conTiempo && items ? itemCerca(items, (x) => km(punto.la, punto.lo, x.la, x.lo), 3) : null;
        return { titulo: punto.gps !== undefined ? "Tu ubicación" : (punto.n ?? vecina?.n ?? escribePunto(punto, ", ")), detalle: ver === "solar" && aurora ? diceAurora(aurora, punto, para, ahoraMin()) : conTiempo && campo ? diceTiempo(conTiempo, campo, punto, cual ? horas[cual]! : null, ahoraMin()) : "" };
    }, [punto, conTiempo, items, campo, cual, horas, ver, aurora, para]);
    const marcas = useMemo(() => (ver === "todo" ? ultimos.map((u) => u.m) : marcasDelMundo(fila)), [ver, ultimos, fila]);
    const conFuego = useMemo(() => (iso || !paises ? [] : (datos?.fuego.paises ?? []).flatMap(([k, hoy, ayer]) => { const p = paises.find((x) => x.iso === k); return p ? [{ pais: p, hoy, ayer }] : []; })), [iso, paises, datos]);
    return {
        ver, iso, pais, filas, ultimos, conFuego, sin: iso && suyo ? loQueFalta(suyo) : "", suyo: (iso && suyo) || null, ficha, desde, punto, dicePunto, faltan, pinturas: conTiempo ? delCampo : pinturas, marcas, dibujado: ver === "sismos" || (ver === "fuego" && focos !== null),
        tiempo: conTiempo && horas.length ? { horas, paso: cual, corre: andando, escala: ESCALAS[conTiempo], campo, mueve: (p) => { setCorre(false); setPaso(p); }, corra: () => { if (!andando && cual >= ultimo) setPaso(0); setCorre(!andando); } } : null, lee, abre, toca, llega,
        avisos: datos?.tsunami.avisos ?? [], sinTsunami: datos?.tsunami.dice ?? "",
        marca: elegido ?? en,
        // De quien usó su ubicación va la zona, no el punto.
        enlace: ver ? escribeMundo({ ver, ...(iso && { pais: iso }), ...(conTiempo && cual > 0 && { paso: cual }), en: elegido ? { la: elegido.la, lo: elegido.lo } : punto?.gps === undefined ? en : { la: Math.round(punto.la * 10) / 10, lo: Math.round(punto.lo * 10) / 10 } }) : "",
        // Entre temperatura, viento y lluvia se conservan el lugar y la hora: es lo que se compara.
        ve: (x) => { setVer(x ?? "todo"); setCorre(false); if (!(esDeTiempo(x) && conTiempo)) { if (!punto) setEn(null); setPaso(0); } else if (cual) setPaso(Math.max(0, base + cual - deCual(x))); },
        elige: (i, de) => {
            const x = items?.find((y) => y.id === i.id), m = mapa.current;
            if (!x || !m) return;
            setDesde(de); setEn({ la: x.la, lo: x.lo, id: x.id, ...(fila?.calculado && { z: x.zoom, n: x.n }) });
            // Lo que se tocó en el mapa ya está a la vista: no se mueve.
            if (de === "lista") m.va(x.la, x.lo, Math.max(x.zoom, Math.min(m.z, x.zoom + 2)));
        },
        suelta: () => setEn(null), cierra: () => { setVer(null); setIso(null); setEn(null); setPaso(0); setCorre(false); },
    };
}

const deTsunami = (a: Vigente, ahora: Minuto) => `${a.titulo} de ${a.de}, emitido ${cuando(a.emitido, ahora)}. Vale hasta ${cuando(a.hasta, ahora).replace(/^a /, "")}.`;

export const Tsunamis = ({ avisos }: { avisos: readonly Vigente[] }) => avisos.map((a) => <p key={a.id} className="mp-tsunami">{sinCortes(deTsunami(a, ahoraMin()))} <a href={a.enlace} target="_blank" rel="noopener noreferrer">Leer el boletín</a>. <b>En Chile, sigue al <a href="https://www.snamchile.cl/" target="_blank" rel="noopener noreferrer">SHOA</a> y a <a href="https://senapred.cl/" target="_blank" rel="noopener noreferrer">SENAPRED</a>. <a href="/emergencia">Qué hacer</a></b></p>);

/** Lo que se sabe de la línea abierta. */
export function AbiertaMundo({ mundo, ahora, ficha, alPais }: { mundo: Mundo; ahora: Minuto; /** La ficha de lo que se tocó en la lista. */ ficha: ReactNode; alPais: (p: Pais) => void }) {
    const f = mundo.filas.find((x) => x.id === mundo.ver), t = mundo.tiempo;
    if (!f) return null;
    return (
        <>
            {f.cifra !== null && <p>{sinCortes(`${diceCifra(f)}.${f.nota ? ` ${f.nota}.` : ""}`)}</p>}
            {f.cifra === null && f.unidad !== BAJANDO && !f.aviso && <p>{f.unidad}.</p>}
            {f.flecha && <p>{f.flecha.dice}</p>}
            {f.aviso && <p>{sinCortes(f.aviso)}</p>}
            {f.id === "fuego" && mundo.faltan && <p><b>Falta una parte de los focos en el mapa. Se vuelve a pedir sola.</b></p>}
            {f.id === "sismos" && mundo.sinTsunami && <p>{sinCortes(mundo.sinTsunami)}</p>}
            {t && <Horas horas={t.horas} paso={t.paso} ahora={ahora} corre={t.corre} escala={t.escala} alMover={t.mueve} alCorrer={t.corra} />}
            {f.id === "fuego" && mundo.conFuego.length > 0 && <Lista que="los" l={mundo.conFuego.map(({ pais, hoy, ayer }) => ({ id: pais.iso, n: pais.n, dice: num(hoy), flecha: cambio(hoy, ayer), al: () => alPais(pais) }))} />}
            {f.regla && f.items.length > 0 && <p className="mp-regla">{f.regla}{f.cuantos && <>: <b>{f.cuantos}</b></>}</p>}
            <Lista que={f.id === "fuego" || esDeTiempo(f.id) ? "las" : "los"} abierta={f.calculado ? undefined : mundo.desde === "lista" ? (mundo.ficha?.id ?? null) : null} ficha={ficha} l={(f.tope ? f.items.slice(0, f.tope) : f.items).map((x) => ({ id: x.id, n: x.n, chico: x.chico, dice: x.dice, tono: f.id === "graves" ? x.tono : undefined, al: () => (mundo.ficha?.id === x.id && mundo.desde === "lista" ? mundo.suelta() : mundo.elige(x, "lista")) }))} />
            {f.deChile?.map((x) => <p key={x}>{sinCortes(x)}</p>)}
            {f.id === "graves" && <p>GDACS calcula el nivel en forma automática. No reemplaza a la autoridad de cada país.</p>}
            {f.id === "fuego" && <p>Un foco es calor visto por satélite: puede ser una quema agrícola, un volcán o gas que arde. Que el mapa esté vacío no significa que no haya incendios.</p>}
            {f.fuera && <p>{sinCortes(f.fuera)}</p>}
            <p className="mp-origen">{f.origen.url ? <a href={f.origen.url} target="_blank" rel="noopener noreferrer">{f.origen.n}</a> : f.origen.n}{f.hasta !== null ? `, ${f.calculado ? `calculado ${cuando(f.hasta, ahora)}` : `dato de ${hace(f.hasta, ahora).replace("ahora", "recién")}`}` : ""}</p>
        </>
    );
}
