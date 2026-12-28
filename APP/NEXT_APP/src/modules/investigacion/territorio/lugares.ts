import medidas from "./medidas.json";

/** Los pares de años de /investigacion/territorio. Las fechas son las de cada foto; el modelo resume el año completo. */
interface Lugar { id: string; nombre: string; que: string; antes: [anio: number, foto: string]; despues: [anio: number, foto: string]; dato: string }
export const LUGARES: Lugar[] = [
    { id: "santa-juana-2022-2023", nombre: "Santa Juana", que: "se quema", antes: [2022, "28 de enero de 2023"], despues: [2023, "22 de febrero de 2023"], dato: "Entre las dos fotos hay 25 días. Marca 86 % de lo quemado y casi nada de lo que el fuego no alcanzó." },
    { id: "aculeo-2017-2019", nombre: "Laguna de Aculeo", que: "se seca", antes: [2017, "Enero de 2018"], despues: [2019, "Marzo de 2019"], dato: "Marca casi toda la laguna que se fue. También marca potreros de más arriba, porque los cultivos cambian de un año a otro." },
    { id: "aculeo-2022-2024", nombre: "Laguna de Aculeo", que: "vuelve", antes: [2022, "Marzo de 2022"], despues: [2024, "Julio de 2024"], dato: "Marca toda el agua que volvió. Arriba, a la derecha, también el lecho de un río." },
    { id: "penuelas-2023-2024", nombre: "Lago Peñuelas", que: "se quema", antes: [2023, "Enero de 2024"], despues: [2024, "Abril de 2024"], dato: "Aquí falla: marca poco más de la mitad de lo quemado, y también el lago, que tenía agua en las dos fotos." },
    { id: "pudahuel-2017-2024", nombre: "Pudahuel", que: "se construye", antes: [2017, "Enero de 2018"], despues: [2024, "Abril de 2024"], dato: "Marca bodegas y barrios nuevos, pero también cultivos que siguen siendo cultivos." },
    { id: "desierto-2017-2024", nombre: "Desierto de Atacama", que: "sigue igual", antes: [2017, "Marzo de 2017"], despues: [2024, "Abril de 2024"], dato: "La luz es distinta y el suelo es el mismo: no marca nada, que es lo correcto." },
];
const lugarDe = (id: string) => id.replace(/-\d{4}-\d{4}$/, "");
export const foto = (l: Lugar, cual: "antes" | "despues") => `/investigacion/territorio/${lugarDe(l.id)}-${l[cual][0]}.avif`;
export const mancha = (l: Lugar) => `/investigacion/territorio/${l.id}.webp`;
export const hectareas = (l: Lugar) => (medidas as Record<string, { ha: number }>)[l.id]!.ha;
