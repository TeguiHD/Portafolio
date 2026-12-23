import type { Maqueta } from "@/modules/barrio/kit";
import { MAQUETAS } from "@/modules/barrio/maquetas";
import type { NombreLugar } from "../guion";
import { casa } from "./casa";
import { cuadra } from "./cuadra";
import { floreria } from "./floreria";
import { reparto } from "./reparto";

/** Los lugares de la historia: los cuatro propios y los cinco del barrio, que aparecen al final. */
export const LUGARES: Record<NombreLugar, Maqueta> = { cuadra, floreria, casa, reparto, ...MAQUETAS };
