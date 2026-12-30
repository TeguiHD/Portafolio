import { expect, test } from "@playwright/test";
import { contarHabiles, feriadosDe, sumarHabiles } from "../../src/lib/chile/feriados";
import { PARAMETROS_SUELDO } from "../../src/lib/chile/parametros";
import { brutoParaLiquido, calcularSueldo } from "../../src/lib/chile/sueldo";
import { aniosIndemnizables, calcularFiniquito, corridosDeFeriado, feriadoProporcional, tiempoEntre, type DatosFiniquito } from "../../src/lib/chile/finiquito";

/**
 * Feriados y finiquito. Los números salen de fuentes oficiales, no del propio código: el ejemplo de la Dirección del
 * Trabajo para el feriado proporcional (consulta 60200), los artículos 67, 73, 161 a 163, 168 y 172 del Código del Trabajo
 * (edición de diciembre de 2026) y los calendarios publicados de 2026 y 2027.
 */
const fechas = (anio: number) => feriadosDe(anio).map((f) => f.fecha.slice(5)).join(" ");

test("el líquido que quiero: con un plan de Isapre absurdo la cuenta termina, y con uno normal no cambia", () => {
    const p = { ...PARAMETROS_SUELDO, uf: 40_000, utm: 70_000 }, d = (planUf: number) => ({ comisionAfp: 0.0127, salud: { tipo: "isapre" as const, planUf }, contrato: "indefinido" as const, noImponible: 0 });
    for (const plan of [1e9, 9e11, 9e12]) expect(brutoParaLiquido(900_000, d(plan), p)).toBeGreaterThan(plan);
    for (const plan of [0, 3, 8]) { const bruto = brutoParaLiquido(900_000, d(plan), p); expect(Math.abs(calcularSueldo({ ...d(plan), bruto }, p).liquido - 900_000)).toBeLessThan(3); }
});

test.describe("feriados de Chile", () => {
    test("2026 y 2027 calzan con el calendario publicado", () => {
        expect(fechas(2026)).toBe("01-01 04-03 04-04 05-01 05-21 06-21 06-29 07-16 08-15 09-18 09-19 10-12 10-31 11-01 12-08 12-25");
        expect(fechas(2027)).toBe("01-01 03-26 03-27 05-01 05-21 06-21 06-28 07-16 08-15 09-17 09-18 09-19 10-11 10-31 11-01 12-08 12-25");
        expect(feriadosDe(2027).filter((f) => f.irrenunciable).map((f) => f.fecha.slice(5))).toEqual(["01-01", "05-01", "09-18", "09-19", "12-25"]);
    });
    test("los que se mueven, los puentes de septiembre y el 2 de enero", () => {
        expect(fechas(2023)).toContain("01-02"); // el 1 fue domingo
        expect(fechas(2023)).toContain("10-09"); // 12 de octubre jueves → lunes
        expect(fechas(2023)).toContain("10-27"); // 31 de octubre martes → viernes anterior
        expect(fechas(2024)).toContain("09-20"); // 18 y 19 en miércoles y jueves
        expect(fechas(2025)).toContain("06-20"); // solsticio
        expect(fechas(2029)).toContain("09-17"); // 18 martes
        expect(fechas(2029)).toContain("11-02"); // 31 de octubre miércoles → viernes siguiente
    });
    test("sumar y contar días hábiles, con el sábado hábil o no", () => {
        // Ley 19.880: lunes a viernes. 23-12-2026 es miércoles; el 25 es feriado.
        expect(sumarHabiles("2026-12-23", 3)).toBe("2026-12-29");
        expect(sumarHabiles("2026-12-23", 3, { sabado: true })).toBe("2026-12-28");
        expect(sumarHabiles("2026-12-29", -3)).toBe("2026-12-23");
        expect(contarHabiles("2026-12-23", "2026-12-29")).toEqual({ habiles: 3, corridos: 6, finesDeSemana: 2, feriados: 1 });
        // Fiestas Patrias de 2027: 17 (viernes), 18 y 19.
        expect(sumarHabiles("2027-09-16", 1)).toBe("2027-09-20");
        expect(contarHabiles("2027-01-10", "2027-01-10").habiles).toBe(0);
    });
});

test.describe("finiquito", () => {
    test("el ejemplo de la Dirección del Trabajo: 15-03-2021 a 17-11-2021 son 8 meses y 2 días, 10,08 hábiles y 14,08 corridos", () => {
        // Para las vacaciones la DT no cuenta el día de término; para completar meses y años de servicio, sí (del 1-3 al 28-2 es un año).
        expect(tiempoEntre("2021-03-15", "2021-11-17")).toEqual({ anios: 0, meses: 8, dias: 3 });
        const c = corridosDeFeriado("2021-11-17", feriadoProporcional("2021-03-15", "2021-11-17"));
        expect(c.habiles).toBeCloseTo(10.083, 2);
        expect(c.inhabiles).toBe(4);
        expect(c.corridos).toBeCloseTo(14.083, 2);
        expect(c.hasta).toBe("2021-12-02");
    });
    test("años de servicio: la fracción cuenta si supera seis meses, desde el primer año y hasta once", () => {
        const n = (a: string, b: string) => aniosIndemnizables(tiempoEntre(a, b));
        expect(n("2026-01-05", "2026-12-20")).toBe(0); // menos de un año: no hay
        expect(n("2024-01-02", "2026-07-01")).toBe(2); // 2 años y 6 meses justos
        expect(n("2024-01-02", "2026-07-02")).toBe(3); // y un día
        expect(n("2005-03-01", "2026-12-20")).toBe(11);
    });
    const base: DatosFiniquito = {
        inicio: "2023-03-01", termino: "2026-12-31", causal: "empresa", sueldo: 1_000_000, gratificacion: 200_000, noImponible: 100_000, variable: 0,
        avisoPrevio: false, vacacionesPendientes: 0, pagarMes: false, seguroCesantia: 0, uf: 41_000,
    };
    test("necesidades de la empresa: años, aviso y vacaciones, cada una con su propia base", () => {
        const r = calcularFiniquito(base);
        expect(r.tiempo).toEqual({ anios: 3, meses: 10, dias: 0 });
        expect(r.baseIndemnizacion).toBe(1_300_000); // sueldo, gratificación mensual, colación y movilización
        expect(r.anios).toBe(4);
        expect(r.porAnios).toBe(5_200_000);
        expect(r.porAviso).toBe(1_300_000);
        expect(r.baseFeriado).toBe(1_000_000); // sin gratificación, colación ni movilización
        // 10 meses × 1,25 = 12,5 hábiles desde el 1-1-2027 (feriado y viernes): termina el 20-1, con 7 inhábiles entre medio.
        expect(r.feriado.habiles).toBeCloseTo(12.5, 5);
        expect(r.feriado.hasta).toBe("2027-01-20");
        expect(r.feriado.inhabiles).toBe(7);
        expect(r.porFeriado).toBe(Math.round((1_000_000 / 30) * 19.5));
        expect(r.total).toBe(r.porAnios + r.porAviso + r.porFeriado);
    });
    test("el tope de 90 UF limita la base de los años y del aviso, no la de las vacaciones", () => {
        const r = calcularFiniquito({ ...base, sueldo: 5_000_000 });
        expect(r.topada).toBe(true);
        expect(r.baseIndemnizacion).toBe(3_690_000);
        expect(r.porAnios).toBe(14_760_000);
        expect(r.baseFeriado).toBe(5_000_000);
    });
    test("con aviso de 30 días no hay sustitutiva; el aporte del empleador al seguro de cesantía se descuenta sin dejar negativo", () => {
        expect(calcularFiniquito({ ...base, avisoPrevio: true }).porAviso).toBe(0);
        const r = calcularFiniquito({ ...base, seguroCesantia: 700_000 });
        expect(r.descuentoCesantia).toBe(700_000);
        expect(r.total).toBe(r.porAnios + r.porAviso + r.porFeriado - 700_000);
        expect(calcularFiniquito({ ...base, seguroCesantia: 99_000_000 }).descuentoCesantia).toBe(5_200_000);
    });
    test("renuncia y despido por falta: solo vacaciones y lo trabajado", () => {
        for (const causal of ["renuncia", "falta", "plazo", "acuerdo"] as const) {
            const r = calcularFiniquito({ ...base, causal, termino: "2026-12-15", pagarMes: true, seguroCesantia: 500_000 });
            expect(r.porAnios + r.porAviso + r.porObra + r.descuentoCesantia, causal).toBe(0);
            expect(r.porMes, causal).toBe(650_000); // 15/30 de 1.300.000
            expect(r.total, causal).toBe(r.porFeriado + r.porMes);
        }
    });
    test("fin de obra: 2,5 días por mes y fracción superior a quince días, desde el primer mes", () => {
        const obra = (inicio: string, termino: string) => calcularFiniquito({ ...base, causal: "obra", inicio, termino });
        expect(obra("2026-06-01", "2026-12-15").diasObra).toBe(15); // 6 meses y 15 días
        expect(obra("2026-06-01", "2026-12-16").diasObra).toBe(17.5);
        expect(obra("2026-06-01", "2026-12-16").porObra).toBe(Math.round((1_300_000 / 30) * 17.5));
        expect(obra("2026-12-01", "2026-12-20").diasObra).toBe(0);
    });
    test("vacaciones pendientes de otros años se suman antes de contar los corridos; un mes de 31 días o febrero se pagan como 30", () => {
        const r = calcularFiniquito({ ...base, vacacionesPendientes: 7.5 });
        expect(r.feriado.habiles).toBeCloseTo(20, 5);
        expect(calcularFiniquito({ ...base, pagarMes: true }).porMes).toBe(1_300_000);
        expect(calcularFiniquito({ ...base, termino: "2027-02-28", pagarMes: true }).porMes).toBe(1_300_000);
    });
    test("si un juez declara injustificado el despido: años, aviso y el recargo de cada causal (art. 168)", () => {
        const si = (causal: DatosFiniquito["causal"], extra: Partial<DatosFiniquito> = {}) => calcularFiniquito({ ...base, causal, ...extra }).siInjustificado;
        expect(si("empresa")).toEqual({ recargo: 30, monto: 1_560_000, total: 5_200_000 + 1_300_000 + 1_560_000 });
        expect(si("falta")).toEqual({ recargo: 80, monto: 4_160_000, total: 5_200_000 + 1_300_000 + 4_160_000 });
        expect(si("plazo")).toEqual({ recargo: 50, monto: 2_600_000, total: 5_200_000 + 1_300_000 + 2_600_000 });
        expect(si("renuncia")).toBeNull();
        expect(si("falta", { inicio: "2026-06-01" })).toEqual({ recargo: 80, monto: 0, total: 1_300_000 }); // sin un año, solo el aviso
    });
    test("al cumplir justo el año, el feriado proporcional es el anual completo solo si no se tomó", () => {
        // 1 año exacto (01-03-2025 a 28-02-2026): los 15 días ya son feriado anual pendiente, no proporcional.
        const r = calcularFiniquito({ ...base, inicio: "2025-03-01", termino: "2026-02-28" });
        expect(r.tiempo).toEqual({ anios: 1, meses: 0, dias: 0 });
        expect(r.feriado.habiles).toBe(0);
        expect(r.anios).toBe(1);
    });
});
