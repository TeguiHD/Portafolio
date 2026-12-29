/** Calor que no es un incendio: fundiciones, plantas, volcanes y el reflejo de los paneles solares. Solo se conoce en Chile. */
import celdas from "./datos/celdas-fijas.json" with { type: "json" };
import solares from "./datos/celdas-solares.json" with { type: "json" };

const fijas = new Set(celdas.map(([a, b]) => `${a},${b}`));
/** ¿El punto cae en una celda de 0,01° donde hay calor casi todo el año (fundición, planta, vertedero, volcán)? Regla y fuente en datos/LEEME.md. */
export const esFija = (la: number, lo: number): boolean => fijas.has(`${Math.round(la * 100)},${Math.round(lo * 100)}`);

const reflejos = new Set(solares.map(([a, b]) => `${a},${b}`));
/** ¿Es un paño del desierto donde, de día, el satélite toma el reflejo de los paneles solares por fuego? */
export const esReflejo = (la: number, lo: number): boolean => reflejos.has(`${Math.round(la * 100)},${Math.round(lo * 100)}`);
