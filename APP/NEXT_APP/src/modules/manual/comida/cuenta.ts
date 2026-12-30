import datos from "./alimentos.json" with { type: "json" };

/** Por 100 gramos de lo que se come: calorías, proteína, carbohidratos, grasa y fibra en gramos; calcio, hierro y vitamina C en miligramos. Vacío es «sin dato», nunca cero. */
export type Valores = readonly (number | null)[];
export interface Comida { nombre: string; grupo: string; v: Valores; mesa: boolean; despensa: boolean; medida: string; kilos: number }
export const COMIDAS: readonly Comida[] = (datos as [string, [string, number, (number | null)[], string, string?, number?][]][]).flatMap(([grupo, l]) =>
    l.map(([nombre, , v, uso, medida, kilos]) => ({ nombre, grupo, v, mesa: uso !== "d", despensa: uso !== "m", medida: medida ?? "Kilos", kilos: kilos ?? 1 })));
export const NUTRIENTES = [["Calorías", ""], ["Proteína", "g"], ["Carbohidratos", "g"], ["Grasa", "g"], ["Fibra", "g"], ["Calcio", "mg"], ["Hierro", "mg"], ["Vitamina C", "mg"]] as const;

/** Lo que el Programa Mundial de Alimentos y ACNUR planifican por persona al comienzo de una emergencia, y cuánto de esa energía tiene que venir de proteína y de grasa. */
export const POR_DIA = 2100, DE_PROTEINA = 0.1, DE_GRASA = 0.17;
/** Valores diarios de la FDA para mayores de 4 años: fibra (g), calcio, hierro y vitamina C (mg). Bajo la mitad se dice que falta. */
export const DIARIO: Readonly<Record<number, number>> = { 4: 28, 5: 1300, 6: 18, 7: 90 };
/** Una comida y cuánto hay, en su medida: kilos, litros o unidades. */
export type Tengo = readonly [nombre: string, cuanto: number];
export interface Cuenta { calorias: number; dias: number; faltan: number[] }

const busca = (nombre: string) => COMIDAS.find((c) => c.despensa && c.nombre === nombre);
export function cuenta(tengo: readonly Tengo[], personas: number): Cuenta {
    const hay = tengo.flatMap(([n, cuanto]) => { const c = busca(n); return c && cuanto > 0 ? [{ c, x: cuanto * c.kilos * 10 }] : []; });
    const calorias = hay.reduce((s, { c, x }) => s + c.v[0]! * x, 0);
    if (!calorias) return { calorias: 0, dias: 0, faltan: [] };
    const total = (k: number) => hay.reduce((s, { c, x }) => s + (c.v[k] ?? 0) * x, 0);
    // Si de lo que más hay no se sabe cuánto trae, no se dice que falta.
    const sinDato = (k: number) => hay.reduce((s, { c, x }) => s + (c.v[k] === null ? c.v[0]! * x : 0), 0) > calorias / 2;
    const cubre: [number, number][] = [[1, (total(1) * 4) / calorias / DE_PROTEINA], [3, (total(3) * 9) / calorias / DE_GRASA], ...Object.entries(DIARIO).map(([k, d]): [number, number] => [Number(k), sinDato(Number(k)) ? 1 : (2 * total(Number(k)) * POR_DIA) / calorias / d])];
    return { calorias, dias: calorias / (POR_DIA * Math.max(1, personas)), faltan: cubre.filter(([, c]) => c < 1).sort((a, b) => a[1] - b[1]).map(([k]) => k) };
}

/** Hacia abajo: mejor que sobre un día a que falte. */
export function enDias(dias: number): string {
    const d = Math.floor(dias + 1e-9);
    return d < 1 ? "menos de un día" : d === 1 ? "un día" : `${new Intl.NumberFormat("es-CL").format(d)}\u00a0días`;
}

/** Las que más traen, para saber qué conseguir. Ni pan ni dulces, salvo cuando falta grasa: ahí lo primero es el aceite. */
export const TRAEN: Readonly<Record<number, readonly string[]>> = Object.fromEntries([1, 3, 4, 5, 6, 7].map((k) => {
    const l = COMIDAS.filter((c) => c.despensa && c.v[k] !== null && (k === 3 || !/^(Pan|Aceite)/.test(c.grupo))).sort((a, b) => b.v[k]! - a.v[k]!), ya = new Set<string>();
    return [k, l.map((c) => c.nombre.split(",")[0]!).filter((n) => { const p = n.split(" ")[0]!; return !ya.has(p) && !!ya.add(p); }).slice(0, 4)];
}));
