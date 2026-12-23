/** Herramientas que se pueden insertar en otros sitios (/insertar/<slug>) y el alto sugerido del iframe, en px: el que ocupa a 640 px de ancho, para que no aparezca una segunda barra. */
export const INCRUSTABLES: Record<string, { nombre: string; alto: number }> = {
    impuestos: { nombre: "Calculadora de IVA", alto: 1160 },
    rut: { nombre: "Validador de RUT", alto: 950 },
    "uf-utm": { nombre: "Conversor UF, UTM y dólar", alto: 1140 },
    "sueldo-liquido": { nombre: "Calculadora de sueldo líquido", alto: 1470 },
    "boleta-honorarios": { nombre: "Calculadora de boleta de honorarios", alto: 1130 },
    finiquito: { nombre: "Calculadora de finiquito", alto: 1800 },
    "horas-extra": { nombre: "Calculadora de horas extra", alto: 1360 },
    "dias-habiles": { nombre: "Calculadora de días hábiles", alto: 1210 },
    feriados: { nombre: "Feriados de Chile y planificador de vacaciones", alto: 2660 },
    notas: { nombre: "Calculadora de notas", alto: 1480 },
    "reajuste-ipc": { nombre: "Calculadora de reajuste por IPC", alto: 1310 },
};
