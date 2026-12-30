import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { cuerpoFrases, FRASES, IDIOMAS } from "@/modules/manual/frases/vista";

const todas = FRASES.flatMap((f) => Object.entries(f.t).map(([l, t]) => ({ f: f.id, l, texto: t[0], id: t[1], autor: t[2] })));
test("ninguna traducción se retoca a mano: salen de scripts/manual/frases", () => {
    expect(createHash("sha256").update(JSON.stringify(todas)).digest("hex").slice(0, 16)).toBe("5c71e64108ed657b");
    for (const t of todas) { expect(t.texto.trim(), `${t.f} ${t.l}`).not.toBe(""); expect(t.id).toBeGreaterThan(0); expect(t.autor, `${t.f} ${t.l}`).toMatch(/\S/); }
});
test("cada idioma trae con qué pedir ayuda, y se escribe con su letra", () => {
    const letra: Record<string, RegExp> = { zh: /\p{Script=Han}/u, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, ru: /\p{Script=Cyrillic}/u, uk: /\p{Script=Cyrillic}/u, ar: /\p{Script=Arabic}/u };
    for (const { id } of IDIOMAS) { const l = todas.filter((t) => t.l === id); expect(l.length, id).toBeGreaterThanOrEqual(24); for (const f of ["ayuda", "necesito-ayuda", "policia", "gracias"]) expect(l.some((t) => t.f === f), `${id} ${f}`).toBe(true); for (const t of l) expect(t.texto, t.f).toMatch(letra[id] ?? /\p{Script=Latin}/u); }
    // «Fire!» también es «¡disparen!»: en inglés no va.
    expect(todas.some((t) => /shoot|撃て/i.test(t.texto))).toBe(false);
});
test("la página nombra a cada autor y dice lo que falta", () => {
    const h = cuerpoFrases(); for (const a of new Set(todas.map((t) => t.autor))) expect(h, a).toContain(a.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`));
    expect(h).toContain("CC BY 2.0"); expect(h).toContain("No las revisó un intérprete"); expect(h).toContain("creole haitiano");
});
