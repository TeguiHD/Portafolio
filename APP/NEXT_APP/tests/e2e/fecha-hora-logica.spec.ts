import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { fechaHora, horaDe } from "../../src/lib/fecha-hora";

/**
 * Cada navegador escribe a su manera una fecha con hora: «30 de diciembre a las 11:08 a. m.» o «30 de diciembre, 11:08 a. m.», y Firefox separa
 * «a. m.» con otro espacio. Si el servidor puso una y la página otra, React bota lo dibujado y se pierde lo que se alcanzó a escribir (30-12-2026).
 */
const ONCE = Date.UTC(2026, 11, 30, 14, 8, 5), MEDIANOCHE = Date.UTC(2026, 6, 1, 4, 5);

test("la fecha con hora se escribe igual en todas partes y con reloj de 24 horas", () => {
    expect(fechaHora(ONCE)).toBe("30 dic 2026, 11:08");
    expect(fechaHora(new Date(ONCE).toISOString(), { mes: "largo", anio: false })).toBe("30 de diciembre a las 11:08");
    expect(fechaHora(new Date(ONCE), { mes: "largo", semana: true })).toBe("miércoles 30 de diciembre de 2026 a las 11:08");
    expect(fechaHora(ONCE, { anio: false })).toBe("30 dic, 11:08");
    expect(fechaHora(ONCE, { mes: "largo", semana: true, segundos: true })).toBe("miércoles 30 de diciembre de 2026 a las 11:08:05");
    expect(horaDe(ONCE)).toBe("11:08"); expect(horaDe(ONCE, { segundos: true })).toBe("11:08:05");
    expect(fechaHora(Date.UTC(2026, 11, 30, 4, 5), { mes: "largo", anio: false })).toBe("30 de diciembre a la 01:05");
    // En invierno Chile está una hora más atrás, y la medianoche es 00, no 24.
    expect(fechaHora(MEDIANOCHE)).toBe("1 jul 2026, 00:05");
    expect(fechaHora(ONCE, { zona: "UTC" })).toBe("30 dic 2026, 14:08");
    expect(fechaHora("no es fecha")).toBe("sin fecha"); expect(horaDe(NaN)).toBe("sin hora");
});

test("ninguna pantalla vuelve a escribir la hora con el formato de cada navegador", () => {
    // Solo del servidor: un texto para el modelo de Finanzas y otro del registro.
    const APARTE = new Set(["src/services/finance-ai.ts", "src/lib/user-lifecycle.ts"]), malos: string[] = [];
    for (const f of execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "src"], { encoding: "utf8" }).split("\n").filter((x) => /\.tsx?$/.test(x) && !APARTE.has(x))) {
        const s = readFileSync(f, "utf8");
        for (const m of s.matchAll(/(new Date\([^()]*\))?(?:new Intl\.DateTimeFormat|\.(toLocaleDateString|toLocaleTimeString|toLocaleString))\(/g)) {
            let i = m.index + m[0].length, n = 1; const desde = i;
            while (n && i < s.length) { if (s[i] === "(") n++; if (s[i] === ")") n--; i++; }
            // Por partes no hay texto del navegador: cada pieza es un número.
            const args = s.slice(desde, i - 1); if (!/["']es-CL["']/.test(args) || /^\s*\.formatToParts/.test(s.slice(i))) continue;
            const hora = /\b(hour|timeStyle)\b/.test(args) || m[2] === "toLocaleTimeString" || (!!m[1] && m[2] === "toLocaleString"), dia = /\b(day|month|weekday|dateStyle)\b/.test(args) || (!!m[1] && m[2] === "toLocaleString");
            if (hora && (dia || !/hourCycle: *["']h23["']|hour12: *false/.test(args))) malos.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
        }
    }
    expect(malos, "usa fechaHora u horaDe de src/lib/fecha-hora.ts").toEqual([]);
});
