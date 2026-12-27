import { Pose, type Pieza, type V3 } from "@/modules/barrio/kit";
import { MAX_PIEZAS, type MotorBarrio, type Obra } from "@/modules/barrio/motor";
import type { Tema } from "@/modules/esquina/protocolo";
import { matriz, proyectar, type Camara } from "./camara";
import { MAPA, SITIOS, camara, escena, hilos, hora, niebla, type Actos, type NombreLugar } from "./guion";
import { crearMotorViaje, type Cuadro, type EnEscena } from "./motor";

/**
 * Pone en escena el guion: junta los modelos ya armados, sus piezas en la pose que toca y la cámara. Lo usan el Worker de la
 * página y el script que saca las láminas, así las dos versiones muestran lo mismo.
 */
export interface Toma {
    /** En qué punto de la historia va (ver guion.ts) y qué ramo se eligió. */
    s: number; ramo: number; tema: Tema;
    /** En qué va cada escena con reloj (sin esto, se ven terminadas) y qué equipo de la sala falla. */
    actos?: Actos; equipo?: number;
    ancho: number; alto: number; dpr: number; segundos: number;
    /** Lo que se gira la cámara con la mano, en radianes. */
    giro: number; sube: number;
}
/** El orden en que hacen falta: los dos primeros bastan para empezar. */
export const ORDEN_LUGARES: NombreLugar[] = ["cuadra", "floreria", "casa", "sala", "oficina", "ferreteria", "puerta", "mirador"];
/** Los que salen en las cinco primeras escenas. */
export const PROPIOS = 5;
/** Desde este punto el dibujo es un mapa: tocar un lugar lleva a su sección. */
export const ES_MAPA = 4.72;
const TINTAS: V3[] = [[1, 0.77, 0.2], [1, 0.42, 0.45], [0.93, 0.6, 0.9]];
const RADIO: Partial<Record<NombreLugar, number>> = { cuadra: 0 };

interface Sitio extends EnEscena { nombre: NombreLugar; acciones: Map<string, number>; resalte: Float32Array }
export interface Tocado { lugar: NombreLugar; pieza: Pieza | null }

export type Escenario = ReturnType<typeof crearEscenario>;
export function crearEscenario(motor: MotorBarrio, { modesto = false } = {}) {
    const viaje = crearMotorViaje(motor, { modesto }), pose = new Pose(), sitios = new Map<NombreLugar, Sitio>();
    let puestos: Sitio[] = [], cuadro: Cuadro | null = null, ver: Float32Array | null = null;

    function poner(nombre: NombreLugar, obra: Obra) {
        const poses = new Float32Array(MAX_PIEZAS * 12); for (let i = 0; i < MAX_PIEZAS; i++) poses.set(pose.nueva().m, i * 12);
        sitios.set(nombre, { nombre, obra, lugar: [0, 0, 0], poses, extra: new Float32Array(MAX_PIEZAS * 2), luces: new Float32Array(8).fill(1), prende: 1, arma: 0, radio: RADIO[nombre] ?? 9.5, acciones: new Map(), resalte: new Float32Array(MAX_PIEZAS) });
    }
    function orbitar(c: Camara, giro: number, sube: number): Camara {
        if (!giro && !sube) return c;
        const [x, y, z] = [0, 1, 2].map((i) => c.ojo[i] - c.mira[i]), r = Math.hypot(x, y, z), a = Math.atan2(x, z) + giro, b = Math.min(1.35, Math.max(0.04, Math.asin(y / r) + sube));
        return { ...c, ojo: [c.mira[0] + r * Math.cos(b) * Math.sin(a), Math.max(0.7, c.mira[1] + r * Math.sin(b)), c.mira[2] + r * Math.cos(b) * Math.cos(a)] };
    }
    function componer(t: Toma) {
        const e = escena(t.s, t.ramo, t.actos, t.equipo), c = orbitar(camara(t.s, t.ancho / t.alto), t.giro, t.sube);
        puestos = [];
        for (const [nombre, s] of sitios) {
            const q = e[nombre]; if (!q || q.arma <= 0) continue;
            s.arma = q.arma; s.lugar = q.lugar; s.prende = q.prende ?? 1;
            for (let i = 0; i < 8; i++) s.luces[i] = q.luces?.[i] ?? 1;
            if (nombre === "casa") s.luces[0] *= 1 - 0.92 * (s.acciones.get("lampara") ?? 0);
            for (const p of s.obra.piezas) {
                pose.nueva(); p.mueve?.(pose, s.acciones.get(p.id) ?? q.f[p.id] ?? 0, t.segundos);
                s.poses.set(pose.m, p.indice * 12); s.extra[p.indice * 2] = pose.brillo; s.extra[p.indice * 2 + 1] = s.resalte[p.indice];
            }
            s.extra[1] = s.resalte[0];
            puestos.push(s);
        }
        cuadro = { ancho: t.ancho, alto: t.alto, dpr: t.dpr, camara: c, noche: hora(t.s, t.tema), segundos: t.segundos, niebla: niebla(t.s, t.ancho / t.alto), hilos: hilos(t.s, t.actos).map((h) => ({ ...h, tinta: TINTAS[t.ramo] })) };
        ver = matriz(c, t.ancho / t.alto);
    }
    return {
        poner, componer,
        listo: (n: NombreLugar) => sitios.has(n),
        sitio: (n: NombreLugar) => sitios.get(n),
        pintar(lienzo: { width: number; height: number }, t: Toma) { componer(t); viaje.pintar(lienzo, cuadro!, puestos); },
        /** Qué hay en (x, y), en píxeles CSS, según el último cuadro. */
        tocar(x: number, y: number): Tocado | null {
            const r = cuadro && viaje.tocar(cuadro, puestos, x, y); if (!r) return null;
            const s = puestos[r.lugar]; return s ? { lugar: s.nombre, pieza: s.obra.piezas.find((p) => p.indice === r.pieza) ?? null } : null;
        },
        /** Dónde van los nombres del mapa, en píxeles CSS: x, y de cada uno, en el orden de MAPA. */
        nombres(t: Toma): number[] {
            return MAPA.flatMap(({ lugar, alto }) => { const [x, , z] = SITIOS[lugar], q = proyectar(ver!, [x, alto, z]); return [Math.round(q.x * t.ancho * 10) / 10, Math.round(q.y * t.alto * 10) / 10]; });
        },
        vaciar() { viaje.olvidar(); sitios.clear(); puestos = []; },
    };
}
