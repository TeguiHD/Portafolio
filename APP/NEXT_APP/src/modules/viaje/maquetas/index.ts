import type { Maqueta } from "@/modules/barrio/kit";
import { MAQUETAS } from "@/modules/barrio/maquetas";
import type { NombreLugar } from "../guion";
import { casa } from "./casa";
import { cuadra } from "./cuadra";
import { floreria } from "./floreria";
import { sala } from "./sala";

const { ferreteria, mirador, puerta, oficina } = MAQUETAS;
/** Los lugares de la historia: los propios y los que comparte con el barrio. */
export const LUGARES: Record<NombreLugar, Maqueta> = { cuadra, floreria, casa, sala, oficina, ferreteria, puerta, mirador };
