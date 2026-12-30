"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { sinCortes } from "@/lib/sin-cortes";
import { campo, traeLimites, useCampo, useHoy, useSerie, type Limites } from "./datos";
import { BAJANDO, cuando, cuandoSera, deAhora as indiceDeAhora, deCuando, faltan, filasDeChile, filasDeLugar, grados, mayuscula, NOMBRES, num, uno, vigentes, type Fila, type Indicador } from "./filas";
import { Buscador, type Centro } from "./Buscador";
import { cambiosDeChile } from "./comparado";
import { CHILE as DE_CHILE, Donde, MUNDO as DE_TODO } from "./Donde";
import { Ficha } from "./Ficha";
import { fichaDeChile, fichaDeRelave } from "./fichas";
import { Indicadores, type Linea } from "./Indicadores";
import { Lista, type Renglon } from "./Lista";
import { desproyecta, Lienzo, proyecta, type Pintura } from "./lienzo";
import { lee, nodosDeChile, type Contorno } from "./malla";
import { pintaAeropuertos, pintaAire, pintaCampo, pintaFlechas, pintaFuego, pintaLuz, pintaMarca, pintaRios, pintaSismos, RAMPA_LLUVIA, RAMPA_TEMPERATURA, type Centros } from "./pinturas";
import { Compartir } from "@/components/Compartir";
import { diceUbicacion, LEJOS_M } from "@/lib/ubicacion";
import { SinUbicacion, useUbicacion } from "@/modules/emergencia/Ubicame";
import { useDocumentoPropio } from "@/modules/ia/comun";
import { conPasado, fichaDe, limitesDe, useDiarias, useIndice } from "./bitacora";
import { Cuando } from "./Cuando";
import { CAMBIO, deQue, enPeriodo, filaDeChile, filaDeLugar, zonasDePeriodo, type Fechas } from "./pasado";
import { aDia, aniosAntes, justoAntes, type Periodo } from "./periodos";
import { Fuentes } from "./Fuentes";
import { fuenteDe, ORIGENES } from "./fuentes";
import { diceEsquina } from "../esquina";
import { CallesAfuera } from "./propias";
import { DE_CERCA, escribeEnlace, escribePunto, leeEnlace, type Ver } from "./enlace";
import { enChile } from "@/modules/planeta/lugares";
import { deAeropuertos, deMediciones, dePronostico, hace, marcasDe, marcasDeTodo, SISMO_TODO, TONO, type Marca } from "./marcas";
import { Latido } from "./latido";
import { costaDe, Notas } from "./notas";
import { DelPais } from "./planeta/DelPais";
import { diceCifra, NOMBRES_MUNDO, type VerMundo } from "./planeta/filas";
import { traeCiudades, traePaises, type Pais } from "./planeta/paises";
import { Horas, type Escala } from "./Horas";
import { AbiertaMundo, Tsunamis, useMundo, type Mundo, type Punto } from "./planeta/Planeta";
import { Suelo } from "./Suelo";
import { km } from "../geo";
import { alturaEn, diceGente, personasCerca } from "../mallas";
import { consulta, pintaRelaves, relaveEn, rellenoDe, traeRelaves, type Capa, type Falta, type Relave } from "./terreno";
import { Viento } from "./viento";
import { pintaZonas, zonasDe } from "./zonas";
import "./mapa.css";

export interface Lugar { n: string; la: number; lo: number; comuna: number; /** Radio en metros, si el punto lo dio el equipo de la persona. */ gps?: number; /** Qué tan de cerca se miraba al elegirlo, si se veían calles. */ z?: number }
interface Props { contorno: Contorno; centros: readonly Centro[]; norma: number; /** Las migas de la página, sobre el título. */ migas: ReactNode; /** Lo que sigue a la tabla de fuentes. */ children: ReactNode }

const CHILE = { la: -39.4, lo: -71.6 };
/** Todo Chile en `w` por `h`, corrido hacia la derecha: el mar que queda al lado es donde se escriben los nombres. */
function deLejos({ clientWidth: w, clientHeight: h }: HTMLElement): { la: number; lo: number; z: number } {
    const z = Math.min(4.8, Math.log2((h * 0.96) / (0.1392 * 256))), e = 256 * 2 ** z, [x, y] = proyecta(CHILE.la, CHILE.lo), [la, lo] = desproyecta(x - (w < 600 ? w * 0.27 : Math.min(150, w * 0.12)) / e, y);
    return { la, lo, z };
}
const CON_HORA: readonly Ver[] = ["viento", "temperatura", "lluvia"];
/** Cuánto color lleva la comuna más afectada. En la luz la medida la da el círculo: una comuna enorme con pocos cortes no debe verse peor. */
const RELLENO: Record<Indicador, number> = { fuego: 0.5, aire: 0.5, rios: 0.4, sismos: 0.3, luz: 0.08, aeropuertos: 0, viento: 0, temperatura: 0, lluvia: 0 };
const RAMPAS: Partial<Record<Ver, Escala>> = {
    temperatura: { rampa: RAMPA_TEMPERATURA, desde: -10, hasta: 38, marcas: [-10, 0, 10, 20, 30], unidad: "°" },
    lluvia: { rampa: RAMPA_LLUVIA, desde: 0, hasta: 40, marcas: [0, 10, 20, 30, 40], unidad: " mm" },
};
/** Primero lo que ocurre, después el tiempo. */
const ORDEN: readonly Indicador[] = ["fuego", "sismos", "luz", "rios", "aire", "temperatura", "viento", "lluvia", "aeropuertos"];
/** Lo que se cuenta uno por uno: cada marca es un hecho, con su ficha. */
const HECHOS: readonly Ver[] = ["fuego", "sismos", "luz", "rios", "aire", "aeropuertos"];
const ahoraMin = () => Math.floor(Date.now() / 60_000);
/** El minuto que corre: lo que dice «hace 5 min» no puede quedarse pegado. En el servidor todavía no hay hora. */
const useAhora = () => useSyncExternalStore((f) => { const r = setInterval(f, 10_000); return () => clearInterval(r); }, ahoraMin, () => 0);

/** Vigilancia de la calidad del agua, del DEIS: muestras de laboratorio de la Región Metropolitana y Valparaíso. */
const MUESTRAS_DE_AGUA = "https://repositoriodeis.minsal.cl/Publicaciones/vigilancia_calidad_de_aguas.html";
/** Va siempre a la vista: bajo lo principal o, con un lugar puesto o una línea abierta, bajo las líneas. */
const NO_ES_ALERTA = <>Esto no es una alerta oficial. <a href="/emergencia">Qué hacer en una emergencia</a></>;
/** Con el movimiento apagado el viento se dibuja con flechas quietas. */
const useQuieto = () => useSyncExternalStore((f) => { const m = matchMedia("(prefers-reduced-motion: reduce)"); m.addEventListener("change", f); addEventListener(MOVIMIENTO, f); return () => { m.removeEventListener("change", f); removeEventListener(MOVIMIENTO, f); }; }, sinMovimiento, () => true);

export function Mapa({ contorno, centros, norma, migas, children }: Props) {
    useDocumentoPropio("/mapa");
    const ahora = useAhora(), recibido = useHoy(), hoy = useMemo(() => ({ ...recibido, ...vigentes(recibido, ahora) }), [recibido, ahora]), quieto = useQuieto();
    const [ver, setVer] = useState<Ver>("todo"), [paso, setPaso] = useState(0), [lugar, setLugar] = useState<Lugar | null>(null), [aviso, setAviso] = useState(""), [corre, setCorre] = useState(false), [fechas, setFechas] = useState<Fechas | null>(null), [fondo, setFondo] = useState<Capa>("relieve"), [relaves, setRelaves] = useState<Relave[] | null>(null), [relave, setRelave] = useState<Relave | null>(null), [falta, setFalta] = useState<Falta>("nada");
    // Lo que se tocó. Va por su lugar y no solo por su nombre: al renovarse el dato, un incendio puede correrse unos metros.
    const [tocada, setTocada] = useState<{ la: number; lo: number; id?: string; lista: boolean } | null>(null), [paises, setPaises] = useState<readonly Pais[] | null>(null);
    const tela = useRef<HTMLCanvasElement>(null), aire = useRef<HTMLCanvasElement>(null), notas = useRef<Notas | null>(null), latido = useRef<Latido | null>(null), lectura = useRef<HTMLOutputElement>(null), ajena = useRef<HTMLSpanElement>(null), como = useRef<HTMLParagraphElement>(null), sin = useRef<HTMLDivElement>(null), afuera = useRef<CallesAfuera | null>(null), cruza = useRef(() => {}), mapa = useRef<Lienzo | null>(null), viento = useRef<Viento | null>(null);
    // «Todo el mundo» vive en ./planeta. Mientras está abierto, lo de Chile queda como estaba y no se dibuja.
    const mundo = useMundo(mapa, quieto, paises, ahora), leeMundo = mundo.lee, enMundo = useRef<Mundo["toca"] | null>(null);
    useEffect(() => { enMundo.current = mundo.ver ? mundo.toca : null; }, [mundo.ver, mundo.toca]);
    const aChile = () => { enMundo.current = null; mundo.cierra(); };
    const limpiaChile = () => { toque.current++; setAviso(""); setCorre(false); setLugar(null); setRelave(null); setTocada(null); setFechas(null); };
    /** Lo que cae fuera de Chile se ve en su país. Cuál es se busca aquí mismo, por la ciudad más cercana: el punto no se le manda a nadie. */
    const alMundo = (p: Punto, pais?: string) => {
        enMundo.current = mundo.toca; limpiaChile(); mundo.llega(p, mundo.ver ? undefined : null);
        const este = toque.current;
        Promise.all([traePaises(), pais ?? traeCiudades().then((c) => c.paisDe(p.la, p.lo))]).then(([l, n]) => { const x = l.find((y) => y.n === n); if (x && este === toque.current) mundo.llega(p, x); }, () => {});
    };
    const porCodigo: Centros = useMemo(() => new Map(centros.map(([k, n, la, lo]) => [k, { n, la, lo }])), [centros]);

    // El pronóstico trae una hora ya empezada: se parte en la que corresponde a ahora.
    const horas = hoy.tiempo?.horas ?? [], sinLluvia = indiceDeAhora(horas, ahoraMin()), conLluvia = indiceDeAhora(horas, ahoraMin(), "lluvia"), base = ver === "lluvia" ? conLluvia : sinLluvia, h = Math.min(horas.length - 1, base + paso);
    const cViento = useCampo(hoy.tiempo, "viento", sinLluvia), cTemp = useCampo(hoy.tiempo, "temperatura", sinLluvia), cLluvia = useCampo(hoy.tiempo, "lluvia", conLluvia);
    // Con fechas, todo el panel habla de esos días y no de ahora.
    const indice = useIndice(), [este, otro] = useMemo((): [Periodo | null, Periodo | null] => { if (!fechas) return [null, null]; const p = { de: aDia(fechas.de)!, a: aDia(fechas.a)! }; return [p, fechas.contra === "anio" ? aniosAntes(p, 1) : fechas.contra === "antes" ? justoAntes(p) : null]; }, [fechas]);
    const diarias = useDiarias(indice, useMemo(() => [este, otro].filter((p) => p !== null), [este, otro])), diaria = este && ver !== "todo" ? diarias[ver] : null;
    const conHora = !mundo.ver && !fechas && CON_HORA.includes(ver), elegido = useCampo(hoy.tiempo, conHora ? (ver as "viento") : "viento", conHora ? h : base, conHora);
    const nodos = useMemo(() => (hoy.tiempo ? nodosDeChile(hoy.tiempo, contorno) : []), [hoy.tiempo, contorno]);
    // La fila elegida, el mapa y la lista hablan de la misma hora; las demás filas, de ahora.
    const datos = useMemo(() => ({ ...hoy, viento: cViento, temperatura: cTemp, lluvia: cLluvia, ...(conHora && elegido ? { [ver]: elegido } : {}), futura: conHora && paso > 0 }), [hoy, cViento, cTemp, cLluvia, conHora, elegido, ver, paso]);
    const chile = useMemo(() => filasDeChile(datos, ahora, nodos, porCodigo, norma), [datos, ahora, nodos, porCodigo, norma]);
    const serie = useSerie(hoy.tiempo, lugar), hora = conHora && paso ? horas[h] : undefined, deAhora = useMemo(() => (lugar ? filasDeLugar(chile, hoy, lugar, serie, ahora, norma, hora) : hora ? chile.map((f) => (f.id === ver ? { ...f, nota: `${mayuscula(cuandoSera(hora, ahora))}. ${f.nota}` } : f)) : chile), [chile, hoy, lugar, serie, ahora, norma, hora, ver]);
    const delPeriodo = useMemo(() => (este && indice ? conPasado(indice).map((k): Fila => { const d = diarias[k]; return d ? filaDeChile(d, este, otro, porCodigo) : { id: k, cifra: null, unidad: d === null ? "No se pudo bajar" : BAJANDO, nota: "", corta: "" }; }) : null), [este, otro, indice, diarias, porCodigo]);
    const filas = useMemo(() => (delPeriodo ? (lugar ? delPeriodo.map((f) => { const d = diarias[f.id]; return d ? filaDeLugar(d, lugar.comuna, este!, otro, porCodigo) : f; }) : delPeriodo) : deAhora), [delPeriodo, deAhora, lugar, diarias, este, otro, porCodigo]);

    // La dirección guarda lo que se ve, para poder mandarla; de quien usó su ubicación lleva la comuna, no el punto. Se lee una vez al llegar, y otra si alguien la cambia a mano.
    const [leida, setLeida] = useState(false), /** La dirección que ya se leyó o se escribió. Con otra puesta, alguien acaba de pegar un enlace: manda ese. */ leido = useRef<string | null>(null);
    useEffect(() => {
        const lee = (e?: Event) => {
            leido.current = location.hash;
            // «Saltar al contenido» también cambia lo que va tras el «#»: eso no es otra vista.
            if (e && location.hash && !location.hash.includes("=")) return;
            if (leeMundo(location.hash)) { setLugar(null); setLeida(true); return; }
            enMundo.current = null;
            const v = leeEnlace(location.hash);
            setVer(v.ver); setPaso(v.paso); setFechas(v.fechas); setFondo(v.fondo); setTocada(v.dato ? { ...v.dato, lista: false } : null); setLeida(true);
            if (v.dato) mapa.current?.va(v.dato.la, v.dato.lo, 8, true);
            if (v.en) { mapa.current?.va(v.en.la, v.en.lo, v.en.z ?? 9, true); alPunto.current(v.en.la, v.en.lo, v.en.z ?? 9); } else setLugar(null);
        };
        const r = requestAnimationFrame(() => lee());
        addEventListener("hashchange", lee);
        return () => { cancelAnimationFrame(r); removeEventListener("hashchange", lee); };
    }, [leeMundo]);

    // En el teléfono la línea que trae el enlace queda más abajo que la pantalla: se parte por ella, con el mapa arriba.
    const lista = useRef<HTMLDivElement>(null);
    useEffect(() => { const b = leida && scrollY < 1 ? lista.current?.querySelector<HTMLElement>('h2 > [aria-expanded="true"]') : null; if (b && b.getBoundingClientRect().bottom > innerHeight) b.scrollIntoView({ block: "start", behavior: "instant" }); }, [leida]);

    /* El mapa vive fuera de React: aquí se crea una vez y abajo se le cambia lo que pinta. */
    const [traeCalles, setTraeCalles] = useState(false);
    const [limites, setLimites] = useState<Limites | null>(null), zonasAhora = useMemo(() => (limites && !este && ver !== "todo" && ver !== "sismos" ? zonasDe(ver, datos, limites.comunas, porCodigo, ahora, norma) : null), [limites, este, ver, datos, porCodigo, ahora, norma]);
    const zonasAntes = useMemo(() => (este && diaria ? zonasDePeriodo(diaria, este, otro, porCodigo) : null), [diaria, este, otro, porCodigo]), zonas = este ? zonasAntes : zonasAhora;
    useEffect(() => {
        let vivo = true;
        // Safari no tiene requestIdleCallback.
        const ocioso = typeof requestIdleCallback === "function", trae = () => { traeLimites().then((l) => vivo && setLimites(l), () => {}); traePaises().then((l) => vivo && setPaises(l), () => {}); };
        const k = ocioso ? requestIdleCallback(trae, { timeout: 2500 }) : Number(setTimeout(trae, 800));
        return () => { vivo = false; if (ocioso) cancelIdleCallback(k); else clearTimeout(k); };
    }, []);
    const toque = useRef(0), marca = useRef<(x: Marca) => void>(() => {}), fuera = useRef(alMundo), depositos = useRef<Relave[] | null>(null);
    const alTocar = useCallback((la: number, lo: number, cerca?: number, /** Escrito sin signo: si en Chile no cae en una comuna, es este otro punto. */ tal?: { la: number; lo: number }) => {
        if (enMundo.current) { const m = mapa.current, n = m && notas.current?.en(m, ...m.aPantalla(la, lo)); if (n) marca.current(n); else enMundo.current(la, lo); return; }
        const este = ++toque.current, m = mapa.current, nota = m && cerca === undefined ? notas.current?.en(m, ...m.aPantalla(la, lo)) : null, r = m && !nota && depositos.current ? relaveEn(depositos.current, m, ...m.aPantalla(la, lo)) : null;
        setRelave(r);
        if (r) { setTocada(null); return; }
        // Lo que está escrito en el mapa se toca igual que en la lista.
        if (nota) { marca.current(nota); return; }
        const z = Math.round(cerca ?? m?.z ?? 0);
        traeLimites().then(({ comunas }) => {
            const x = comunas.de(la, lo, 6);
            if (este !== toque.current) return;
            setAviso(""); setTocada(null);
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
            aChile(); setRelave(null); setTocada(null); setLugar({ n: x.n, la: p.la, lo: p.lo, comuna: x.c, gps: p.m }); m?.va(p.la, p.lo, z);
        }, () => setAviso("No se pudieron bajar los límites de las comunas. Vuelve a intentar."));
    });
    const eligeCalles = (si: boolean) => { afuera.current?.elige(si); setTraeCalles(si); mapa.current?.otrasCalles(); tela.current?.focus({ preventScroll: true }); };
    useEffect(() => {
        // Quien pasa de largo ve cómo se usa el mapa, dos veces y no más.
        let avisos = 0, oculta: ReturnType<typeof setTimeout> | undefined;
        const quien = new CallesAfuera(); afuera.current = quien; setTraeCalles(quien.aceptadas);
        const l = tela.current!, lejos = deLejos(l), m = new Lienzo(l, {
            centro: [lejos.la, lejos.lo], zoom: lejos.z, contorno, url: (parte, z, x, y) => `/api/mapa/mundo/${parte}/${z}/${x}/${y}.gz`, alTocar: (la, lo) => alTocar(la, lo), alListo: () => cruza.current(), afuera: quien.quien,
            alMover: (x) => { if (ajena.current) ajena.current.hidden = !x.ajena; if (sin.current) sin.current.hidden = !x.sinCalles; },
            alPasar: (la, lo) => { escribe.current(la, lo); const n = notas.current, x = mapa.current; if (!n || !x) return; const s = n.en(x, ...x.aPantalla(la, lo))?.id ?? null; if (s === n.sobre) return; n.sobre = s; l.style.cursor = s ? "pointer" : ""; x.pinta(); },
            alSeguir: (con) => { const p = como.current; if (!p || avisos++ > 1) return; p.textContent = con === "rueda" ? "Haz clic en el mapa para acercar con la rueda" : "Toca el mapa para moverlo con un dedo"; p.dataset.ve = ""; clearTimeout(oculta); oculta = setTimeout(() => { delete p.dataset.ve; }, 1800); },
        });
        mapa.current = m; viento.current = new Viento(aire.current!, m); latido.current = new Latido(aire.current!, m);
        // Fuera de pantalla no se anima nada.
        const ve = new IntersectionObserver((es) => { if (es[es.length - 1]!.isIntersecting) viento.current?.sopla(viento.current.campo); else viento.current?.para(); });
        ve.observe(l);
        const sale = () => { if (notas.current?.sobre) { notas.current.sobre = null; m.pinta(); } if (lectura.current) lectura.current.textContent = ""; };
        l.addEventListener("pointerleave", sale);
        return () => { l.removeEventListener("pointerleave", sale); ve.disconnect(); clearTimeout(oculta); viento.current?.para(); latido.current?.para(); m.cierra(); quien.cierra(); mapa.current = null; };
    }, [contorno, alTocar]);

    const sismosDeTodo = useMemo(() => (hoy.sismos?.sismos ?? []).filter((s) => s.m >= SISMO_TODO && ahora - s.t <= 1440), [hoy.sismos, ahora]);
    const capas = useMemo((): Pintura[] => {
        if (ver === "todo") return [pintaSismos(sismosDeTodo, ahora), ...(hoy.hoy ? [pintaFuego(hoy.hoy.lugares, ahora)] : [])];
        if (ver === "fuego") return hoy.hoy ? [pintaFuego(hoy.hoy.lugares, ahora)] : [];
        if (ver === "sismos") return hoy.sismos ? [pintaSismos(hoy.sismos.sismos, ahora)] : [];
        if (ver === "aire") return hoy.aire ? [pintaAire(hoy.aire, norma)] : [];
        if (ver === "luz") return hoy.luz ? [pintaLuz(hoy.luz, porCodigo)] : [];
        if (ver === "aeropuertos") return hoy.medido ? [pintaAeropuertos(deAeropuertos(hoy))] : [];
        if (ver === "rios") return hoy.rios ? [pintaRios(hoy.rios.alertas)] : [];
        if (!elegido || elegido.canales !== (ver === "viento" ? 2 : 1)) return [];
        if (ver === "viento") return quieto ? [pintaFlechas(elegido)] : [];
        return [pintaCampo(elegido, RAMPAS[ver]!.rampa, ver === "temperatura")];
    }, [ver, hoy, sismosDeTodo, elegido, porCodigo, norma, quieto, ahora]);
    // Con un lugar elegido se ve todo el entorno; sin él, solo lo activo. Con fechas, las comunas son el dato y se ven siempre.
    const pinturas = useMemo(() => {
        if (este && ver !== "todo") return zonasAntes && limites ? [pintaZonas(zonasAntes, limites.formas, (z) => (z.juicio && z.juicio !== "parecido" ? CAMBIO(ver)[z.juicio] : TONO[ver]), 0.8)] : [];
        return ver !== "todo" && zonasAhora?.lista.length && limites && !lugar ? [...(conHora ? capas : []), pintaZonas(zonasAhora, limites.formas, () => TONO[ver], RELLENO[ver], fondo === "relieve" || fondo === "nada"), ...(conHora ? [] : capas)] : capas;
    }, [este, zonasAntes, zonasAhora, capas, limites, lugar, ver, conHora, fondo]);
    // Lo que se escribe: medido si es de ahora, y pronóstico si la hora todavía no llega.
    const delMundo = mundo.filas.find((f) => f.id === mundo.ver), costa = useMemo(() => costaDe(contorno), [contorno]);
    const marcas = useMemo((): Marca[] => {
        if (mundo.ver) return mundo.marcas;
        if (este) return ver === "todo" ? [] : (zonasAntes?.lista ?? []).slice(0, 60).map((z) => ({ id: `z${z.comuna}`, de: ver, la: z.la, lo: z.lo, n: z.n, v: z.dice.split(", antes")[0]!, dice: z.dice, t: null, p: z.peso * 100, tono: z.juicio && z.juicio !== "parecido" ? CAMBIO(ver)[z.juicio] : TONO[ver], r: 5 }));
        if (ver === "todo") return marcasDeTodo(hoy, ahora, porCodigo, norma);
        if (ver !== "viento" && ver !== "temperatura" && ver !== "lluvia") return marcasDe(ver, hoy, ahora, porCodigo, norma);
        const medidas = paso ? [] : deMediciones(ver, hoy.medido), previstas = elegido && elegido.canales === (ver === "viento" ? 2 : 1) && (paso || ver === "lluvia" || !medidas.length) ? dePronostico(ver, elegido) : [];
        return [...medidas, ...previstas.filter((x) => !medidas.some((y) => y.n === x.n))];
    }, [mundo.ver, mundo.marcas, este, zonasAntes, ver, hoy, ahora, porCodigo, norma, paso, elegido]);
    const cercana = tocada && !mundo.ver ? (marcas.find((x) => x.id === tocada.id) ?? marcas.map((x) => ({ x, d: km(tocada.la, tocada.lo, x.la, x.lo) })).filter((y) => y.d < 5).sort((a, b) => a.d - b.d)[0]?.x ?? null) : null, suFicha = cercana && !este ? fichaDeChile(cercana, hoy, ahora, norma, hora) : null, tocado = suFicha && cercana;
    const ficha = mundo.ver ? mundo.ficha : relave ? fichaDeRelave(relave) : suFicha, enLista = mundo.ver ? mundo.desde === "lista" : tocada?.lista === true && !relave;
    const enlace = mundo.ver ? mundo.enlace : escribeEnlace({ ver, en: lugar?.gps !== undefined ? (porCodigo.get(lugar.comuna) ?? null) : lugar, paso: fechas ? 0 : paso, fechas, fondo, ...(tocado && !este && { dato: { la: tocado.la, lo: tocado.lo } }) });
    useEffect(() => { if (!leida || location.hash === enlace || location.hash !== leido.current) return; history.replaceState(history.state, "", enlace || location.pathname); leido.current = location.hash; }, [leida, enlace]);
    const capaNotas = useMemo(() => new Notas(marcas, ahora, mundo.ver ? null : costa, mundo.ver ? mundo.dibujado : HECHOS.includes(ver)), [marcas, ahora, costa, mundo.ver, mundo.dibujado, ver]);
    useEffect(() => {
        const m = mapa.current;
        if (!m) return;
        capaNotas.sobre = notas.current?.sobre ?? null; capaNotas.elegida = mundo.ver ? mundo.marca : tocado; notas.current = capaNotas;
        m.capas = mundo.ver ? [...mundo.pinturas, capaNotas, ...(mundo.marca ? [pintaMarca(mundo.marca.la, mundo.marca.lo, mundo.marca.gps)] : [])] : [...(fondo === "relaves" && relaves ? [pintaRelaves(relaves)] : []), ...pinturas, capaNotas, ...(relave ? [pintaMarca(relave.la, relave.lo)] : tocado ? [pintaMarca(tocado.la, tocado.lo)] : lugar ? [pintaMarca(lugar.la, lugar.lo, lugar.gps)] : [])];
        m.pinta();
        // El pronóstico y lo medido se renuevan enteros: solo late lo que ocurrió, y el viento usa ese mismo lienzo.
        latido.current?.llegan(["viento", "temperatura", "lluvia"].includes(mundo.ver ?? ver) ? [] : capaNotas.escritas(m), ahora);
    }, [ver, ahora, pinturas, capaNotas, lugar, fondo, relaves, relave, tocado, mundo.ver, mundo.pinturas, mundo.marca]);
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
    const delMundoAhora = mundo.tiempo?.campo ?? null, soplaMundo = mundo.ver === "viento" ? delMundoAhora : null;
    useEffect(() => { viento.current?.sopla(quieto ? null : mundo.ver ? soplaMundo : ver === "viento" && conHora && elegido?.canales === 2 ? elegido : null); }, [ver, conHora, quieto, elegido, mundo.ver, soplaMundo]);

    // El valor bajo el cursor se escribe directo: pasar por React en cada movimiento frenaría el mapa.
    const escribe = useRef<(la: number, lo: number) => void>(() => {});
    useEffect(() => {
        escribe.current = (la, lo) => {
            const o = lectura.current;
            if (!o) return;
            const c = mundo.ver ? delMundoAhora : conHora ? elegido : null, k = mundo.ver ?? ver, a = c && lee(c, la, lo), b = c && k === "viento" ? lee(c, la, lo, 1) : 0;
            o.textContent = a === null || a === undefined || b === null ? "" : k === "viento" ? `${Math.round(Math.hypot(a, b))} km/h` : k === "lluvia" ? `${uno(Math.max(0, a))} mm` : grados(a);
        };
        if (lectura.current) lectura.current.textContent = "";
    }, [ver, conHora, elegido, mundo.ver, delMundoAhora]);
    // La hora siguiente se pide de antemano, para que la barra no espere.
    useEffect(() => { if (conHora && hoy.tiempo && h + 1 < horas.length) campo(hoy.tiempo, ver as "viento", h + 1).catch(() => {}); }, [conHora, hoy.tiempo, ver, h, horas.length]);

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
    /** En el teléfono la lista va bajo el mapa: al elegir, se vuelve a él. */
    const alMapa = () => { const r = tela.current!.getBoundingClientRect(); if (r.top < -r.height * 0.4) tela.current!.scrollIntoView({ block: "center", behavior: sinMovimiento() ? "instant" : "smooth" }); };
    const acerca = (x: { la: number; lo: number }) => { alMapa(); mapa.current?.va(x.la, x.lo, Math.max(8.5, Math.min(mapa.current.z, 11))); };
    const alComuna = (x: { la: number; lo: number }, k: number, z?: number) => { toque.current++; setAviso(""); setRelave(null); setTocada(null); setLugar({ n: porCodigo.get(k)!.n, la: x.la, lo: x.lo, comuna: k }); if (z) mapa.current?.va(x.la, x.lo, z); else acerca(x); };
    /** De lo que se tocó, a todo lo que se sabe de ese lugar. Un sismo mar adentro no es de ninguna comuna: vale la más cercana. */
    const alLugar = (x: { la: number; lo: number }) => { const este = ++toque.current; traeLimites().then(({ comunas }) => { const c = comunas.de(x.la, x.lo, 200); if (c && este === toque.current) alComuna(x, c.c); }, () => {}); };
    /** En la lista, la misma línea abre y cierra su ficha. */
    const alMarca = (x: Marca, lista: boolean) => {
        const k = /^z(\d+)$/.exec(x.id)?.[1];
        if (k) { alComuna(x, Number(k)); return; }
        toque.current++; setAviso(""); setRelave(null);
        if (lista && enLista && tocado?.id === x.id) { setTocada(null); return; }
        setTocada({ id: x.id, la: x.la, lo: x.lo, lista }); if (lista) acerca(x);
    };
    useEffect(() => { marca.current = (x) => { if (mundo.ver) mundo.elige(x, "mapa"); else alMarca(x, false); }; });
    const cierraFicha = () => { if (mundo.ver) mundo.suelta(); else { setTocada(null); setRelave(null); } };
    const alPais = (p: Pais) => { limpiaChile(); enMundo.current = mundo.toca; mundo.abre(p); scrollTo({ top: 0, behavior: "instant" }); };
    const vaA = (v: string) => { if (v === DE_CHILE) { limpiaChile(); aChile(); setVer("todo"); vuelve(); return; } limpiaChile(); mundo.abre(v === DE_TODO ? null : (paises?.find((p) => p.iso === v) ?? null)); };
    const vuelve = () => { toque.current++; setLugar(null); const l = deLejos(tela.current!); mapa.current?.va(l.la, l.lo, l.z); };
    /** Quitar el lugar escrito: se vuelve a ver entero lo que se miraba. */
    const quita = () => { if (!mundo.ver) vuelve(); else mundo.abre(mundo.pais); };
    const elige = (v: string | null) => { setVer((v ?? "todo") as Ver); setPaso(0); setCorre(false); setTocada(null); if (!v || !indice || !fichaDe(indice, v as Indicador)?.trozos.length) setFechas(null); };
    const vista = ver === "todo" ? undefined : fuenteDe(ver, hoy), rampa = RAMPAS[ver], actual = filas.find((f) => f.id === ver);
    const dicho = ficha && !enLista ? `${ficha.titulo}, ${ficha.donde}` : delMundo ? `${NOMBRES_MUNDO[delMundo.id]}: ${delMundo.cifra === null ? delMundo.aviso : `${diceCifra(delMundo)}. ${delMundo.nota}`}` : actual?.cifra ? `${NOMBRES[actual.id]}: ${actual.cifra} ${actual.unidad}. ${actual.nota}` : "";
    const deTodo = useMemo(() => (mundo.ver || ver !== "todo" ? [] : marcas), [mundo.ver, ver, marcas]), esperan = [hoy.hoy, hoy.sismos, hoy.aire, hoy.luz, hoy.rios].filter((x) => x === undefined).length, fallan = faltan(filas);
    // Lo de ayer es de todo Chile: con una comuna puesta, o mirando otros días, no se compara.
    const cambios = useMemo(() => (este || lugar ? {} : cambiosDeChile(datos, ahora, norma)), [este, lugar, datos, ahora, norma]);
    const lineas: Linea[] = mundo.ver ? mundo.filas.map((f) => ({ id: f.id, n: NOMBRES_MUNDO[f.id], cifra: f.cifra, corta: f.corta, sin: f.unidad, flecha: f.flecha }))
        : ORDEN.flatMap((k) => { const f = filas.find((x) => x.id === k); return f ? [{ id: k, n: NOMBRES[k], cifra: f.cifra, corta: f.corta, sin: f.unidad, flecha: cambios[k] }] : []; });
    const nombre = mundo.ver ? (mundo.iso ? (mundo.pais?.n ?? "…") : "todo el mundo") : "Chile", nada = mundo.ver ? mundo.ver === "todo" : ver === "todo";
    const hechos = este || lugar ? [] : HECHOS.includes(ver) ? (ver === "sismos" ? marcas.toSorted((a, b) => b.t! - a.t!) : marcas) : marcas.filter((x) => !x.hueca && x.la > -57).toSorted((a, b) => b.valor! - a.valor!);
    const deZonas: Renglon[] = (zonas?.lista ?? []).map((z) => ({ id: String(z.comuna), n: z.n, dice: z.dice, al: () => alComuna(z, z.comuna) }));
    const cuenta = zonas && (zonas.lista.length === 1 ? "una comuna" : zonas.lista.length ? `${zonas.lista.length} comunas` : "ninguna comuna");
    const origen = !delMundo && ver !== "todo" && (este ? diaria && <p className="mp-origen"><a href={diaria.fuente.url} target="_blank" rel="noopener noreferrer">{diaria.fuente.n}</a>{este.de === este.a && diaria.dia !== "chile" ? `. El día va de ${diaria.dia === "lluvia" ? "8 a 8 de la mañana" : "21 a 21 horas"}` : ""}{este.a >= diaria.provisorio ? ". Lo más nuevo puede corregirse" : ""}</p>
        : <p className="mp-origen"><a href={ORIGENES[ver].url} target="_blank" rel="noopener noreferrer">{ORIGENES[ver].n}</a>{vista?.visto ? `, ${conHora ? `calculado ${cuando(vista.visto, ahora)}` : `dato de ${deCuando(vista.visto, ahora)}`}` : ""}</p>);

    const punto = aqui && { la: aqui.la, lo: aqui.lo, z: aqui.z }, alPlaneta = (p: { la: number; lo: number }) => `/planeta#en=${escribePunto(p)}`;
    // El paisaje se mira a un kilómetro: con la ubicación de la persona, que va redondeada a diez, no sería su lugar.
    const cuantoCambio = (p: { la: number; lo: number }) => (enChile(p.la, p.lo) ? <a href={`${alPlaneta(p)}&ver=paisaje`}>Cuánto cambió este lugar</a> : <a href={alPlaneta(p)}>Cuánto cambió su clima</a>);
    const suya = ficha && <Ficha f={ficha} ahora={ahora} alCerrar={enLista ? undefined : cierraFicha}>
        <Compartir ruta={`/mapa${enlace}`} titulo={`${ficha.titulo}${ficha.donde ? `, ${ficha.donde}` : ""}`} />
        {!mundo.ver && <button type="button" onClick={() => alLugar(ficha)}>Ver este lugar</button>}
        {cuantoCambio(ficha)}
    </Ficha>;
    const abierta = mundo.ver ? <AbiertaMundo mundo={mundo} ahora={ahora} ficha={suya} alPais={alPais} /> : actual && <>
        {actual.unidad === BAJANDO ? <p className="mp-baja">{BAJANDO}</p> : <p>{sinCortes(`${actual.cifra ?? ""} ${actual.unidad}.${actual.nota ? ` ${actual.nota}.` : ""}`.trim())}</p>}
        {cambios[actual.id] && <p>{cambios[actual.id]!.dice}</p>}
        {ver === "fuego" && !este && <p className="mp-llama">Si el fuego está cerca, sal ahora. <a href="/emergencia#incendio">Qué hacer en un incendio</a>. Si ves fuego, llama al <a href="tel:132">132</a> de Bomberos. Si no contestan, al <a href="tel:130">130</a> de CONAF.</p>}
        {indice && !!fichaDe(indice, actual.id)?.trozos.length && <Cuando fechas={fechas} {...limitesDe(indice)} alCambiar={(f) => { setFechas(f); setPaso(0); setCorre(false); setTocada(null); }} />}
        {conHora && horas.length > 0 && <Horas horas={horas.slice(base)} paso={h - base} ahora={ahora} corre={andando} escala={rampa} alMover={(p) => { setCorre(false); setPaso(p); }} alCorrer={() => { if (!andando && paso >= ultimo) setPaso(0); setCorre(!andando); }} />}
        {este && otro && zonasAntes?.lista[0]?.juicio && <p className="mp-clave">{(["mas", "menos"] as const).map((j) => <span key={j} data-tono={CAMBIO(actual.id)[j]}>{j === "mas" ? "Más" : "Menos"} {deQue(actual.id)}</span>)}<span>que {enPeriodo(otro)}</span></p>}
        {!lugar && !este && !zonas && !hechos.length && <div className="mp-espera" aria-hidden="true" />}
        {ver === "sismos" && hechos.length > 0 && <p className="mp-regla">En 7 días: <b>{hechos.length === 1 ? "un sismo" : `${num(hechos.length)} sismos`}</b></p>}
        {hechos.length > 0 && <Lista que={ver === "luz" ? "las" : "los"} abierta={enLista ? (tocado?.id ?? null) : null} ficha={suya} l={hechos.map((x) => ({ id: x.id, n: x.n, chico: ver === "luz" || x.t === null ? "" : mayuscula(hace(x.t, ahora)), dice: x.v, al: () => alMarca(x, true) }))} />}
        {!lugar && zonas && (este || !HECHOS.includes(ver)) && (hechos.length ? <details className="mp-previsto"><summary>{zonas.regla}, según el pronóstico: <b>{cuenta}</b></summary><Lista l={deZonas} /></details>
            : <><p className="mp-regla">{zonas.regla}{hora ? `, ${cuandoSera(hora, ahora)}` : ""}: <b>{cuenta}</b></p><Lista l={deZonas} /></>)}
        {origen}
    </>;

    return (<>
        <div className="mp">
            <div className="mp-panel">
                <div className="mp-cabeza">{migas}
                    <div className="mp-titulo" style={{ "--n": mundo.ver && !mundo.iso ? 8 : nombre.length } as React.CSSProperties}><h1>Ahora en<span className="mp-oculto"> {nombre}</span></h1><Donde paises={paises} vale={mundo.ver ? (mundo.iso ?? DE_TODO) : DE_CHILE} alElegir={vaA} /><Compartir ruta={`/mapa${enlace}`} titulo={`${nada ? "Qué pasa ahora" : mundo.ver ? NOMBRES_MUNDO[mundo.ver as VerMundo] : NOMBRES[ver as Indicador]} en ${lugar?.n ?? mundo.dicePunto?.titulo ?? nombre}`} /></div>
                    <Buscador centros={centros} pais={mundo.iso ? (mundo.pais?.n ?? null) : null} puesto={lugar?.n ?? mundo.dicePunto?.titulo ?? null} aviso={aviso} alAvisar={setAviso} alQuitar={quita} ubicando={propia.u?.e === "pidiendo"} alUbicar={propia.pide}
                        alComuna={(c) => { aChile(); alComuna({ la: c[2], lo: c[3] }, c[0], 9); }} alCiudad={(c) => { if (c[1] === "Chile") { aChile(); alTocar(c[2], c[3], 9); mapa.current?.va(c[2], c[3], 9); } else alMundo({ la: c[2], lo: c[3], z: 9, n: c[0] }, c[1]); }}
                        alPunto={(p) => { aChile(); alTocar(p.la, p.lo, 16, p.tal); if (!p.tal) mapa.current?.va(p.la, p.lo, 16); }}>
                        <SinUbicacion {...propia} otra="También puedes escribir tu comuna." />
                    </Buscador>
                    {punto && <p className="mp-sitio">{dicen && <b>{aqui.gps === undefined ? "" : "Cerca de "}{dicen}. </b>}{lugar && sitio?.de === lugar ? sinCortes(sitio.dice) : sinCortes(mundo.dicePunto?.detalle ?? "")}{aqui.gps !== undefined ? ` ${diceUbicacion(propia.u)} Tu punto no sale de tu equipo. ` : " "}{aqui.gps === undefined ? cuantoCambio(punto) : <a href={alPlaneta({ la: Math.round(punto.la * 10) / 10, lo: Math.round(punto.lo * 10) / 10 })}>Cuánto cambió su clima</a>}</p>}
                    {/* Los del otro centro son para Alaska y Norteamérica: mirando Chile alarmarían sin motivo. */}
                    <Tsunamis avisos={mundo.ver ? mundo.avisos : mundo.avisos.filter((a) => a.de.includes("PTWC"))} />
                </div>
                {suya && !enLista && suya}
                <div className="mp-datos" ref={lista} data-solas={!mundo.ver && (este || lugar) ? "" : undefined}>
                    <p className="mp-contra-ayer" aria-hidden="true">{lineas.some((l) => l.flecha) && "contra ayer"}</p>
                    <Indicadores titulo="Qué ver en el mapa" lineas={lineas} ver={mundo.ver ?? ver} de={`${mundo.iso},${mundo.ver === null},${lugar?.la},${lugar?.lo},${paso},${fechas?.de},${fechas?.a},${mundo.tiempo?.paso}`} alElegir={mundo.ver ? (v) => mundo.ve(v as VerMundo | null) : elige}>{abierta}</Indicadores>
                    {!punto && <p className="mp-pasa"><a href="/planeta">Cuánto cambió tu lugar desde 1971</a></p>}
                    {!(nada && !lugar) && <p className="mp-aviso">{NO_ES_ALERTA}</p>}
                </div>
                {nada && !lugar && <div className="mp-ultimo">
                    <h2>Lo principal{!mundo.ver && <> en 24&nbsp;horas</>}</h2>
                    {mundo.ver ? <>{mundo.ultimos.length > 0 ? <Lista cuantas={6} que="los" abierta={enLista ? (ficha?.id ?? null) : null} ficha={suya} l={mundo.ultimos.map(({ x, de }) => ({ id: x.id, glifo: de, nivel: de === "graves" ? x.tono : undefined, n: x.titulo, chico: mayuscula(x.donde), dice: x.t === null || x.cuando ? "" : hace(x.t, ahora), al: () => { if (enLista && ficha?.id === x.id) mundo.suelta(); else { alMapa(); mundo.elige(x, "lista"); } } }))} /> : mundo.filas.some((f) => f.unidad === BAJANDO) ? <p className="mp-baja mp-espera">{BAJANDO}</p> : <p>Nada importante en 24 horas.</p>}{mundo.suyo && <DelPais iso={mundo.suyo.iso} viaje={mundo.suyo.viaje} luz={mundo.suyo.luzDe ?? null} />}{mundo.sin && <p>{mundo.sin}</p>}</>
                        : <>{deTodo.length > 0 ? <Lista cuantas={6} que="los" abierta={enLista ? (tocado?.id ?? null) : null} ficha={suya} l={deTodo.map((x) => ({ id: x.id, glifo: x.de, nivel: x.tono, n: x.n, chico: x.dice, dice: x.t === null ? "" : hace(x.t, ahora), al: () => alMarca(x, true) }))} /> : <p className={esperan ? "mp-baja mp-espera" : undefined}>{esperan ? BAJANDO : "Nada importante en 24 horas."}</p>}
                            {fallan.length > 0 && <p>Sin datos por ahora de {new Intl.ListFormat("es").format(fallan)}.</p>}
                            <p>De los caminos cortados en Chile todavía no hay una fuente que se pueda usar.</p></>}
                    {!mundo.ver && <p>No encontramos radiación ni agua contaminada medidas en vivo en Chile. El Ministerio de Salud publica <a href={MUESTRAS_DE_AGUA} target="_blank" rel="noopener noreferrer">muestras de agua de Santiago y Valparaíso</a>, con días de atraso.</p>}
                    <p>{NO_ES_ALERTA}</p>
                </div>}
                {!mundo.ver && <Suelo fondo={fondo} falta={falta} alElegir={(f) => { setFondo(f); setFalta("nada"); setAviso(""); }} />}
            </div>
            <div className="mp-lado">
                <div className="mp-marco">
                    <canvas ref={tela} className="mp-tela" tabIndex={0} role="application" aria-label={`Mapa de ${nombre}: ${nada ? "lo principal" : (mundo.ver ? NOMBRES_MUNDO[mundo.ver as VerMundo] : NOMBRES[ver as Indicador]).toLowerCase()}. Flechas para moverse, más y menos para acercar, Intro para elegir el centro.`} />
                    <canvas ref={aire} className="mp-aire" aria-hidden="true" />
                    <output ref={lectura} className="mp-lectura" aria-hidden="true" />
                    <div className="mp-zoom"><button type="button" onClick={() => mapa.current?.acerca(1)} aria-label="Acercar">+</button><button type="button" onClick={() => mapa.current?.acerca(-1)} aria-label="Alejar">−</button></div>
                    <p ref={como} className="mp-como" aria-hidden="true" />
                    <div className="mp-pie">
                        <div ref={sin} className="mp-sin" hidden>
                            {traeCalles ? <p>Las calles no llegaron. Se vuelven a pedir solas.</p> : <><button type="button" onClick={() => eligeCalles(true)}>Ver las calles</button><p>Las entrega OpenFreeMap, que recibe tu dirección IP y la zona que miras.</p></>}
                        </div>
                        <p className="mp-osm"><span ref={ajena} hidden><a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> {traeCalles && <button type="button" onClick={() => eligeCalles(false)}>Quitar estas calles</button>} </span><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p>
                    </div>
                </div>
            </div>
            <p className="mp-oculto" role="status">{dicho}</p>
        </div>
        <section aria-labelledby="fuentes" className="ancho">
            <h2 id="fuentes">De dónde sale cada dato</h2>
            <Fuentes d={hoy} ahora={ahora} />
            {children}
        </section>
    </>);
}
