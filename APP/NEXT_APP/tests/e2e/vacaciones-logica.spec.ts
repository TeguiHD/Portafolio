import { expect, test } from "@playwright/test";
import { aNumero, deNumero, diaSemana, feriadosDe, masDias } from "../../src/lib/chile/feriados";
import { fechaLarga } from "../../src/lib/chile/indicadores";
import { TOOLS_COPY } from "../../src/lib/seo/tools-copy";
import { calendarioIcs, feriadosCon, finesDeSemanaLargos, mejorReparto, proximoFeriado, sandwiches, type Descanso, type Opciones } from "../../src/lib/chile/vacaciones";

/** El planificador de vacaciones: que cada propuesta sea cierta y que de verdad sea la mejor. */
const base: Opciones = { anio: 2027, dias: 5, partes: 1, region: "ninguna", mesDesde: 1, mesHasta: 12, hoy: "2026-12-22", diezSeguidos: false };
const suma = (p: Descanso[] | null) => (p ?? []).reduce((n, b) => n + b.seguidos, 0);
const libre = (f: string) => diaSemana(f) === 0 || diaSemana(f) === 6 || feriadosDe(Number(f.slice(0, 4))).some((x) => x.fecha === f);

/** Comprueba un reparto a mano: cada día del tramo está libre o se pidió, los bordes son de trabajo y nada se repite. */
function revisar(plan: Descanso[], dias: number) {
    expect(plan.flatMap((b) => b.pedir)).toHaveLength(dias);
    expect(new Set(plan.flatMap((b) => b.pedir)).size).toBe(dias);
    for (const b of plan) {
        const tramo: string[] = [];
        for (let f = b.desde; f <= b.hasta; f = masDias(f, 1)) tramo.push(f);
        expect(tramo).toHaveLength(b.seguidos);
        for (const f of tramo) expect(libre(f) !== b.pedir.includes(f), f).toBe(true);
        expect(libre(masDias(b.desde, -1)) || libre(masDias(b.hasta, 1))).toBe(false);
    }
    plan.slice(1).forEach((b, i) => expect(b.desde > masDias(plan[i]!.hasta, 1)).toBe(true));
}

test("Fiestas Patrias de 2027: con cuatro días pedidos salen nueve seguidos", () => {
    const [b, ...resto] = mejorReparto({ ...base, dias: 4, mesDesde: 9, mesHasta: 9 })!;
    expect(resto).toEqual([]);
    expect(b).toEqual({ desde: "2027-09-11", hasta: "2027-09-19", seguidos: 9, pedir: ["2027-09-13", "2027-09-14", "2027-09-15", "2027-09-16"] });
});

test("ningún reparto hecho a mano supera al propuesto", () => {
    // Todas las formas de pedir cuatro días en uno o dos tramos, contadas una por una.
    for (const anio of [2027, 2028]) {
        const dias: string[] = [];
        for (let f = `${anio}-01-01`; f <= `${anio}-12-31`; f = masDias(f, 1)) if (!libre(f)) dias.push(f);
        const largo = (i: number, k: number) => { let a = dias[i]!, b = dias[i + k - 1]!; while (libre(masDias(a, -1))) a = masDias(a, -1); while (libre(masDias(b, 1))) b = masDias(b, 1); return (Date.parse(b) - Date.parse(a)) / 86_400_000 + 1; };
        let uno = 0, dos = 0;
        const L = [1, 2, 3, 4].map((k) => dias.map((_, i) => (i + k <= dias.length ? largo(i, k) : 0)));
        for (let i = 0; i < dias.length; i++) {
            uno = Math.max(uno, L[3]![i]!);
            for (let k = 1; k <= 3; k++) for (let j = i + k + 1; j < dias.length; j++) if (L[k - 1]![i]! && L[3 - k]![j]!) dos = Math.max(dos, L[k - 1]![i]! + L[3 - k]![j]!);
        }
        const planUno = mejorReparto({ ...base, anio, dias: 4 })!, planDos = mejorReparto({ ...base, anio, dias: 4, partes: 2 })!;
        expect([suma(planUno), suma(planDos)]).toEqual([uno, dos]);
        revisar(planUno, 4); revisar(planDos, 4);
    }
});

test("quince días en tres partes, con diez hábiles seguidos si la ley los pide", () => {
    const libreDeRegla = mejorReparto({ ...base, dias: 15, partes: 3 })!, conRegla = mejorReparto({ ...base, dias: 15, partes: 3, diezSeguidos: true })!;
    revisar(libreDeRegla, 15); revisar(conRegla, 15);
    expect(conRegla).toHaveLength(3);
    expect(Math.max(...conRegla.map((b) => b.pedir.length))).toBeGreaterThanOrEqual(10);
    expect(suma(libreDeRegla)).toBeGreaterThanOrEqual(suma(conRegla));
});

test("solo propone desde mañana y dentro de los meses elegidos; si no cabe, lo dice", () => {
    const plan = mejorReparto({ ...base, anio: 2026, dias: 3, hoy: "2026-12-22" })!;
    expect(plan[0]!.pedir[0]! > "2026-12-22").toBe(true);
    const invierno = mejorReparto({ ...base, dias: 6, partes: 2, mesDesde: 6, mesHasta: 7 })!;
    for (const f of invierno.flatMap((b) => b.pedir)) expect(["06", "07"]).toContain(f.slice(5, 7));
    expect(mejorReparto({ ...base, anio: 2026, dias: 15, hoy: "2026-12-22" })).toBeNull();
    expect(mejorReparto({ ...base, dias: 2, partes: 3 })).toBeNull();
});

test("los sándwich, los fines de semana largos y el próximo feriado", () => {
    // En 2027 ningún feriado de lunes a viernes cae martes ni jueves: no hay sándwich.
    expect(sandwiches(base)).toEqual([]);
    expect(sandwiches({ ...base, anio: 2026, hoy: "2026-01-01" }).map((s) => s.pedir[0])).toEqual(["2026-01-02", "2026-05-22", "2026-07-17", "2026-12-07"]);
    expect(sandwiches({ ...base, anio: 2028 }).every((s) => s.pedir.length === 1 && s.seguidos >= 4)).toBe(true);
    const largos = finesDeSemanaLargos(2027);
    expect(largos.map((l) => l.desde)).toEqual(["2027-01-01", "2027-03-26", "2027-05-21", "2027-06-19", "2027-06-26", "2027-07-16", "2027-09-17", "2027-10-09", "2027-10-30"]);
    expect(largos.every((l) => l.seguidos === 3)).toBe(true);
    expect(proximoFeriado("2026-12-22")).toMatchObject({ fecha: "2026-12-25", nombre: "Navidad" });
    expect(proximoFeriado("2026-12-26").fecha).toBe("2027-01-01");
});

test("los regionales cuentan solo si se eligen", () => {
    expect(feriadosCon(2027, "ninguna")).toHaveLength(17);
    expect(feriadosCon(2027, "arica").find((f) => f.fecha === "2027-06-07")?.nombre).toContain("Morro de Arica");
    expect(finesDeSemanaLargos(2027, "chillan").some((l) => l.desde === "2027-08-20")).toBe(true);
});

test("el calendario trae los días completos, con el término al día siguiente", () => {
    const ics = calendarioIcs([{ desde: "2027-09-11", hasta: "2027-09-19", titulo: "Vacaciones" }], 2027);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270911\r\nDTEND;VALUE=DATE:20270920\r\nSUMMARY:Vacaciones");
});

test("treinta días en cuatro partes se calculan al tiro", () => {
    const t = performance.now();
    revisar(mejorReparto({ ...base, dias: 30, partes: 4, diezSeguidos: true })!, 30);
    expect(performance.now() - t).toBeLessThan(400);
});

test("lo que dicen las preguntas frecuentes sale de las mismas cuentas", () => {
    const mes = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-CL", { month: "long", timeZone: "UTC" }), dia = (f: string) => Number(f.slice(8));
    const respuesta = (slug: "feriados" | "dias-habiles", empieza: string) => TOOLS_COPY[slug]!.faq.find((p) => p.question.startsWith(empieza))!.answer;
    const largos = respuesta("feriados", "¿Cuáles son los fines de semana largos");
    for (const l of finesDeSemanaLargos(2027)) expect(largos).toContain(mes(l.desde) === mes(l.hasta) ? `${dia(l.desde)} al ${dia(l.hasta)} de ${mes(l.hasta)}` : `${dia(l.desde)} de ${mes(l.desde)} al ${dia(l.hasta)} de ${mes(l.hasta)}`);
    expect([4, 2].map((dias) => { const [b] = mejorReparto({ ...base, dias })!; return [b!.pedir[0], b!.pedir.at(-1), b!.seguidos]; })).toEqual([["2027-06-22", "2027-06-25", 10], ["2027-12-09", "2027-12-10", 5]]);
    const porMes = Array.from({ length: 12 }, (_, m) => { let n = 0; for (let f = `2027-${String(m + 1).padStart(2, "0")}-01`; Number(f.slice(5, 7)) === m + 1 && f < "2028"; f = masDias(f, 1)) if (!libre(f)) n++; return `${n} en ${mes(`2027-${String(m + 1).padStart(2, "0")}-01`)}`; });
    const habiles = respuesta("dias-habiles", "¿Cuántos días hábiles tiene 2027");
    for (const m of porMes) expect(habiles).toContain(m);
    expect(habiles).toContain(`${porMes.reduce((n, m) => n + Number.parseInt(m, 10), 0)} de lunes a viernes`);
});

test("la fecha larga se escribe igual que la del navegador, los diez años que cubre el calendario", () => {
    const deIntl = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    for (let n = aNumero("2021-01-01"); n <= aNumero("2030-12-31"); n++) { const f = deNumero(n); expect(fechaLarga(f)).toBe(deIntl.format(new Date(`${f}T12:00:00Z`)).replace(",", "")); }
    expect([fechaLarga("2026-13-01"), fechaLarga("")]).toEqual(["2026-13-01", ""]);
});

test("un número de día vuelve a ser la misma fecha", () => {
    for (const f of ["1970-01-01", "2024-02-29", "2026-12-31", "2027-01-01"]) expect(deNumero(aNumero(f))).toBe(f);
    expect(aNumero("2027-01-01") - aNumero("2026-12-31")).toBe(1);
});
