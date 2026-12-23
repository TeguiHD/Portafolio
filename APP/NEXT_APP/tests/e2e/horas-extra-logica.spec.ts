import { expect, test } from "@playwright/test";
import { calcularHoras, horasDeLaSemana, INGRESO_MINIMO, jornadaMaxima, minutosDelDia, type Dia } from "../../src/lib/chile/horas-extra";

const HOY = "2026-12-23";

test("la jornada máxima baja en las fechas de la Ley 21.561", () => {
    expect([["2024-04-25", 45], ["2024-04-26", 44], ["2026-04-25", 44], ["2026-04-26", 42], ["2028-04-25", 42], ["2028-04-26", 40]].map(([f, h]) => [jornadaMaxima(f as string), h]).every(([a, b]) => a === b)).toBe(true);
});

test("repite el ejemplo de la Dirección del Trabajo: $800.000 con 42 horas", () => {
    const r = calcularHoras({ sueldo: 800_000, jornada: 42, horas: 1, fecha: HOY });
    expect(r.hora).toBeCloseTo(4444.44, 1);
    expect(r.extra).toBeCloseTo(6666.67, 1);
    // El factor que publica: sueldo × 0,0083333.
    expect(calcularHoras({ sueldo: 1_000_000, jornada: 42, horas: 100, fecha: HOY }).total).toBe(833_333);
});

test("con otra jornada cambia el divisor, y con más del máximo se usa el máximo", () => {
    expect(calcularHoras({ sueldo: 1_200_000, jornada: 40, horas: 10, fecha: HOY }).total).toBe(105_000);
    const larga = calcularHoras({ sueldo: 1_200_000, jornada: 45, horas: 10, fecha: HOY });
    expect(larga).toMatchObject({ jornada: 42, jornadaAjustada: true, total: 100_000 });
    // Las horas de antes del 26-04-2026 se calculan con 44.
    expect(calcularHoras({ sueldo: 1_200_000, jornada: 45, horas: 11, fecha: "2026-03-10" })).toMatchObject({ jornada: 44, total: 105_000 });
});

test("si el sueldo base es menor al ingreso mínimo, la base es el ingreso mínimo; en jornada parcial, su parte", () => {
    const r = calcularHoras({ sueldo: 300_000, jornada: 42, horas: 12, fecha: HOY });
    expect(r).toMatchObject({ base: INGRESO_MINIMO.monto, baseMinima: true });
    expect(r.total).toBe(Math.round((INGRESO_MINIMO.monto / 120) * 12));
    const parcial = calcularHoras({ sueldo: 300_000, jornada: 21, horas: 1, fecha: HOY });
    expect(parcial.baseMinima).toBe(false);
    expect(calcularHoras({ sueldo: 200_000, jornada: 21, horas: 1, fecha: HOY }).base).toBe(Math.round(INGRESO_MINIMO.monto / 2));
    // Antes de que rigiera ese monto no se compara: el de entonces era otro.
    expect(calcularHoras({ sueldo: 300_000, jornada: 44, horas: 1, fecha: "2026-03-10" }).baseMinima).toBe(false);
});

test("el domingo del comercio suma su 30 % antes del recargo, y el recargo pactado nunca baja de 50 %", () => {
    const r = calcularHoras({ sueldo: 900_000, jornada: 42, horas: 4, horasDomingo: 2, fecha: HOY });
    expect(r.hora).toBeCloseTo(5000, 6);
    expect(r.extraDomingo).toBeCloseTo(5000 * 1.3 * 1.5, 6);
    expect(r.total).toBe(4 * 7500 + 2 * 9750);
    expect(calcularHoras({ sueldo: 900_000, jornada: 42, horas: 1, recargo: 1, fecha: HOY }).total).toBe(10_000);
    expect(calcularHoras({ sueldo: 900_000, jornada: 42, horas: 1, recargo: 0.2, fecha: HOY }).total).toBe(7_500);
});

test("en descanso, cada hora vale una y media, con cinco días como máximo al año", () => {
    const r = calcularHoras({ sueldo: 900_000, jornada: 40, horas: 16, fecha: HOY });
    expect(r).toMatchObject({ horasDescanso: 24, diasDescanso: 3, descansoTopado: false });
    expect(calcularHoras({ sueldo: 900_000, jornada: 40, horas: 40, fecha: HOY })).toMatchObject({ diasDescanso: 5, descansoTopado: true });
});

test("la semana se cuenta con el horario, también si la salida es al otro día", () => {
    const dia = (entrada: string, salida: string): Dia => ({ entrada, salida });
    expect(minutosDelDia(dia("09:00", "18:30"), 30)).toBe(540);
    expect(minutosDelDia(dia("22:00", "06:00"), 0)).toBe(480);
    expect(minutosDelDia(dia("", "18:00"), 0)).toBeNull();
    // La colación no deja un día en negativo.
    expect(minutosDelDia(dia("09:00", "09:20"), 30)).toBe(0);
    const semana = [...Array.from({ length: 5 }, () => dia("09:00", "18:30")), null, null];
    expect(horasDeLaSemana(semana, 30, 42)).toEqual({ trabajados: 2700, extra: 180, dias: 5, pasaDelDia: false });
    expect(horasDeLaSemana(semana, 30, 45).extra).toBe(0);
    // Once horas y media de extra en cinco días: más de dos por día.
    expect(horasDeLaSemana([...Array.from({ length: 5 }, () => dia("08:00", "19:12")), null, null], 30, 42)).toMatchObject({ extra: 690, pasaDelDia: true });
});
