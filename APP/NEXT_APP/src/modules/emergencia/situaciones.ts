/** Lo primero que se ve: qué está pasando. Cada cuadro lleva directo a la orden o a la ficha del manual que corresponde, sin pasar por una lista. */
export interface Situacion { t: string; /** El dibujo: public/emergencia/escenas/<foto>.webp. */ foto: string; a: string }
export const SITUACIONES: Situacion[] = [
    { t: "Tembló", foto: "temblor", a: "#temblor" }, { t: "Fuego cerca", foto: "fuego", a: "#incendio" }, { t: "Alguien herido", foto: "herido", a: "#herido" },
    { t: "Río o quebrada", foto: "rio", a: "#aluvion" }, { t: "Huele a gas", foto: "gas", a: "#gas" }, { t: "Humo", foto: "humo", a: "#humo" },
    { t: "Volcán", foto: "volcan", a: "#volcan" }, { t: "Sin luz", foto: "sin-luz", a: "#sin-luz" }, { t: "Sin agua", foto: "sin-agua", a: "/manual/agua-para-tomar" },
    { t: "Sin comida", foto: "sin-comida", a: "/manual/comida" }, { t: "Mucho frío", foto: "frio", a: "/manual/mucho-frio" }, { t: "Perdido", foto: "perdido", a: "/manual/orientarse" },
];
/** Donde una sola orden no alcanza: primero a quién llamar y después qué se ve. */
export interface Eleccion { id: string; foto: string; t: string; llama?: string; dice?: string; ve: [t: string, a: string][] }
export const ELECCIONES: Eleccion[] = [
    {
        id: "herido", foto: "herido", t: "Alguien herido o enfermo", llama: "131", dice: "Si es grave, llama primero y pon el altavoz.",
        ve: [["No responde o no respira bien", "/manual/no-respira"], ["Sangra mucho", "/manual/sangra-mucho"], ["Se atora", "/manual/se-atora"], ["Dolor de pecho, o se le cayó media cara", "/manual/infarto-o-acv"], ["Se quemó", "/manual/se-quemo"], ["Tragó o respiró algo tóxico", "/manual/se-intoxico"], ["Un golpe o un hueso roto", "/manual/fractura"], ["Un corte", "/manual/herida-cortante"], ["Asma, alergia o azúcar baja", "/manual/asma-azucar-alergia"], ["Golpe de calor", "/manual/golpe-de-calor"], ["Fiebre", "/manual/fiebre"], ["Diarrea", "/manual/diarrea"], ["Otra cosa", "/manual"]],
    },
    { id: "sin-luz", foto: "sin-luz", t: "No hay luz", ve: [["Cargar el celular", "/manual/baterias"], ["Saber qué pasa, con una radio", "/manual/radio"], ["Tomar agua si no sale de la llave", "/manual/agua-para-tomar"], ["Cuánto dura la comida que hay", "/manual/comida"], ["Todo el manual", "/manual"]] },
];
