/** Los focos de las últimas 24 horas, repartidos por país. Lo arma el recolector (scripts/mundo/focos.mts) y lo lee la web. */
import { esFija, esReflejo } from "../calor";
import { km, type Minuto } from "../planeta/comun";
import type { Focos } from "../planeta/focos";
import { dondeQueda } from "../planeta/lugares";
import type { Zona } from "../planeta/paquete";
import { cajaDe, esPais, paisDe } from "./paises";

export const ARCHIVO = "focos-paises.json";
export interface FocosPais { /** Focos en 24 horas. */ n: number; /** Los de las 24 horas anteriores, vistos hasta la misma hora. Null: ese día no se pudo leer entero. */ a: number | null; /** Donde hay más, de mayor a menor. */ z: Zona[] }
export interface FocosPaises { hecho: Minuto; hasta: Minuto; total: number; ayer: number | null; paises: Record<string, FocosPais> }

/** Cuántos grupos se guardan de cada país. */
const GRUPOS = 24;
/** En un país grande se juntan los focos de más lejos: si no, las 24 líneas quedarían en un solo rincón. */
export function radioDe(iso: string): number {
    const c = cajaDe(iso);
    return c ? Math.min(60, Math.max(8, km(c[1], c[0], c[3], c[2]) / 70)) : 20;
}

interface Celda { la: number; lo: number; n: number; p: number; u: Minuto }
function grupos(l: Celda[], radio: number): Zona[] {
    const quedan = l.toSorted((a, b) => b.n - a.n), salen: Zona[] = [];
    while (quedan.length && salen.length < GRUPOS) {
        const c = quedan[0]!; let n = 0, p = 0, u = 0, la = 0, lo = 0;
        for (let i = quedan.length - 1; i >= 0; i--) {
            const x = quedan[i]!;
            if (Math.abs(x.la - c.la) * 111 > radio || km(c.la, c.lo, x.la, x.lo) > radio) continue;
            n += x.n; p = Math.max(p, x.p); u = Math.max(u, x.u); la += x.la * x.n; lo += ((((x.lo - c.lo + 540) % 360) + 360) % 360 - 180) * x.n;
            quedan.splice(i, 1);
        }
        const z = { la: Math.round((la / n) * 100) / 100, lo: Math.round((((c.lo + lo / n + 540) % 360) - 180) * 100) / 100 };
        salen.push({ ...z, d: dondeQueda(z.la, z.lo), n, p: Math.round(p), u });
    }
    return salen.sort((a, b) => b.n - a.n);
}

/** Se cuentan los mismos focos que en el mapa: sin los de confianza baja ni las fuentes de calor conocidas. */
const cuenta = (f: Focos, i: number) => !f.fija[i] && f.conf[i] !== 1;
/** Con sol, según la hora solar del lugar: los satélites pasan cerca de la una y media, de día y de noche. */
const deDia = (t: Minuto, lo: number) => { const h = (((t + lo * 4) % 1440) + 1440) % 1440; return h >= 420 && h < 1140; };
/** De qué país es el foco. En Chile se apartan las mismas fundiciones y paneles que en su propia vista: si no, el mundo diría 46 y Chile, 7. */
function suPais(f: Focos, i: number): string {
    const la = f.la[i]! / 1e5, lo = f.lo[i]! / 1e5, iso = paisDe(la, lo);
    return iso === "CL" && (esFija(la, lo) || (deDia(f.t[i]!, lo) && esReflejo(la, lo))) ? "" : iso;
}

export function repartir(f: Focos, /** Los del día anterior. Null si falta alguno de los satélites. */ previos: Focos | null, ahora: Minuto, horas = 24): Pick<FocosPaises, "total" | "ayer" | "paises"> {
    const desde = ahora - horas * 60, por = new Map<string, Map<number, Celda & { sla: number; slo: number }>>(), antes = new Map<string, number>(); let total = 0, ayer = 0;
    if (previos) for (let i = 0; i < previos.n; i++) { if (!cuenta(previos, i)) continue; ayer++; const iso = suPais(previos, i); if (iso) antes.set(iso, (antes.get(iso) ?? 0) + 1); }
    for (let i = 0; i < f.n; i++) {
        const t = f.t[i]!;
        if (t <= desde || t > ahora + 10 || !cuenta(f, i)) continue;
        total++;
        const la = f.la[i]! / 1e5, lo = f.lo[i]! / 1e5, iso = suPais(f, i);
        if (!iso) continue;
        // En celdas de cinco kilómetros: agrupar foco por foco un país con miles de quemas tomaría minutos.
        const clave = Math.floor((la + 90) * 20) * 7200 + Math.floor((lo + 180) * 20);
        let m = por.get(iso); if (!m) por.set(iso, (m = new Map()));
        const c = m.get(clave), p = f.frp[i]! / 100;
        if (c) { c.n++; c.sla += la; c.slo += lo; if (p > c.p) c.p = p; if (t > c.u) c.u = t; } else m.set(clave, { la, lo, n: 1, p, u: t, sla: la, slo: lo });
    }
    // Un país sin focos hoy y con focos ayer también va: bajó a cero.
    const isos = [...new Set([...por.keys(), ...antes.keys()])].sort();
    return { total, ayer: previos && ayer, paises: Object.fromEntries(isos.map((iso) => {
        const l = [...(por.get(iso)?.values() ?? [])].map((c): Celda => ({ la: c.sla / c.n, lo: c.slo / c.n, n: c.n, p: c.p, u: c.u }));
        return [iso, { n: l.reduce((s, c) => s + c.n, 0), a: previos && (antes.get(iso) ?? 0), z: grupos(l, radioDe(iso)) }];
    })) };
}

const numeros = (...l: unknown[]) => l.every((x) => typeof x === "number" && Number.isFinite(x));
export function leeFocosPaises(s: string): FocosPaises {
    const j = JSON.parse(s) as FocosPaises;
    if (!numeros(j.hecho, j.hasta, j.total) || !(j.ayer === null || numeros(j.ayer)) || typeof j.paises !== "object" || !j.paises) throw new Error("focos por país: archivo ilegible");
    for (const [k, x] of Object.entries(j.paises)) if (!esPais(k) || !numeros(x.n) || !(x.a === null || numeros(x.a)) || !Array.isArray(x.z) || x.z.some((z) => !numeros(z.la, z.lo, z.n, z.u) || typeof z.d !== "string")) throw new Error(`focos por país: ${k} ilegible`);
    return j;
}
