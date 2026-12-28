/**
 * Revisa los cambios que propone la IA antes de mostrarlos. Los cinco modelos que se probaron el 21-12-2026 agregaron
 * experiencia que el CV no tenía (Node.js, agentes de IA) aunque se les pidió no hacerlo: por eso ningún cambio pasa sin
 * este control. Un cambio se descarta si nombra una tecnología, una cifra o un nombre propio que no estén ya en el CV.
 */
import { detectar, nombreHabilidad, plano } from "./habilidades";
import type { CvParaCalce } from "./calce";

export type CampoCambio = "titulo" | "resumen" | "descripcion" | "logros";
export interface Cambio {
    id: string;
    /** «cv», «e0» (experiencia 0) o «p0» (proyecto 0). */
    donde: string;
    campo: CampoCambio;
    antes: string;
    despues: string;
    porque: string;
}
export interface Descartado { donde: string; motivo: string }

const texto = (v: unknown, max: number) => (typeof v === "string" ? v : Array.isArray(v) ? v.filter((x) => typeof x === "string").join("\n") : "")
    // eslint-disable-next-line no-control-regex -- se quitan justamente los caracteres de control
    .replace(/<[^>]*>/g, " ").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max);
/** Cifras con sentido: «300», «2 horas», «40 %». Los separadores de miles no cambian el número. */
const cifras = (t: string) => [...t.matchAll(/\d+(?:[.,]\d+)*/g)].map((m) => m[0].replace(/[.,](?=\d{3}\b)/g, "").replace(",", "."));
const PROPIO = /(?<![.!?¿¡:\n]\s|^)(?<![\p{L}\p{N}])\p{Lu}[\p{L}\p{N}]{2,}(?:\s+\p{Lu}[\p{L}\p{N}]+)*/gu;

/** El texto que hoy tiene ese campo, o null si no existe. */
export function campoActual(cv: CvParaCalce, donde: string, campo: string): string | null {
    if (donde === "cv") return campo === "titulo" ? cv.titulo : campo === "resumen" ? cv.resumen ?? "" : null;
    const m = /^([ep])(\d{1,2})$/.exec(donde);
    if (!m) return null;
    if (m[1] === "e") { const e = cv.experiencias[Number(m[2])]; return !e ? null : campo === "descripcion" ? e.descripcion ?? "" : campo === "logros" ? e.logros.join("\n") : null; }
    const p = cv.proyectos[Number(m[2])];
    return !p ? null : campo === "descripcion" ? p.descripcion ?? "" : null;
}

/** Lo que la IA escribe para la persona: las claves con que recibe cada parte («e0», «p1») se cambian por su nombre. */
export function sinClaves(t: string, cv: { experiencias: { empresa: string }[]; proyectos: { nombre: string }[] }): string {
    return t.replace(/\b([ep])(\d{1,2})\b/gi, (clave, que: string, n: string) => (que.toLowerCase() === "e" ? cv.experiencias[Number(n)]?.empresa : cv.proyectos[Number(n)]?.nombre) || clave);
}

/** De qué parte del CV se puede sacar lo que se escribe en ese campo: el resumen usa todo; una experiencia, solo lo suyo. */
function respaldo(cv: CvParaCalce, donde: string): string {
    const e = (x: CvParaCalce["experiencias"][number]) => [x.cargo, x.empresa, x.desde, x.hasta ?? "", x.descripcion ?? "", ...x.logros].join(". ");
    const p = (x: CvParaCalce["proyectos"][number]) => [x.nombre, x.descripcion ?? "", x.tecnologias.join(", ")].join(". ");
    const n = Number(donde.slice(1));
    if (donde.startsWith("e") && cv.experiencias[n]) return e(cv.experiencias[n]);
    if (donde.startsWith("p") && cv.proyectos[n]) return p(cv.proyectos[n]);
    return [cv.titulo, cv.resumen ?? "", ...cv.habilidades.map((s) => `${s.categoria}: ${s.items.join(", ")}`), ...cv.experiencias.map(e), ...cv.proyectos.map(p),
        ...cv.estudios.map((s) => `${s.titulo} ${s.institucion} ${s.area ?? ""}`), ...cv.certificaciones.map((c) => `${c.nombre} ${c.emisor ?? ""}`), ...cv.idiomas.map((i) => `${i.idioma} ${i.nivel}`)].join("\n");
}

/** null si el cambio es honesto; si no, qué fue lo que inventó. */
export function invento(cv: CvParaCalce, donde: string, despues: string, permitidas: { aniosCv: number; cargo: string; empresa: string }): string | null {
    const base = respaldo(cv, donde), sabe = new Set(detectar(base));
    const nuevas = detectar(despues).filter((id) => !sabe.has(id));
    if (nuevas.length) return `nombra ${nuevas.slice(0, 2).map(nombreHabilidad).join(" y ")}, que no está ${donde === "cv" ? "en tu CV" : "en esa parte de tu CV"}`;
    const mias = new Set(cifras(base));
    if (donde === "cv") for (const n of [Math.floor(permitidas.aniosCv), permitidas.aniosCv]) mias.add(String(n));
    const cifra = cifras(despues).find((n) => !mias.has(n));
    if (cifra) return `usa la cifra ${cifra}, que no sale en tu CV`;
    const bajo = plano(`${base} ${donde === "cv" ? `${permitidas.cargo}` : ""}`);
    if (permitidas.empresa.length > 2 && !bajo.includes(plano(permitidas.empresa)) && plano(despues).includes(plano(permitidas.empresa))) return "nombra a la empresa de la oferta dentro del CV";
    const propio = [...despues.matchAll(PROPIO)].map((m) => m[0]).find((n) => !plano(n).split(" ").every((w) => bajo.includes(w)));
    if (propio) return `nombra «${propio}», que no sale en tu CV`;
    return null;
}

/** Los cambios de la IA, ya revisados: los que se pueden ofrecer y los que se descartaron con su motivo. */
export function revisarCambios(crudos: unknown, cv: CvParaCalce, permitidas: { aniosCv: number; cargo: string; empresa: string }): { cambios: Cambio[]; descartados: Descartado[] } {
    const cambios: Cambio[] = [], descartados: Descartado[] = [], usados = new Set<string>();
    for (const c of Array.isArray(crudos) ? crudos.slice(0, 12) : []) {
        if (!c || typeof c !== "object") continue;
        const r = c as Record<string, unknown>, donde = String(r.donde ?? ""), campo = String(r.campo ?? "") as CampoCambio;
        const antes = campoActual(cv, donde, campo), despues = texto(r.despues, campo === "titulo" ? 120 : campo === "resumen" ? 1200 : 1600);
        if (antes === null || !despues || plano(antes) === plano(despues)) continue;
        // Primero lo inventado: aunque el campo ya tenga un cambio bueno, se avisa que la IA quiso agregar algo falso.
        const motivo = invento(cv, donde, despues, permitidas);
        if (motivo) { descartados.push({ donde, motivo }); continue; }
        if (usados.has(`${donde}.${campo}`)) continue;
        // Perder logros o la mitad del texto no es adaptar: es borrar.
        if (campo === "logros" && despues.split("\n").filter(Boolean).length < antes.split("\n").filter(Boolean).length) { descartados.push({ donde, motivo: "borraba logros" }); continue; }
        if (antes.length > 80 && despues.length < antes.length * 0.45) { descartados.push({ donde, motivo: "recortaba más de la mitad del texto" }); continue; }
        usados.add(`${donde}.${campo}`);
        cambios.push({ id: `c${cambios.length}`, donde, campo, antes, despues, porque: texto(r.porque, 220) });
    }
    return { cambios, descartados };
}
