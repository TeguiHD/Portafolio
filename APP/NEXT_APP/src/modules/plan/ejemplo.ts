import type { LecturaIA } from "@/services/empleos/lectura";

/** Una lectura inventada, para mostrar cómo se ve antes de pagar. */
export const EJEMPLO: LecturaIA = {
    fecha: "", descartados: [], preguntas: ["¿Quién atiende los turnos de noche cuando falla un despacho?"],
    veredicto: "Conviene postular: ya coordinaste una bodega y usaste SAP, que es lo que exige el aviso. Lo débil es que no cuentas a cuánta gente tuviste a cargo.",
    dudas: [{ que: "No se ve cuántas personas coordinaste", porque: "El aviso pide liderar equipos, y quien lea va a pensar que trabajabas solo con sistemas." }],
    cambios: [{ id: "x", donde: "e0", campo: "logros", antes: "A cargo de inventario y reportes. Se redujo la diferencia de stock de 6\u00a0% a 2\u00a0%.", despues: "Bajé la diferencia de stock de 6\u00a0% a 2\u00a0% con el control de inventario y los reportes a mi cargo.", porque: "Parte por el resultado, que es lo que el aviso mide." }],
    prepara: [{ pregunta: "¿Cómo lograste bajar la diferencia de stock?", como: "Cuenta el control de inventario de tu último trabajo: qué revisabas, cada cuánto y qué cambió." }],
    mensaje: "",
};
