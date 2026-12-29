/** Qué nombres se piden en cada nivel, con qué prioridad y con qué letra. Dónde caben lo decide ../rotulos; cómo se estampan, sellos.ts. */
import { SERVICIO, VIA } from "../clases";
import { formas, type Estilo, type Marco, type Medidas, type Pedido } from "../rotulos";
import type { Dibujo } from "./calles";

export type Tinta = "nombre" | "rio" | "apagado";
export interface Letra extends Estilo { fuente: string; tinta: Tinta; halo: number; mayuscula?: boolean }
/** Dos lugares de igual nombre a menos de esto se toman por el mismo. */
const UNA = 300;
/** Nada baja de 12 px. La letra angosta de las calles deja entrar nombres largos sin achicarlos. */
export const LETRAS: Readonly<Record<string, Letra>> = {
    pais: { alto: 15, aire: 8, separa: UNA, fuente: "700 13px", tinta: "nombre", halo: 3.5, mayuscula: true },
    region: { alto: 14, aire: 10, separa: UNA, fuente: "500 12px", tinta: "apagado", halo: 3, mayuscula: true },
    capital: { alto: 17, aire: 6, separa: UNA, fuente: "750 15px", tinta: "nombre", halo: 4 },
    ciudad: { alto: 16, aire: 6, separa: UNA, fuente: "650 14px", tinta: "nombre", halo: 3.5 },
    pueblo: { alto: 15, aire: 5, separa: UNA, fuente: "550 12.5px", tinta: "nombre", halo: 3.5 },
    barrio: { alto: 14, aire: 7, separa: UNA, fuente: "600 12px", tinta: "apagado", halo: 3.5, mayuscula: true },
    agua: { alto: 15, aire: 6, separa: UNA, fuente: "italic 500 13px", tinta: "rio", halo: 2 },
    rio: { alto: 14, aire: 3, separa: 520, fuente: "italic 500 12.5px", tinta: "rio", halo: 2 },
    avenida: { alto: 15, aire: 3, separa: 330, fuente: "650 condensed 13.5px", tinta: "nombre", halo: 3.5 },
    calle: { alto: 14, aire: 2.5, separa: 330, fuente: "600 condensed 13px", tinta: "nombre", halo: 3.5 },
    avenidaCerca: { alto: 17, aire: 4, separa: 380, fuente: "650 condensed 16px", tinta: "nombre", halo: 4 },
    calleCerca: { alto: 16, aire: 3, separa: 380, fuente: "600 condensed 15px", tinta: "nombre", halo: 4 },
    ruta: { alto: 15, aire: 4, separa: 430, fuente: "700 condensed 12px", tinta: "nombre", halo: 0 },
    servicio: { alto: 14, aire: 2, separa: 90, fuente: "600 12px", tinta: "nombre", halo: 3.5 },
    referencia: { alto: 14, aire: 4, separa: UNA, fuente: "500 12px", tinta: "apagado", halo: 3.5 },
    numero: { alto: 13, aire: 3, separa: 40, fuente: "500 condensed 12px", tinta: "apagado", halo: 3 },
};
/** Lado de un ícono en píxeles. */
export const ICONO = 18;

/** Desde qué nivel se escribe el nombre de cada clase de vía, y cuánto pesa frente a las demás. */
const VIAS: Readonly<Record<number, readonly [desde: number, peso: number]>> = {
    [VIA.autopista]: [12, 390], [VIA.troncal]: [12, 385], [VIA.primaria]: [12.5, 380], [VIA.secundaria]: [13, 360], [VIA.terciaria]: [14, 340], [VIA.calle]: [14.7, 250],
    [VIA.peatonal]: [15.3, 240], [VIA.servicio]: [15.7, 180], [VIA.sendero]: [16.7, 60],
};
/** Lo mismo para los puntos: los servicios de emergencia primero, y desde más lejos. Van antes que las calles, que pueden correr su nombre por la línea. */
const PUNTOS: Readonly<Record<number, readonly [desde: number, peso: number, conNombre: number]>> = {
    [SERVICIO.hospital]: [13.5, 475, 15], [SERVICIO.bomberos]: [14.5, 470, 15.5], [SERVICIO.policia]: [14.5, 465, 15.5], [SERVICIO.estacion]: [14.5, 395, 15.5], [SERVICIO.parque]: [15.5, 230, 0], [SERVICIO.colegio]: [16.5, 130, 0],
};
/** El país del sitio no se queda sin nombre por falta de lugar. */
const NUESTRO = "Chile";
/** Una tesela puesta en la pantalla: su esquina y cuántos píxeles mide cada unidad. `solo`: es de más lejos, y de ella se toman los puntos de ese cuadro. */
export interface Puesta { d: Dibujo; x: number; y: number; s: number; solo?: Marco }

export function pedidosDe(l: readonly Puesta[], casas: readonly Puesta[], z: number, area: Marco): Pedido[] {
    const p: Pedido[] = [], cerca = z >= 17.3 ? "Cerca" : "";
    let [x0, y0, x1, y1] = area;
    const punto = (e: string, n: string, peso: number, x: number, y: number, mas?: Partial<Pedido>) => { if (x > x0 && y > y0 && x < x1 && y < y1) p.push({ textos: [LETRAS[e]!.mayuscula ? n.toLocaleUpperCase("es") : n], e, peso, x, y, ...mas }); };
    for (const { d, x, y, s, solo } of l) {
        [x0, y0, x1, y1] = solo ? [Math.max(area[0], solo[0]), Math.max(area[1], solo[1]), Math.min(area[2], solo[2]), Math.min(area[3], solo[3])] : area;
        for (const g of d.lugares) {
            const X = x + g.x * s, Y = y + g.y * s;
            // De lejos mandan los países. Su nombre puede correrse un poco, pero no tanto que caiga en el de al lado.
            if (g.k === 1) { if (z < 7.5) punto("pais", g.n, (z < 5 ? 1000 : 700) + (g.n === NUESTRO ? 100 : g.r), X, Y, { corre: z < 2 ? 0 : z < 3.5 ? 8 : 17 }); }
            else if (g.k === 2) { if (z >= 5 && z < 8.5) punto("region", g.n, 300, X, Y); }
            else if (g.k === 4) { if (z >= 12.5 && z < 16.5) punto("barrio", g.n, 300 + g.r, X, Y); }
            // De cerca, el nombre de la ciudad ya no dice nada y taparía las calles. Una capital puede correrse un poco: si no, Santiago borra a Valparaíso.
            else if (z < (g.r >= 11 ? 13.6 : g.r >= 8 ? 14.6 : 16)) punto(g.c === 1 || g.r >= 13 ? "capital" : g.r >= 10 ? "ciudad" : "pueblo", g.n, 500 + g.r * 10 + (g.c === 1 ? 300 : g.c ? 15 : 0), X, Y, g.c === 1 ? { corre: 14, alLado: 16 } : g.c ? { corre: 7 } : undefined);
        }
        for (const g of d.aguas) if (g.k === 1 ? z < 9 : z >= 9.5) punto("agua", g.n, g.k === 1 ? 420 : 280, x + g.x * s, y + g.y * s);
        for (const g of d.puntos) {
            const [desde, peso, conNombre] = PUNTOS[g.k] ?? [99, 0, 0];
            if (z < desde) continue;
            if (conNombre) punto("servicio", z >= conNombre ? g.n : "", peso, x + g.x * s, y + g.y * s, { icono: { k: g.k, lado: ICONO } }); else punto("referencia", g.n, peso, x + g.x * s, y + g.y * s);
        }
        // Agrandadas, las líneas de lejos no calzan con las calles de al lado: sin nombre.
        if (solo) continue;
        /** ¿Alcanza a entrar en lo que se dibuja, y es más larga que la más corta de las palabras? */
        const entra = ({ caja: b, largo }: { caja: Marco; largo: number }) => largo * s > 20 && x + b[2] * s > x0 && x + b[0] * s < x1 && y + b[3] * s > y0 && y + b[1] * s < y1;
        for (const v of d.lineas) {
            const [desde, peso] = VIAS[v.k] ?? [99, 0], conNombre = v.n && z >= desde, conRuta = v.r && !v.f && v.k <= VIA.secundaria && z >= (v.k === VIA.autopista ? 7 : v.k <= VIA.primaria ? 9 : 11);
            if ((!conNombre && !conRuta) || !entra(v)) continue;
            if (conNombre) p.push({ x, y, s, linea: v.xy, largo: v.largo, textos: formas(v.n), e: (v.k <= VIA.secundaria ? "avenida" : "calle") + cerca, peso });
            if (conRuta) p.push({ x, y, s, linea: v.xy, largo: v.largo, textos: [v.r.split(";")[0]!.trim()], e: "ruta", peso: peso - 60, derecho: true });
        }
        if (z >= 12) for (const v of d.rios) if (entra(v)) p.push({ x, y, s, linea: v.xy, largo: v.largo, textos: [v.n], e: "rio", peso: 260 });
    }
    [x0, y0, x1, y1] = area;
    if (z >= 17.6) for (const { d, x, y, s } of casas) for (const g of d.numeros) punto("numero", g.n, 50, x + g.x * s, y + g.y * s);
    return p;
}

/** Cuánto mide cada texto con la letra de verdad. Medir es caro: se guarda. */
export class Regla implements Medidas {
    /** Por estilo y texto. Se pregunta miles de veces al ubicar: juntar los dos en una sola clave costaba más que buscarla. */
    private readonly anchos = new Map<string, Map<string, number>>();
    private cuantos = 0;
    constructor(private readonly c: CanvasRenderingContext2D, private readonly familia: string) {}
    olvida(): void { this.anchos.clear(); this.cuantos = 0; }
    fuente(e: string): string { return `${LETRAS[e]!.fuente} ${this.familia}`; }
    ancho(t: string, e: string): number {
        let a = this.anchos.get(e)?.get(t);
        if (a !== undefined) return a;
        if (++this.cuantos > 6000) this.olvida();
        const f = this.fuente(e);
        if (this.c.font !== f) this.c.font = f;
        a = this.c.measureText(t).width;
        let de = this.anchos.get(e);
        if (!de) this.anchos.set(e, (de = new Map()));
        de.set(t, a);
        return a;
    }
    letras(t: string, e: string): { t: string; x: number }[] {
        const r: { t: string; x: number }[] = [];
        let s = "";
        for (const q of t) { r.push({ t: q, x: s ? this.ancho(s, e) : 0 }); s += q; }
        r.push({ t: "", x: this.ancho(t, e) });
        return r;
    }
}
