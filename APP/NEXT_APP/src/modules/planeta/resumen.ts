/** Lo que cambió, en una línea por cosa y en una frase. Sale de las mismas cuentas que el detalle (tiras.ts): aquí solo se escribe corto. */
import { compara, pozosQueBajan, type Periodo } from "./lector/lector";
import { enAnio, num, type Dicho, type Id, type Tira } from "./tiras";

export interface Cambio { dif: number; /** Lo que va junto a la flecha. Vacío cuando se sabe si sube o baja, pero no cuánto. */ n: string; tono: "mal" | "bien" | "igual"; dice: string }
export interface Renglon { id: Id; n: string; /** Cómo es ahora; null si no se puede comparar. */ cifra: string | null; corta: string; /** Solo si la diferencia no cabe en lo que cambia de un año a otro. */ flecha?: Cambio }

export const NOMBRES: Record<Id, string> = { paisaje: "Paisaje", temperatura: "Temperatura", lluvia: "Lluvia", sismos: "Terremotos", pozos: "Pozos", agua: "Agua y hielo", fuego: "Incendios" };
/** Qué dirección daña. Más lluvia no es ni bueno ni malo. */
const MALO: Record<Exclude<Id, "paisaje">, { sube: Cambio["tono"]; baja: Cambio["tono"] }> = {
    temperatura: { sube: "mal", baja: "igual" }, lluvia: { sube: "igual", baja: "mal" }, sismos: { sube: "igual", baja: "igual" },
    pozos: { sube: "bien", baja: "mal" }, agua: { sube: "bien", baja: "mal" }, fuego: { sube: "mal", baja: "bien" },
};

export function renglon(t: Tira, d: Dicho): Renglon {
    const r: Renglon = { id: t.id, n: NOMBRES[t.id], cifra: null, corta: "" }, flecha = (dif: number, n: string): Cambio => ({ dif, n, tono: MALO[t.id as Exclude<Id, "paisaje">][dif > 0 ? "sube" : "baja"], dice: `${d.grande}.` });
    if (d.cambia === null || !d.usa) return r;
    if (t.id === "sismos") {
        const s = t.contados ? t.contados[7] : null, m = d.desde ?? 5, [, y] = d.usa;
        let k = 0;
        if (s) for (let a = y.de; a <= y.a; a++) k += enAnio(s, a) || 0;
        else k = t.sismos!.filter((x) => x.magnitud >= m && x.anio >= y.de && x.anio <= y.a).length;
        return { ...r, cifra: num(k), corta: `de ${num(m, m % 1 ? 1 : 0)} o más` };
    }
    if (t.id === "pozos") {
        const p = pozosQueBajan(t.pozos!, d.usa[1]), sube = p.suben * 2 > p.con;
        return { ...r, cifra: num(sube ? p.suben : p.bajan), corta: `de ${num(p.con)} ${sube ? "suben" : "bajan"}` };
    }
    const c = compara(t.serie, ...d.usa), dif = c.diferencia;
    if (t.id === "agua") return { ...r, cifra: d.cambia ? (dif > 0 ? "Más" : "Menos") : "Parecida", corta: "" };
    // La resta sale de las cifras a la vista, para que la cuenta calce.
    const re = (x: number) => Math.round(x * 10 ** t.decimales) / 10 ** t.decimales, grado = t.unidad === "°C" ? "°" : "", a = re(c.antes.valor), b = re(c.despues.valor), n = num(t.diferencia || a === b ? Math.abs(dif) : Math.abs(b - a), t.decimales);
    if (t.diferencia) return { ...r, cifra: d.cambia ? (dif > 0 ? "Más calor" : "Más frío") : "Parecida", corta: "", ...(d.cambia && { flecha: flecha(dif, `${n}${grado}`) }) };
    return { ...r, cifra: `${num(b, t.decimales)}${grado}`, corta: grado ? "" : t.unidad, ...(d.cambia && { flecha: flecha(dif, `${n}${grado}`) }) };
}

const LISTA = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} y ${l.at(-1)}`);
/** La respuesta. Solo entra lo que cambió de verdad, y de las épocas elegidas: lo del satélite compara otros años. */
export function respuesta(donde: string | null, l: readonly Renglon[], tiras: readonly Tira[], dichos: readonly Dicho[], antes: Periodo): string {
    const de = donde === null ? "En la Tierra" : /^\d|^Cerca/.test(donde) ? `${donde}:` : `En ${donde}`, contra = `que entre ${antes.de} y ${antes.a}`;
    const partes = l.flatMap((r, i): string[] => {
        if (!r.flecha || dichos[i]!.usa?.[0] !== antes || !["temperatura", "lluvia"].includes(r.id)) return [];
        const mas = r.flecha.dif > 0 ? "más" : "menos";
        return [r.id === "temperatura" ? `hace ${r.flecha.n.replace("°", "\u00a0°C")} ${mas}` : `llueven ${r.flecha.n}\u00a0mm ${mas} al año`];
    });
    if (partes.length) return `${de} ${LISTA(partes)} ${contra}.`;
    const sePudo = tiras.some((t, i) => (t.id === "temperatura" || t.id === "lluvia") && dichos[i]!.cambia === false);
    return sePudo ? `${de} la temperatura y la lluvia no muestran un cambio claro desde ${antes.de}–${antes.a}.` : `${de} no hay años suficientes para comparar el clima con ${antes.de}–${antes.a}.`;
}

export const LARGOS = [10, 20, 30] as const;
/** Con qué se puede comparar: una época por década, del mismo largo y sin tocar la de ahora. La más nueva va primero. */
export function epocasPara(largo: number, despues: Periodo, primero: number): Periodo[] {
    const l: Periodo[] = [];
    for (let de = Math.floor((despues.de - largo - 1) / 10) * 10 + 1; de >= primero; de -= 10) l.push({ de, a: de + largo - 1 });
    return l;
}
/** Al cambiar cuántos años se miran: los últimos, contra la época de ese largo que parte lo más cerca de la que había. */
export function conLargo(largo: number, antes: Periodo, cierre: number, primero: number): [Periodo, Periodo] {
    const despues = { de: cierre - largo + 1, a: cierre }, l = epocasPara(largo, despues, primero);
    return [l.reduce((m, p) => (Math.abs(p.de - antes.de) < Math.abs(m.de - antes.de) ? p : m), l[0]!), despues];
}
