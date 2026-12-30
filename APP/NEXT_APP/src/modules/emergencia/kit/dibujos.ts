/**
 * Todos los dibujos van en una sola imagen, en este orden. Uno por archivo le contaría al servidor lo que se anotó: pedir el de la silla de ruedas
 * es decir que alguien la usa.
 */
export const ORDEN = ["agua", "cereales", "verduras", "fruta", "leche", "pescado", "aceite", "abrelatas", "gas", "linterna", "radio", "pilas", "bateria", "botiquin", "remedios", "receta", "frio", "lentes", "frazada", "muda", "papel", "toalla", "jabon", "bolsas", "cloro", "paquete", "documentos", "llaves", "efectivo", "fosforos", "silbato", "herramientas", "ollas", "panales", "mamadera", "colado", "mochila", "mascota", "jaula", "arena", "silla", "baston", "audifonos", "pulsera", "balde", "plato"], COLUMNAS = 8, LAMINA = "/emergencia/escenas/cosas.webp";

/** Qué dibujo le toca a cada cosa de la lista. Lo que no tiene uno propio usa el de su grupo. Los dibujos están en escenas/cosas.ts. */
const SUYO: Readonly<Record<string, string>> = {
    agua_uso: "balde", agua_mascota: "plato", comida_cereales: "cereales", comida_verduras: "verduras", comida_fruta: "fruta", comida_lacteos: "leche", comida_proteina: "pescado", comida_grasas: "aceite", abrelatas: "abrelatas", gas_cocina: "gas", gas_guagua: "gas", linterna: "linterna", radio: "radio", pilas: "pilas", pilas_audifono: "pilas", bateria_externa: "bateria", bateria_silla: "bateria", energia_concentrador: "bateria",
    remedios: "remedios", alergia_rescate: "remedios", insulina_insumos: "remedios", insulina_frio: "frio", recetas: "receta", lentes_repuesto: "lentes", frazada: "frazada", muda: "muda", papel_higienico: "papel", toalla_papel: "toalla", gel_jabon: "jabon", aseo_guagua: "jabon", bolsas_basura: "bolsas", cloro: "cloro", toallas_higienicas: "paquete", toallitas: "paquete", protectores: "paquete", apositos: "paquete", panal_adulto: "panales", panales: "panales",
    llaves: "llaves", efectivo: "efectivo", fosforos: "fosforos", silbato: "silbato", herramientas: "herramientas", reparar_silla_manual: "herramientas", reparar_silla_electrica: "herramientas", ollas: "ollas", formula_polvo: "mamadera", vasos: "mamadera", colados: "colado", ropa_guagua: "muda", portabebe: "mochila", silla_respaldo: "silla", baston_extra: "baston", vision_kit: "baston", oidos: "audifonos", identificacion_nino: "pulsera", identificacion_mayor: "pulsera", lapiz_papel: "receta",
    comida_mascota: "mascota", transporte_mascota: "jaula", arena_gato: "arena", trabajo: "mochila",
};
const DEL_GRUPO: Readonly<Record<string, string>> = { agua: "agua", comida: "cereales", luz_info: "linterna", energia: "bateria", salud: "botiquin", abrigo: "frazada", higiene: "jabon", documentos: "documentos", herramientas: "herramientas", guagua: "mamadera", mascota: "mascota" };
export const dibujoDe = (id: string, grupo: string) => SUYO[id] ?? DEL_GRUPO[grupo] ?? "mochila";

/** En qué parte de la casa se busca cada cosa: así se recorre la casa una vez, y no la lista. */
export const LUGARES = [["cocina", "En la cocina"], ["bano", "En el baño"], ["dormitorio", "En el dormitorio"], ["cajon", "En un cajón o en la bodega"], ["guagua", "De la guagua"], ["mascota", "De tus animales"]] as const;
export type LugarDeCasa = (typeof LUGARES)[number][0];
const APARTE: Readonly<Record<string, LugarDeCasa>> = { fosforos: "cocina", ollas: "cocina", toalla_papel: "cocina", bolsas_basura: "cocina", gas_cocina: "cocina", lentes_repuesto: "dormitorio", efectivo: "dormitorio", llaves: "cajon", trabajo: "dormitorio", agua_mascota: "mascota", pilas_audifono: "cajon", bateria_silla: "cajon" };
const DEL: Readonly<Record<string, LugarDeCasa>> = { agua: "cocina", comida: "cocina", luz_info: "cajon", energia: "cajon", salud: "bano", higiene: "bano", abrigo: "dormitorio", documentos: "dormitorio", herramientas: "cajon", guagua: "guagua", mascota: "mascota" };
export const lugarDe = (id: string, grupo: string): LugarDeCasa => APARTE[id] ?? DEL[grupo] ?? "cajon";
