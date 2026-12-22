import { expect, test } from "@playwright/test";
import { UMBRAL_AMENAZA, conPuntos, puntosAhora } from "../../src/lib/auth/puntaje-amenaza";

/** El puntaje que pausa el ingreso desde una IP. El 21-12-2026 siete ingresos correctos bastaban para dejar fuera al dueño. */
const MIN = 60_000;
const entro = { severity: "LOW", category: "AUTHENTICATION", outcome: "SUCCESS" } as const;
const fallo = { severity: "MEDIUM", category: "AUTHENTICATION", outcome: "FAILURE" } as const;
const enPausa = { ...fallo, details: { reason: "IP_BLOCKED_THREAT_SCORE" } } as const;
const apiEnPausa = { severity: "MEDIUM", category: "API_ABUSE", outcome: "BLOCKED", details: { abuseType: "IP_BLOCKED" } } as const;

test("entrar bien, las veces que sea, no acerca a la pausa", () => {
    let p = conPuntos(undefined, fallo, 0);
    const antes = p.puntos;
    for (let i = 0; i < 40; i++) p = conPuntos(p, entro, 1_000);
    expect(p.puntos).toBe(antes);
});

test("cuatro fallas seguidas pausan la IP, y la pausa termina aunque siga intentando", () => {
    let p = conPuntos(undefined, fallo, 0);
    for (let i = 1; i < 4; i++) p = conPuntos(p, fallo, i * 1_000);
    expect(puntosAhora(p, 3_000)).toBeGreaterThanOrEqual(UMBRAL_AMENAZA);
    // Un intento por minuto durante la pausa: el rechazo por la pausa misma no la alarga.
    for (let m = 1; m <= 6; m++) p = conPuntos(p, m % 2 ? enPausa : apiEnPausa, 3_000 + m * MIN);
    expect(puntosAhora(p, 3_000 + 6 * MIN)).toBeLessThan(UMBRAL_AMENAZA);
});

test("los intentos muy seguidos no congelan el descuento por tiempo", () => {
    let p = conPuntos(undefined, fallo, 0);
    for (let s = 20; s <= 600; s += 20) p = conPuntos(p, entro, s * 1_000);
    expect(puntosAhora(p, 10 * MIN)).toBe(0);
});

test("un ataque sigue sumando, con tope, y sacar datos cuenta aunque resulte", () => {
    let p = conPuntos(undefined, { severity: "CRITICAL", category: "INJECTION_ATTEMPT", outcome: "BLOCKED" }, 0);
    expect(p.puntos).toBeGreaterThanOrEqual(UMBRAL_AMENAZA);
    for (let i = 0; i < 50; i++) p = conPuntos(p, { severity: "CRITICAL", category: "INJECTION_ATTEMPT", outcome: "BLOCKED" }, i);
    // Con tope: la pausa dura hasta media hora desde el último golpe, no el día entero.
    expect(puntosAhora(p, 29 * MIN)).toBeGreaterThanOrEqual(UMBRAL_AMENAZA);
    expect(puntosAhora(p, 32 * MIN)).toBeLessThan(UMBRAL_AMENAZA);
    expect(conPuntos(undefined, { severity: "MEDIUM", category: "DATA_EXFILTRATION", outcome: "SUCCESS" }, 0).puntos).toBe(15);
});
