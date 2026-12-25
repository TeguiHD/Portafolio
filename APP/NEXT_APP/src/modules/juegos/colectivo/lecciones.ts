import type { NivelColectivo, Planes } from "./motor";

/**
 * Las tres lecciones de «Aprender»: mapas chicos y siempre iguales, con una idea cada uno. El plan dice qué lugar se marca
 * en cada paso y `dice` lo explica; quien se sale del plan sigue jugando y puede pedir una pista.
 */
export interface Leccion { nombre: string; nivel: NivelColectivo; plan: Planes; dice(a: string, b: string): string[]; aprendiste: string }

const OFICINA = 0, FLORERIA = 1, ESQUINA = 2, TALLER = 3, CONSULTORIO = 4, KIOSCO = 5;
const LUGARES = [{ nombre: "Oficina", x: 1, y: 0 }, { nombre: "Florería", x: 0, y: 1 }, { nombre: "Esquina", x: 1, y: 1 }, { nombre: "Taller", x: 2, y: 1 }, { nombre: "Consultorio", x: 1, y: 2 }];
const cruce = (turnos: number, otro: Partial<NivelColectivo> = {}): NivelColectivo => ({
    turnos, lugares: LUGARES, recorridos: [[[FLORERIA, ESQUINA], [ESQUINA, TALLER]], [[OFICINA, ESQUINA], [ESQUINA, CONSULTORIO]]], cierres: [], inicios: [FLORERIA, OFICINA],
    pasajeros: [{ destino: CONSULTORIO, plazo: turnos }, { destino: TALLER, plazo: turnos }], paraderos: [ESQUINA], ...otro,
});

export const LECCIONES: readonly Leccion[] = [
    {
        nombre: "Juntarse", nivel: cruce(2), plan: [[FLORERIA, ESQUINA, TALLER], [OFICINA, ESQUINA, CONSULTORIO]],
        dice: (a, b) => ["Cada turno mueves los dos autos, primero el 1. Toca la esquina para llevarlo ahí.", "Ahora el 2. Llévalo también a la esquina.", `Se juntaron, así que ${a} y ${b} se cambiaron de auto. Lleva el 1 al taller.`, "Y el 2 al consultorio."],
        aprendiste: "Si los dos terminan el turno en un paradero con flechas, los pasajeros se cambian de auto.",
    },
    {
        nombre: "Esperar", plan: [[FLORERIA, ESQUINA, ESQUINA, TALLER], [KIOSCO, OFICINA, ESQUINA, CONSULTORIO]],
        nivel: cruce(3, { lugares: [...LUGARES, { nombre: "Kiosco", x: 2, y: 0 }], recorridos: [[[FLORERIA, ESQUINA], [ESQUINA, TALLER]], [[KIOSCO, OFICINA], [OFICINA, ESQUINA], [ESQUINA, CONSULTORIO]]], inicios: [FLORERIA, KIOSCO] }),
        dice: () => ["El 2 parte más lejos: le faltan dos turnos para llegar a la esquina. Adelanta el 1.", "Acerca el 2 a la oficina.", "Si el 1 sigue de largo, no se encuentran. Toca la esquina otra vez para esperar.", "Lleva el 2 a la esquina.", "Ya se cambiaron. El 1 al taller.", "Y el 2 al consultorio."],
        aprendiste: "Quedarse un turno en el mismo lugar también es una jugada. Muchas veces es la que falta.",
    },
    {
        nombre: "La calle cerrada", nivel: cruce(3, { cierres: [{ a: ESQUINA, b: TALLER, turno: 2 }] }), plan: [[FLORERIA, ESQUINA, ESQUINA, TALLER], [OFICINA, ESQUINA, CONSULTORIO, CONSULTORIO]],
        dice: () => ["El cartel T2 avisa que por esa calle no se pasa en el turno 2. Parte igual: el 1 a la esquina.", "El 2 a la esquina, y se cambian.", "Este es el turno 2, y el 1 no puede pasar al taller. Toca la esquina para esperar.", "El 2 sí puede seguir al consultorio.", "Turno 3: la calle ya abrió. Lleva el 1 al taller."],
        aprendiste: "El número del cartel es el turno en que no se pasa. Antes y después, la calle está abierta.",
    },
];
