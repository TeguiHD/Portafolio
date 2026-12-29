"use client";

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from "react";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { sinCortes } from "@/lib/sin-cortes";
import { campo, traeLimites, useCampo, useHoy, useSerie, type Limites } from "./datos";
import { BAJANDO, cuando, cuandoSera, filasDeChile, filasDeLugar, grados, mayuscula, NOMBRES, num, uno, vigentes, type Fila, type Indicador } from "./filas";
import { Lienzo, type Pintura } from "./lienzo";
import { lee, nodosDeChile, type Contorno } from "./malla";
import { pintaAire, pintaCampo, pintaFlechas, pintaFuego, pintaLuz, pintaMarca, pintaRios, pintaSismos, RAMPA_LLUVIA, RAMPA_TEMPERATURA, tono, type Centros, type Rampa } from "./pinturas";
import { Compartir } from "@/components/Compartir";
import { diceUbicacion, LEJOS_M } from "@/lib/ubicacion";
import { SinUbicacion, useUbicacion } from "@/modules/emergencia/Ubicame";
import { useDocumentoPropio } from "@/modules/ia/comun";
import { conPasado, fichaDe, limitesDe, useDiarias, useIndice } from "./bitacora";
import { Cuando } from "./Cuando";
import { CAMBIO, deQue, enPeriodo, filaDeChile, filaDeLugar, zonasDePeriodo, type Fechas } from "./pasado";
import { aDia, aniosAntes, justoAntes, type Periodo } from "./periodos";
import { fuenteDe, ORIGENES } from "./fuentes";
import { diceEsquina } from "../esquina";
import { CallesAfuera } from "./propias";
import { DE_CERCA, escribeEnlace, leeEnlace, leePunto } from "./enlace";
import { enTiraMundo, NOMBRES_MUNDO } from "./planeta/filas";
import { Alcance, marcaVista, Planeta, Tsunamis, useMundo, type Mundo, type Punto } from "./planeta/Planeta";
import { Suelo } from "./Suelo";
import { alturaEn, diceGente, personasCerca } from "../mallas";
import { consulta, pintaRelaves, relaveEn, rellenoDe, traeRelaves, type Capa, type Falta, type Relave } from "./terreno";
import { Tira } from "./Tira";
import { desdeTira, enTira } from "./tiras";
import { Viento } from "./viento";
import { pintaZonas, zonasDe, type Zona } from "./zonas";
import "./mapa.css";

export interface Lugar { n: string; la: number; lo: number; comuna: number; /** Radio en metros, si el punto lo dio el equipo de la persona. */ gps?: number; /** Qué tan de cerca se miraba al elegirlo, si se veían calles. */ z?: number }
type Centro = readonly [codigo: number, nombre: string, la: number, lo: number];
interface Props { contorno: Contorno; centros: readonly Centro[]; norma: number }

/** El centro entre Arica y el cabo de Hornos en el mapa, y el acercamiento con que caben los dos en `alto` píxeles. */
const CHILE = { la: -39.4, lo: -71.6 }, deArriba = (alto: number) => Math.min(4.8, Math.log2((alto * 0.94) / (0.1392 * 256)));
const CIUDADES = [["Arica", -18.48], ["Antofagasta", -23.65], ["Santiago", -33.45], ["Puerto Montt", -41.47], ["Punta Arenas", -53.16]] as const;
const CON_HORA: readonly Indicador[] = ["viento", "temperatura", "lluvia"];
const TONO = { fuego: "fuego", viento: "viento", temperatura: "fuego", lluvia: "agua", aire: "aire", luz: "luz", rios: "agua", sismos: "sismo" } as const;
/** Cuánto color lleva la comuna más afectada. En la luz la medida la da el círculo: una comuna enorme con pocos cortes no debe verse peor. */
const RELLENO: Record<Indicador, number> = { fuego: 0.5, aire: 0.5, rios: 0.4, sismos: 0.3, luz: 0.08, viento: 0, temperatura: 0, lluvia: 0 };
const RAMPAS: Partial<Record<Indicador, { rampa: Rampa; desde: number; hasta: number; marcas: number[]; unidad: string }>> = {
    temperatura: { rampa: RAMPA_TEMPERATURA, desde: -10, hasta: 38, marcas: [-10, 0, 10, 20, 30], unidad: "°" },
    lluvia: { rampa: RAMPA_LLUVIA, desde: 0, hasta: 40, marcas: [0, 10, 20, 30, 40], unidad: " mm" },
};
const limpia = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const ahoraMin = () => Math.floor(Date.now() / 60_000);
const css = ([r, g, b, a]: readonly number[]) => `rgb(${Math.round(r!)} ${Math.round(g!)} ${Math.round(b!)} / ${a!.toFixed(2)})`;
const degrade = ({ rampa, desde, hasta }: { rampa: Rampa; desde: number; hasta: number }) => `linear-gradient(90deg, ${Array.from({ length: 25 }, (_, i) => css(tono(rampa, desde + (i / 24) * (hasta - desde)))).join(", ")})`;

/** Con el movimiento apagado el viento se dibuja con flechas quietas. */
const useQuieto = () => useSyncExternalStore((f) => { const m = matchMedia("(prefers-reduced-motion: reduce)"); m.addEventListener("change", f); addEventListener(MOVIMIENTO, f); return () => { m.removeEventListener("change", f); removeEventListener(MOVIMIENTO, f); }; }, sinMovimiento, () => true);

export function Mapa({ contorno, centros, norma }: Props) {
    useDocumentoPropio("/mapa");
    const id = useId(), recibido = useHoy(), hoy = useMemo(() => ({ ...recibido, ...vigentes(recibido, ahoraMin()) }), [recibido]), quieto = useQuieto();
    const [ver, setVer] = useState<Indicador>("fuego"), [paso, setPaso] = useState(0), [lugar, setLugar] = useState<Lugar | null>(null), [aviso, setAviso] = useState(""), [todas, setTodas] = useState(false), [corre, setCorre] = useState(false), [fechas, setFechas] = useState<Fechas | null>(null), [fondo, setFondo] = useState<Capa>("relieve"), [relaves, setRelaves] = useState<Relave[] | null>(null), [relave, setRelave] = useState<Relave | null>(null), [falta, setFalta] = useState<Falta>("nada");
    const tela = useRef<HTMLCanvasElement>(null), aire = useRef<HTMLCanvasElement>(null), panel = useRef<HTMLDivElement>(null), lectura = useRef<HTMLOutputElement>(null), raya = useRef<HTMLDivElement>(null), ajena = useRef<HTMLSpanElement>(null), como = useRef<HTMLParagraphElement>(null), sin = useRef<HTMLDivElement>(null), afuera = useRef<CallesAfuera | null>(null), cruza = useRef(() => {}), mapa = useRef<Lienzo | null>(null), viento = useRef<Viento | null>(null);
    // «Todo el mundo» vive en ./planeta. Mientras está abierto, lo de Chile queda como estaba y no se dibuja.
    const mundo = useMundo(mapa), leeMundo = mundo.lee, enMundo = useRef<Mundo["toca"] | null>(null), foco = useRef(false);
    useEffect(() => { enMundo.current = mundo.ver ? mundo.toca : null; }, [mundo.ver, mundo.toca]);
    const aChile = () => { enMundo.current = null; mundo.cierra(); };
    /** Lo que cae fuera de Chile se ve en «Todo el mundo». */
    const alMundo = (p: Punto) => { enMundo.current = mundo.toca; setAviso(""); setCorre(false); setLugar(null); setRelave(null); mundo.llega(p); };
    const porCodigo: Centros = useMemo(() => new Map(centros.map(([k, n, la, lo]) => [k, { n, la, lo }])), [centros]);

    // El pronóstico trae una hora ya empezada: se parte en la que corresponde a ahora.
    const horas = hoy.tiempo?.horas ?? [], base = Math.max(0, horas.findLastIndex((h) => h <= ahoraMin())), h = Math.min(horas.length - 1, base + paso);
    const cViento = useCampo(hoy.tiempo, "viento", base), cTemp = useCampo(hoy.tiempo, "temperatura", base), cLluvia = useCampo(hoy.tiempo, "lluvia", base);
    // Con fechas, todo el panel habla de esos días y no de ahora.
    const indice = useIndice(), [este, otro] = useMemo((): [Periodo | null, Periodo | null] => { if (!fechas) return [null, null]; const p = { de: aDia(fechas.de)!, a: aDia(fechas.a)! }; return [p, fechas.contra === "anio" ? aniosAntes(p, 1) : fechas.contra === "antes" ? justoAntes(p) : null]; }, [fechas]);
    const diarias = useDiarias(indice, useMemo(() => [este, otro].filter((p) => p !== null), [este, otro])), diaria = este ? diarias[ver] : null;
    const conHora = !mundo.ver && !fechas && CON_HORA.includes(ver), elegido = useCampo(hoy.tiempo, conHora ? (ver as "viento") : "viento", conHora ? h : base, conHora);
    const nodos = useMemo(() => (hoy.tiempo ? nodosDeChile(hoy.tiempo, contorno) : []), [hoy.tiempo, contorno]);
    // La fila elegida, el mapa y la lista hablan de la misma hora; las demás filas, de ahora.
    const datos = useMemo(() => ({ ...hoy, viento: cViento, temperatura: cTemp, lluvia: cLluvia, ...(conHora && elegido ? { [ver]: elegido } : {}) }), [hoy, cViento, cTemp, cLluvia, conHora, elegido, ver]);
    const chile = useMemo(() => filasDeChile(datos, ahoraMin(), nodos, porCodigo, norma), [datos, nodos, porCodigo, norma]);
    const serie = useSerie(hoy.tiempo, lugar), hora = conHora && paso ? horas[h] : undefined, deAhora = useMemo(() => (lugar ? filasDeLugar(chile, hoy, lugar, serie, ahoraMin(), norma, hora) : hora ? chile.map((f) => (f.id === ver ? { ...f, nota: `${mayuscula(cuandoSera(hora, ahoraMin()))}. ${f.nota}` } : f)) : chile), [chile, hoy, lugar, serie, norma, hora, ver]);
    const delPeriodo = useMemo(() => (este && indice ? conPasado(indice).map((k): Fila => { const d = diarias[k]; return d ? filaDeChile(d, este, otro, porCodigo) : { id: k, cifra: null, unidad: d === null ? "No se pudo bajar" : BAJANDO, nota: "", tira: null }; }) : null), [este, otro, indice, diarias, porCodigo]);
    const filas = useMemo(() => (delPeriodo ? (lugar ? delPeriodo.map((f) => { const d = diarias[f.id]; return d ? filaDeLugar(d, lugar.comuna, este!, otro, f.tira, porCodigo) : f; }) : delPeriodo) : deAhora), [delPeriodo, deAhora, lugar, diarias, este, otro, porCodigo]);

    // La dirección guarda lo que se ve, para poder mandarla; de quien usó su ubicación lleva la comuna, no el punto. Se lee una vez al llegar, y otra si alguien la cambia a mano.
    const [leida, setLeida] = useState(false), enlace = mundo.ver ? mundo.enlace : escribeEnlace({ ver, en: lugar?.gps !== undefined ? (porCodigo.get(lugar.comuna) ?? null) : lugar, paso: fechas ? 0 : paso, fechas, fondo });
    useEffect(() => {
        const lee = (e?: Event) => {
            // «Saltar al contenido» también cambia lo que va tras el «#»: eso no es otra vista.
            if (e && location.hash && !location.hash.includes("=")) return;
            if (leeMundo(location.hash)) { setLugar(null); setLeida(true); return; }
            enMundo.current = null;
            const v = leeEnlace(location.hash);
            setVer(v.ver); setPaso(v.paso); setFechas(v.fechas); setFondo(v.fondo); setLeida(true);
            if (v.en) { mapa.current?.va(v.en.la, v.en.lo, v.en.z ?? 9, true); alPunto.current(v.en.la, v.en.lo, v.en.z ?? 9); } else setLugar(null);
        };
        const r = requestAnimationFrame(() => lee());
        addEventListener("hashchange", lee);
        return () => { cancelAnimationFrame(r); removeEventListener("hashchange", lee); };
    }, [leeMundo]);
    useEffect(() => { if (leida && location.hash !== enlace) history.replaceState(history.state, "", enlace || location.pathname); }, [leida, enlace]);

    /* El mapa vive fuera de React: aquí se crea una vez y abajo se le cambia lo que pinta. */
    // Los nombres de las 346 comunas se arman al tocar el buscador: eran un tercio de la página y casi nadie los usa al llegar.
    const [buscando, setBuscando] = useState(false), [traeCalles, setTraeCalles] = useState(false);
    const [limites, setLimites] = useState<Limites | null>(null), zonasAhora = useMemo(() => (limites && !este ? zonasDe(ver, datos, limites.comunas, porCodigo, ahoraMin(), norma) : null), [limites, este, ver, datos, porCodigo, norma]);
    const zonasAntes = useMemo(() => (este && diaria ? zonasDePeriodo(diaria, este, otro, porCodigo) : null), [diaria, este, otro, porCodigo]), zonas = este ? zonasAntes : zonasAhora;
    useEffect(() => {
        let vivo = true;
        // Safari no tiene requestIdleCallback.
        const ocioso = typeof requestIdleCallback === "function", trae = () => { traeLimites().then((l) => vivo && setLimites(l), () => {}); };
        const k = ocioso ? requestIdleCallback(trae, { timeout: 2500 }) : Number(setTimeout(trae, 800));
        return () => { vivo = false; if (ocioso) cancelIdleCallback(k); else clearTimeout(k); };
    }, []);
    const toque = useRef(0), fuera = useRef(alMundo), depositos = useRef<Relave[] | null>(null);
    const alTocar = useCallback((la: number, lo: number, cerca?: number, /** Escrito sin signo: si en Chile no cae en una comuna, es este otro punto. */ tal?: { la: number; lo: number }) => {
        if (enMundo.current) { enMundo.current(la, lo); return; }
        const este = ++toque.current, m = mapa.current, r = m && depositos.current ? relaveEn(depositos.current, m, ...m.aPantalla(la, lo)) : null;
        setRelave(r);
        if (r) return;
        const z = Math.round(cerca ?? m?.z ?? 0);
        traeLimites().then(({ comunas }) => {
            const x = comunas.de(la, lo, 6);
            if (este !== toque.current) return;
            setAviso("");
            if (x) { setLugar({ n: x.n, la, lo, comuna: x.c, ...(z >= DE_CERCA && { z }) }); if (tal) m?.va(la, lo, cerca); }
            else if (cerca !== undefined) fuera.current({ ...(tal ?? { la, lo }), z: cerca });
        }, () => setAviso("No se pudieron bajar los límites de las comunas. Vuelve a tocar."));
    }, []);
    useEffect(() => { fuera.current = alMundo; });
    const alPunto = useRef(alTocar);
    const propia = useUbicacion((p) => {
        const este = ++toque.current, m = mapa.current;
        traeLimites().then(({ comunas }) => {
            if (este !== toque.current) return;
            const x = comunas.de(p.la, p.lo, 6), z = p.m > LEJOS_M ? 9 : p.m > 1000 ? 12 : p.m > 100 ? 14 : 16.5;
            if (!x) { alMundo({ la: p.la, lo: p.lo, z, gps: p.m }); return; }
            aChile(); setRelave(null); setLugar({ n: x.n, la: p.la, lo: p.lo, comuna: x.c, gps: p.m }); m?.va(p.la, p.lo, z);
        }, () => setAviso("No se pudieron bajar los límites de las comunas. Vuelve a intentar."));
    });
    const eligeCalles = (si: boolean) => { afuera.current?.elige(si); setTraeCalles(si); mapa.current?.otrasCalles(); tela.current?.focus({ preventScroll: true }); };
    useEffect(() => {
        // Quien pasa de largo ve cómo se usa el mapa, dos veces y no más.
        let avisos = 0, oculta: ReturnType<typeof setTimeout> | undefined;
        const quien = new CallesAfuera(); afuera.current = quien; setTraeCalles(quien.aceptadas);
        const l = tela.current!, m = new Lienzo(l, {
            centro: [CHILE.la, CHILE.lo], zoom: deArriba(l.clientHeight), contorno, url: (parte, z, x, y) => `/api/mapa/mundo/${parte}/${z}/${x}/${y}.gz`, alTocar: (la, lo) => alTocar(la, lo), alListo: () => cruza.current(), afuera: quien.quien,
            alMover: (x) => { if (ajena.current) ajena.current.hidden = !x.ajena; if (sin.current) sin.current.hidden = !x.sinCalles; const p = panel.current; if (p) { p.style.setProperty("--v0", String(enTira(x.aMundo(0, 0)[0]))); p.style.setProperty("--v1", String(enTira(x.aMundo(0, x.h)[0]))); marcaVista(p, x); } },
            alPasar: (la, lo) => { panel.current?.style.setProperty("--pasa", `${(enTira(la) * 100).toFixed(2)}%`); panel.current?.style.setProperty("--wpasa", `${(enTiraMundo(lo) * 100).toFixed(2)}%`); escribe.current(la, lo); },
            alSeguir: (con) => { const p = como.current; if (!p || avisos++ > 1) return; p.textContent = con === "rueda" ? "Haz clic en el mapa para acercar con la rueda" : "Toca el mapa para moverlo con un dedo"; p.dataset.ve = ""; clearTimeout(oculta); oculta = setTimeout(() => { delete p.dataset.ve; }, 1800); },
        });
        mapa.current = m; viento.current = new Viento(aire.current!, m);
        // Fuera de pantalla no se anima nada.
        const ve = new IntersectionObserver((es) => { if (es[es.length - 1]!.isIntersecting) viento.current?.sopla(viento.current.campo); else viento.current?.para(); });
        ve.observe(l);
        const sale = () => { panel.current?.style.removeProperty("--pasa"); panel.current?.style.removeProperty("--wpasa"); if (lectura.current) lectura.current.textContent = ""; };
        l.addEventListener("pointerleave", sale);
        return () => { l.removeEventListener("pointerleave", sale); ve.disconnect(); clearTimeout(oculta); viento.current?.para(); m.cierra(); quien.cierra(); mapa.current = null; };
    }, [contorno, alTocar]);

    const capas = useMemo((): Pintura[] => {
        const t = ahoraMin();
        if (ver === "fuego") return hoy.hoy ? [pintaFuego(hoy.hoy.lugares, t)] : [];
        if (ver === "sismos") return hoy.sismos ? [pintaSismos(hoy.sismos.sismos, t)] : [];
        if (ver === "aire") return hoy.aire ? [pintaAire(hoy.aire, norma)] : [];
        if (ver === "luz") return hoy.luz ? [pintaLuz(hoy.luz, porCodigo)] : [];
        if (ver === "rios") return hoy.rios ? [pintaRios(hoy.rios.alertas)] : [];
        if (!elegido || elegido.canales !== (ver === "viento" ? 2 : 1)) return [];
        if (ver === "viento") return quieto ? [pintaFlechas(elegido)] : [];
        return [pintaCampo(elegido, RAMPAS[ver]!.rampa, ver === "temperatura")];
    }, [ver, hoy, elegido, porCodigo, norma, quieto]);
    // Con un lugar elegido se ve todo el entorno; sin él, solo lo activo. Con fechas, las comunas son el dato y se ven siempre.
    const pinturas = useMemo(() => {
        if (este) return zonasAntes && limites ? [pintaZonas(zonasAntes, limites.formas, (z) => (z.juicio && z.juicio !== "parecido" ? CAMBIO(ver)[z.juicio] : TONO[ver]), 0.8)] : [];
        return zonasAhora?.lista.length && limites && !lugar ? [...(conHora ? capas : []), pintaZonas(zonasAhora, limites.formas, () => TONO[ver], RELLENO[ver], fondo === "relieve" || fondo === "nada"), ...(conHora ? [] : capas)] : capas;
    }, [este, zonasAntes, zonasAhora, capas, limites, lugar, ver, conHora, fondo]);
    useEffect(() => {
        const m = mapa.current;
        if (!m) return;
        m.capas = mundo.ver ? [...mundo.pinturas, ...(mundo.marca ? [pintaMarca(mundo.marca.la, mundo.marca.lo, mundo.marca.gps)] : [])] : [...(fondo === "relaves" && relaves ? [pintaRelaves(relaves)] : []), ...pinturas, ...(relave ? [pintaMarca(relave.la, relave.lo)] : lugar ? [pintaMarca(lugar.la, lugar.lo, lugar.gps)] : [])];
        m.pinta();
    }, [pinturas, lugar, fondo, relaves, relave, mundo.ver, mundo.pinturas, mundo.marca]);
    // El fondo se pide cuando ya se sabe cuál es: la dirección puede traer otro.
    const suelo = mundo.ver && fondo !== "nada" ? "relieve" : fondo;
    useEffect(() => { if (leida) mapa.current?.rellena(rellenoDe(suelo, () => mapa.current?.rellena(), setFalta)); }, [suelo, leida]);
    useEffect(() => {
        if (fondo !== "relaves") return;
        let vivo = true;
        traeRelaves().then((l) => { if (vivo) { depositos.current = l; setRelaves(l); } }, () => { if (vivo) setAviso("No se pudo bajar la lista de relaves. Elige otra vez el fondo."); });
        return () => { vivo = false; depositos.current = null; setRelave(null); };
    }, [fondo]);
    // Se calcula aquí con la parte del mapa que hace falta: al servidor no se le manda el punto.
    const [sitio, setSitio] = useState<{ de: Lugar; dice: string } | null>(null);
    useEffect(() => {
        if (!lugar) return;
        let vivo = true;
        Promise.all([alturaEn(consulta("altura"), lugar.la, lugar.lo).catch(() => null), personasCerca(consulta("personas"), lugar.la, lugar.lo, 5).catch(() => null)]).then(([a, g]) => {
            if (vivo) setSitio({ de: lugar, dice: [a === null ? "" : `${num(a)} m sobre el mar.`, g === null ? "" : g < 1 ? "No vive nadie a menos de 5 km." : `${mayuscula(diceGente(g))} a menos de 5\u00a0km.`].filter(Boolean).join(" ") });
        });
        return () => { vivo = false; };
    }, [lugar]);
    // La esquina sale de las calles que el mapa ya bajó para dibujarse: tampoco esto manda el punto.
    const aqui = mundo.punto ?? lugar, [cruce, setCruce] = useState<{ de: Lugar | Punto; dice: string } | null>(null), dicen = cruce && cruce.de === aqui ? cruce.dice : "";
    useEffect(() => {
        cruza.current = () => { const m = mapa.current; if (!m || !aqui) return; const dice = diceEsquina(m.esquina(aqui.la, aqui.lo, aqui.gps ?? 10)); setCruce((a) => (a?.de === aqui && (a.dice === dice || !dice) ? a : { de: aqui, dice })); };
        cruza.current();
    }, [aqui]);
    useEffect(() => { viento.current?.sopla(ver === "viento" && conHora && !quieto && elegido?.canales === 2 ? elegido : null); }, [ver, conHora, quieto, elegido]);

    // El valor bajo el cursor se escribe directo: pasar por React en cada movimiento frenaría el mapa.
    const escribe = useRef<(la: number, lo: number) => void>(() => {});
    useEffect(() => {
        escribe.current = (la, lo) => {
            const o = lectura.current;
            if (!o) return;
            const v = conHora && elegido ? (ver === "viento" ? (() => { const a = lee(elegido, la, lo, 0), b = lee(elegido, la, lo, 1); return a === null || b === null ? null : Math.hypot(a, b); })() : lee(elegido, la, lo)) : null;
            o.textContent = v === null ? "" : ver === "viento" ? `${Math.round(v)} km/h` : ver === "lluvia" ? `${uno(Math.max(0, v))} mm` : grados(v);
        };
        if (lectura.current) lectura.current.textContent = "";
    }, [ver, conHora, elegido]);
    // La hora siguiente se pide de antemano, para que la barra no espere.
    useEffect(() => { if (conHora && hoy.tiempo && h + 1 < horas.length) campo(hoy.tiempo, ver as "viento", h + 1).catch(() => {}); }, [conHora, hoy.tiempo, ver, h, horas.length]);

    const busca = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const texto = String(new FormData(e.currentTarget).get("lugar") ?? ""), q = limpia(texto), p = leePunto(texto);
        if (!q) return;
        if (p) { aChile(); alTocar(p.la, p.lo, 16, p.tal); if (!p.tal) mapa.current?.va(p.la, p.lo, 16); return; }
        const c = centros.find((x) => limpia(x[1]) === q) ?? centros.find((x) => limpia(x[1]).startsWith(q));
        if (!c) { setAviso(/\d/.test(q) ? "Esas coordenadas no se entienden. Van así: -33.45, -70.67" : "No hay una comuna con ese nombre."); return; }
        aChile(); setAviso(""); toque.current++; setLugar({ n: c[1], la: c[2], lo: c[3], comuna: c[0] }); mapa.current?.va(c[2], c[3], 9);
    };
    // Avanza sola, de tres en tres horas, y se detiene al final.
    const ultimo = horas.length - 1 - base;
    useEffect(() => {
        if (!corre || !hoy.tiempo) return;
        for (let i = h; i < horas.length; i++) campo(hoy.tiempo, ver as "viento", i).catch(() => {});
        const r = setInterval(() => setPaso((p) => Math.min(ultimo, p + 1)), 800);
        return () => clearInterval(r);
        // Solo al partir: después, cada paso ya está pedido.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [corre, ver, ultimo]);
    const andando = corre && conHora && paso < ultimo;
    const alZona = (z: Zona) => { toque.current++; setAviso(""); setLugar({ n: z.n, la: z.la, lo: z.lo, comuna: z.comuna }); mapa.current?.va(z.la, z.lo, 9); };
    const alcanza = (todo: boolean) => { setAviso(""); if (!todo) { aChile(); vuelve(); return; } toque.current++; setCorre(false); setLugar(null); setRelave(null); mundo.abre(); };
    const vuelve = () => { toque.current++; setLugar(null); mapa.current?.va(CHILE.la, CHILE.lo, deArriba(tela.current!.clientHeight)); };
    /** Tocar una raya de la tira lleva a lo que marca; tocar un perfil, a esa latitud. */
    const tocaTira = (f: Fila, e: React.MouseEvent) => {
        const c = (e.target as HTMLElement).closest(".mp-tira")?.getBoundingClientRect(), m = mapa.current;
        if (!c || !m || !f.tira || !e.clientX) return;
        const p = (e.clientX - c.left) / c.width;
        if (f.tira.forma === "rayas") {
            const r = [...f.tira.rayas].sort((a, b) => Math.abs(a.p - p) - Math.abs(b.p - p))[0];
            if (r && Math.abs(r.p - p) * c.width < 14) { m.va(r.la, r.lo, Math.max(m.z, 8)); alTocar(r.la, r.lo); }
        } else m.va(desdeTira(p), nodos.filter((n) => Math.abs(n.la - desdeTira(p)) < 0.3).reduce((s, n, _, l) => s + n.lo / l.length, 0) || CHILE.lo, Math.max(m.z, 6));
    };
    /** Al recorrer una tira, el mapa marca esa latitud. */
    const pasaTira = (e: React.PointerEvent) => {
        const t = (e.target as HTMLElement).closest(".mp-tira"), m = mapa.current, r = raya.current;
        if (!m || !r) return;
        const c = t?.getBoundingClientRect(), y = c && e.pointerType === "mouse" ? m.aPantalla(desdeTira((e.clientX - c.left) / c.width), CHILE.lo)[1] : -1;
        r.style.translate = `0 ${y.toFixed(1)}px`; r.style.opacity = y > 0 && y < m.h ? "1" : "0";
    };
    const vista = fuenteDe(ver, hoy)?.visto, rampa = RAMPAS[ver], actual = filas.find((f) => f.id === ver)!, delMundo = mundo.filas.find((f) => f.id === mundo.ver);
    const dicho = delMundo ? (mundo.elegido ? `${mundo.elegido.titulo}. ${mundo.elegido.detalle}` : `${NOMBRES_MUNDO[delMundo.id]}: ${delMundo.cifra === null ? delMundo.aviso : `${delMundo.cifra} ${delMundo.unidad}. ${delMundo.nota}`}`) : actual.cifra !== null ? `${NOMBRES[ver]}: ${actual.cifra} ${actual.unidad}. ${actual.nota}` : "";

    return (
        <div className="mp">
            <div className="mp-panel" ref={panel} style={mundo.elegido ? ({ "--aqui": enTiraMundo(mundo.elegido.lo) } as CSSProperties) : lugar ? ({ "--aqui": enTira(lugar.la) } as CSSProperties) : undefined}>
                <form className="mp-busca" onSubmit={busca}>
                    <label htmlFor={`${id}b`}>Comuna o coordenadas</label>
                    <button type="button" className="mp-aqui" onClick={() => { setAviso(""); propia.pide(); }}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500" /><circle cx="12" cy="12" r="2" /><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22" /></svg>Usar mi ubicación</button>
                    <input id={`${id}b`} name="lugar" list={`${id}l`} onFocus={() => setBuscando(true)} autoComplete="off" enterKeyHint="search" aria-describedby={`${id}a`} />
                    <datalist id={`${id}l`}>{buscando && centros.map((c) => <option key={c[0]} value={c[1]} />)}</datalist>
                    <button type="submit" className="boton lleno">Ir</button>
                    <p id={`${id}a`} role="status">{aviso || diceUbicacion(propia.u) || "Esta página no manda tu ubicación exacta."}</p>
                    <SinUbicacion {...propia} otra="También puedes escribir tu comuna." />
                </form>
                <div className="mp-donde">{mundo.elegido || mundo.punto ? <><h2>{mundo.elegido?.titulo ?? (mundo.punto!.gps === undefined ? `${mundo.punto!.la.toFixed(5)}, ${mundo.punto!.lo.toFixed(5)}` : "Tu ubicación")}</h2><button type="button" className="boton linea" onClick={() => { foco.current = true; mundo.abre(); }}>Todo el mundo</button></>
                    : lugar ? <><h2>{lugar.n}</h2><button type="button" className="boton linea" onClick={() => { foco.current = true; vuelve(); }}>Todo Chile</button></> : <Alcance mundo={mundo.ver !== null} alElegir={alcanza} foco={foco} />}<Compartir ruta={`/mapa${enlace}`} titulo={mundo.ver ? `${NOMBRES_MUNDO[mundo.ver]} en todo el mundo` : `${NOMBRES[ver]} en ${lugar?.n ?? "Chile"}`} /></div>
                {mundo.ver ? <Planeta mundo={mundo} esquina={dicen} /> : <>
                {/* Los del otro centro son para Alaska y Norteamérica: mirando Chile alarmarían sin motivo. */}
                <Tsunamis avisos={mundo.avisos.filter((a) => a.de.includes("PTWC"))} />
                {lugar && <p className="mp-sitio">{dicen && <b>{lugar.gps === undefined ? "" : "Cerca de "}{dicen}. </b>}{sitio?.de === lugar ? sinCortes(sitio.dice) : ""}</p>}
                <Suelo fondo={fondo} falta={falta} alElegir={(f) => { setFondo(f); setFalta("nada"); setAviso(""); }} relave={relave} />
                {indice && <Cuando fechas={fechas} {...limitesDe(indice)} alCambiar={(f) => { setFechas(f); setPaso(0); setCorre(false); setTodas(false); if (f && !fichaDe(indice, ver)) setVer("lluvia"); }} />}
                <fieldset className="mp-filas" onPointerMove={pasaTira} onPointerLeave={pasaTira}>
                    <legend className="mp-oculto">Qué ver en el mapa</legend>
                    {filas.map((f) => (
                        <Fragment key={f.id}>
                            <label className="mp-fila" onClick={(e) => tocaTira(f, e)}>
                                <input type="radio" name={`${id}v`} checked={ver === f.id} onChange={() => { setVer(f.id); setPaso(0); setTodas(false); setCorre(false); }} />
                                <span className="mp-nombre">{NOMBRES[f.id]}</span>
                                <span className={f.unidad === BAJANDO ? "mp-cifra mp-baja" : "mp-cifra"}>{f.cifra !== null && <b>{f.cifra}</b>} {sinCortes(f.unidad)}</span>
                                <span className="mp-nota">{sinCortes(f.nota)}</span>
                                <Tira id={f.id} tira={f.tira} />
                            </label>
                            {ver === f.id && (
                                <div className="mp-zonas">
                                    {!lugar && !este && !zonas && <div className="mp-espera" aria-hidden="true" />}
                                    {!lugar && zonas && <><p>{zonas.regla}{hora ? `, ${cuandoSera(hora, ahoraMin())}` : ""}: {zonas.lista.length ? <b>{zonas.lista.length === 1 ? "una comuna" : `${zonas.lista.length} comunas`}</b> : "ninguna comuna"}</p>
                                    {zonas.lista.length > 0 && <ul>{(todas ? zonas.lista : zonas.lista.slice(0, 5)).map((z) => <li key={z.comuna}><button type="button" onClick={() => alZona(z)}><span>{z.n}{typeof z.g === "number" && <small>{z.g < 1 ? "Nadie" : mayuscula(diceGente(z.g))} a menos de {ver === "fuego" ? 5 : 50} km</small>}</span>{z.dice}</button></li>)}</ul>}
                                    {zonas.lista.length > 5 && <button type="button" className="mp-mas" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver las ${zonas.lista.length}`}</button>}</>}
                                    {f.id === "fuego" && !este && <p className="mp-llama">Si ves fuego, llama al <a href="tel:132">132</a> de Bomberos. Si no contestan, al <a href="tel:130">130</a> de CONAF.</p>}
                                    {este ? diaria && <p className="mp-origen"><a href={diaria.fuente.url} target="_blank" rel="noopener noreferrer">{diaria.fuente.n}</a>{este.de === este.a && diaria.dia !== "chile" ? `. El día va de ${diaria.dia === "lluvia" ? "8 a 8 de la mañana" : "21 a 21 horas"}` : ""}{este.a >= diaria.provisorio ? ". Lo más nuevo puede corregirse" : ""}</p>
                                        : <p className="mp-origen"><a href={ORIGENES[f.id].url} target="_blank" rel="noopener noreferrer">{ORIGENES[f.id].n}</a>{vista ? `, ${conHora ? "calculado" : "dato de"} ${conHora ? cuando(vista, ahoraMin()) : cuando(vista, ahoraMin()).replace(/^a /, "")}` : ""}</p>}
                                </div>
                            )}
                        </Fragment>
                    ))}
                    <div className="mp-eje" aria-hidden="true">{CIUDADES.map(([n, la]) => <span key={n} style={{ "--p": enTira(la) } as CSSProperties}>{n}</span>)}</div>
                </fieldset></>}
            </div>
            <div className="mp-marco">
                <canvas ref={tela} className="mp-tela" tabIndex={0} role="application" aria-label={`${mundo.ver ? `Mapa del mundo: ${NOMBRES_MUNDO[mundo.ver].toLowerCase()}` : `Mapa de Chile: ${NOMBRES[ver].toLowerCase()}`}. Flechas para moverse, más y menos para acercar, Intro para elegir el centro.`} />
                <canvas ref={aire} className="mp-aire" aria-hidden="true" />
                <div ref={raya} className="mp-raya" aria-hidden="true" />
                <output ref={lectura} className="mp-lectura" aria-hidden="true" />
                <div className="mp-zoom"><button type="button" onClick={() => mapa.current?.acerca(1)} aria-label="Acercar">+</button><button type="button" onClick={() => mapa.current?.acerca(-1)} aria-label="Alejar">−</button></div>
                {conHora && horas.length > 0 && (
                    <div className="mp-hora">
                        <button type="button" onClick={() => { if (!andando && paso >= ultimo) setPaso(0); setCorre(!andando); }} aria-label={andando ? "Detener" : "Ver pasar las próximas 48 horas"}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={andando ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"} fill="currentColor" /></svg></button>
                        <label htmlFor={`${id}h`}>{paso === 0 ? "Ahora" : mayuscula(cuandoSera(horas[h]!, ahoraMin()))}</label>
                        <input id={`${id}h`} type="range" min={0} max={horas.length - 1 - base} value={paso} onChange={(e) => { setCorre(false); setPaso(Number(e.target.value)); }} aria-valuetext={paso === 0 ? "ahora" : cuandoSera(horas[h]!, ahoraMin())} />
                        {rampa && <div className="mp-rampa" aria-hidden="true"><i style={{ background: degrade(rampa) }} />{rampa.marcas.map((v) => <span key={v} style={{ "--p": (v - rampa.desde) / (rampa.hasta - rampa.desde) } as CSSProperties}>{num(v)}{rampa.unidad}</span>)}</div>}
                    </div>
                )}
                {!mundo.ver && este && otro && zonasAntes?.lista[0]?.juicio && <p className="mp-clave">{(["mas", "menos"] as const).map((j) => <span key={j} data-tono={CAMBIO(ver)[j]}>{j === "mas" ? "Más" : "Menos"} {deQue(ver)}</span>)}<span>que {enPeriodo(otro)}</span></p>}
                <div ref={sin} className="mp-sin" hidden>
                    {traeCalles ? <p>Las calles no llegaron. Se vuelven a pedir solas.</p> : <>
                        <button type="button" onClick={() => eligeCalles(true)}>Ver las calles</button>
                        <p>Las entrega OpenFreeMap, que recibe tu dirección IP y la zona que miras.</p>
                    </>}
                </div>
                <p ref={como} className="mp-como" aria-hidden="true" />
                <p className="mp-osm"><span ref={ajena} hidden><a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> {traeCalles && <button type="button" onClick={() => eligeCalles(false)}>Quitar estas calles</button>} </span><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p>
            </div>
            <p className="mp-oculto" role="status">{dicho}</p>
        </div>
    );
}
