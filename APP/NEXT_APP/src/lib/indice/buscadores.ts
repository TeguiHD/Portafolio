/**
 * Lo que un buscador muestra de cada ficha del índice. El nombre de la institución va primero y entero: es lo que la gente
 * busca. Google corta los títulos cerca de los 60 caracteres, así que el resto se acorta según lo que quede.
 */
import type { Sitio, SitioMedido } from "./calculos";

const CABE = 60;

export function tituloFicha(nombre: string, conSitio: boolean): string {
    const finales = conSitio ? [": nota de su sitio web | devnico.cl", ": nota de su sitio web", ": nota de su web", ": nota web"] : [" en el Índice de la Web Chilena", ": sin sitio web"];
    return nombre + (finales.find((f) => nombre.length + f.length <= CABE) ?? finales[finales.length - 1]!);
}

export function descripcionFicha(s: SitioMedido, nota: number, edicion: string): string {
    const dominio = s.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    const base = `${dominio} tiene nota ${nota} de 100 en ${edicion}`;
    const detalles = [`: velocidad, accesibilidad, buscadores, seguridad y correo, con qué arreglar primero.`, ": velocidad, accesibilidad, seguridad y qué arreglar primero.", "."];
    return base + (detalles.find((d) => base.length + d.length <= 160) ?? ".");
}

/** Una ficha sin nota solo dice que no se pudo medir: sirve a quien llega desde el ranking, no a quien busca. */
export const seIndexa = (s: Sitio): boolean => s.estado === "medido";
