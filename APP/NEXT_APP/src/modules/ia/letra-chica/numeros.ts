/**
 * Los números de un contrato, que vienen escritos de cualquier forma: «45 horas», «cuarenta y cinco (45) horas», «diez horas y media», «un veinte
 * por ciento», «20 U.F.». Todo se busca en el texto plano (minúsculas, sin tildes), que mide lo mismo que el original: los lugares calzan.
 */
export type Unidad = "hora" | "minuto" | "dia" | "semana" | "mes" | "ano" | "por ciento" | "uf";
export interface Cantidad { valor: number; unidad: Unidad; de: number; a: number }

/** Minúsculas y sin tildes, letra por letra: no cambia el largo. */
export const plano = (t: string): string => { let s = ""; for (const c of t) { const p = c.normalize("NFD")[0]!.toLowerCase(); s += p.length === c.length ? p : c; } return s; };

const SUELTOS: Record<string, number> = {
    un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
    treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, media: 0.5, medio: 0.5,
};
const PALABRA = Object.keys(SUELTOS).sort((a, b) => b.length - a.length).join("|"), NUMERO = String.raw`(?:(?<![\d:])\d+(?:[.,]\d+)?|\b(?:${PALABRA})\b(?:\s+y\s+(?:${PALABRA})\b|\s+(?:${PALABRA})\b)*)`;
const UNIDADES: [Unidad, string][] = [
    ["hora", String.raw`horas?|hrs?\b\.?`], ["minuto", String.raw`minutos?|min\b\.?`], ["dia", String.raw`dias?`], ["semana", String.raw`semanas?`], ["mes", String.raw`mes(?:es)?`], ["ano", String.raw`anos?`],
    ["por ciento", String.raw`por\s*ciento|%`], ["uf", String.raw`unidad(?:es)?\s+de\s+fomento|u\.?\s?f\b\.?`],
];
const UNIDAD = UNIDADES.map(([, r]) => `(${r})`).join("|");
// «cuarenta y cinco (45) horas», «30 (treinta) días»: entre el número y su unidad puede venir el mismo número repetido.
const CANTIDAD = new RegExp(String.raw`(${NUMERO})\s*(?:\(\s*${NUMERO}\s*(?:%|por ciento)?\s*\)\s*|,?\s*-\s*)?(?:${UNIDAD})(?![a-z])(\s+y\s+(?:media|medio)\b)?`, "g");

/** El valor de un número escrito con cifras o con palabras: «45», «cuarenta y cinco», «ciento veinte». */
export function valorDe(t: string): number {
    if (/^\d/.test(t)) return Number(t.replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
    return t.split(/\s+/).reduce((s, p) => s + (SUELTOS[p] ?? 0), 0);
}

export function cantidades(p: string): Cantidad[] {
    const sale: Cantidad[] = [];
    for (const m of p.matchAll(CANTIDAD)) {
        const cual = m.slice(2, 2 + UNIDADES.length).findIndex((x) => x !== undefined);
        const base = valorDe(m[1]!), antes = p.slice(Math.max(0, m.index - 28), m.index); if (!(base > 0)) continue;
        // «hasta las 18 horas» y «de 9 a 18.00 horas» son horas del reloj, no una cantidad.
        if (UNIDADES[cual]![0] === "hora" && base <= 24 && (/^\d{1,2}\.\d{2}$/.test(m[1]!) || /\blas\s+$|\d\s*(?:h(?:oras?|rs?\.?)?)?\s*(?:a|y|hasta)\s+$/.test(antes))) continue;
        sale.push({ valor: base + (m[2 + UNIDADES.length] ? 0.5 : 0), unidad: UNIDADES[cual]![0], de: m.index, a: m.index + m[0].length });
    }
    for (const m of p.matchAll(/\b(tres cuartos|cuarto) de hora\b/g)) sale.push({ valor: m[1] === "cuarto" ? 15 : 45, unidad: "minuto", de: m.index, a: m.index + m[0].length });
    // «media hora» y «hora y media» dichas sin número.
    for (const m of p.matchAll(/(?<!\b(?:una?|\d|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\s+)\bhora\s+y\s+media\b/g)) sale.push({ valor: 1.5, unidad: "hora", de: m.index, a: m.index + m[0].length });
    return sale.sort((a, b) => a.de - b.de);
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const FECHA = new RegExp(String.raw`(\d{1,2}|\b(?:${PALABRA})(?:\s+y\s+(?:${PALABRA}))?|\bprimero)\s*°?\s+de\s+(${MESES.join("|")}|setiembre)(?:\s+(?:de|del)(?:\s+ano)?\s+(20\d\d|dos mil [a-z]+(?:\s+y\s+[a-z]+)?))?|\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d\d)\b`, "g");
/** Las fechas del texto. A una sin año se le pone el de la siguiente que lo diga («del 1 de enero al 31 de diciembre de 2026»). */
export function fechas(p: string): Date[] {
    const f = [...p.matchAll(FECHA)].map((m) => {
        if (m[4]) return { d: +m[4], m: +m[5]! - 1, a: +m[6]! };
        const a = m[3] ? (/^\d/.test(m[3]) ? +m[3] : 2000 + valorDe(m[3].replace(/^dos mil\s+/, ""))) : 0;
        return { d: m[1] === "primero" ? 1 : valorDe(m[1]!), m: m[2] === "setiembre" ? 8 : MESES.indexOf(m[2]!), a };
    });
    for (let i = f.length - 1; i >= 0; i--) if (!f[i]!.a) f[i]!.a = f[i + 1]?.a ?? f[i - 1]?.a ?? 0;
    return f.filter((x) => x.a && x.m >= 0 && x.m < 12 && x.d >= 1 && x.d <= 31).map((x) => new Date(x.a, x.m, x.d));
}

/** Los tramos de hora del reloj («de 9:00 a 18:30 horas», «de 9 de la mañana a 2 de la tarde», «se entra a las 8:00 y se sale a las 17:00»), en minutos. */
export function horarios(p: string): { de: number; a: number; lugar: number }[] {
    const PARTE = String.raw`(?:\s*(?:de|en) la (manana|tarde|noche)|\s*([ap])\.?\s?m\b\.?)?`, H = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*(?:h(?:oras?|rs?\.?)?\b)?${PARTE}`;
    const tramo = new RegExp(String.raw`(?:\bde|\bdesde|\bentre|\by de)\s+(?:las?\s+)?${H}\s*(?:a|hasta|y)\s+(?:las?\s+)?${H}`, "g"), entrada = new RegExp(String.raw`(?:entra(?:da)?|ingres[ao]|inici[ao]|parte)\w*[^.;\d]{0,20}${H}[^.;\d]{0,40}(?:sal[ei]|salida|termin|hasta)\w*[^.;\d]{0,20}${H}`, "g");
    const minutos = (h: string, m: string | undefined, dia?: string, am?: string) => (+h % 24 + (+h < 12 && (dia === "tarde" || dia === "noche" || am === "p") ? 12 : 0)) * 60 + +(m ?? 0);
    return [...p.matchAll(tramo), ...p.matchAll(entrada)].filter((m) => m[2] || m[6] || m[3] || m[7] || m[4] || m[8] || /\bh(?:oras?|rs?)?\b/.test(m[0])) // «de 15 a 20 días» no es un horario: tiene que traer minutos, o decir «horas» o «de la tarde».
        .map((m) => ({ de: minutos(m[1]!, m[2], m[3], m[4]), a: minutos(m[5]!, m[6], m[7], m[8]), lugar: m.index })).filter((x) => x.a > x.de && x.a - x.de >= 60).sort((x, y) => x.lugar - y.lugar);
}
