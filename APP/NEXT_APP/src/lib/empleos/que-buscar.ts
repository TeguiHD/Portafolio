import { plano } from "./habilidades";

/** Qué conviene buscar según el CV: el cargo que dice tener y las primeras tecnologías que pone. Nada que el CV no diga. */
export function queBuscar(cv: { titulo: string; habilidades: { items: string[] }[] }, maximo = 6): string[] {
    const cargos = cv.titulo.split(/\s*[|,/;·•–—]\s*|\s+-\s+|\s+y\s+/).map((t) => t.replace(/\(.*?\)/g, "").trim()).filter((t) => t.length >= 4 && t.length <= 40).slice(0, 2);
    // Una de cada grupo por vuelta: si no, saldrían solo lenguajes y nada de datos o de servidores.
    const grupos = cv.habilidades.map((h) => h.items.map((x) => x.replace(/\(.*?\)/g, "").trim()).filter((x) => x.length >= 2 && x.length <= 24 && x.split(/\s+/).length <= 3)), sueltas: string[] = [];
    for (let i = 0; i < 4; i++) for (const g of grupos) if (g[i]) sueltas.push(g[i]!);
    const vistas = new Set<string>();
    return [...cargos, ...sueltas].filter((t) => { const k = plano(t); if (vistas.has(k)) return false; vistas.add(k); return true; }).slice(0, maximo);
}
