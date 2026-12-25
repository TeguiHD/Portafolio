/** Cómo se cita un estudio del sitio, en APA 7 y en BibTeX. La misma ficha sirve para las dos. */
export interface Cita { titulo: string; /** AAAA-MM-DD */ fecha: string; url: string }
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const partes = (f: string) => f.split("-").map(Number) as [number, number, number];

/** La fecha como la pide APA en español: «2026, 24 de diciembre». */
export const fechaApa = (f: string) => { const [a, m, d] = partes(f); return `${a}, ${d} de ${MESES[m - 1]}`; };
export const apa = (c: Cita) => `Lopetegui, N. (${fechaApa(c.fecha)}). ${c.titulo} devnico.cl. ${c.url}`;

/** Los signos que LaTeX lee como órdenes van escapados; las tildes no hacen falta (biber y BibTeX moderno leen UTF-8). */
const latex = (t: string) => t.replace(/[&%$#_]/g, "\\$&");
export function bibtex(c: Cita): string {
    const [a, m, d] = partes(c.fecha), clave = `lopetegui${a}${c.url.split("/").filter(Boolean).pop()!.replace(/[^a-z0-9]/gi, "")}`;
    return [`@online{${clave},`, "  author  = {Lopetegui, Nicoholas},", `  title   = {{${latex(c.titulo)}}},`, `  year    = {${a}},`, `  date    = {${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}},`,
        "  organization = {devnico.cl},", `  url     = {${c.url}},`, "  langid  = {spanish},", "}"].join("\n");
}
