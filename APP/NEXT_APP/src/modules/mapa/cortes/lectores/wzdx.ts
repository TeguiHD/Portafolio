/** WZDx (GeoJSON): el formato de los estados de Estados Unidos para obras y desvíos. Un lector sirve para todos los que lo publican sin clave. */
import { causaInglesa, corte, extremos, pares, rasgos, recorre, unaParte, type Quien } from "../base";
import { iso, kmEntre, linea, lista, numero, objeto, texto, type Caja } from "../limpia";
import type { Contexto, Corte, Estado, Lectura } from "../tipos";

const IMPACTO: Record<string, Estado> = { "all-lanes-closed": "cortado", "some-lanes-closed": "parcial", "some-lanes-closed-merge-left": "parcial", "some-lanes-closed-merge-right": "parcial", "some-lanes-closed-split": "parcial", "alternating-one-way": "parcial" };
/** Solo una entrada o salida: lo dicen las pistas cerradas o, si no vienen, el texto. */
function esRamal(p: Record<string, unknown>, detalle: string): boolean {
    const cerradas = lista(p.lanes).map(objeto).filter(l => l.status === "closed").map(l => texto(l.type, 30)); if (cerradas.length) return cerradas.every(t => /ramp|^(?:exit|entrance)-lane$/.test(t));
    return /\b(?:entrance|exit|on|off)[- ]?ramps? (?:is |are )?closed/i.test(detalle) && !/\b(?:road|highway|bridge|lanes?) (?:is |are )?closed/i.test(detalle);
}
export interface Wzdx extends Quien { caja: Caja; enlace?: string }
export function leeWzdx(cuerpo: string, { ahora }: Contexto, q: Wzdx): Lectura {
    const { raiz, xs } = rasgos(cuerpo), info = objeto(raiz.feed_info ?? raiz.road_event_feed_info);
    const rumbo = new Map<string, string>(), r = recorre(xs, iso(info.update_date), ({ id: delRasgo, p, g }) => {
        // En la versión 4 el identificador es el del rasgo; en la 3 iba adentro.
        const n = objeto(p.core_details), id = texto(delRasgo, 90) || texto(p.road_event_id, 90), desde = iso(p.start_date), hasta = iso(p.end_date), e = IMPACTO[texto(p.vehicle_impact, 40)];
        const tipo = texto(n.event_type ?? p.event_type, 30); if (desde === null || !tipo) return "malo";
        if (!e || desde > ahora || (hasta !== null && hasta <= ahora) || /^(?:planned|pending|completed|cancelled)$/.test(texto(p.event_status, 20))) return null;
        const cs = pares(g), l = linea(cs, q.caja), vias = lista(n.road_names).map(x => texto(x, 60)).filter(Boolean), detalle = texto(n.description, 220), a = numero(p.beginning_milepost), b = numero(p.ending_milepost);
        if (cs.length && !l) return "malo";
        const sigue = unaParte(g) && (l?.length ?? 0) > 1, clave = id || `${vias[0] ?? ""}|${desde}|${l?.[0]?.join(",") ?? ""}`, va = texto(n.direction, 20); if (OPUESTO[va]) rumbo.set(clave, va);
        // Los hitos van en millas: se dejan en el texto y no como kilómetros.
        return corte(q, {
            id: clave, estado: e === "cortado" && OPUESTO[va] ? "sentido" : e, causa: tipo === "work-zone" || tipo === "detour" || tipo === "restriction" ? "obra" : causaInglesa(detalle), via: vias[0] ?? null, puntos: sigue ? l! : extremos(l), trazo: sigue, parte: esRamal(p, detalle) ? "ramal" : null, desde, hasta, avisado: iso(n.update_date) ?? iso(n.creation_date),
            detalle: detalle || (a !== null ? `Milla ${a}${b !== null && b !== a ? ` a ${b}` : ""}` : ""), programado: p.is_start_date_verified !== true && texto(p.event_status, 20) !== "active", enlace: q.enlace ?? null,
        });
    });
    // Cada ficha habla de un sentido. Si el otro está en la misma lista, con la misma vía y las mismas fechas, la vía entera está cortada: una ficha, no dos.
    const quedan: Corte[] = [];
    for (const c of r.cortes) {
        const o = quedan.find(x => x.estado === c.estado && x.via === c.via && x.parte === c.parte && x.desde === c.desde && x.hasta === c.hasta && rumbo.get(x.id) === OPUESTO[rumbo.get(c.id) ?? ""] && x.puntos[0] && c.puntos[0] && Math.min(kmEntre(x.puntos[0], c.puntos.at(-1)!), kmEntre(x.puntos[0], c.puntos[0])) <= 1);
        if (o) { if (o.estado === "sentido") o.estado = "cortado"; rumbo.delete(o.id); } else quedan.push(c);
    }
    return { ...r, cortes: quedan };
}
const OPUESTO: Record<string, string> = { northbound: "southbound", southbound: "northbound", eastbound: "westbound", westbound: "eastbound" };
