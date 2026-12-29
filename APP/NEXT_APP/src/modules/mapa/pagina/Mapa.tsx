"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { sinCortes } from "@/lib/sin-cortes";
import { campo, traeLimites, useCampo, useHoy, useSerie, type Limites } from "./datos";
import { BAJANDO, cuando, cuandoSera, deAhora as indiceDeAhora, filasDeChile, filasDeLugar, grados, mayuscula, NOMBRES, num, uno, vigentes, type Fila, type Indicador } from "./filas";
import { Filtros, Lista, type Renglon } from "./Filtros";
import { desproyecta, Lienzo, proyecta, type Pintura } from "./lienzo";
import { lee, nodosDeChile, type Contorno } from "./malla";
import { pintaAire, pintaCampo, pintaFlechas, pintaFuego, pintaLuz, pintaMarca, pintaRios, pintaSismos, RAMPA_LLUVIA, RAMPA_TEMPERATURA, type Centros } from "./pinturas";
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
import { DE_CERCA, escribeEnlace, leeEnlace, leePunto, type Ver } from "./enlace";
import { deMediciones, dePronostico, hace, marcasDe, marcasDeTodo, SISMO_TODO, TONO, type Marca } from "./marcas";
import { Latido } from "./latido";
import { costaDe, Notas } from "./notas";
import { marcasDelMundo, NOMBRES_MUNDO, type VerMundo } from "./planeta/filas";
import { Horas, type Escala } from "./Horas";
import { Alcance, DetalleMundo, OrigenMundo, Tsunamis, useMundo, type Mundo, type Punto } from "./planeta/Planeta";
import { Suelo } from "./Suelo";
import { alturaEn, diceGente, personasCerca } from "../mallas";
import { consulta, pintaRelaves, relaveEn, rellenoDe, traeRelaves, type Capa, type Falta, type Relave } from "./terreno";
import { Viento } from "./viento";
import { pintaZonas, zonasDe } from "./zonas";
import "./mapa.css";

export interface Lugar { n: string; la: number; lo: number; comuna: number; /** Radio en metros, si el punto lo dio el equipo de la persona. */ gps?: number; /** Qué tan de cerca se miraba al elegirlo, si se veían calles. */ z?: number }
type Centro = readonly [codigo: number, nombre: string, la: number, lo: number];
interface Props { contorno: Contorno; centros: readonly Centro[]; norma: number; /** Las migas de la página, sobre el título. */ migas: ReactNode; /** Lo que sigue a la tabla de fuentes. */ children: ReactNode }

const CHILE = { la: -39.4, lo: -71.6 };
/** Todo Chile en `w` por `h`, corrido hacia la derecha: el mar que queda al lado es donde se escriben los nombres. Arriba pasa la barra del sitio. */
function deLejos({ clientWidth: w, clientHeight: h }: HTMLElement): { la: number; lo: number; z: number } {
    const arriba = w < 600 ? 0 : 70, z = Math.min(4.8, Math.log2(((h - arriba) * 0.94) / (0.1392 * 256))), e = 256 * 2 ** z, [x, y] = proyecta(CHILE.la, CHILE.lo), [la, lo] = desproyecta(x - (w < 600 ? w * 0.27 : Math.min(150, w * 0.12)) / e, y - arriba / 2 / e);
    return { la, lo, z };
}
const CON_HORA: readonly Ver[] = ["viento", "temperatura", "lluvia"];
/** Cuánto color lleva la comuna más afectada. En la luz la medida la da el círculo: una comuna enorme con pocos cortes no debe verse peor. */
const RELLENO: Record<Indicador, number> = { fuego: 0.5, aire: 0.5, rios: 0.4, sismos: 0.3, luz: 0.08, viento: 0, temperatura: 0, lluvia: 0 };
const RAMPAS: Partial<Record<Ver, Escala>> = {
    temperatura: { rampa: RAMPA_TEMPERATURA, desde: -10, hasta: 38, marcas: [-10, 0, 10, 20, 30], unidad: "°" },
    lluvia: { rampa: RAMPA_LLUVIA, desde: 0, hasta: 40, marcas: [0, 10, 20, 30, 40], unidad: " mm" },
};
const limpia = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const ahoraMin = () => Math.floor(Date.now() / 60_000);
/** El minuto que corre: lo que dice «hace 5 min» no puede quedarse pegado. En el servidor todavía no hay hora. */
const useAhora = () => useSyncExternalStore((f) => { const r = setInterval(f, 10_000); return () => clearInterval(r); }, ahoraMin, () => 0);

/** Con el movimiento apagado el viento se dibuja con flechas quietas. */
const useQuieto = () => useSyncExternalStore((f) => { const m = matchMedia("(prefers-reduced-motion: reduce)"); m.addEventListener("change", f); addEventListener(MOVIMIENTO, f); return () => { m.removeEventListener("change", f); removeEventListener(MOVIMIENTO, f); }; }, sinMovimiento, () => true);

export function Mapa({ contorno, centros, norma, migas, children }: Props) {
    useDocumentoPropio("/mapa");
    const id = useId(), ahora = useAhora(), recibido = useHoy(), hoy = useMemo(() => ({ ...recibido, ...vigentes(recibido, ahora) }), [recibido, ahora]), quieto = useQuieto();
    const [ver, setVer] = useState<Ver>("todo"), [paso, setPaso] = useState(0), [lugar, setLugar] = useState<Lugar | null>(null), [aviso, setAviso] = useState(""), [corre, setCorre] = useState(false), [fechas, setFechas] = useState<Fechas | null>(null), [fondo, setFondo] = useState<Capa>("relieve"), [relaves, setRelaves] = useState<Relave[] | null>(null), [relave, setRelave] = useState<Relave | null>(null), [falta, setFalta] = useState<Falta>("nada");
    const tela = useRef<HTMLCanvasElement>(null), aire = useRef<HTMLCanvasElement>(null), notas = useRef<Notas | null>(null), latido = useRef<Latido | null>(null), lectura = useRef<HTMLOutputElement>(null), ajena = useRef<HTMLSpanElement>(null), como = useRef<HTMLParagraphElement>(null), sin = useRef<HTMLDivElement>(null), afuera = useRef<CallesAfuera | null>(null), cruza = useRef(() => {}), mapa = useRef<Lienzo | null>(null), viento = useRef<Viento | null>(null);
    // «Todo el mundo» vive en ./planeta. Mientras está abierto, lo de Chile queda como estaba y no se dibuja.
    const mundo = useMundo(mapa, quieto), leeMundo = mundo.lee, enMundo = useRef<Mundo["toca"] | null>(null), foco = useRef(false);
    useEffect(() => { enMundo.current = mundo.ver ? mundo.toca : null; }, [mundo.ver, mundo.toca]);
    const aChile = () => { enMundo.current = null; mundo.cierra(); };
    /** Lo que cae fuera de Chile se ve en «Todo el mundo». */
    const alMundo = (p: Punto) => { enMundo.current = mundo.toca; setAviso(""); setCorre(false); setLugar(null); setRelave(null); mundo.llega(p); };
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
    const [limites, setLimites] = useState<Limites | null>(null), zonasAhora = useMemo(() => (limites && !este && ver !== "todo" ? zonasDe(ver, datos, limites.comunas, porCodigo, ahora, norma) : null), [limites, este, ver, datos, porCodigo, ahora, norma]);
    const zonasAntes = useMemo(() => (este && diaria ? zonasDePeriodo(diaria, este, otro, porCodigo) : null), [diaria, este, otro, porCodigo]), zonas = este ? zonasAntes : zonasAhora;
    useEffect(() => {
        let vivo = true;
        // Safari no tiene requestIdleCallback.
        const ocioso = typeof requestIdleCallback === "function", trae = () => { traeLimites().then((l) => vivo && setLimites(l), () => {}); };
        const k = ocioso ? requestIdleCallback(trae, { timeout: 2500 }) : Number(setTimeout(trae, 800));
        return () => { vivo = false; if (ocioso) cancelIdleCallback(k); else clearTimeout(k); };
    }, []);
    const toque = useRef(0), marca = useRef<(x: Marca) => void>(() => {}), fuera = useRef(alMundo), depositos = useRef<Relave[] | null>(null);
    const alTocar = useCallback((la: number, lo: number, cerca?: number, /** Escrito sin signo: si en Chile no cae en una comuna, es este otro punto. */ tal?: { la: number; lo: number }) => {
        if (enMundo.current) { const m = mapa.current, n = m && notas.current?.en(m, ...m.aPantalla(la, lo)); if (n) marca.current(n); else enMundo.current(la, lo); return; }
        const este = ++toque.current, m = mapa.current, nota = m && cerca === undefined ? notas.current?.en(m, ...m.aPantalla(la, lo)) : null, r = m && !nota && depositos.current ? relaveEn(depositos.current, m, ...m.aPantalla(la, lo)) : null;
        setRelave(r);
        if (r) return;
        // Lo que está escrito en el mapa se toca igual que en la lista.
        if (nota) { marca.current(nota); return; }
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
        if (mundo.ver) return marcasDelMundo(delMundo);
        if (este) return ver === "todo" ? [] : (zonasAntes?.lista ?? []).slice(0, 60).map((z) => ({ id: `z${z.comuna}`, de: ver, la: z.la, lo: z.lo, n: z.n, v: z.dice.split(", antes")[0]!, dice: z.dice, t: null, p: z.peso * 100, tono: z.juicio && z.juicio !== "parecido" ? CAMBIO(ver)[z.juicio] : TONO[ver], r: 5 }));
        if (ver === "todo") return marcasDeTodo(hoy, ahora, porCodigo, norma);
        if (ver !== "viento" && ver !== "temperatura" && ver !== "lluvia") return marcasDe(ver, hoy, ahora, porCodigo, norma);
        const medidas = paso ? [] : deMediciones(ver, hoy.medido), previstas = elegido && elegido.canales === (ver === "viento" ? 2 : 1) && (paso || ver === "lluvia" || !medidas.length) ? dePronostico(ver, elegido) : [];
        return [...medidas, ...previstas.filter((x) => !medidas.some((y) => y.n === x.n))];
    }, [mundo.ver, delMundo, este, zonasAntes, ver, hoy, ahora, porCodigo, norma, paso, elegido]);
    const capaNotas = useMemo(() => new Notas(marcas, ahora, mundo.ver ? null : costa, mundo.ver ? !delMundo?.calculado : ["fuego", "sismos", "aire", "luz", "rios"].includes(ver)), [marcas, ahora, costa, mundo.ver, delMundo?.calculado, ver]);
    useEffect(() => {
        const m = mapa.current;
        if (!m) return;
        capaNotas.sobre = notas.current?.sobre ?? null; notas.current = capaNotas;
        m.capas = mundo.ver ? [...mundo.pinturas, capaNotas, ...(mundo.marca ? [pintaMarca(mundo.marca.la, mundo.marca.lo, mundo.marca.gps)] : [])] : [...(fondo === "relaves" && relaves ? [pintaRelaves(relaves)] : []), ...pinturas, capaNotas, ...(relave ? [pintaMarca(relave.la, relave.lo)] : lugar ? [pintaMarca(lugar.la, lugar.lo, lugar.gps)] : [])];
        m.pinta();
        // El pronóstico y lo medido se renuevan enteros: solo late lo que ocurrió, y el viento usa ese mismo lienzo.
        latido.current?.llegan(["viento", "temperatura", "lluvia"].includes(mundo.ver ?? ver) ? [] : capaNotas.escritas(m), ahora);
    }, [ver, ahora, pinturas, capaNotas, lugar, fondo, relaves, relave, mundo.ver, mundo.pinturas, mundo.marca]);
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
    /** En el teléfono la lista va bajo el mapa: al elegir, se vuelve a él. */
    const alMapa = () => { const r = tela.current!.getBoundingClientRect(); if (r.top < -r.height * 0.4) tela.current!.scrollIntoView({ block: "center", behavior: sinMovimiento() ? "instant" : "smooth" }); };
    const alMarca = (x: { la: number; lo: number; n: string }, comuna?: number) => {
        const este = ++toque.current; alMapa(); setAviso(""); setRelave(null);
        mapa.current?.va(x.la, x.lo, Math.max(8.5, Math.min(mapa.current.z, 11)));
        if (comuna !== undefined) { setLugar({ n: porCodigo.get(comuna)!.n, la: x.la, lo: x.lo, comuna }); return; }
        // Un sismo mar adentro no es de ninguna comuna: vale la más cercana.
        traeLimites().then(({ comunas }) => { const c = comunas.de(x.la, x.lo, 200); if (c && este === toque.current) setLugar({ n: c.n, la: x.la, lo: x.lo, comuna: c.c }); }, () => {});
    };
    useEffect(() => { marca.current = (x) => { if (!mundo.ver) { alMarca(x); return; } const i = delMundo?.items.find((y) => y.id === x.id); if (i) mundo.elige(i); }; });
    const alcanza = (todo: boolean) => { setAviso(""); if (!todo) { aChile(); vuelve(); return; } toque.current++; setCorre(false); setLugar(null); setRelave(null); mundo.abre(); };
    const vuelve = () => { toque.current++; setLugar(null); const l = deLejos(tela.current!); mapa.current?.va(l.la, l.lo, l.z); };
    const elige = (v: string) => { setVer(v as Ver); setPaso(0); setCorre(false); };
    const vista = ver === "todo" ? undefined : fuenteDe(ver, hoy), rampa = RAMPAS[ver], actual = filas.find((f) => f.id === ver), medido = !paso && !este && (ver === "viento" || ver === "temperatura" || ver === "lluvia") ? hoy.medido : null;
    const dicho = delMundo ? (mundo.elegido ? `${mundo.elegido.titulo}. ${mundo.elegido.detalle}` : `${NOMBRES_MUNDO[delMundo.id]}: ${delMundo.cifra === null ? delMundo.aviso : `${delMundo.cifra} ${delMundo.unidad}. ${delMundo.nota}`}`) : actual?.cifra ? `${NOMBRES[actual.id]}: ${actual.cifra} ${actual.unidad}. ${actual.nota}` : "";
    const deTodo = useMemo(() => (mundo.ver || ver !== "todo" ? [] : marcas), [mundo.ver, ver, marcas]), esperan = [hoy.hoy, hoy.sismos, hoy.aire, hoy.luz, hoy.rios].filter((x) => x === undefined).length, fallan = ([["fuego", hoy.hoy], ["sismos", hoy.sismos], ["aire", hoy.aire], ["luz", hoy.luz], ["rios", hoy.rios]] as const).filter(([, x]) => x === null).map(([k]) => NOMBRES[k].toLowerCase());
    const celdas = mundo.ver ? mundo.filas.map((f) => ({ id: f.id as string, n: NOMBRES_MUNDO[f.id], cifra: f.cifra === null ? null : f.cifra.replace(/ (km\/h|mm)$/, ""), corta: f.corta, sin: f.unidad }))
        : [...(este ? [] : [{ id: "todo", n: "Todo", cifra: esperan === 5 || lugar ? null : num(deTodo.length || marcasDeTodo(hoy, ahora, porCodigo, norma).length), corta: "eventos", sin: lugar ? "lo de aquí" : BAJANDO }]), ...filas.map((f) => ({ id: f.id as string, n: NOMBRES[f.id], cifra: f.cifra, corta: f.corta, sin: f.unidad }))];
    const medidas = medido && !lugar && ver !== "lluvia" ? marcas.filter((x) => !x.hueca && x.la > -57).toSorted((a, b) => b.valor! - a.valor!) : [];
    const deZonas: Renglon[] = (zonas?.lista ?? []).map((z) => ({ id: String(z.comuna), n: z.n, dice: z.dice, chico: typeof z.g === "number" ? `${z.g < 1 ? "Nadie" : mayuscula(diceGente(z.g))} a menos de ${ver === "fuego" ? 5 : 50} km` : "", al: () => alMarca(z, z.comuna) }));
    const cuenta = zonas && (zonas.lista.length === 1 ? "una comuna" : zonas.lista.length ? `${zonas.lista.length} comunas` : "ninguna comuna");
    const origen = !delMundo && ver !== "todo" && (este ? diaria && <p className="mp-origen"><a href={diaria.fuente.url} target="_blank" rel="noopener noreferrer">{diaria.fuente.n}</a>{este.de === este.a && diaria.dia !== "chile" ? `. El día va de ${diaria.dia === "lluvia" ? "8 a 8 de la mañana" : "21 a 21 horas"}` : ""}{este.a >= diaria.provisorio ? ". Lo más nuevo puede corregirse" : ""}</p>
        : <p className="mp-origen"><a href={ORIGENES[ver].url} target="_blank" rel="noopener noreferrer">{ORIGENES[ver].n}</a>{vista?.visto ? `, ${conHora ? "calculado" : "dato de"} ${conHora ? cuando(vista.visto, ahora) : cuando(vista.visto, ahora).replace(/^a /, "")}` : ""}</p>);

    return (<>
        <div className="mp">
            <div className="mp-panel">
                <div className="mp-cabeza">{migas}<div className="mp-titulo"><h1>Chile ahora</h1><Compartir ruta={`/mapa${enlace}`} titulo={mundo.ver ? `${NOMBRES_MUNDO[mundo.ver]} en todo el mundo` : `${ver === "todo" ? "Qué pasa ahora" : NOMBRES[ver]} en ${lugar?.n ?? "Chile"}`} /></div>
                    <div className="mp-donde">{mundo.elegido || mundo.punto ? <><h2>{mundo.elegido?.titulo ?? mundo.dicePunto!.titulo}</h2><button type="button" className="boton linea" onClick={() => { foco.current = true; mundo.abre(); }}>Todo el mundo</button></>
                        : lugar ? <><h2>{lugar.n}</h2><button type="button" className="boton linea" onClick={() => { foco.current = true; vuelve(); }}>Todo Chile</button></> : <Alcance mundo={mundo.ver !== null} alElegir={alcanza} foco={foco} />}</div>
                    <form className="mp-busca" role="search" onSubmit={busca}>
                        <label htmlFor={`${id}b`} className="mp-oculto">Comuna o coordenadas</label>
                        <input id={`${id}b`} name="lugar" list={`${id}l`} placeholder="Comuna o coordenadas" onFocus={() => setBuscando(true)} autoComplete="off" enterKeyHint="search" aria-describedby={`${id}a`} />
                        <datalist id={`${id}l`}>{buscando && centros.map((x) => <option key={x[0]} value={x[1]} />)}</datalist>
                        <button type="submit" className="mp-lupa" aria-label="Buscar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></svg></button>
                        <button type="button" className="mp-aqui" onClick={() => { setAviso(""); propia.pide(); }}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500" /><circle cx="12" cy="12" r="2" /><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22" /></svg><span>{propia.u?.e === "pidiendo" ? "Buscando…" : "Mi ubicación"}</span></button>
                        <p id={`${id}a`} role="status">{aviso}</p>
                        <SinUbicacion {...propia} otra="También puedes escribir tu comuna." />
                    </form>
                    {/* Los del otro centro son para Alaska y Norteamérica: mirando Chile alarmarían sin motivo. */}
                    <Tsunamis avisos={mundo.ver ? mundo.avisos : mundo.avisos.filter((a) => a.de.includes("PTWC"))} />
                </div>
                <Filtros key={mundo.ver ? "mundo" : "chile"} titulo={mundo.ver ? "Qué ver en el mapa del mundo" : "Qué ver en el mapa"} celdas={celdas} ver={mundo.ver ?? ver} de={`${lugar?.la},${lugar?.lo},${paso},${fechas?.de},${fechas?.a},${mundo.tiempo?.paso}`} alElegir={mundo.ver ? (v) => mundo.ve(v as VerMundo) : elige} />
                {mundo.ver ? <DetalleMundo mundo={mundo} esquina={dicen} ubicacion={mundo.punto?.gps === undefined ? "" : diceUbicacion(propia.u)} /> : (
                    <div className="mp-detalle">
                        {lugar && <p className="mp-sitio">{dicen && <b>{lugar.gps === undefined ? "" : "Cerca de "}{dicen}. </b>}{sitio?.de === lugar ? sinCortes(sitio.dice) : ""}{lugar.gps !== undefined && ` ${diceUbicacion(propia.u)} Tu punto no sale de tu equipo.`}</p>}
                        {ver === "todo" ? (lugar
                            ? <Lista key={`${lugar.la},${lugar.lo}`} cuantas={8} l={filas.map((f) => ({ id: f.id, glifo: f.id, n: NOMBRES[f.id], chico: f.nota, dice: [f.cifra, f.unidad].filter(Boolean).join(" ").replace("° ahora", "°"), al: () => elige(f.id) }))} />
                            : <><h3>Qué pasa ahora en Chile</h3>
                                {deTodo.length > 0 ? <Lista cuantas={7} que="los" l={deTodo.map((x) => ({ id: x.id, glifo: x.de, nivel: x.tono, n: x.n, chico: x.dice, dice: x.t === null ? "" : hace(x.t, ahora), al: () => alMarca(x) }))} /> : <p className={esperan ? "mp-baja" : undefined}>{esperan ? BAJANDO : "Nada importante en 24 horas."}</p>}
                                {fallan.length > 0 && <p>Sin datos por ahora de {new Intl.ListFormat("es").format(fallan)}.</p>}</>)
                            : actual && <div className="mp-zonas" key={`${ver}${lugar?.comuna}`}>
                                <h3 className="mp-oculto">{NOMBRES[ver]}</h3>
                                <p className={actual.unidad === BAJANDO ? "mp-dice mp-baja" : "mp-dice"}>{actual.cifra !== null && <b>{actual.cifra}</b>} {sinCortes(actual.unidad)}</p>
                                {actual.nota && <p className="mp-nota">{sinCortes(actual.nota)}</p>}
                                {este && otro && zonasAntes?.lista[0]?.juicio && <p className="mp-clave">{(["mas", "menos"] as const).map((j) => <span key={j} data-tono={CAMBIO(ver)[j]}>{j === "mas" ? "Más" : "Menos"} {deQue(ver)}</span>)}<span>que {enPeriodo(otro)}</span></p>}
                                {medidas.length > 0 && <Lista l={medidas.map((x) => ({ id: x.id, n: x.n, dice: x.v, al: () => alMarca(x) }))} que="los" />}
                                {!lugar && !este && !zonas && !medidas.length && <div className="mp-espera" aria-hidden="true" />}
                                {!lugar && zonas && (medidas.length ? <details className="mp-previsto"><summary>{zonas.regla}, según el pronóstico: <b>{cuenta}</b></summary><Lista l={deZonas} /></details>
                                    : <><p className="mp-regla">{zonas.regla}{hora ? `, ${cuandoSera(hora, ahora)}` : ""}: <b>{cuenta}</b></p><Lista l={deZonas} /></>)}
                                {ver === "fuego" && !este && <p className="mp-llama">Si ves fuego, llama al <a href="tel:132">132</a> de Bomberos. Si no contestan, al <a href="tel:130">130</a> de CONAF.</p>}
                                {(conHora || este) && origen}
                            </div>}
                        {!lugar && ver === "todo" && <p className="mp-origen">Esto no es una alerta oficial. <a href="/emergencia">Qué hacer en una emergencia</a></p>}
                    </div>
                )}
                {!mundo.ver && <Suelo fondo={fondo} falta={falta} alElegir={(f) => { setFondo(f); setFalta("nada"); setAviso(""); }} relave={relave} />}
            </div>
            <div className="mp-lado">
                <div className="mp-marco">
                    <canvas ref={tela} className="mp-tela" tabIndex={0} role="application" aria-label={`${mundo.ver ? `Mapa del mundo: ${NOMBRES_MUNDO[mundo.ver].toLowerCase()}` : `Mapa de Chile: ${ver === "todo" ? "lo último" : NOMBRES[ver].toLowerCase()}`}. Flechas para moverse, más y menos para acercar, Intro para elegir el centro.`} />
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
                <div className="mp-franja">
                    {!mundo.ver && indice && <Cuando fechas={fechas} {...limitesDe(indice)} alCambiar={(f) => { setFechas(f); setPaso(0); setCorre(false); if (f && (ver === "todo" || !fichaDe(indice, ver))) setVer("lluvia"); }} />}
                    <div className="mp-marcha">
                        {conHora && horas.length > 0 ? <Horas horas={horas.slice(base)} paso={h - base} ahora={ahora} corre={andando} escala={rampa} alMover={(p) => { setCorre(false); setPaso(p); }} alCorrer={() => { if (!andando && paso >= ultimo) setPaso(0); setCorre(!andando); }} />
                            : mundo.tiempo ? <Horas horas={mundo.tiempo.horas} paso={mundo.tiempo.paso} ahora={ahora} corre={mundo.tiempo.corre} escala={mundo.tiempo.escala} alMover={mundo.tiempo.mueve} alCorrer={mundo.tiempo.corra} />
                                : mundo.ver ? <OrigenMundo mundo={mundo} /> : !este && (ver === "todo" ? <p className="mp-origen">Se revisa solo cada 5 minutos</p> : origen)}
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
