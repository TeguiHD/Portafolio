/**
 * Cómo se parte un documento para poder buscar en él: frases, y pasajes de unas pocas frases que el modelo lee enteros. Todo son tramos
 * [de, a) sobre el texto de su página: así lo que se encuentra se puede marcar en su lugar.
 */
export interface Tramo { de: number; a: number }
export interface Pasaje extends Tramo { pagina: number }

/** Lo que se muestra y lo que lee el modelo: sin cortes de línea ni palabras partidas con guion. */
export const limpio = (t: string) => t.replace(/(\p{L})[-\u00ad]\s*\n?\s+(?=\p{Ll})/gu, (m, l: string) => (/\n/.test(m) || m.includes("\u00ad") ? l : m)).replace(/\u00ad/g, "").replace(/\s+/g, " ").trim();

const VINETA = /^\s*(?:[-–—•*▪◦]\s|\(?[a-zñ]\)\s|\d{1,3}\s?[.)°º-]|art(?:[íi]culo|\.)?\s*\d)/i;
/** Un texto cortado a lo ancho trae un salto en cada renglón: se dejan solo los que separan párrafos. No cambia el largo. */
export function parrafos(t: string): string {
    const limpia = t.replace(/\r\n?/g, (m) => (m.length === 2 ? " \n" : "\n")), l = limpia.split("\n");
    let sale = l[0] ?? "";
    for (let i = 1; i < l.length; i++) {
        const antes = l[i - 1]!, sigue = l[i]!, corta = !antes.trim() || !sigue.trim() || VINETA.test(sigue) || (/[.:;!?»")]\s*$/.test(antes) && /^\s*[\p{Lu}¿¡«"(\d]/u.test(sigue)) || (antes.trim().length < 45 && /^\s*[\p{Lu}¿¡«"]/u.test(sigue));
        sale += (corta ? "\n" : " ") + sigue;
    }
    return sale;
}

/** Donde el punto no termina la frase. */
const ABREVIA = /(?:\b(?:arts?|n[°ºo]s?|nros?|núms?|inc|sr|sra|srta|sres|dr|dra|prof|ing|etc|ej|p[áa]gs?|p|cap|vol|ed|fig|tel|av|avda|depto|vs|ee|uu|st|mr|mrs|no|cía|ltda|aprox|máx|mín)|\b\p{Lu})\.\s*$/iu;
const MUY_CORTA = 25, LARGA = 420;
const porPuntos = (t: string): string[] => t.match(/[^.!?\n]+(?:[.!?]+["»)]*\s*|\n+|$)/g) ?? [t];

export function frases(texto: string): Tramo[] {
    const trozos = typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter("es", { granularity: "sentence" }).segment(texto)].map((s) => s.segment) : porPuntos(texto);
    const sale: Tramo[] = []; let i = 0;
    for (const s of trozos) {
        const u = sale.at(-1), ya = u ? texto.slice(u.de, u.a) : "";
        // «Art. 67. Los trabajadores…» llega en tres pedazos: van juntos, salvo que haya un párrafo entre medio.
        if (u && ya.trim() && !/\n\s*$/.test(ya) && (ya.trim().length < MUY_CORTA || ABREVIA.test(ya))) u.a = i + s.length; else sale.push({ de: i, a: i + s.length });
        i += s.length;
    }
    // Una frase muy larga (una ley las tiene de media página) se parte en sus «;» y «:».
    return sale.flatMap((f) => {
        if (f.a - f.de <= LARGA) return [f];
        const p: Tramo[] = []; let de = f.de;
        for (const m of texto.slice(f.de, f.a).matchAll(/[;:]\s+/g)) { const fin = f.de + m.index + m[0].length; if (fin - de >= 120 && f.a - fin >= 60) { p.push({ de, a: fin }); de = fin; } }
        return [...p, { de, a: f.a }];
    }).map((f) => { const t = texto.slice(f.de, f.a), ini = t.length - t.trimStart().length; return { de: f.de + ini, a: f.de + t.trimEnd().length }; }).filter((f) => f.a > f.de);
}

const META = 600, TOPE = 1100, CORTO = 220;
const NUMERO_DE_HOJA = /^\W*(?:p[áa]g(?:ina|\.)?\s*)?\d{1,4}(?:\s*(?:de|\/)\s*\d{1,4})?\W*$/i;
const ARTICULO = /^\s*["“]?art(?:[íi]culo|\.)\s*\d/i;
/** Pasajes de unas pocas frases seguidas, sin cruzar de página ni juntar el final de un artículo con el comienzo de otro. */
export function pasajes(paginas: readonly string[]): Pasaje[] {
    const sale: Pasaje[] = [];
    paginas.forEach((texto, pagina) => {
        let va: Pasaje | null = null; const cerrar = () => { if (va && /[\p{L}\p{N}]{2}/u.test(texto.slice(va.de, va.a))) sale.push(va); va = null; };
        for (const f of frases(texto)) {
            if (NUMERO_DE_HOJA.test(texto.slice(f.de, f.a))) continue;
            // Una «frase» sin ningún punto (una tabla, un listado) se corta por largo.
            for (let de = f.de; de < f.a;) {
                let a = f.a; if (a - de > TOPE) { const e = texto.lastIndexOf(" ", de + TOPE); a = e > de + TOPE / 2 ? e : de + TOPE; }
                const v: Pasaje | null = va;
                if (v) { const largo = v.a - v.de, entre = texto.slice(v.a, de); if (largo + (a - de) > TOPE || largo >= META || (largo >= CORTO && entre.includes("\n")) || ARTICULO.test(texto.slice(de, a))) cerrar(); }
                if (va) (va as Pasaje).a = a; else va = { pagina, de, a };
                de = a; while (de < f.a && /\s/.test(texto[de]!)) de++;
            }
        }
        cerrar();
    });
    return sale;
}
