import type { Pieza } from "@/modules/barrio/kit";
import type { MotorBarrio, Obra } from "@/modules/barrio/motor";
import type { AlBarrio, DelBarrio } from "@/modules/barrio/protocolo";
import type { Tema } from "@/modules/esquina/protocolo";
import { ES_MAPA, ORDEN_LUGARES, PROPIOS, crearEscenario, type Toma } from "./escenario";
import { ACTOS, EQUIPO, MAPA, correrActos, hilos, type Acto, type NombreLugar } from "./guion";
import { EQUIPOS } from "./maquetas/lugares";

/**
 * La historia de la portada dentro del Worker de las maquetas: sigue con peso el avance de la página, arma los lugares de a uno y
 * responde a lo que se toca.
 */
const GIRO = 0.55, SUBE = 0.24, CURSOR_MS = 90;
/** Las piezas que, al tocarlas, vuelven a contar su escena. */
const REPITE: Record<string, Acto> = { impresora: "pedido", equipo: "falla", lector: "lectura" };
/** Cuántos lugares faltan cuando ya están los dos primeros, y cuando están todos los de las escenas. */
const EMPIEZA = ORDEN_LUGARES.length - 2, SOLO_MAPA = ORDEN_LUGARES.length - PROPIOS;
interface Accion { lugar: NombreLugar; pieza: Pieza; f: number; hacia: 0 | 1 }

export type Historia = ReturnType<typeof crearHistoria>;
export function crearHistoria(motor: MotorBarrio, m: Extract<AlBarrio, { t: "historia" }>, o: { modesto: boolean; obraDe: (n: NombreLugar) => Obra; decir: (m: DelBarrio) => void }) {
    const salida = m.lienzo.getContext("bitmaprenderer"); if (!salida) throw new Error("sin bitmaprenderer");
    const escenario = crearEscenario(motor, { modesto: o.modesto }), acciones: Accion[] = [];
    const t: Toma & { dpr: number } = { s: m.s, ramo: m.ramo, tema: "oscuro", ancho: m.ancho, alto: m.alto, dpr: m.dpr, segundos: 0, giro: 0, sube: 0, actos: { pedido: 0, falla: 0, lectura: 0 }, equipo: EQUIPO };
    let meta = m.s, vel = 0, mano = [0, 0], cursor = [0, 0], agarrada = false, punto: [number, number] | null = null, miro = 0, reloj = 0, ve = true, lista = false, sobre = "", mapa = false, calidad = 1, tarde = 0;
    let faltan = [...ORDEN_LUGARES];

    const ponerUno = () => { const n = faltan.shift(); if (n) escenario.poner(n, o.obraDe(n)); };
    /** Los dos primeros, para empezar; los demás cuando la página descansa, o cuando ya hacen falta. */
    const armar = () => {
        if (faltan.length > EMPIEZA) { ponerUno(); return; }
        if (!faltan.length) return;
        const urge = (faltan.length > SOLO_MAPA && meta > 0.1) || meta > 3.6;
        if (urge || Math.abs(meta - t.s) + Math.abs(vel) < 0.02) ponerUno();
    };
    const resaltar = (dt: number) => {
        let vivo = false;
        for (const n of ORDEN_LUGARES) {
            const s = escenario.sitio(n); if (!s) continue;
            for (const i of [0, ...s.obra.piezas.map((p) => p.indice)]) {
                const id = `${n}:${mapa ? "" : i}`, q = sobre !== "" && id === sobre ? (mapa ? 0.55 : 1) : 0, r = s.resalte[i];
                if (r !== q) { s.resalte[i] = q > r ? Math.min(q, r + dt / 0.14) : Math.max(q, r - dt / 0.14); vivo = true; }
            }
        }
        return vivo;
    };
    const enElMapa = (n: NombreLugar) => MAPA.some((x) => x.lugar === n);
    /** Lo que responde en (x, y). Con el dedo se busca también alrededor. */
    function bajo(x: number, y: number, dedo: boolean) {
        for (const [dx, dy] of dedo ? [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]] : [[0, 0]]) {
            const r = escenario.tocar(x + dx, y + dy);
            if (r && (mapa ? enElMapa(r.lugar) : r.pieza?.toca)) return r;
        }
        return null;
    }
    function mirar() {
        const r = punto && !agarrada ? bajo(...punto, false) : null, id = r ? `${r.lugar}:${mapa ? "" : r.pieza!.indice}` : "";
        if (id === sobre && !(r && !mapa)) return;
        if (mapa) o.decir({ t: "lugar", id: m.id, lugar: r?.lugar ?? null, toque: false });
        else o.decir({ t: "sobre", id: m.id, pieza: r?.pieza?.toca ?? null, x: punto?.[0] ?? 0, y: punto?.[1] ?? 0 });
        sobre = id;
    }
    /** La falla puede ser de cualquier equipo: el que se tocó o, desde el botón, el que sigue. Tocado, cae de inmediato. */
    const repetir = (a: Acto, cual?: number) => { if (a === "falla") t.equipo = cual ?? (t.equipo! + 2) % EQUIPOS.length; t.actos = { ...t.actos!, [a]: cual === undefined ? 0 : 0.68 }; };
    function tocar(x: number, y: number, dedo: boolean) {
        const r = bajo(x, y, dedo); if (!r) return;
        if (mapa) { o.decir({ t: "lugar", id: m.id, lugar: r.lugar, toque: true }); return; }
        const p = r.pieza!; o.decir({ t: "accion", id: m.id, pieza: p.id, activa: true });
        if (p.id.startsWith("opcion:")) return; // la página cambia el ramo y lo devuelve
        const [nombre, cual] = p.id.split(":"), acto = REPITE[nombre!]; if (acto) { repetir(acto, cual ? +cual : undefined); return; }
        const previa = acciones.find((a) => a.pieza === p);
        if (previa) { if (p.modo === "alterna") previa.hacia = previa.hacia ? 0 : 1; }
        else acciones.push({ lugar: r.lugar, pieza: p, f: 0, hacia: 1 });
    }

    return {
        id: m.id,
        get visible() { return ve; },
        /** Al cambiar la temporada hay que volver a armar los lugares. */
        revestir() { escenario.vaciar(); acciones.length = 0; faltan = [...ORDEN_LUGARES]; ponerUno(); ponerUno(); },
        /** Avanza dt segundos. Devuelve si algo se mueve de prisa y no solo se mece. */
        avanzar(dt: number, real: number): boolean {
            armar();
            // Resorte sin rebote: una rueda de mouse da saltos y la cámara no. Va con el tiempo real: a pocos cuadros por segundo la
            // cámara avanza más en cada uno, en vez de quedarse atrás de la página.
            const k = 90, c = 2 * Math.sqrt(k), pasos = Math.max(1, Math.ceil(real / 0.012)), h = real / pasos;
            for (let i = 0; i < pasos; i++) { vel += ((meta - t.s) * k - vel * c) * h; t.s += vel * h; }
            if (Math.abs(meta - t.s) + Math.abs(vel) < 0.0004) { t.s = meta; vel = 0; }
            const g = mano[0] + cursor[0], s = mano[1] + cursor[1], r = 1 - Math.exp(-dt * (agarrada ? 22 : 6));
            t.giro += (g - t.giro) * r; t.sube += (s - t.sube) * r;
            if (Math.abs(t.giro) + Math.abs(t.sube) < 0.0004 && !g && !s) t.giro = t.sube = 0;
            for (const a of [...acciones]) {
                const sitio = escenario.sitio(a.lugar); if (!sitio) continue;
                a.f = Math.max(0, Math.min(1, a.f + (a.hacia ? dt : -dt) / (a.pieza.dura ?? 0.6)));
                const fin = a.pieza.modo === "alterna" ? a.f === 0 && !a.hacia : a.f === 1;
                if (fin) { acciones.splice(acciones.indexOf(a), 1); sitio.acciones.delete(a.pieza.id); } else sitio.acciones.set(a.pieza.id, a.f);
            }
            t.segundos += dt;
            const previos = t.actos!; t.actos = correrActos(previos, t.s, Math.min(0.25, real)); // en un equipo lento la escena salta cuadros, no se alarga
            const enEscena = (Object.keys(ACTOS) as Acto[]).some((a) => t.actos![a] !== previos[a]);
            const mueve = t.s !== meta || Math.abs(g - t.giro) + Math.abs(s - t.sube) > 0.001 || acciones.some((a) => a.f > 0 && a.f < 1);
            const enMapa = t.s > ES_MAPA && faltan.length === 0;
            if (enMapa !== mapa) { mapa = enMapa; sobre = ""; o.decir({ t: "sobre", id: m.id, pieza: null, x: 0, y: 0 }); if (!mapa) o.decir({ t: "nombres", id: m.id, puntos: null }); miro = 1; }
            reloj += dt * 1000;
            if (miro && lista && t.s === meta && reloj > CURSOR_MS) { reloj = 0; miro = 0; mirar(); }
            return resaltar(dt) || mueve || faltan.length > SOLO_MAPA || enEscena || hilos(t.s, t.actos).some((x) => x.punta > x.cola);
        },
        pintar(propio: OffscreenCanvas, tema: Tema) {
            if (faltan.length > EMPIEZA) return;
            t.tema = tema; const dpr = t.dpr; t.dpr = dpr * calidad;
            escenario.pintar(propio, t); t.dpr = dpr;
            if (m.lienzo.width !== propio.width || m.lienzo.height !== propio.height) { m.lienzo.width = propio.width; m.lienzo.height = propio.height; }
            salida.transferFromImageBitmap(propio.transferToImageBitmap());
            if (mapa) o.decir({ t: "nombres", id: m.id, puntos: escenario.nombres(t) });
            if (!lista) { lista = true; o.decir({ t: "lista", id: m.id, piezas: [], triangulos: 0 }); }
        },
        /** La gráfica viene atrasada (o al día): tras varios cuadros tarde se dibuja con menos píxeles. */
        cuidar(atrasada: boolean) {
            tarde = atrasada ? tarde + 1 : Math.max(0, tarde - 0.5);
            if (tarde >= 6 && calidad > 0.5) { calidad = calidad === 1 ? 0.72 : 0.5; tarde = 0; }
        },
        recibir(q: AlBarrio) {
            switch (q.t) {
                case "paso": meta = q.s; if (Math.abs(meta - t.s) > 2.5) { t.s = meta; vel = 0; } miro = 1; break;
                case "ramo": t.ramo = q.v; break;
                case "acto": repetir(q.cual); break;
                case "medida": t.ancho = q.ancho; t.alto = q.alto; t.dpr = q.dpr; break;
                case "ve": ve = q.si; if (!ve) { t.s = meta; vel = 0; } break;
                case "gira": agarrada = true; mano = [Math.max(-GIRO, Math.min(GIRO, mano[0] - (q.dx / t.ancho) * 1.7)), Math.max(-SUBE, Math.min(SUBE, mano[1] + (q.dy / t.alto) * 0.8))]; break;
                case "suelta": agarrada = false; mano = [0, 0]; break;
                case "cursor": punto = q.punto; cursor = q.punto ? [(0.5 - q.punto[0] / t.ancho) * 0.09, (q.punto[1] / t.alto - 0.5) * 0.045] : [0, 0]; miro = 1; break;
                case "toque": tocar(q.x, q.y, q.dedo); break;
            }
        },
    };
}
