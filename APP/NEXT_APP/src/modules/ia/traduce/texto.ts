/** Lo que «Traduce» hace con el texto antes y después del modelo: qué líneas se traducen, en qué orden y en qué idioma parece estar. */
export type Sentido = "es-en" | "en-es";
export const alReves = (s: Sentido): Sentido => (s === "es-en" ? "en-es" : "es-en");
export const IDIOMA: Record<Sentido, { de: string; a: string; lang: string; langSale: string }> = {
    "es-en": { de: "Español", a: "Inglés", lang: "es-CL", langSale: "en" }, "en-es": { de: "Inglés", a: "Español", lang: "en", langSale: "es-CL" },
};

/** Una línea del texto: su comienzo (sangría, viñeta o número de lista), que queda igual, y lo que se traduce (vacío si no hay nada que traducir). */
export interface Linea { antes: string; texto: string; despues: string }
const COMIENZO = /^(\s*(?:[-–—•*>]+|\d{1,3}[.)]|#{1,6})?\s*)([\s\S]*?)(\s*)$/;
/** Sin una letra no hay nada que traducir: líneas vacías, cifras, y los números y tiempos de un subtítulo (.srt o .vtt). */
const TIEMPO = /^\s*(?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}\s*-->/;
export function enLineas(texto: string): Linea[] {
    return texto.replace(/\r\n?/g, "\n").split("\n").map((l) => {
        if (!/\p{L}/u.test(l) || TIEMPO.test(l) || /^\s*WEBVTT\b/.test(l)) return { antes: l, texto: "", despues: "" };
        const m = COMIENZO.exec(l)!;
        return { antes: m[1]!, texto: m[2]!, despues: m[3]! };
    });
}
export const unir = (lineas: readonly Linea[], traducidas: readonly string[]) => lineas.map((l, i) => (l.texto ? `${l.antes}${traducidas[i] ?? ""}${l.despues}` : l.antes)).join("\n");

/** Grupos de líneas para el modelo: cortos, para que el texto vaya saliendo y un cambio lo pueda detener a medio camino. */
export function grupos(textos: readonly string[], largo = 500): { desde: number; hasta: number }[] {
    const g: { desde: number; hasta: number }[] = [];
    for (let i = 0, desde = 0, van = 0; i < textos.length; i++) {
        van += textos[i]!.length;
        if (van >= largo || i === textos.length - 1) { g.push({ desde, hasta: i + 1 }); desde = i + 1; van = 0; }
    }
    return g;
}

const ES = new Set("el la los las un una de del que y en es por para con no se lo su al como más pero muy está son hay mi me te le nos ya qué cómo cuándo dónde también".split(" "));
const EN = new Set("the of and to in is it for with on that this was are be have not you we they he she at from your my what when where how will can do does an or if please there".split(" "));
/** En qué idioma parece estar, por sus palabras más comunes. Con pocas o parejas, no se sabe. */
export function parece(texto: string): "es" | "en" | null {
    let es = 0, en = 0;
    for (const p of texto.toLowerCase().slice(0, 4000).match(/[\p{L}']+/gu) ?? []) { if (ES.has(p)) es++; if (EN.has(p)) en++; }
    return es + en < 3 ? null : es >= en * 2 ? "es" : en >= es * 2 ? "en" : null;
}
