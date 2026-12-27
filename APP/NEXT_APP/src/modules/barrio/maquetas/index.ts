import type { Maqueta } from "../kit";
import { oficina } from "@/modules/viaje/maquetas/oficina";
import { ferreteria } from "./ferreteria";
import { kiosko } from "./kiosko";
import { mirador } from "./mirador";
import { plaza } from "./plaza";
import { puerta } from "./puerta";

/** Las maquetas del barrio, por nombre. */
export const MAQUETAS = { kiosko, plaza, ferreteria, mirador, puerta, oficina } satisfies Record<string, Maqueta>;
export type NombreMaqueta = keyof typeof MAQUETAS;
