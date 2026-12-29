/**
 * Lo que hay debajo de lo que pasa: relieve, pendiente, árboles, gente, evacuación por tsunami y áreas protegidas.
 * Va entre la tierra y el agua del fondo, así que las calles y los nombres siguen encima. Qué significa cada valor: capas/terreno.json.
 */
import { abreGz } from "@/lib/abrir-gz";
import { leeMalla, repinta, type Malla, type Tono } from "../mallas";
import { cercaDe, proyecta } from "../mercator";
import { capas as abreCapas, type Capa as CapaVector } from "../mvt";
import { Tanda } from "./arranque";
import type { Lienzo, Pintura, Relleno, Vista } from "./lienzo";

export type Capa = "nada" | "relieve" | "pendiente" | "arboles" | "gente" | "tsunami" | "protegidas" | "relaves";
type Tema = "claro" | "oscuro";
type RGB = readonly [number, number, number];

const INE = { n: "INE, Censo 2024 (CC BY-SA 4.0)", url: "https://censo2024.ine.gob.cl/resultados/" }, COPERNICUS = { n: "Copernicus WorldDEM-30 © DLR y Airbus", url: "https://registry.opendata.aws/copernicus-dem/" };
export const CAPAS: { id: Capa; n: string; dice?: string; fuentes: { n: string; url: string }[] }[] = [
    { id: "nada", n: "Ninguno", fuentes: [] },
    { id: "relieve", n: "Relieve", fuentes: [COPERNICUS] },
    { id: "pendiente", n: "Pendiente", dice: "Que sea empinado no dice que se vaya a derrumbar.", fuentes: [COPERNICUS] },
    { id: "arboles", n: "Árboles", dice: "Satélite de 2021. Lo cosechado antes sale sin árboles.", fuentes: [{ n: "ESA WorldCover 2021", url: "https://esa-worldcover.org/en/data-access" }, { n: "CONAF", url: "https://geoportal.cl/geoportal/catalog/44125/catastros-de-uso-de-suelo-y-vegetacion" }] },
    { id: "gente", n: "Dónde vive la gente", dice: "Habitantes por km², censo de 2024.", fuentes: [INE, { n: "WorldPop", url: "https://www.worldpop.org/" }] },
    { id: "tsunami", n: "Evacuación por tsunami", dice: "Una costa sin marcar puede no tener plan: no quiere decir que esté a salvo. Los puntos de encuentro salen al acercarse.", fuentes: [{ n: "SENAPRED", url: "https://geoportal.cl/geoportal/catalog/35413/amenaza-por-tsunami" }] },
    { id: "protegidas", n: "Áreas protegidas", dice: "El límite legal es el del decreto.", fuentes: [{ n: "SBAP", url: "https://geoportal.sbap.gob.cl/" }] },
    { id: "relaves", n: "Depósitos de relaves", dice: "Estar en el catastro no dice si es seguro.", fuentes: [{ n: "SERNAGEOMIN, catastro 2026", url: "https://geoportal.cl/geoportal/catalog/44150/catastro-de-depositos-de-relaves" }] },
];
export const esCapa = (x: string | null): x is Capa => CAPAS.some((c) => c.id === x);

const mezcla = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * t)) as unknown as RGB;
const escalera = (p: readonly RGB[], t: number): RGB => { const k = Math.min(p.length - 2, Math.floor(t * (p.length - 1))); return mezcla(p[k]!, p[k + 1]!, t * (p.length - 1) - k); };
const NADA: Tono = [0, 0, 0, 0];
const TIERRAS: Record<Tema, RGB[]> = { claro: [[206, 190, 158], [164, 142, 106], [108, 88, 62], [54, 42, 32]], oscuro: [[64, 78, 98], [120, 122, 118], [184, 170, 136], [248, 234, 198]] };
const HABITADO: Record<Tema, RGB[]> = { claro: [[186, 190, 214], [128, 132, 190], [92, 70, 160], [58, 18, 96]], oscuro: [[62, 74, 120], [112, 98, 190], [204, 130, 210], [255, 226, 214]] };
/** Bosque nativo, plantación, mixto y otros árboles. */
const BOSQUE: Record<Tema, RGB[]> = { claro: [[24, 106, 72], [201, 122, 22], [120, 116, 40], [92, 102, 112]], oscuro: [[72, 190, 132], [240, 170, 78], [186, 186, 96], [206, 210, 216]] };
/** Tierras y no rojos en la pendiente: dice qué tan empinado es, no qué tan peligroso. */
const COLOR: Record<"sombra" | "pendiente" | "arboles" | "gente", (v: number, t: Tema) => Tono> = {
    sombra: (v, t) => { const d = (v - 8) / 7, claro = t === "claro"; return d < 0 ? [...(claro ? [38, 48, 66] as RGB : [2, 6, 16] as RGB), Math.round(255 * -d * (claro ? 0.62 : 0.72))] : [...(claro ? [255, 255, 255] as RGB : [150, 178, 214] as RGB), Math.round(255 * d * (claro ? 0.75 : 0.34))]; },
    pendiente: (v, t) => { const k = Math.max(0, (v - 2) / 13); return [...escalera(TIERRAS[t], k), v === 1 ? 0 : Math.round(255 * Math.min(0.78, 0.16 + k * 0.8))]; },
    arboles: (v, t) => { if (v === 1) return NADA; if (v === 14) return t === "claro" ? [92, 102, 112, 60] : [206, 210, 216, 45]; return [...BOSQUE[t][Math.floor((v - 2) / 3)]!, [110, 165, 215][(v - 2) % 3]!]; },
    gente: (v, t) => { if (v === 1) return NADA; const k = Math.min(1, (v - 2) / 17); return [...escalera(HABITADO[t], k), Math.round(255 * (v === 2 ? 0.14 : Math.min(0.92, 0.28 + k)))]; },
};
const css = (c: RGB) => `rgb(${c.join(" ")})`;
export const temaDe = (): Tema => (document.documentElement.dataset.tema === "claro" ? "claro" : "oscuro");
/** Lo que explica los colores: una escala o unas muestras. */
export function claveDe(c: Capa, t: Tema): { escala: string; marcas: string[] } | { muestras: [string, string][] } | null {
    if (c === "pendiente") return { escala: `linear-gradient(90deg, ${TIERRAS[t].map(css).join(", ")})`, marcas: ["3°", "42° o más"] };
    if (c === "gente") return { escala: `linear-gradient(90deg, ${HABITADO[t].map(css).join(", ")})`, marcas: ["1", "100", "10 mil o más"] };
    if (c === "arboles") return { muestras: [["Nativo", css(BOSQUE[t][0]!)], ["Plantación", css(BOSQUE[t][1]!)], ["Mixto", css(BOSQUE[t][2]!)], ["Otros", css(BOSQUE[t][3]!)]] };
    if (c === "tsunami") return { muestras: [["Se evacúa", TSUNAMI[t]], ["Punto de encuentro", ENCUENTRO[t]]] };
    return null;
}
const TSUNAMI: Record<Tema, string> = { claro: "#b0308a", oscuro: "#f08ad0" }, ENCUENTRO: Record<Tema, string> = { claro: "#0d6b3f", oscuro: "#6fe0a4" }, PROTEGIDA: Record<Tema, string> = { claro: "#2f6f4e", oscuro: "#7fd0a2" };

type Extension = "png" | "gz";
const url = (capa: string, z: number, x: number, y: number, e: Extension) => `/api/mapa/capa/${capa}/${z}/${x}/${y}.${e}`, MAX = 80, ESPERA = 10_000, LADO = 256;
const pareja = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Estas capas llegan hasta donde llega Chile con sus islas. Más allá no hay nada que pedir. */
const [OESTE, NORTE] = proyecta(-17.2, -113.3), [ESTE, SUR] = proyecta(-59.9, -66.2);
/** Qué teselas de nivel `z` se ven, y dónde queda el centro contado desde el Chile más cercano: el mapa da la vuelta al mundo. */
function aLaVista(m: Vista, W: number, H: number, z: number) {
    const n = 2 ** z, x = cercaDe(m.x, 0.3), a = W / 2 / m.escala, b = H / 2 / m.escala, k = (v: number) => Math.floor(v * n);
    return { n, x, x0: k(Math.max(OESTE, x - a)), x1: k(Math.min(ESTE, x + a)), y0: k(Math.max(NORTE, m.y - b)), y1: k(Math.min(SUR, m.y + b)) };
}

/** Cuánto falta de lo que está a la vista. Un hueco sin aviso se leería como «aquí no hay nada». */
export type Falta = "nada" | "bajando" | "falla";

/** Baja las teselas de una capa, las guarda y avisa cuando llegan. La que falla se vuelve a pedir, pero no antes de un rato. */
class Bodega<T> {
    private readonly t = new Map<string, { v?: T | null; falla?: boolean }>();
    private readonly tanda: Tanda;
    /** Se pone en cero al empezar a dibujar y se mira al terminar. */
    falta: Falta = "nada";
    constructor(private readonly capa: string, private readonly extension: Extension, private readonly abre: (r: Response) => Promise<T>, private readonly avisa: () => void) { this.tanda = new Tanda(avisa); }
    ve(z: number, x: number, y: number): T | null | undefined { return this.t.get(`${z}/${x}/${y}`)?.v; }
    pide(z: number, x: number, y: number): T | null | undefined {
        const k = `${z}/${x}/${y}`, ya = this.t.get(k);
        if (ya) { this.t.delete(k); this.t.set(k, ya); if (ya.v === undefined && this.falta !== "falla") this.falta = ya.falla ? "falla" : "bajando"; return ya.v; }
        if (this.falta === "nada") this.falta = "bajando";
        const n: { v?: T | null; falla?: boolean } = {};
        this.t.set(k, n);
        if (this.t.size > MAX) this.t.delete(this.t.keys().next().value!);
        this.tanda.sale();
        fetch(url(this.capa, z, x, y, this.extension)).then(async (r) => { if (!r.ok && r.status !== 404) throw new Error(String(r.status)); n.v = r.status === 200 ? await this.abre(r) : null; this.tanda.llega(); })
            .catch(() => { n.falla = true; this.tanda.llega(); setTimeout(() => { this.t.delete(k); this.avisa(); }, ESPERA); });
        return undefined;
    }
}

function malla(capa: keyof typeof COLOR, avisa: () => void, alFaltar: (f: Falta) => void): Relleno {
    let hoja: HTMLCanvasElement | undefined;
    const de = (t: Tema) => new Bodega<ImageBitmap>(capa, "png", async (r) => createImageBitmap(repinta(new Uint8Array(await r.arrayBuffer()), (v) => COLOR[capa](v, t))), avisa), bodegas: Partial<Record<Tema, Bodega<ImageBitmap>>> = {};
    return {
        sinVerde: capa !== "sombra",
        pinta(c, m, W, H) {
            const t = temaDe(), b = (bodegas[t] ??= de(t));
            b.falta = "nada";
            // En un teléfono se queda un poco más en el nivel anterior: así una pantalla no pide más teselas de las que se alcanzan a ver.
            const z = pareja(Math.floor(m.z + (m.w < 700 ? 0.2 : 0.5)), 4, 10), { n, x: mx, x0, x1, y0, y1 } = aLaVista(m, W, H, z), E = m.escala, w = (x1 - x0 + 1) * LADO, h = (y1 - y0 + 1) * LADO;
            if (w <= 0 || h <= 0) { alFaltar("nada"); return; }
            // Se juntan a su tamaño en una hoja aparte y la hoja se estira de una vez: estiradas una por una se les nota el borde.
            hoja ??= document.createElement("canvas");
            if (hoja.width !== w || hoja.height !== h) { hoja.width = w; hoja.height = h; }
            const g = hoja.getContext("2d")!;
            g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = false;
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                const im = b.pide(z, x, y), X = (x - x0) * LADO, Y = (y - y0) * LADO;
                if (im) g.drawImage(im, X, Y);
                else if (im === undefined) for (let k = 1; z - k >= 4; k++) { const u = b.ve(z - k, x >> k, y >> k); if (u) { const l = LADO >> k; g.drawImage(u, (x & ((1 << k) - 1)) * l, (y & ((1 << k) - 1)) * l, l, l, X, Y, LADO, LADO); break; } }
            }
            const e = E / n / LADO;
            c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "medium"; // con «high» se ve igual y pintar cuesta 73 ms en vez de 51 en un teléfono modesto
            c.drawImage(hoja, (x0 / n - mx) * E + W / 2, (y0 / n - m.y) * E + H / 2, w * e, h * e);
            c.restore();
            alFaltar(b.falta);
        },
    };
}

interface Zonas { area: Path2D; via: Path2D; puntos: [number, number][] }
/** De 0 a 1 dentro de la tesela. Las áreas no se cierran a mano: por qué, en calles.ts. */
function traza(l: CapaVector | undefined): Path2D {
    const p = new Path2D();
    for (let i = 0; l && i < l.figuras; i++) {
        l.lee(i);
        for (let t = 0, k = 0; t < l.trazos; t++) { p.moveTo(l.xy[k]! / l.lado, l.xy[k + 1]! / l.lado); for (k += 2; k < l.fines[t]!; k += 2) p.lineTo(l.xy[k]! / l.lado, l.xy[k + 1]! / l.lado); }
    }
    return p;
}
function puntosDe(l: CapaVector | undefined): [number, number][] {
    const p: [number, number][] = [];
    for (let i = 0; l && i < l.figuras; i++) { l.lee(i); for (let k = 0; k < l.largo; k += 2) p.push([l.xy[k]! / l.lado, l.xy[k + 1]! / l.lado]); }
    return p;
}
function zonas(capa: "tsunami" | "protegidas", zmin: number, zmax: number, avisa: () => void, alFaltar: (f: Falta) => void): Relleno {
    const b = new Bodega<Zonas>(capa, "gz", async (r) => { const l = new Map(abreCapas(await abreGz(r), (n) => n === "area" || n === "via" || n === "encuentro").map((k) => [k.nombre, k])); return { area: traza(l.get("area")), via: traza(l.get("via")), puntos: puntosDe(l.get("encuentro")) }; }, avisa);
    return {
        sinVerde: true,
        pinta(c, m, W, H) {
            b.falta = "nada";
            const z = pareja(Math.round(m.z), zmin, zmax), { n, x: mx, x0, x1, y0, y1 } = aLaVista(m, W, H, z), E = m.escala, L = E / n, t = temaDe(), puntos: [number, number][] = [];
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                let v = b.pide(z, x, y), k = 0;
                // Mientras llega se agranda la del nivel anterior.
                if (v === undefined) for (k = 1; z - k >= zmin; k++) { v = b.ve(z - k, x >> k, y >> k); if (v) break; }
                if (!v) continue;
                const X = (x / n - mx) * E + W / 2, Y = (y / n - m.y) * E + H / 2, q = 2 ** k;
                c.save(); c.beginPath(); c.rect(X, Y, L + 0.5, L + 0.5); c.clip(); c.translate(X - (x % q) * L, Y - (y % q) * L); c.scale(L * q, L * q);
                c.fillStyle = c.strokeStyle = capa === "tsunami" ? TSUNAMI[t] : PROTEGIDA[t];
                c.globalAlpha = capa === "tsunami" ? 0.55 : 0.36; c.fill(v.area, "evenodd");
                c.globalAlpha = 0.95; c.lineWidth = 1.8 / L / q; c.stroke(v.via);
                c.restore();
                if (!k) for (const [a, o] of v.puntos) puntos.push([X + a * L, Y + o * L]);
            }
            alFaltar(b.falta);
            c.save(); c.fillStyle = ENCUENTRO[t]; c.strokeStyle = m.tono("tierra"); c.lineWidth = 2;
            for (const [a, o] of puntos) { c.beginPath(); c.arc(a, o, 6, 0, 7); c.stroke(); c.fill(); }
            c.restore();
        },
    };
}

/** `alFaltar` se llama en cada dibujo: quien lo reciba no debe hacer nada si no cambió. */
export function rellenoDe(c: Capa, avisa: () => void, alFaltar: (f: Falta) => void): Relleno | null {
    if (c === "relieve") return malla("sombra", avisa, alFaltar);
    if (c === "pendiente" || c === "arboles" || c === "gente") return malla(c, avisa, alFaltar);
    return c === "tsunami" ? zonas("tsunami", 5, 12, avisa, alFaltar) : c === "protegidas" ? zonas("protegidas", 3, 10, avisa, alFaltar) : null;
}

/** Una malla que solo se consulta en un punto. */
const guardadas = new Map<string, Promise<Malla | null>>();
export const consulta = (capa: "altura" | "personas") => (z: number, x: number, y: number): Promise<Malla | null> => {
    const k = `${capa}/${z}/${x}/${y}`, ya = guardadas.get(k);
    if (ya) return ya;
    const p = fetch(url(capa, z, x, y, "png")).then(async (r) => { if (r.status === 200) return leeMalla(new Uint8Array(await r.arrayBuffer())); if (r.status === 204) return null; throw new Error(String(r.status)); });
    guardadas.set(k, p); p.catch(() => guardadas.delete(k));
    if (guardadas.size > 60) guardadas.delete(guardadas.keys().next().value!);
    return p;
};

export interface Relave { n: string; faena: string; comuna: string; estado: string; vol: number | null; la: number; lo: number }
/** Volumen autorizado: así lo publica el catastro. No es lo que hay depositado. */
const ORDEN = (v: number | null) => (v ? Math.log10(Math.max(1e4, v)) - 3 : 1);
export function pintaRelaves(l: readonly Relave[]): Pintura {
    return { bajo(c, m) {
        c.fillStyle = m.tono("marca"); c.strokeStyle = m.tono("tierra"); c.lineWidth = 1.5;
        for (const r of l) { const [x, y] = m.aPantalla(r.la, r.lo); if (x < -9 || y < -9 || x > m.w + 9 || y > m.h + 9) continue; const a = 2 + ORDEN(r.vol) * (m.z < 7 ? 0.7 : 1.2); c.beginPath(); c.rect(x - a, y - a, 2 * a, 2 * a); c.stroke(); c.fill(); }
    } };
}
/** El que quedó bajo el dedo, si hay. */
export function relaveEn(l: readonly Relave[], m: Lienzo, px: number, py: number): Relave | null {
    let mejor: Relave | null = null, d = 18;
    for (const r of l) { const [x, y] = m.aPantalla(r.la, r.lo), e = Math.hypot(x - px, y - py); if (e < d) { d = e; mejor = r; } }
    return mejor;
}
let relaves: Promise<Relave[]> | undefined;
export const traeRelaves = (): Promise<Relave[]> => (relaves ??= fetch("/mapa/relaves.json").then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return ((await r.json()) as [string, string, string, string, number | null, number, number][]).map(([n, faena, comuna, estado, vol, la, lo]) => ({ n, faena, comuna, estado, vol, la, lo })); }).catch((e: unknown) => { relaves = undefined; throw e; }));
