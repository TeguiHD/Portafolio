import { expect, test } from "@playwright/test";
import type { Pozo } from "../../src/modules/planeta/lector/lector";
import { diceRepunte, repunte } from "../../src/modules/planeta/repunte";

/* El repunte de los pozos. En todos, el agua parte a 10 m en 2006 y baja medio metro por año: 11 m en medio de 2006–2010 y 18,25 en medio de 2022–2023. Cambia dónde queda en 2024 y 2025. */
const P = { de: 2006, a: 2025 }, HOY = 2025;
const pozo = (f: (anio: number) => number): Pozo => ({ id: "1", lat: -33, lon: -70, cuenca: "", km: 5, hondura: { anio0: 2000, v: Float64Array.from({ length: HOY - 2000 + 1 }, (_, i) => f(2000 + i)) } });
const queda = (metros: number) => pozo((a) => (a < 2006 ? NaN : a < 2024 ? 10 + (a - 2006) / 2 : metros)), seDejoDeMedir = pozo((a) => (a < 2006 || a > 2021 ? NaN : 10 + (a - 2006) / 2));
const frase = (...l: Pozo[]) => diceRepunte(repunte(l, P, HOY));

test("1. sube en todos, y sigue más honda que al comienzo", () => {
    expect(repunte([queda(17), queda(17.5), queda(16)], P, HOY)).toEqual({ suben: 3, miden: 3, antes: { de: 2022, a: 2023 }, honda: { de: 2006, a: 2010 } });
    expect(frase(queda(17), queda(17.5), queda(16))).toBe("Desde 2022–2023 subió en los 3 que aún se miden, pero sigue más honda que en 2006–2010.");
});
test("2. sube en 2 de 3: el que se dejó de medir no cuenta, y el que siguió bajando sí", () => {
    expect(frase(queda(17), queda(17), queda(19), seDejoDeMedir)).toBe("Desde 2022–2023 subió en 2 de los 3 que aún se miden, pero sigue más honda que en 2006–2010.");
});
test("3. volvió a la hondura del comienzo: no se dice que siga más honda", () => {
    expect(frase(queda(10.5), queda(11.1))).toBe("Desde 2022–2023 subió en los 2 que aún se miden.");
});
test("4. sube en la mitad: no alcanza para decirlo", () => {
    expect(repunte([queda(17), queda(17), queda(19), queda(19)], P, HOY)).toBeNull(); expect(frase(queda(17), queda(17), queda(19), queda(19))).toBe("");
});
test("5. un solo pozo que aún se mide no habla por la zona; uno con menos de ocho años no entra", () => {
    const nuevo = pozo((a) => (a < 2020 ? NaN : a < 2024 ? 18 : 15));
    expect(repunte([queda(17), seDejoDeMedir, nuevo], P, HOY)).toBeNull();
});
test("6. la vara son 20 cm, y la época tiene que llegar al último año cerrado", () => {
    expect(repunte([queda(18.05), queda(18.05)], P, HOY), "20 cm justos").toMatchObject({ suben: 2, miden: 2 }); expect(repunte([queda(18.1), queda(18.1)], P, HOY), "15 cm").toBeNull();
    expect(repunte([queda(17), queda(17)], { de: 2001, a: 2020 }, HOY)).toBeNull(); expect(repunte([], P, HOY)).toBeNull();
});
test("la frase nunca pasa de 20 palabras ni dice que se recuperó", () => {
    for (const honda of [null, { de: 2006, a: 2010 }]) for (const suben of [2, 23, 31]) { const f = diceRepunte({ suben, miden: 31, antes: { de: 2022, a: 2023 }, honda }); expect(f.split(" ").length, f).toBeLessThanOrEqual(20); expect(f).not.toMatch(/recuper/i); }
});
