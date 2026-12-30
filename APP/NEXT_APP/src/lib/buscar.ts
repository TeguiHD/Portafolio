/** Una entrada del buscador del sitio: título, línea de apoyo, dirección, grupo, otras palabras con que se la busca y `ya`, las que la ponen primera (una emergencia). */
export interface Entrada { t: string; q?: string; u: string; g: Grupo; k?: string; ya?: string }
export const GRUPOS = ["Herramientas", "Juegos", "Páginas", "Índice web chilena"] as const;
export type Grupo = (typeof GRUPOS)[number];
/** Como viaja: las ochocientas instituciones del índice no repiten su grupo, que sería la octava parte del archivo. */
export type Guardada = Omit<Entrada, "g"> & { g?: Grupo };

export const normalizar = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const palabras = (v: string) => normalizar(v).split(/[^a-z0-9]+/).filter(Boolean);
/** Las que no ayudan a encontrar nada, salvo que sean lo único escrito. */
const VACIAS = new Set(["a", "al", "con", "de", "del", "el", "en", "esta", "estoy", "la", "las", "lo", "los", "me", "mi", "se", "siento", "o", "para", "por", "que", "un", "una", "y"]);

/** ¿Están a un solo error de tecleo? Una letra cambiada, de más, de menos o dos vecinas al revés. Lineal en el largo. */
export function aUnError(a: string, b: string): boolean {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (i === a.length && i === b.length) return true;
    let x = a.length, y = b.length; while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
    const p = x - i, q = y - i;
    return Math.max(p, q) <= 1 || (p === 2 && q === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]);
}

export interface Preparada { e: Entrada; t: string[]; k: string[]; q: string[]; ya: string[]; todo: string }
export const preparar = (l: readonly Guardada[]): Preparada[] => l.map((x): Entrada => ({ ...x, g: x.g ?? "Índice web chilena" })).map((e) => ({ e, t: palabras(e.t), k: palabras(e.k ?? ""), q: palabras(e.q ?? ""), ya: palabras(e.ya ?? ""), todo: palabras(e.t).join(" ") }));

/** Lo que vale una palabra escrita en un campo: exacta, por su comienzo, por dentro o, si `perdona`, con un error de tecleo. */
function calce(p: string, campo: string[], perdona: boolean): number {
    let m = 0;
    for (const w of campo) {
        const v = w === p ? 1 : w.startsWith(p) ? 0.75 + (0.2 * p.length) / w.length : p.length > 2 && w.includes(p) ? 0.45
            : perdona && p.length > 3 && (aUnError(p, w) || (w.length > p.length && aUnError(p, w.slice(0, p.length)))) ? 0.4 : 0;
        if (v > m) m = v;
    }
    return m;
}

/**
 * Busca en todo el sitio. Cada palabra tiene que calzar en alguna parte; pesa más el título que las otras palabras y que la
 * línea de apoyo, y suma empezar igual que el título. El índice de instituciones cede ante el resto si calzan parecido.
 * Los errores de tecleo se perdonan solo cuando tal como está escrito no hay nada: si no, «suel» traía «shell».
 */
export function buscar(l: Preparada[], consulta: string, cuantos = 24): Entrada[] {
    const todas = palabras(consulta), utiles = todas.filter((p) => !VACIAS.has(p)), ps = utiles.length ? utiles : todas;
    if (!ps.length) return [];
    const frase = todas.join(" "), exactos = puntuar(l, ps, frase, false), sal = exactos.length ? exactos : puntuar(l, ps, frase, true);
    sal.sort((a, b) => b.v - a.v || a.i - b.i);
    // Lo que calza mucho peor que lo primero es ruido.
    return sal.filter((s) => s.v >= sal[0]!.v * 0.3).slice(0, cuantos).map((s) => s.e);
}
/** El título en trozos, con lo que calza con lo escrito marcado: así se ve por qué salió cada resultado. */
export function resaltar(titulo: string, consulta: string): { t: string; si: boolean }[] {
    // Una letra con tilde y sin ella miden lo mismo aquí: cada letra del título sigue en su lugar.
    const letras = [...titulo], plano = letras.map((l) => normalizar(l)[0] ?? " "), si = letras.map(() => false), todo = plano.join("");
    for (const p of palabras(consulta).filter((w) => !VACIAS.has(w))) for (let i = todo.indexOf(p); i >= 0; i = todo.indexOf(p, i + 1))
        if (p.length > 2 || i === 0 || !/[a-z0-9]/.test(todo[i - 1]!)) si.fill(true, i, i + p.length);
    const sal: { t: string; si: boolean }[] = [];
    letras.forEach((l, i) => { const u = sal.at(-1); if (u && u.si === si[i]) u.t += l; else sal.push({ t: l, si: si[i]! }); });
    return sal;
}
function puntuar(l: Preparada[], ps: string[], frase: string, perdona: boolean) {
    const sal: { e: Entrada; v: number; i: number }[] = [];
    l.forEach((x, i) => {
        let v = 0;
        for (const p of ps) { const c = Math.max(calce(p, x.t, perdona) * 10, calce(p, x.k, perdona) * 6, calce(p, x.q, perdona) * 3); if (!c) return; v += c; }
        v /= ps.length;
        if (x.todo === frase) v += 6; else if (x.todo.startsWith(frase)) v += 3;
        if (x.e.g === "Índice web chilena") v -= 1.5;
        // Quien escribe «incendio» puede tener uno al lado: qué hacer va antes que un estudio.
        if (ps.some((p) => p.length > 3 && x.ya.some((w) => w.startsWith(p)))) v += 12;
        sal.push({ e: x.e, v, i });
    });
    return sal;
}
