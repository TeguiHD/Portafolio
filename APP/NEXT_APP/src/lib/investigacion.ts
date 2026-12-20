/** Las líneas de /investigacion que están abiertas a todos. La reservada se enlaza desde la página, sin entrar al mapa del sitio. */
export interface LineaInvestigacion { ruta: string; pregunta: string; nombre: string; resumen: string }
export const LINEAS: LineaInvestigacion[] = [
    {
        ruta: "/investigacion/hmi", nombre: "Pantallas industriales", pregunta: "¿Cuánto te demoras en ver una falla?",
        resumen: "Un experimento con dos pantallas de una misma planta de agua: una usa color en todo y la otra lo guarda para las alarmas.",
    },
    {
        ruta: "/investigacion/hmi/planta", nombre: "La planta y su PLC", pregunta: "¿Qué hace un PLC mientras nadie mira?",
        resumen: "Una planta de agua simulada: provoca fallas, reconoce alarmas y cambia el programa del PLC, contacto por contacto.",
    },
];
