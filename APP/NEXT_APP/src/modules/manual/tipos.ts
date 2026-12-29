import type { IdNudo } from "./nudos/datos";

/** Una ficha del manual. Las cantidades máximas las vigila manual-logica.spec: en una emergencia sobra todo lo que no se alcanza a leer. */
/** Qué dibujo de `nudos/datos.ts` acompaña a la línea: el nudo y el número del paso, desde 0. */
export type Dibujo = `${IdNudo}/${number}`;
export interface Linea { t: string; f: number[]; dibujo?: Dibujo }
export interface Paso { orden: string; apoyo?: string; f: number[]; dibujo?: Dibujo }
export interface Caso { si: string; puntos: Linea[] }
export interface Fuente { n: number; quien: string; titulo: string; url: string; fecha: string; donde: string }
export interface Ficha {
    id: string; titulo: string;
    /** «aprender»: no hay nada que advertir; lo primero se lee como explicación y los pasos son pruebas para hacer. */ clase?: "aprender";
    certeza: "coinciden" | "difieren" | "una"; certeza_nota: string;
    /** AAAA-MM-DD */ revisada: string; vence: string;
    urgencia: Linea[]; pasos: Paso[]; casos: Caso[]; no: Linea[]; sin_esto: Linea[]; despues: Linea[]; saber: Linea[];
    sinonimos: string[]; fuentes: Fuente[];
    /** Todavía no la lee quien tiene que leerla: solo se ve en el equipo de quien la escribe. */ borrador?: true;
}
/** Se entra por lo que está pasando, no por materia. El orden de cada lista es el de urgencia. */
export const ENTRADAS: { id: string; t: string; fichas: string[]; ademas?: [string, string][]; /** Qué decir mientras ninguna de sus fichas esté publicada. */ falta?: string }[] = [
    { id: "herido", t: "Alguien está herido o enfermo", fichas: ["no-respira", "se-atora", "sangra-mucho", "infarto-o-acv", "asma-azucar-alergia", "se-quemo", "se-intoxico"], falta: "Llama al 131. Las fichas de primeros auxilios se publican cuando las lea alguien que trabaje en urgencias." },
    { id: "animo", t: "Alguien no da más", fichas: ["crisis-de-salud-mental"], falta: "Llama al *4141, gratis y a toda hora. Si hay peligro ahora, al 131." },
    { id: "temblo", t: "Tembló, hay fuego o huele a gas", fichas: ["terremoto-y-tsunami", "gas-de-la-estufa"], ademas: [["/emergencia", "Incendio, aluvión, volcán o humo"]] },
    { id: "luz", t: "No hay luz, señal o calefacción", fichas: ["avisar-sin-red", "baterias", "radio", "fogata", "combustible"] },
    { id: "afuera", t: "Estoy perdido o a la intemperie", fichas: ["orientarse", "nudos"] },
    { id: "agua", t: "Falta agua o comida", fichas: ["agua-para-tomar", "cazar-y-pescar", "cazar"] },
    { id: "violencia", t: "Hay violencia cerca", fichas: ["multitud", "arma-encontrada", "drones"] },
    { id: "arreglar", t: "Un aparato no funciona", fichas: ["celular-no-carga", "computador-no-prende"] },
    { id: "hacer", t: "Fabricar y entender", fichas: ["impresora-3d", "volar"] },
    { id: "antes", t: "Antes de que pase", fichas: ["a-quien-llamar"], ademas: [["/emergencia/kit", "Arma tu kit de emergencia"]] },
];
