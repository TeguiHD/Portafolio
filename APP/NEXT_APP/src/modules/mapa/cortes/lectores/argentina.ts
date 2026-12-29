/** Argentina: pasos internacionales (Ministerio de Seguridad) y rutas nacionales (Vialidad Nacional). Contenido con licencia CC BY 4.0. */
import { corte, recorre, type Quien } from "../base";
import { causaDe } from "../espanol";
import { diaMes, llano, lugar, objeto, texto } from "../limpia";
import { json } from "../red";
import type { Contexto, Estado, Lectura } from "../tipos";
const ZONA = "America/Argentina/Buenos_Aires", DIAS = ["su", "mo", "tu", "we", "th", "fr", "sa"];

/** ¿Debería estar abierto a esta hora? Entiende las formas simples de `opening_hours`; con otra cosa contesta `null`. */
export function debeAbrir(h: string, ahora: number): boolean | null {
    const s = h.replace(/"[^"]*"/g, "").replace(/\bopen\b/g, "").trim(); if (!s) return null; if (/^(?:24\/7\s+)?off$/.test(s)) return false; if (s === "24/7") return true; if (/[a-z]{3}/i.test(s)) return null;
    const d = new Date((ahora - 180) * 60_000), dia = d.getUTCDay(), min = d.getUTCHours() * 60 + d.getUTCMinutes(); let sabe = false;
    for (const regla of s.split(";").map(x => x.trim()).filter(Boolean)) {
        const m = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)[,-]?)+)?\s*((?:\d\d:\d\d-\d\d:\d\d,?\s*)+)$/.exec(regla); if (!m) return null; sabe = true;
        const dias = m[1] ? m[1].toLowerCase().split(",").flatMap(x => { const [a, b] = x.split("-").map(y => DIAS.indexOf(y)); return b === undefined ? [a!] : Array.from({ length: (b - a! + 7) % 7 + 1 }, (_, i) => (a! + i) % 7); }) : [0, 1, 2, 3, 4, 5, 6];
        if (!dias.includes(dia)) continue;
        for (const r of m[2]!.matchAll(/(\d\d):(\d\d)-(\d\d):(\d\d)/g)) { const a = +r[1]! * 60 + +r[2]!, b = (+r[3]! * 60 + +r[4]!) || 1440; if (b > a ? min >= a && min < b : min >= a || min < b) return true; }
    }
    return sabe ? false : null;
}
/** Un paso cerrado de noche no es una novedad: solo sale el que está cerrado cuando su horario dice que debería estar abierto. */
export function leePasosAr(cuerpo: string, { ahora }: Contexto, q: Quien & { solo?: string }): Lectura {
    const r = json(cuerpo); if (!Array.isArray(r)) throw new Error("no es la lista que se esperaba");
    return recorre(r.map(objeto), null, x => {
        const n = texto(x.nombre_paso, 80), e = texto(x.estado_prioridad, 20), v = texto(x.estado_vialidad, 40); if (!n || !/^(?:ABIERTO|CERRADO)$/.test(e)) return "malo"; if (q.solo && texto(x.pais, 20) !== q.solo) return null;
        const h = texto(x.fecha_schema, 200), abre = debeAbrir(h, ahora), camino = v && v !== "HABILITADA"; if (!camino && !(e === "CERRADO" && abre === true)) return null;
        const p = lugar(x.longitud, x.latitud, [-76, -56, -53, -21]);
        return corte(q, { id: `paso-${texto(String(x.id ?? n), 20)}`, estado: e === "CERRADO" || /TOTAL/i.test(v) ? "cortado" : "restringido", causa: null, via: `Paso ${n}`, region: texto(x.provincia, 40) || null, puntos: p ? [p] : [], detalle: camino ? `Camino del lado argentino: ${v.toLowerCase()}` : "Cerrado dentro de su horario habitual" });
    });
}
/** La tabla pública de Vialidad Nacional, en CSV. */
export function leeRutasAr(cuerpo: string, _: Contexto, q: Quien): Lectura {
    const f = csv(cuerpo), cab = f[0]?.map(llano) ?? [], c = (n: string) => cab.indexOf(n), i = { p: c("filtro provincia"), r: c("filtro ruta"), t: c("filtro tramo"), e: c("estado"), o: c("observaciones"), a: c("actualizado") }; if (Object.values(i).some(x => x < 0)) throw new Error("cambió la tabla");
    return recorre(f.slice(1).filter(x => x[i.r] && x[i.r] !== "Ruta"), null, x => {
        const s = llano(texto(x[i.e], 60)), ruta = texto(x[i.r], 12), tramo = texto(x[i.t], 100), o = texto(x[i.o], 260); if (!s || !ruta || !tramo) return "malo"; if (s === "habilitada") return null;
        const estado: Estado | null = /corte total|intransitable/.test(s) ? "cortado" : /corte parcial/.test(s) ? "parcial" : /restringid|precaucion/.test(s) ? "restringido" : null; if (!estado) return "malo";
        const avisado = diaMes(texto(x[i.a], 20), ZONA);
        return corte(q, { id: `${ruta}|${tramo}`, estado: estado === "parcial" && /^restriccion de peso/.test(llano(o)) ? "restringido" : estado, causa: causaDe(o), via: `Ruta Nacional ${ruta}`, region: texto(x[i.p], 40) || null, detalle: [tramo, o].filter(Boolean).join(". "), avisado });
    });
}
export function csv(s: string, tope = 5000): string[][] {
    const filas: string[][] = []; let f: string[] = [], c = "", dentro = false;
    for (let i = 0; i < s.length && filas.length < tope; i++) { const x = s[i]!; if (dentro) { if (x === "\"") { if (s[i + 1] === "\"") { c += x; i++; } else dentro = false; } else c += x; } else if (x === "\"") dentro = true; else if (x === ",") { f.push(c); c = ""; } else if (x === "\n") { f.push(c.replace(/\r$/, "")); filas.push(f); f = []; c = ""; } else c += x; }
    if (c || f.length) { f.push(c); filas.push(f); } if (dentro) throw new Error("tabla cortada"); return filas;
}
