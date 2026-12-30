import type { IdNudo } from "./nudos/datos";

/** Una ficha del manual. Las cantidades máximas las vigila manual-logica.spec: en una emergencia sobra todo lo que no se alcanza a leer. */
/** Qué dibujo de `nudos/datos.ts` acompaña a la línea: el nudo y el número del paso, desde 0. */
export type Dibujo = `${IdNudo}/${number}`;
/** `foto`: el dibujo de `public/emergencia/escenas` que muestra la línea. En los pasos, si lo lleva uno, lo llevan todos. */
export interface Linea { t: string; f: number[]; dibujo?: Dibujo; foto?: string; /** Una explicación corta debajo. */ mas?: string }
export interface Paso { orden: string; apoyo?: string; f: number[]; dibujo?: Dibujo; foto?: string }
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
/** Se entra por lo que está pasando o por lo que falta, no por materia: las que tienen dibujo se tocan arriba. El orden de cada lista es el de urgencia. */
export const ENTRADAS: { id: string; t: string; /** El dibujo de `public/emergencia/escenas`. */ foto?: string; fichas: string[]; ademas?: [string, string][]; /** Qué decir mientras ninguna de sus fichas esté publicada. */ falta?: string }[] = [
    { id: "herido", t: "Alguien está herido", foto: "herido", fichas: ["no-respira", "se-atora", "sangra-mucho", "infarto-o-acv", "asma-azucar-alergia", "se-quemo", "se-intoxico", "fractura", "herida-cortante", "fiebre", "golpe-de-calor", "mucho-frio", "diarrea"], falta: "Llama al 131." },
    { id: "temblo", t: "Tembló o hay fuego", foto: "temblor", fichas: ["terremoto-y-tsunami", "gas-de-la-estufa"], ademas: [["tel:132", "Huele a gas: salgan primero y llamen a Bomberos, 132"], ["/emergencia", "Incendio, aluvión, volcán o humo"]] },
    { id: "agua", t: "No hay agua", foto: "sin-agua", fichas: ["agua-para-tomar", "bano-sin-agua", "diarrea"] },
    { id: "luz", t: "No hay luz", foto: "sin-luz", fichas: ["comida-sin-luz", "baterias", "radio", "gas-de-la-estufa", "combustible"] },
    { id: "comida", t: "No hay comida", foto: "sin-comida", fichas: ["comida-sin-luz", "cazar-y-pescar", "cazar", "sembrar", "guardar-cosecha", "repartir"], ademas: [["/manual/comida", "¿Para cuántos días alcanza la comida?"]] },
    { id: "frio", t: "Hace frío, sin techo", foto: "frio", fichas: ["mucho-frio", "techo", "fogata", "nudos"] },
    { id: "senal", t: "No hay señal", foto: "sin-senal", fichas: ["avisar-sin-red", "senales", "radio", "baterias"], ademas: [["/manual/frases", "Pedir ayuda en otro idioma"]] },
    { id: "perdido", t: "Estoy perdido", foto: "perdido", fichas: ["senales", "orientarse", "techo", "nudos"] },
    { id: "embarazo", t: "Embarazo o guagua", foto: "guagua", fichas: ["embarazo-alarmas", "despues-del-parto"], falta: "Si va a nacer, llama al 131." },
    { id: "animo", t: "Alguien no da más", fichas: ["crisis-de-salud-mental"], falta: "Llama al *4141, gratis y a toda hora. Si hay peligro ahora, al 131." },
    { id: "violencia", t: "Hay violencia cerca", fichas: ["multitud", "arma-encontrada", "drones"] },
    { id: "antes", t: "Antes de que pase", fichas: ["a-quien-llamar", "emergencia-radiacion"], ademas: [["/emergencia/kit", "Arma tu kit de emergencia"]] },
];
/** Enseñaban a revisar un cargador o un computador en un día cualquiera. Sus direcciones llevan a lo que sirve sin luz. */
export const SALIERON: Readonly<Record<string, string>> = { "celular-no-carga": "baterias", "computador-no-prende": "baterias" };
/** Lo de salud que se lee con calma. Se ofrece también debajo de un teléfono: quien pregunta por su regla puede haber caído en «otro malestar». */
export const SALUD = ["anticonceptivos", "ciclo-menstrual", "menopausia", "testosterona-baja", "vertigo", "covid", "cancer-senales", "celiaquia", "osteoporosis", "ejercicio", "comer-bien"];
/** El texto de la ley, por pregunta. Ningún abogado revisó la selección: por eso va copiado y no resumido. */
export const LEYES = ["me-controla-la-policia", "intereses-de-una-deuda", "hacer-fogata", "guardar-combustible", "volar-un-dron", "pescar-con-la-ley", "cazar-con-la-ley", "entregar-un-arma"];
/** Las que el buscador ofrece por su nombre aunque ya haya otra respuesta. */
export const POR_SU_NOMBRE = [...SALUD, ...LEYES, "emergencia-radiacion", "comida", "frases"];
/**
 * Lo que se lee con tiempo va aparte y no compite con una urgencia: con ocho de estas fichas en el mismo buscador, la correcta bajaba de 86 a 70 de
 * cada 100. El buscador las ofrece al final, por su nombre, y nunca cuando manda a llamar.
 */
export const PARA_APRENDER: { t: string; fichas: string[] }[] = [
    { t: "Tu salud", fichas: SALUD },
    { t: "Qué dice la ley en Chile", fichas: LEYES },
    { t: "Cultivar, guardar y repartir", fichas: ["comida", "sembrar", "compost", "guardar-cosecha", "repartir"] },
    { t: "Hacer con las manos", fichas: ["construir-firme", "engranajes", "metales", "proyector", "impresora-3d", "dibujar"] },
    { t: "Entender cómo funciona", fichas: ["motor", "volar", "radar", "computador-por-dentro", "entrenar-un-modelo", "cifrado", "estrellas", "aprender-solo"] },
];
/** Estas dos ya estaban en el buscador de urgencias cuando se midió (examen 4) y ahí siguen. */
const EN_EL_BUSCADOR = ["impresora-3d", "volar"], APARTE = new Set(PARA_APRENDER.flatMap((x) => x.fichas).filter((id) => !EN_EL_BUSCADOR.includes(id)));
export const esAparte = (id: string): boolean => APARTE.has(id);
