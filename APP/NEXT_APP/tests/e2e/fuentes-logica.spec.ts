import { expect, test } from "@playwright/test";
import { FUENTES, puntos, temaDe, TIPOS } from "../../src/modules/pulse/lib/fuentes";
import { enIngles, resumen, titular } from "../../src/modules/pulse/lib/titular";
import { fiel } from "../../src/modules/pulse/lib/fiel";
import type { PulseNewsItem } from "../../src/modules/pulse/types";

const nota = (n: Partial<PulseNewsItem>): PulseNewsItem => ({ id: "x", title: "A new release", url: "https://x.cl", source: "X", category: "dev", publishedAt: "2026-12-21T00:00:00Z", timestampLabel: "", ...n } as PulseNewsItem);

test.describe("fuentes del blog", () => {
    test("cada fuente está completa, por https y sin repetir", () => {
        expect(new Set(FUENTES.map((f) => f.nombre)).size).toBe(FUENTES.length);
        expect(new Set(FUENTES.map((f) => f.canal)).size).toBe(FUENTES.length);
        for (const f of FUENTES) {
            expect(new URL(f.sitio).protocol, f.nombre).toBe("https:");
            expect(new URL(f.canal).protocol, f.nombre).toBe("https:");
            expect(TIPOS[f.tipo], f.nombre).toBeTruthy();
        }
        for (const tema of ["ai", "security", "dev", "chile", "startup"]) expect(FUENTES.filter((f) => f.tema === tema).length, tema).toBeGreaterThan(2);
    });

    test("el tema se decide por palabras enteras: «email» no es IA ni «source» es seguridad", () => {
        for (const t of ["How we built our email service in HTML", "Open source funding in detail", "Capital markets and rapid prototyping", "Maintaining a daily build"]) expect(temaDe(t, "dev"), t).toBe("dev");
        expect(temaDe("CVE-2026-1234: critical flaw in OpenSSL", "dev")).toBe("security");
        expect(temaDe("Presentamos agentes de IA para el borde", "dev")).toBe("ai");
        expect(temaDe("Prompt injection: a new vulnerability class", "startup")).toBe("security");
    });

    test("una falla en uso pesa más que una versión nueva, y nunca pasa de diez", () => {
        expect(puntos({ peso: 3 }, "Critical flaw actively exploited")).toBeGreaterThan(puntos({ peso: 3 }, "Node 26.1 released"));
        expect(puntos({ peso: 3 }, "Node 26.1 released")).toBeGreaterThan(puntos({ peso: 3 }, "Thoughts on testing"));
        expect(puntos({ peso: 5 }, "Critical zero-day patch released 1.2")).toBe(10);
    });
});

test.describe("traducción de titulares", () => {
    test("se rechaza lo que cambia cifras, códigos o agrega enlaces", () => {
        const o = "Critical CVE-2026-1234 flaw hits 3,500 servers running OpenSSL 3.2";
        expect(fiel(o, "Falla crítica CVE-2026-1234 afecta a 3.500 servidores con OpenSSL 3.2")).toBe(true);
        expect(fiel(o, "Falla crítica CVE-2026-1234 afecta a 35.000 servidores con OpenSSL 3.2")).toBe(false);
        expect(fiel(o, "Falla crítica CVE-2026-1243 afecta a 3.500 servidores con OpenSSL 3.2")).toBe(false);
        expect(fiel("Introducing the new editor", "Presentamos el nuevo editor: https://malo.example")).toBe(false);
        expect(fiel("Introducing the new editor", "<b>Presentamos el nuevo editor</b>")).toBe(false);
        expect(fiel("Introducing the new editor", "Editor")).toBe(false);
        expect(fiel("Introducing the new editor", "Introducing the new editor")).toBe(false);
    });

    test("se muestra el titular traducido y, si falta, el original marcado en inglés", () => {
        expect(titular(nota({ idioma: "en", tituloEs: "Una versión nueva" }))).toEqual({ texto: "Una versión nueva", traducido: true });
        expect(titular(nota({ idioma: "en" }))).toEqual({ texto: "A new release", lang: "en", traducido: false });
        expect(titular(nota({ idioma: "es", title: "Subtel is on" })).lang).toBeUndefined();
        expect(enIngles(nota({ idioma: undefined, title: "The best of the web" }))).toBe(true);
        expect(resumen(nota({}))).toBeNull();
    });
});
