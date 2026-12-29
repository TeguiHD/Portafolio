/**
 * DATEX II, versiones 2 y 3: el formato con que Europa publica el estado de sus caminos. Un mismo lector sirve para España, Francia,
 * Países Bajos, Flandes y Luxemburgo. Una situación trae varios registros: el hecho (derrumbe) y las medidas (camino cerrado). Aquí salen como un solo corte.
 */
import { corte, recorre, type Quien } from "../base";
import { iso, linea, lugar, numero, texto, type Caja } from "../limpia";
import { dice, hijo, todos, xml, type Nodo } from "../xml";
import type { Causa, Contexto, Estado, Lectura, Punto } from "../tipos";

const MEDIDA: Record<string, Estado> = {
    roadClosed: "cortado", closedPermanentlyForTheWinter: "cortado", carriagewayClosures: "sentido",
    laneClosures: "parcial", singleAlternateLineTraffic: "parcial", contraflow: "parcial", lanesDeviated: "parcial", intermittentShortTermClosures: "parcial", rushHourLaneClosed: "parcial",
};
const PEOR: Estado[] = ["cortado", "sentido", "parcial", "restringido", "abierto"];
const TIPO: readonly (readonly [RegExp, Causa])[] = [
    [/^(?:Accident|VehicleObstruction)$/, "choque"], [/^(?:MaintenanceWorks|ConstructionWorks)$/, "obra"], [/^PublicEvent$/, "evento"], [/^DisturbanceActivity$/, "manifestacion"], [/^AnimalPresenceObstruction$/, "otra"],
];
const DETALLE: Record<string, Causa> = {
    mudSlide: "aluvion", landslips: "derrumbe", rockfalls: "derrumbe", avalanches: "nieve", flashFloods: "crecida", flooding: "crecida", serious_flooding: "crecida", subsidence: "socavon", sewerOverflow: "crecida", fallenTrees: "arbol", stormDamage: "tiempo", grassFire: "incendio", seriousFire: "incendio",
    roadMaintenance: "obra", vehicleObstruction: "choque", accident: "choque", infrastructureDamageObstruction: "socavon", publicEvent: "evento", disturbance: "manifestacion",
    heavySnowfall: "nieve", snowfall: "nieve", snowDrifts: "nieve", freshSnow: "nieve", looseSnow: "nieve", ice: "hielo", blackIce: "hielo", packedSnow: "nieve", strongWinds: "viento", galeForceWinds: "viento", heavyRain: "tiempo", badWeather: "tiempo", poorEnvironment: "tiempo",
};
const tipo = (o: Nodo) => texto((o.a.type ?? "").split(":").at(-1), 60);

/** Causa: primero el registro que cuenta el hecho; después, lo que las medidas dicen de sí mismas. */
function causa(rs: readonly Nodo[]): Causa | null {
    for (const r of rs) {
        for (const n of ["environmentalObstructionType", "obstructionType", "weatherRelatedRoadConditionType", "poorEnvironmentType", "disturbanceActivityType"]) for (const x of todos(r, n)) { const c = DETALLE[x.t.trim()]; if (c) return c; }
        const c = TIPO.find(([e]) => e.test(tipo(r)))?.[1]; if (c) return c;
    }
    for (const r of rs) { if (dice(r, "roadOrCarriagewayOrLaneManagementType") === "closedPermanentlyForTheWinter") return "temporada"; const c = DETALLE[dice(r, "cause", "causeType")]; if (c) return c; }
    return null;
}
const RAMALES = /^(?:entrySlipRoad|exitSlipRoad|slipRoads|connectingCarriageway)$/, LATERALES = /^(?:serviceRoad|parallelCarriageway|(?:left|right)HandParallelCarriageway)$/;
/** ¿El registro habla solo de una entrada o salida? Con una sola mención de la calzada principal, no. */
function parte(r: Nodo): "ramal" | "lateral" | null {
    const v = [...todos(r, "carriageway")].filter(x => !x.h.length).map(x => x.t.trim()).filter(Boolean); if (!v.length || !v.every(x => RAMALES.test(x) || LATERALES.test(x))) return null; return v.some(x => RAMALES.test(x)) ? "ramal" : "lateral";
}
/** ¿Vale ahora? `null` si la fuente la da por futura, terminada o suspendida. */
function vigencia(r: Nodo, ahora: number): { desde: number | null; hasta: number | null; porHoras: boolean } | null {
    const v = hijo(r, "validity"), s = dice(v, "validityStatus"), t = hijo(v, "validityTimeSpecification"), desde = iso(dice(t, "overallStartTime")), hasta = iso(dice(t, "overallEndTime"));
    if (/^(?:suspended|planned|cancelled)$/i.test(s) || (desde !== null && desde > ahora) || (hasta !== null && hasta <= ahora) || dice(r, "lifeCycleManagement", "end") === "true" || dice(r, "lifeCycleManagement", "cancel") === "true") return null;
    const ps = t?.h.filter(x => x.n === "validPeriod") ?? [], fechas = ps.map(p => [iso(dice(p, "startOfPeriod")), iso(dice(p, "endOfPeriod"))] as const).filter(([a]) => a !== null);
    if (fechas.length && !fechas.some(([a, b]) => a! <= ahora && (b === null || b > ahora))) return null;
    // «Solo de noche», escrito con palabras o con días y horas: la fuente lo dice y aquí no se calcula.
    return { desde, hasta, porHoras: !fechas.length && ps.length > 0 };
}
/** Bélgica publica en su proyección Lambert de 1972. Elipsoide internacional y siete parámetros; el error es de pocos metros. */
export function deLambert72(x: number, y: number): [number, number] {
    const a = 6378388, e = Math.sqrt(0.006722670022), n = 0.7716421928, F = 1.81329763, l0 = 4.367486666666 * Math.PI / 180, dx = x - 150000.013, dy = 5400088.438 - y;
    const r = Math.hypot(dx, dy), t = (r / (a * F)) ** (1 / n), lo = Math.atan2(dx, dy) / n + l0; let la = Math.PI / 2 - 2 * Math.atan(t); for (let i = 0; i < 8; i++) { const s = e * Math.sin(la); la = Math.PI / 2 - 2 * Math.atan(t * ((1 - s) / (1 + s)) ** (e / 2)); }
    const N = a / Math.sqrt(1 - (e * Math.sin(la)) ** 2), X = N * Math.cos(la) * Math.cos(lo), Y = N * Math.cos(la) * Math.sin(lo), Z = N * (1 - e * e) * Math.sin(la), g = Math.PI / 648000, k = 1 - 1.2747e-6, [rx, ry, rz] = [-0.33657 * g, 0.456955 * g, -1.84218 * g];
    const X2 = -106.8686 + k * (X - rz * Y + ry * Z), Y2 = 52.2978 + k * (rz * X + Y - rx * Z), Z2 = -103.7239 + k * (-ry * X + rx * Y + Z), a2 = 6378137, e2 = 0.00669437999014, p = Math.hypot(X2, Y2); let f = Math.atan2(Z2, p * (1 - e2)); for (let i = 0; i < 6; i++) f = Math.atan2(Z2 + e2 * a2 / Math.sqrt(1 - e2 * Math.sin(f) ** 2) * Math.sin(f), p);
    return [Math.atan2(Y2, X2) * 180 / Math.PI, f * 180 / Math.PI];
}
function donde(r: Nodo, caja: Caja): { puntos: Punto[]; trazo: boolean } {
    for (const l of todos(r, "gmlLineString")) {
        const v = (dice(l, "posList").match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number), belga = /31370/.test(l.a.srsName ?? ""), ps: [number, number][] = [];
        for (let i = 0; i + 1 < v.length; i += 2) ps.push(belga ? deLambert72(v[i]!, v[i + 1]!) : [v[i + 1]!, v[i]!]);
        const p = linea(ps, caja); if (p?.length) return { puntos: p, trazo: p.length > 1 };
    }
    const de = (o: Nodo) => lugar(dice(o, "longitude"), dice(o, "latitude"), caja), ps: Punto[] = [];
    for (const n of ["pointCoordinates", "coordinatesForDisplay", "locationForDisplay"]) { for (const x of todos(r, n)) { const p = de(x); if (p && !ps.some(q => q[0] === p[0] && q[1] === p[1])) ps.push(p); if (ps.length > 1) break; } if (ps.length) break; }
    return { puntos: ps, trazo: false };
}
function via(r: Nodo): string | null {
    for (const n of ["roadNumber", "roadName"]) for (const x of todos(r, n)) { const t = texto(hijo(x, "values") ? [...todos(x, "value")][0]?.t : x.t, 60); if (t) return t.replace(/^([A-Z])0+(?=\d)/, "$1"); }
    for (const x of todos(r, "name")) if (dice(x, "tpegOtherPointDescriptorType") === "linkName") { const t = texto([...todos(x, "value")][0]?.t, 60); if (t) return t; }
    return null;
}
export interface Datex extends Quien { caja: Caja; enlace?: string }
export function leeDatex(cuerpo: string, { ahora }: Contexto, q: Datex): Lectura {
    const raiz = xml(cuerpo), pub = [...todos(raiz, "publicationTime")][0], ss = [...todos(raiz, "situation")];
    if (!pub && !ss.length) throw new Error("no es una publicación DATEX II");
    return recorre(ss, iso(pub?.t), s => {
        const rs = s.h.filter(x => x.n === "situationRecord"); if (!s.a.id || !rs.length) return "malo";
        if (/test|exercise/i.test(dice(s, "headerInformation", "informationStatus"))) return null;
        const vivos = rs.flatMap(r => { const v = vigencia(r, ahora), e = [...todos(r, "roadOrCarriagewayOrLaneManagementType")].map(x => MEDIDA[x.t.trim()]).find(Boolean); return v && e ? [{ r, v, e, p: parte(r) }] : []; });
        if (!vivos.length) return null;
        // Manda la vía principal: una salida cerrada no puede hacer decir que la autopista está cortada.
        vivos.sort((a, b) => Number(a.p !== null) - Number(b.p !== null) || PEOR.indexOf(a.e) - PEOR.indexOf(b.e)); const { r, v, e, p } = vivos[0]!, d = donde(r, q.caja), kms = [...todos(r, "kilometerPoint")].map(x => numero(x.t)).filter(x => x !== null);
        const nota = [...todos(r, "generalPublicComment")].filter(c => !/^(?:locationDescriptor|internalNote)$/.test(dice(c, "commentType"))).map(c => texto([...todos(c, "value")][0]?.t, 200)).find(t => t.length > 12 && !/^La mesure est /.test(t)) ?? "";
        const muni = [...todos(r, "municipality")][0] ?? [...todos(r, "name")].find(x => dice(x, "tpegOtherPointDescriptorType") === "townName");
        return corte(q, {
            id: texto(s.a.id, 80), estado: e, parte: p, causa: causa([...rs.filter(x => x !== r), r]), via: via(r), km: kms.length ? [Math.min(...kms), Math.max(...kms)] : null,
            comuna: texto(muni && (hijo(muni, "descriptor") ? [...todos(muni, "value")][0]?.t : muni.t), 60) || null, region: texto([...todos(r, "province")][0]?.t, 60) || null, ...d,
            detalle: nota, desde: v.desde, hasta: v.hasta, porHoras: v.porHoras, avisado: iso(dice(r, "situationRecordVersionTime")) ?? iso(dice(r, "situationRecordCreationTime")), enlace: q.enlace ?? null,
            programado: dice(r, "probabilityOfOccurrence") !== "certain" && dice(r, "probabilityOfOccurrence") !== "",
        });
    });
}

