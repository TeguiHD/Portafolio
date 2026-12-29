/** Las filas del panel: qué pasa hoy en Chile, un indicador por fila. */
import { km, masCercano } from "../geo";
import type { Aire, Fuente, Hoy, Luz, Minuto, Rios, SerieTiempo, Sismos } from "../tipos";
import { lee, type Campo } from "./malla";
import { mp25, RECIENTE, type Centros } from "./pinturas";
import { perfil, rayas, type Tira } from "./tiras";

export const INDICADORES = ["fuego", "viento", "temperatura", "lluvia", "aire", "luz", "rios", "sismos"] as const;
export type Indicador = (typeof INDICADORES)[number];
export const NOMBRES: Record<Indicador, string> = { fuego: "Fuego", viento: "Viento", temperatura: "Temperatura", lluvia: "Lluvia", aire: "Aire", luz: "Luz", rios: "Ríos", sismos: "Sismos" };

export interface Fila {
    id: Indicador;
    /** Null: la fuente no contesta o el dato es de hace más de un día. Nunca se escribe como cero. */
    cifra: string | null;
    unidad: string; nota: string;
    tira: Tira | null;
}

export interface Datos {
    hoy?: Hoy | null; aire?: Aire | null; luz?: Luz | null; rios?: Rios | null; sismos?: Sismos | null;
    viento?: Campo | null; temperatura?: Campo | null; lluvia?: Campo | null;
}
type Nodo = { i: number; la: number; lo: number };

const NUM = new Intl.NumberFormat("es-CL"), UNO = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const HORA = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Santiago" });
const DIA = new Intl.DateTimeFormat("es-CL", { weekday: "long", timeZone: "America/Santiago" }), FECHA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" });
/** Bajo cero va con el signo menos: un guion corto pegado a la cifra casi no se ve. */
const menos = (s: string) => s.replace("-", "−");
export const num = (v: number) => menos(NUM.format(v));
export const uno = (v: number) => menos(UNO.format(v));
export const grados = (v: number) => `${num(Math.round(v) || 0)}°`;
export const hora = (m: Minuto) => HORA.format(m * 6e4);
/** «a las 15:40», «ayer a las 23:10», «el jueves a las 04:02». */
export function cuando(m: Minuto, ahora: Minuto): string {
    const dia = (x: Minuto) => FECHA.format(x * 6e4);
    if (dia(m) === dia(ahora)) return `a las ${hora(m)}`;
    return `${dia(m) === dia(ahora - 1440) ? "ayer" : `el ${DIA.format(m * 6e4)}`} a las ${hora(m)}`;
}
const donde = (n: string, d: number) => (d < 1 ? `en ${n}` : `a ${num(Math.round(d))} km de ${n}`);
export const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function cerca(centros: Centros, la: number, lo: number): string {
    let n = "", mejor = Infinity;
    const k = Math.cos((la * Math.PI) / 180);
    for (const c of centros.values()) { const d = (c.la - la) ** 2 + ((c.lo - lo) * k) ** 2; if (d < mejor) { mejor = d; n = c.n; } }
    return n;
}

/** Aparece tras medio segundo (mapa.css): si el dato llega antes, no alcanza a leerse. */
export const BAJANDO = "Bajando…";
const nada = (id: Indicador, datos: unknown): Fila => ({ id, cifra: null, unidad: datos === undefined ? BAJANDO : "Sin datos por ahora", nota: "", tira: null });

/** Lo que una fuente entregó hace más de un día ya no describe hoy. Con `falla` y sin `visto`, no hay nada que mostrar: no es un cero. */
const VIEJO = 24 * 60;
const alDia = <T extends { fuente: Fuente }>(x: T | null | undefined, ahora: Minuto): T | null | undefined => (x && (x.fuente.visto === null || ahora - x.fuente.visto > VIEJO) ? null : x);
const hoyAlDia = (x: Hoy | null | undefined, ahora: Minuto) => (x && (x.fuentes.focos.visto === null || ahora - x.fuentes.focos.visto > VIEJO) ? null : x);
/** Deja solo las fuentes que sirven para hablar de hoy. */
export const vigentes = (d: Datos, ahora: Minuto): Datos => ({ ...d, hoy: hoyAlDia(d.hoy, ahora), aire: alDia(d.aire, ahora), luz: alDia(d.luz, ahora), rios: alDia(d.rios, ahora), sismos: alDia(d.sismos, ahora) });

export function filasDeChile(d: Datos, ahora: Minuto, nodos: readonly Nodo[], centros: Centros, norma: number): Fila[] {
    const enNodos = (c: Campo) => nodos.map((n) => ({ ...n, v: c.canales === 2 ? Math.hypot(lee(c, n.la, n.lo, 0)!, lee(c, n.la, n.lo, 1)!) : lee(c, n.la, n.lo)! }));
    const extremo = (l: { v: number; la: number; lo: number }[], s: 1 | -1) => l.reduce((a, b) => (s * b.v > s * a.v ? b : a));
    const una: Record<Indicador, () => Fila> = {
        fuego() {
            if (!d.hoy) return nada("fuego", d.hoy);
            const l = d.hoy.lugares, n = l.reduce((s, x) => s + x.f, 0), u = l.reduce((a, b) => (b.u > a.u ? b : a), l[0]!);
            return { id: "fuego", cifra: num(n), unidad: n === 1 ? "foco de calor" : "focos de calor", nota: n ? `El más nuevo, ${donde(u.n, u.d)}, ${cuando(u.u, ahora)}` : "El satélite no vio fuego en 24 horas",
                tira: rayas(l, (x) => x.f, (x) => (ahora - x.u > RECIENTE ? "brasa" : "fuego")) };
        },
        viento() {
            if (!d.viento || !nodos.length) return nada("viento", d.viento);
            const l = enNodos(d.viento), m = extremo(l, 1);
            return { id: "viento", cifra: num(Math.round(m.v)), unidad: "km/h", nota: `Lo más fuerte, cerca de ${cerca(centros, m.la, m.lo)}`, tira: perfil(l) };
        },
        temperatura() {
            if (!d.temperatura || !nodos.length) return nada("temperatura", d.temperatura);
            const l = enNodos(d.temperatura), alta = extremo(l, 1), baja = extremo(l, -1);
            return { id: "temperatura", cifra: grados(alta.v), unidad: `cerca de ${cerca(centros, alta.la, alta.lo)}`, nota: `La más baja, ${grados(baja.v)} cerca de ${cerca(centros, baja.la, baja.lo)}`, tira: perfil(l) };
        },
        lluvia() {
            if (!d.lluvia || !nodos.length) return nada("lluvia", d.lluvia);
            const l = enNodos(d.lluvia), m = extremo(l, 1), llueve = m.v >= 0.2;
            return { id: "lluvia", cifra: llueve ? uno(m.v) : "0", unidad: "mm en 3 horas", nota: llueve ? `Lo más fuerte, cerca de ${cerca(centros, m.la, m.lo)}` : "No se espera lluvia en ninguna parte", tira: perfil(l.map((x) => ({ ...x, v: x.v < 0.2 ? 0 : x.v }))) };
        },
        aire() {
            const l = d.aire?.estaciones.flatMap((e) => { const m = mp25(e); return m ? [{ e, la: e.la, lo: e.lo, v: m.x }] : []; });
            if (!l?.length) return nada("aire", d.aire);
            const sobre = l.filter((x) => x.v > norma).length, m = l.reduce((a, b) => (b.v > a.v ? b : a));
            return { id: "aire", cifra: num(sobre), unidad: `de ${num(l.length)} estaciones sobre la norma`, nota: `Lo más alto, ${num(Math.round(m.v))} µg/m³ en ${m.e.c || m.e.n}`, tira: rayas(l, (x) => x.v, (x) => (x.v > norma ? "aire" : "leve")) };
        },
        luz() {
            if (!d.luz) return nada("luz", d.luz);
            const l = d.luz.comunas.flatMap(([k, n]) => { const c = centros.get(k); return c ? [{ ...c, v: n }] : []; }), m = l.length ? l.reduce((a, b) => (b.v > a.v ? b : a)) : null;
            return { id: "luz", cifra: num(d.luz.total), unidad: d.luz.total === 1 ? "cliente sin luz" : "clientes sin luz", nota: m ? `${num(m.v)} en ${m.n}` : "Ninguna comuna informa cortes", tira: rayas(l, (x) => x.v, () => "luz") };
        },
        rios() {
            if (!d.rios) return nada("rios", d.rios);
            const l = d.rios.alertas, r = l.filter((x) => x.nivel === 3).length;
            return { id: "rios", cifra: num(l.length), unidad: l.length === 1 ? "estación en alerta" : "estaciones en alerta", nota: !l.length ? "Ningún río sobre su umbral" : r ? `${r === 1 ? "Una" : num(r)} en roja` : "Ninguna en roja", tira: rayas(l, (x) => x.nivel ** 2, (x) => ["azul", "amarilla", "roja"][x.nivel - 1]!) };
        },
        sismos() {
            if (!d.sismos) return nada("sismos", d.sismos);
            const l = d.sismos.sismos;
            if (!l.length) return { id: "sismos", cifra: "0", unidad: "sismos de 2,5 o más en 7 días", nota: "", tira: rayas([], () => 0, () => "") };
            const m = l.reduce((a, b) => (b.m > a.m ? b : a));
            return { id: "sismos", cifra: uno(m.m), unidad: "el mayor de 7 días", nota: `${mayuscula(donde(m.n, m.d))}, ${cuando(m.t, ahora)}`, tira: rayas(l, (x) => 4 ** x.m, () => "sismo") };
        },
    };
    return INDICADORES.map((id) => una[id]());
}

/**
 * Qué hora del pronóstico vale por «ahora»: la más cercana, que puede ser la que viene. La lluvia es la que cae en las tres horas que terminan en la
 * suya, así que la de ahora es la primera que todavía no termina.
 */
export function deAhora(horas: readonly Minuto[], ahora: Minuto, k: "lluvia" | (string & {}) = ""): number {
    const viene = horas.findIndex((h) => h > ahora), i = viene < 0 ? horas.length - 1 : viene;
    return Math.max(0, k === "lluvia" || i === 0 || horas[i]! - ahora <= ahora - horas[i - 1]! ? i : i - 1);
}

const RUMBOS = ["del norte", "del noreste", "del este", "del sureste", "del sur", "del suroeste", "del oeste", "del noroeste"] as const;
/** El viento se nombra por el lado de donde viene; el dato trae hacia dónde sopla. */
export const desde = (hacia: number) => RUMBOS[Math.round(((hacia + 180) % 360) / 45) % 8]!;

/** Más lejos que esto, una estación de aire ya no dice nada del lugar. */
const KM_AIRE = 50, KM_RIO = 100, KM_SISMO = 200;
export interface Sitio { la: number; lo: number; comuna: number | null }

/** Las mismas filas, sobre un lugar. La tira sigue siendo la de todo Chile: el lugar queda marcado en ella. */
export function filasDeLugar(chile: readonly Fila[], d: Datos, s: Sitio, serie: SerieTiempo | null | undefined, ahora: Minuto, norma: number, /** La hora elegida del pronóstico. */ hora: Minuto = ahora): Fila[] {
    const lejos = (x: { la: number; lo: number }) => km(s.la, s.lo, x.la, x.lo), i = deAhora(serie?.horas ?? [], ahora), viene = deAhora(serie?.horas ?? [], ahora, "lluvia"), elegida = hora === ahora ? -1 : (serie?.horas.indexOf(hora) ?? -1), j = elegida < 0 ? i : elegida;
    const mayor = (l: readonly number[]) => l.reduce((a, v, k) => (k >= viene && v > l[a]! ? k : a), viene);
    const una: Record<Indicador, () => Omit<Fila, "id" | "tira">> = {
        fuego() {
            const c = masCercano(s.la, s.lo, d.hoy?.lugares ?? []);
            if (!d.hoy) return nada("fuego", d.hoy);
            if (!c) return { cifra: "0", unidad: "focos de calor en Chile", nota: "El satélite no vio fuego en 24 horas" };
            return { cifra: num(Math.round(c.km)), unidad: "km al foco más cercano", nota: `${mayuscula(donde(c.x.n, c.x.d))}, ${cuando(c.x.u, ahora)}` };
        },
        viento() {
            if (!serie) return nada("viento", serie);
            const m = mayor(serie.rafaga);
            return { cifra: num(serie.viento[j]!), unidad: serie.viento[j]! < 3 ? "km/h" : `km/h ${desde(serie.rumbo[j]!)}`, nota: `Ráfagas de hasta ${num(Math.round(serie.rafaga[m]!))} km/h, ${cuandoSera(serie.horas[m]!, ahora)}` };
        },
        temperatura() {
            if (!serie) return nada("temperatura", serie);
            const resto = serie.temperatura.slice(i), alta = Math.max(...resto), baja = Math.min(...resto);
            return { cifra: grados(serie.temperatura[j]!), unidad: elegida < 0 ? "ahora" : cuandoSera(serie.horas[j]!, ahora), nota: `Entre ${grados(baja)} y ${grados(alta)} en las próximas 48 horas` };
        },
        lluvia() {
            if (!serie) return nada("lluvia", serie);
            // Cada valor es la lluvia de las tres horas que terminan en esa hora.
            const resto = serie.lluvia.slice(viene), total = resto.reduce((a, b) => a + b, 0), k = resto.findIndex((v) => v >= 0.2);
            if (elegida >= 0) return { cifra: serie.lluvia[j]! >= 0.2 ? uno(serie.lluvia[j]!) : "0", unidad: "mm en 3 horas", nota: `${total >= 0.2 ? uno(total) : "0"} mm en 48 horas` };
            return { cifra: total >= 0.2 ? uno(total) : "0", unidad: "mm en 48 horas", nota: k < 0 ? "No se espera lluvia" : `Parte ${cuandoSera(serie.horas[viene + k]! - 180, ahora)}` };
        },
        aire() {
            const c = masCercano(s.la, s.lo, d.aire?.estaciones.filter(mp25) ?? []), m = c && mp25(c.x);
            if (!d.aire) return nada("aire", d.aire);
            if (!m || c.km > KM_AIRE) return { cifra: null, unidad: "Sin estación cerca", nota: m ? `La más próxima está a ${num(Math.round(c.km))} km` : "" };
            return { cifra: num(Math.round(m.x)), unidad: "µg/m³ de polvo fino", nota: `${m.x > norma ? "Sobre" : "Bajo"} la norma de ${num(norma)}. Estación ${c.x.n}, a ${uno(c.km)} km` };
        },
        luz() {
            if (!d.luz) return nada("luz", d.luz);
            if (s.comuna === null) return { cifra: null, unidad: "", nota: "" };
            const n = d.luz.comunas.find(([k]) => k === s.comuna)?.[1] ?? 0;
            return { cifra: num(n), unidad: n === 1 ? "cliente sin luz" : "clientes sin luz", nota: `De ${num(d.luz.total)} en todo Chile` };
        },
        rios() {
            if (!d.rios) return nada("rios", d.rios);
            const l = d.rios.alertas.map((x) => ({ x, km: lejos(x) })).filter((x) => x.km <= KM_RIO).sort((a, b) => a.km - b.km);
            return { cifra: num(l.length), unidad: `${l.length === 1 ? "estación en alerta" : "estaciones en alerta"} a menos de ${KM_RIO} km`, nota: l[0] ? `${l[0].x.n}, a ${num(Math.round(l[0].km))} km` : "" };
        },
        sismos() {
            if (!d.sismos) return nada("sismos", d.sismos);
            const l = d.sismos.sismos.map((x) => ({ x, km: lejos(x) })).filter((x) => x.km <= KM_SISMO), m = l.length ? l.reduce((a, b) => (b.x.m > a.x.m ? b : a)) : null;
            return m ? { cifra: uno(m.x.m), unidad: `el mayor a menos de ${KM_SISMO} km`, nota: `A ${num(Math.round(m.km))} km y ${num(Math.round(m.x.k))} de profundidad, ${cuando(m.x.t, ahora)}` } : { cifra: "0", unidad: `sismos a menos de ${KM_SISMO} km`, nota: "Desde magnitud 2,5, en 7 días" };
        },
    };
    return chile.map((f) => ({ ...una[f.id](), id: f.id, tira: f.tira }));
}
/** Como `cuando`, para lo que viene. */
export function cuandoSera(m: Minuto, ahora: Minuto): string {
    const dia = (x: Minuto) => FECHA.format(x * 6e4);
    return `${dia(m) === dia(ahora) ? "hoy" : dia(m) === dia(ahora + 1440) ? "mañana" : `el ${DIA.format(m * 6e4)}`} a las ${hora(m)}`;
}
