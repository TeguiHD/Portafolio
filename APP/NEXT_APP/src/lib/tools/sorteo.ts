import { fechaHora } from "../fecha-hora";
import { enteroSeguro } from "./numeros";

/**
 * Elige `k` posiciones distintas de `0..n-1`, en el orden en que salen (1.º, 2.º…). Fisher-Yates parcial con
 * `enteroSeguro`: cada orden posible tiene la misma probabilidad y nadie sale dos veces.
 */
export function posicionesSinRepetir(n: number, k: number, azar: (max: number) => number = enteroSeguro): number[] {
    const total = Math.max(0, Math.floor(n));
    const cuantas = Math.max(0, Math.min(Math.floor(k), total));
    const pos = Array.from({ length: total }, (_, i) => i);
    for (let i = 0; i < cuantas; i++) {
        const j = i + azar(total - i);
        [pos[i], pos[j]] = [pos[j]!, pos[i]!];
    }
    return pos.slice(0, cuantas);
}

export const MAX_PARTICIPANTES = 1000;
const MAX_LARGO_NOMBRE = 100;

/** Un nombre por línea, o separados por coma, punto y coma o tabulación (una fila pegada desde una planilla). */
export function leerNombres(texto: string, sinRepetidos = false): string[] {
    const nombres = texto.split(/[\n,;\t]+/).map((n) => n.replace(/\s+/g, " ").trim().slice(0, MAX_LARGO_NOMBRE)).filter(Boolean);
    if (!sinRepetidos) return nombres.slice(0, MAX_PARTICIPANTES);
    // «ana» y «Ana » son la misma persona: se queda la primera forma escrita.
    const vistos = new Set<string>();
    return nombres.filter((n) => { const k = n.toLocaleLowerCase("es"); return vistos.has(k) ? false : (vistos.add(k), true); }).slice(0, MAX_PARTICIPANTES);
}

export function contarRepetidos(nombres: string[]): number {
    return nombres.length - new Set(nombres.map((n) => n.toLocaleLowerCase("es"))).size;
}

/** Baraja y reparte por turnos: los grupos quedan parejos, a lo más difieren en una persona. */
export function repartirEnGrupos(nombres: string[], cantidad: number, azar: (max: number) => number = enteroSeguro): string[][] {
    const total = Math.max(1, Math.min(Math.floor(cantidad), nombres.length));
    const grupos: string[][] = Array.from({ length: total }, () => []);
    posicionesSinRepetir(nombres.length, nombres.length, azar).forEach((p, i) => grupos[i % total]!.push(nombres[p]!));
    return grupos;
}

/** Cuántos grupos salen si cada uno lleva `porGrupo` personas: los que sobran arman un grupo más chico. */
export const gruposDe = (total: number, porGrupo: number): number => Math.max(1, Math.ceil(total / Math.max(1, Math.floor(porGrupo))));

/** `cuantos` números enteros distintos entre `desde` y `hasta` (los dos incluidos), en el orden en que salen. */
export function numerosAlAzar(desde: number, hasta: number, cuantos: number, azar: (max: number) => number = enteroSeguro): number[] {
    const [a, b] = desde <= hasta ? [desde, hasta] : [hasta, desde];
    const total = b - a + 1, k = Math.max(0, Math.min(Math.floor(cuantos), total));
    // Fisher-Yates parcial sin crear la lista completa: solo se anotan las posiciones que cambiaron.
    const movidas = new Map<number, number>(), salida: number[] = [];
    for (let i = 0; i < k; i++) {
        const j = i + azar(total - i);
        salida.push(a + (movidas.get(j) ?? j));
        movidas.set(j, movidas.get(i) ?? i);
    }
    return salida;
}

/** El acta de un sorteo en texto: cuándo fue, quiénes participaban y quién salió, para publicarla o guardarla. */
export function actaDeSorteo({ cuando, participantes, ganadores }: { cuando: Date; participantes: string[]; ganadores: string[] }): string {
    const fecha = fechaHora(cuando, { mes: "largo", semana: true, segundos: true, zona: "propia" });
    return [
        "Acta de sorteo", fecha, "",
        ganadores.length === 1 ? "Ganador" : `Ganadores, en el orden en que salieron (${ganadores.length})`,
        ...ganadores.map((g, i) => `${i + 1}. ${g}`), "",
        `Participantes (${participantes.length})`,
        ...participantes.map((p, i) => `${i + 1}. ${p}`), "",
        "Todas las entradas tenían la misma probabilidad. Se sorteó con el generador criptográfico del navegador en devnico.cl/herramientas/aleatorio.", "",
    ].join("\n");
}
