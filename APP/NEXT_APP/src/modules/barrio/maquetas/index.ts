import type { Maqueta } from "../kit";
import { kiosko } from "./kiosko";

/** Las maquetas del barrio, por nombre. */
export const MAQUETAS = { kiosko } satisfies Record<string, Maqueta>;
export type NombreMaqueta = keyof typeof MAQUETAS;
