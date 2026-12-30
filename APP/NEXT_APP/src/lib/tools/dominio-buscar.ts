/** Búsquedas ya escritas para ver qué muestra Google de un sitio. Las hace quien visita, en Google: el sitio no pregunta nada. */
export interface Busqueda { que: string; para: string; url: string }
const tipos = (l: readonly string[]) => l.map((x) => `filetype:${x}`).join(" OR ");
export function busquedasDe(dominio: string): Busqueda[] {
    // Solo un nombre de dominio: nada que cambie la búsqueda.
    if (!/^(?=.{4,253}$)[\p{L}\d](?:[\p{L}\d.-]*[\p{L}\d])?$/u.test(dominio)) return [];
    const de = `site:${dominio}`;
    return ([
        ["Documentos", "PDF, Word y Excel que cualquiera puede bajar", `${de} (${tipos(["pdf", "docx", "doc", "xlsx", "xls", "csv"])})`],
        ["Copias y registros", "Respaldos y carpetas que quedaron abiertas", `${de} (intitle:"index of" OR ${tipos(["sql", "bak", "log"])})`],
        ["Entradas", "Paneles y páginas de ingreso", `${de} (inurl:admin OR inurl:login OR inurl:intranet)`],
        ["Quién te nombra", "Páginas de otros donde sale tu dominio", `"${dominio}" -${de}`],
    ] as const).map(([que, para, q]) => ({ que, para, url: `https://www.google.com/search?q=${encodeURIComponent(q)}` }));
}
