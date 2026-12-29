/**
 * Deja una tesela de OpenStreetMap solo con lo que el mapa dibuja, y siempre con la misma forma venga de donde venga.
 *
 * Entran dos esquemas: el de Protomaps (Chile y el mundo de lejos, que se sirven desde aquí) y el de OpenMapTiles (OpenFreeMap, las calles del
 * resto del mundo). Sale MVT corriente, con las capas y los números de abajo. Un tercio de lo que pesaba eran claves en 60 idiomas, árboles,
 * faroles y paraderos que nadie dibuja. La página no se entera de cuál fue la fuente.
 *
 * El sentido del tránsito no entra: Protomaps junta tramos sin mirar hacia dónde van, y deja al revés cerca de una de cada cien calles de una
 * sola mano. Una flecha equivocada es peor que ninguna.
 *
 * | capa      | qué trae                                                                                              |
 * | agua      | áreas, líneas y puntos. k 1 mar, 2 lago o río ancho, 3 río, 4 estero o canal. n nombre                |
 * | suelo     | áreas. k según SUELO                                                                                  |
 * | vias      | líneas. k según VIA, n nombre, r número de ruta, f según MARCA                                        |
 * | rotulos   | líneas con nombre que no se dibujan: OpenMapTiles manda el nombre aparte de la calle                  |
 * | limites   | líneas. k 1 país, 2 región. d 1 si la fuente la da por disputada                                      |
 * | lugares   | puntos. k 1 país, 2 región, 3 ciudad o pueblo, 4 barrio. r rango de 0 a 20. c 1 capital, 2 de región  |
 * | puntos    | k según SERVICIO: lo que sirve en una emergencia o para decir dónde se está. n nombre                 |
 * | casas     | un área con todos los edificios                                                                       |
 * | numeros   | puntos. n la numeración                                                                               |
 */
import { MARCA, SERVICIO, SUELO, VIA, type Parte } from "./clases";
import { AREA, capas, escribeCapa, LINEA, PUNTO, type Capa, type Forma } from "./mvt";

export type Esquema = "protomaps" | "openmaptiles";

const de = <T extends object>(o: T) => new Map(Object.entries(o)) as Map<unknown, T[keyof T]>;
const VIA_DE = de({
    motorway: 1, motorway_link: 1, trunk: 2, trunk_link: 2, primary: 3, primary_link: 3, secondary: 4, secondary_link: 4, tertiary: 5, tertiary_link: 5,
    // Un corredor de buses va por el medio de la avenida y tiene otro nombre: como calle, haría dudar de en cuál se está.
    residential: 6, unclassified: 6, living_street: 6, road: 6, minor: 6, minor_road: 6, service: 7, alley: 7, raceway: 7, busway: 7, pedestrian: 8,
    path: 9, track: 9, footway: 9, cycleway: 9, bridleway: 9, steps: 9, rail: 10, light_rail: 10, tram: 10, narrow_gauge: 10, funicular: 10, subway: 10, transit: 10, monorail: 10,
    ferry: 11, runway: 12, taxiway: 12,
});
/** Veredas y cruces peatonales van pegados a la calle y la ensucian; los pasillos son de adentro de un edificio. */
const SOBRA = new Set<unknown>(["sidewalk", "crossing", "corridor", "platform", "pier", "ventilation_shaft"]);
const SUELO_DE = de({
    park: 1, garden: 1, village_green: 1, recreation_ground: 1, golf_course: 1, grass: 1, cemetery: 1, dog_park: 1, playground: 1, pitch: 1, zoo: 1, stadium: 1, grave_yard: 1,
    wood: 2, forest: 2, nature_reserve: 2, national_park: 2, protected_area: 2, hospital: 3, beach: 4, sand: 4, dune: 4, glacier: 5, ice: 5, ice_shelf: 5, aerodrome: 6, airfield: 6, pedestrian: 7, urban_area: 8,
});
const SERVICIO_DE = de({
    hospital: 1, fire_station: 2, police: 3, station: 4, subway: 4, halt: 4, bus_station: 4, railway: 4, park: 5, garden: 5, square: 5, cemetery: 5, grave_yard: 5, stadium: 5,
    school: 6, college: 6, university: 6,
});
/** Con el nombre de una ciclovía al lado del de la avenida, no se sabe en cuál se está. */
const SIN_NOMBRE = new Set<unknown>(["cycleway"]);
const LUGAR_DE = de({ country: 1, state: 2, province: 2, region: 2, city: 3, town: 3, village: 3, hamlet: 3, locality: 3, suburb: 4, quarter: 4, neighbourhood: 4, macrohood: 4, borough: 4 });
/** OpenMapTiles no dice cuánta gente vive: se ordena por la clase y, dentro de ella, por su propio rango. */
const RANGO_DE = de({ country: 20, state: 14, province: 14, region: 14, city: 14, town: 9, village: 6, hamlet: 3, suburb: 6, borough: 6, quarter: 5, neighbourhood: 4 });

/**
 * Desde qué nivel de tesela trae cada clase de vía: más lejos no se dibuja. La tesela de nivel N se mira entre los niveles N + ½ y N + 1½ del mapa;
 * la 14 es la última y sirve para todo lo que venga más cerca.
 */
const VIA_DESDE: Record<number, number> = { 1: 5, 2: 5, 3: 7, 4: 9, 5: 10, 6: 12, 7: 13, 8: 13, 9: 14, 10: 10, 11: 8, 12: 11 };
const MAX_NOMBRE = 120, MAX_LUGARES = 60;
/** Lo que llega de afuera se escribe tal cual en el mapa: sin caracteres de control ni marcas que den vuelta el texto. */
const limpio = (v: unknown): string => (typeof v === "string" ? v.replace(/[\p{Cc}\p{Zl}\p{Zp}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, " ").trim().slice(0, MAX_NOMBRE) : typeof v === "number" ? String(v) : "");
const entero = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : d);

/** Lee una propiedad por su nombre sin buscar el nombre en cada figura. */
function campos<K extends string>(c: Capa, ...claves: readonly K[]): Record<K, () => unknown> {
    return Object.fromEntries(claves.map((k) => { const i = c.clave(k); return [k, () => c.de(i)]; })) as Record<K, () => unknown>;
}
/** En español si la fuente lo trae; si no, como se llama en su idioma. */
const nombrador = (c: Capa) => { const f = campos(c, "name:es", "name"); return () => limpio(f["name:es"]()) || limpio(f.name()); };
/** Una calle se lee en el letrero de la esquina: va como se llama ahí, aunque exista una traducción. */
const nombradorDeCalle = (c: Capa) => { const f = campos(c, "name", "name:es"); return () => limpio(f.name()) || limpio(f["name:es"]()); };

/** El doble del área con signo: positivo si el anillo es de afuera. */
export function areaDoble(t: ArrayLike<number>): number {
    let a = 0;
    for (let i = 0, j = t.length - 2; i < t.length; j = i, i += 2) a += t[j]! * t[i + 1]! - t[i]! * t[j + 1]!;
    return a;
}
const lineas = (c: Capa, tolerancia: number) => (tolerancia ? copia(c).map((t) => simplifica(t, tolerancia)) : copia(c));
const copia = (c: Capa) => { const r: Int32Array[] = []; for (let i = 0, a = 0; i < c.trazos; i++) { r.push(c.xy.slice(a, c.fines[i])); a = c.fines[i]!; } return r; };

/** Junta figuras con las mismas propiedades. */
export class Grupos {
    private readonly m = new Map<string, { p: Record<string, string | number>; trazos: Int32Array[] }>();
    suma(p: Record<string, string | number>, trazos: Int32Array[]): void {
        if (!trazos.length) return;
        const k = Object.values(p).join("\u0001"), g = this.m.get(k);
        if (g) g.trazos.push(...trazos); else this.m.set(k, { p, trazos });
    }
    get lista() { return [...this.m.values()]; }
}
/** Áreas: sin las que no alcanzan a verse. Un hueco se va con su anillo de afuera. */
function areas(c: Capa, minimo: number, tolerancia = 0): Int32Array[] {
    const r: Int32Array[] = [];
    let entra = false;
    for (const t of copia(c)) {
        const a = areaDoble(t);
        if (a > 0) entra = a >= 2 * minimo;
        if (!entra || Math.abs(a) < 2 * minimo) continue;
        const s = tolerancia ? simplifica(t, tolerancia, true) : t;
        if (s.length >= 6) r.push(s);
    }
    return r;
}

/** Douglas-Peucker: quita los puntos que se apartan menos que `tolerancia` de la línea que queda. Un anillo se parte primero en su punto más lejano. */
export function simplifica(t: Int32Array, tolerancia: number, anillo = false): Int32Array {
    const n = t.length / 2;
    if (n < (anillo ? 5 : 3)) return t;
    const queda = new Uint8Array(n), pila: number[] = [], tope = tolerancia * tolerancia;
    queda[0] = queda[n - 1] = 1;
    if (anillo) {
        let lejos = 0, d = -1;
        for (let i = 1; i < n; i++) { const q = (t[2 * i]! - t[0]!) ** 2 + (t[2 * i + 1]! - t[1]!) ** 2; if (q > d) { d = q; lejos = i; } }
        queda[lejos] = 1; pila.push(0, lejos, lejos, n - 1);
    } else pila.push(0, n - 1);
    while (pila.length) {
        const b = pila.pop()!, a = pila.pop()!, ax = t[2 * a]!, ay = t[2 * a + 1]!, dx = t[2 * b]! - ax, dy = t[2 * b + 1]! - ay, l = dx * dx + dy * dy;
        let peor = tope, k = -1;
        for (let i = a + 1; i < b; i++) {
            const px = t[2 * i]! - ax, py = t[2 * i + 1]! - ay, u = l ? Math.max(0, Math.min(1, (px * dx + py * dy) / l)) : 0, q = (px - u * dx) ** 2 + (py - u * dy) ** 2;
            if (q > peor) { peor = q; k = i; }
        }
        if (k > 0) { queda[k] = 1; pila.push(a, k, k, b); }
    }
    const r = new Int32Array(2 * queda.reduce((x, y) => x + y, 0));
    for (let i = 0, j = 0; i < n; i++) if (queda[i]) { r[j++] = t[2 * i]!; r[j++] = t[2 * i + 1]!; }
    return r;
}

const llave = (x: number, y: number) => (x + 32768) * 65536 + (y + 32768);
/** Une los tramos de una misma calle que se tocan; en un cruce sigue el que va más derecho. Una calle entera pesa menos que sus cuadras sueltas, y su nombre cabe. */
export function une(l: readonly Int32Array[]): Int32Array[] {
    if (l.length < 2) return [...l];
    // Cada tramo tiene dos puntas: la 2·i es donde empieza y la 2·i + 1 donde termina.
    const nudos = new Map<number, number[]>(), sigue = new Int32Array(l.length * 2).fill(-1);
    l.forEach((t, i) => { for (const [p, a] of [[2 * i, 0], [2 * i + 1, t.length - 2]] as const) { const k = llave(t[a]!, t[a + 1]!), n = nudos.get(k); if (n) n.push(p); else nudos.set(k, [p]); } });
    /** Hacia dónde sale el tramo desde su punta. */
    const rumbo = (p: number): number => { const t = l[p >> 1]!, a = p & 1 ? t.length - 2 : 0, b = p & 1 ? a - 2 : 2; return Math.atan2(t[b + 1]! - t[a + 1]!, t[b]! - t[a]!); };
    for (const n of nudos.values()) {
        // Ningún cruce de verdad junta tantas: sin tope, una tesela mal hecha tendría al servidor comparando todas con todas.
        if (n.length < 2 || n.length > 40) continue;
        const pares: [number, number, number][] = [];
        for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) {
            const a = n[i]!, b = n[j]!;
            if (a >> 1 === b >> 1) continue;
            // Derecho es salir en sentidos opuestos: 0 es seguir de largo.
            const d = Math.abs(Math.abs(((rumbo(a) - rumbo(b) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) - Math.PI);
            if (n.length === 2 || d < 1) pares.push([d, a, b]);
        }
        for (const [, a, b] of pares.sort((x, y) => x[0] - y[0])) if (sigue[a] === -1 && sigue[b] === -1) { sigue[a] = b; sigue[b] = a; }
    }
    const visto = new Uint8Array(l.length), salida: Int32Array[] = [];
    const camina = (p: number) => {
        // `p` es la punta por donde se entra; se sale por la otra.
        const partes: [Int32Array, boolean][] = [];
        for (let e = p; e !== -1 && !visto[e >> 1];) { visto[e >> 1] = 1; partes.push([l[e >> 1]!, (e & 1) === 1]); e = sigue[e ^ 1]!; }
        const r = new Int32Array(partes.reduce((s, [t]) => s + t.length, 0) - 2 * (partes.length - 1));
        let n = 0;
        for (const [t, alReves] of partes) for (let i = n ? 2 : 0; i < t.length; i += 2) { const j = alReves ? t.length - 2 - i : i; r[n++] = t[j]!; r[n++] = t[j + 1]!; }
        salida.push(r);
    };
    // Primero las puntas sueltas; lo que queda son vueltas cerradas.
    for (let i = 0; i < l.length; i++) if (!visto[i]) { if (sigue[2 * i] === -1) camina(2 * i); else if (sigue[2 * i + 1] === -1) camina(2 * i + 1); }
    for (let i = 0; i < l.length; i++) if (!visto[i]) camina(2 * i);
    return salida;
}

const QUIERE: Record<Esquema, Record<Parte, ReadonlySet<string>>> = {
    protomaps: { calles: new Set(["water", "landuse", "landcover", "roads", "boundaries", "places", "pois"]), casas: new Set(["buildings"]) },
    openmaptiles: { calles: new Set(["water", "waterway", "water_name", "landuse", "landcover", "park", "aeroway", "transportation", "transportation_name", "boundary", "place", "poi"]), casas: new Set(["building", "housenumber"]) },
};

/** Uno de los cuatro cuartos de una tesela: 0 o 1 hacia el este y hacia el sur. */
export type Cuarto = readonly [dx: number, dy: number];
const LADO = 4096, ORILLA = 64;

/**
 * `z` es el nivel de la tesela. Devuelve la tesela sin comprimir; vacía si no quedó nada que dibujar.
 * Con `cuarto`, las casas salen como si la tesela fuera de un nivel más: así se baja solo lo que se ve.
 */
export function adelgaza(b: Uint8Array, z: number, esquema: Esquema, parte: Parte = "calles", cuarto?: Cuarto): Uint8Array {
    const agua = new Grupos(), suelo = new Grupos(), vias = new Grupos(), rotulos = new Grupos(), limites = new Grupos(), casas: Int32Array[] = [], lugares: Forma[] = [], puntos: Forma[] = [], numeros: Forma[] = [], vistos = new Set<string>();
    // Una tesela ocupa 512 px o más: lo que no llega a 2 × 2 px no se dibuja. Los edificios se miran cuatro veces más de cerca.
    const quiere = QUIERE[esquema][parte];
    for (const c of capas(b, (n) => quiere.has(n))) {
        // Un píxel de la tesela. La 14 se mira hasta 32 veces más de cerca, así que esa va con todo su detalle.
        const PX = LADO / 512, cerca = z >= 14, afina = (px: number) => (cerca ? 0 : px * PX), n = nombrador(c), f = campos(c, "kind", "kind_detail", "class", "subclass", "ref", "shield_text", "is_link", "is_bridge", "is_tunnel", "brunnel", "ramp", "disputed", "admin_level", "maritime", "population_rank", "rank", "capital", "addr_housenumber", "housenumber", "service"), calle = nombradorDeCalle(c);
        for (let i = 0; i < c.figuras; i++) {
            c.lee(i);
            if (!c.trazos) continue;
            if (c.lado !== LADO) for (let j = 0; j < c.largo; j++) c.xy[j] = Math.round((c.xy[j]! * LADO) / c.lado);
            const k = f.kind() ?? f.class(), detalle = f.kind_detail() ?? f.subclass();
            switch (c.nombre) {
                case "water": case "waterway": case "water_name": {
                    if (k === "swimming_pool" || k === "fountain") break;
                    const mar = k === "ocean" || k === "sea" || k === "bay" || k === "strait";
                    if (c.tipo === AREA) agua.suma({ t: AREA, k: k === "ocean" ? 1 : 2, n: "" }, areas(c, (cerca ? 2 : 3) ** 2 * PX * PX, afina(0.4)));
                    else if (c.tipo === LINEA && c.nombre !== "water_name") agua.suma({ t: LINEA, k: k === "river" ? 3 : 4, n: z >= 11 ? n() : "" }, lineas(c, afina(0.4)));
                    else { const q = n(); if (q && (z >= 9 || mar)) agua.suma({ t: PUNTO, k: mar ? 1 : 2, n: q }, [medio(c)]); }
                    break;
                }
                case "landuse": case "landcover": case "park": case "aeroway": {
                    const s = c.nombre === "park" ? SUELO.bosque : (SUELO_DE.get(detalle) ?? SUELO_DE.get(k));
                    if (c.tipo === AREA && s) { suelo.suma({ k: s }, areas(c, (cerca ? 2 : 6) ** 2 * PX * PX, afina(1))); break; }
                    const v = VIA_DE.get(k);
                    if (c.tipo === LINEA && v === VIA.pista) vias.suma({ k: v, n: "", r: "", f: 0 }, lineas(c, afina(0.3)));
                    break;
                }
                case "roads": case "transportation": case "transportation_name": {
                    if (c.tipo !== LINEA || SOBRA.has(detalle) || SOBRA.has(f.service())) break;
                    const v = VIA_DE.get(detalle) ?? VIA_DE.get(k);
                    if (!v || z < VIA_DESDE[v]!) break;
                    const ruta = limpio(f.shield_text() ?? f.ref()), une = c.nombre === "transportation_name", nombre = z >= 12 && v <= VIA.sendero && !SIN_NOMBRE.has(detalle) ? calle() : "";
                    // Un número de ruta en una calle de barrio suele ser un código interno.
                    const r = v <= VIA.secundaria && ruta.length <= 8 ? ruta : "";
                    const enlace = f.is_link() === true || f.ramp() === 1 || f.ramp() === true || String(detalle).endsWith("_link");
                    const marca = (f.is_bridge() || f.brunnel() === "bridge" ? MARCA.puente : 0) | (f.is_tunnel() || f.brunnel() === "tunnel" ? MARCA.tunel : 0) | (enlace ? MARCA.enlace : 0);
                    const t = lineas(c, afina(0.3));
                    if (une) { if (nombre || r) rotulos.suma({ k: v, n: nombre, r, f: marca }, t); } else vias.suma({ k: v, n: nombre, r, f: marca }, t);
                    break;
                }
                case "boundaries": case "boundary": {
                    const nivel = entero(f.admin_level()), l = k === "country" || nivel === 2 ? 1 : k === "region" || nivel === 4 ? 2 : 0, d = f.disputed();
                    if (c.tipo === LINEA && l && f.maritime() !== 1 && (l === 1 || z >= 4)) limites.suma({ k: l, d: d === true || d === 1 || d === "yes" ? 1 : 0 }, lineas(c, afina(0.4)));
                    break;
                }
                case "places": case "place": {
                    const l = LUGAR_DE.get(k), q = n();
                    if (!l || !q || c.tipo !== PUNTO) break;
                    const capital = f.capital(), rango = f.population_rank() !== undefined ? entero(f.population_rank()) : l === 1 ? 20 : Math.max(0, (RANGO_DE.get(k) ?? 3) - Math.min(5, Math.floor(entero(f.rank(), 9) / 3)));
                    lugares.push({ tipo: PUNTO, p: { k: l, n: q, r: rango, c: capital === "yes" || capital === 2 ? 1 : capital === "4" || capital === 4 ? 2 : 0 }, trazos: [c.xy.slice(0, 2)] });
                    break;
                }
                case "pois": case "poi": {
                    // OpenMapTiles mete las consultas chicas dentro de «hospital».
                    const s = detalle === "clinic" ? undefined : (SERVICIO_DE.get(k) ?? SERVICIO_DE.get(detalle));
                    // Una referencia sin nombre no orienta a nadie; un hospital sí, aunque no lo traiga.
                    if (!s || z < 12 || (s > SERVICIO.policia && z < 14)) break;
                    const p = medio(c), q = n(), id = `${s} ${q} ${p[0]! >> 6} ${p[1]! >> 6}`;
                    if ((q || s <= SERVICIO.policia) && !vistos.has(id)) { vistos.add(id); puntos.push({ tipo: PUNTO, p: { k: s, n: q }, trazos: [p] }); }
                    break;
                }
                case "buildings": case "building": case "housenumber": {
                    const num = limpio(f.addr_housenumber() ?? f.housenumber());
                    if (c.tipo === PUNTO) { if (num && num.length <= 8) numeros.push({ tipo: PUNTO, p: { n: num }, trazos: copia(c) }); break; }
                    if (c.tipo === AREA && k !== "building_part") casas.push(...areas(c, PX * PX));
                    break;
                }
            }
        }
    }
    if (cuarto) { recorta(casas, cuarto); for (const f of numeros.splice(0)) { const l = [...f.trazos]; recorta(l as Int32Array[], cuarto, 0); if (l.length) numeros.push({ ...f, trazos: l }); } }
    const superficies = (g: Grupos) => g.lista.map(({ p, trazos }): Forma => ({ tipo: AREA, p, trazos }));
    const deAgua = agua.lista.map(({ p: { t, ...p }, trazos }): Forma => ({ tipo: Number(t), p, trazos: t === LINEA ? une(trazos) : trazos }));
    return junta(escribeCapa("agua", deAgua), escribeCapa("suelo", superficies(suelo)), escribeCapa("vias", unidas(vias)), escribeCapa("rotulos", unidas(rotulos)), escribeCapa("limites", unidas(limites)), escribeCapa("lugares", lugares.sort((x, y) => Number(y.p.r) - Number(x.p.r)).slice(0, MAX_LUGARES)), escribeCapa("puntos", puntos), escribeCapa("casas", casas.length ? [{ tipo: AREA, p: {}, trazos: casas }] : []), escribeCapa("numeros", numeros));
}

/** Deja lo que toca el cuarto y lo pasa a sus coordenadas. Un edificio va entero: el mapa corta al dibujar. */
function recorta(l: Int32Array[], [dx, dy]: Cuarto, orilla = ORILLA): void {
    const x0 = (dx * LADO) / 2, y0 = (dy * LADO) / 2, m = LADO / 2;
    let entra = false, n = 0;
    for (const t of l) {
        // Un hueco sigue la suerte de su anillo de afuera.
        if (t.length < 6 || areaDoble(t) > 0) {
            let ax = Infinity, ay = Infinity, bx = -Infinity, by = -Infinity;
            for (let i = 0; i < t.length; i += 2) { ax = Math.min(ax, t[i]!); bx = Math.max(bx, t[i]!); ay = Math.min(ay, t[i + 1]!); by = Math.max(by, t[i + 1]!); }
            entra = orilla ? bx >= x0 - orilla && by >= y0 - orilla && ax <= x0 + m + orilla && ay <= y0 + m + orilla : ax >= x0 && ay >= y0 && ax < x0 + m && ay < y0 + m;
        }
        if (entra) { const r = new Int32Array(t.length); for (let i = 0; i < t.length; i += 2) { r[i] = 2 * (t[i]! - x0); r[i + 1] = 2 * (t[i + 1]! - y0); } l[n++] = r; }
    }
    l.length = n;
}

/** Las líneas de cada grupo, cosidas y de la vía mayor a la menor. */
export const unidas = (g: Grupos): Forma[] => g.lista.map(({ p, trazos }): Forma => ({ tipo: LINEA, p, trazos: une(trazos) })).sort((x, y) => Number(x.p.k) - Number(y.p.k));

function medio(c: Capa): Int32Array {
    if (c.tipo === PUNTO) return c.xy.slice(0, 2);
    let x = 0, y = 0;
    const n = c.fines[0]!;
    for (let i = 0; i < n; i += 2) { x += c.xy[i]!; y += c.xy[i + 1]!; }
    return Int32Array.of(Math.round((2 * x) / n), Math.round((2 * y) / n));
}
/** Capas ya escritas, una tras otra: eso es una tesela. */
export function junta(...l: Uint8Array[]): Uint8Array {
    const r = new Uint8Array(l.reduce((s, x) => s + x.length, 0));
    let n = 0;
    for (const x of l) { r.set(x, n); n += x.length; }
    return r;
}
