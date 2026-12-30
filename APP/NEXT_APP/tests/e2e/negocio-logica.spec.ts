import { expect, test } from "@playwright/test";
import { conEnie, diceDominioLibre, enDireccion, formas } from "../../src/lib/tools/negocio/nombre";

test("el nombre queda como lo acepta un dominio", () => {
    for (const [n, d] of [["Café Luna", "cafeluna"], ["Ñandú & Hijos", "nanduyhijos"], ["  3 Marías  ", "3marias"], ["¡¡!!", ""], ["L'Atelier", "latelier"]]) expect(enDireccion(n!), n).toBe(d);
    expect(formas("Café Luna")).toEqual(["cafeluna", "cafelunachile", "cafelunacl"]); expect(formas("Pan Chile")).toEqual(["panchile", "somospanchile", "panchilecl"]); expect(formas("a")).toEqual([]);
    for (const f of formas("Un nombre larguísimo ".repeat(6))) expect(f.length).toBeLessThanOrEqual(63);
    expect(conEnie("La Señora")).toBe("laseñora"); expect(conEnie("Café")).toBeNull();
});
test("de un .cl nunca se dice «libre» a secas, y lo que no se supo se dice", () => {
    const no = { existe: false, desde: null, recibe: false }, hoy = Date.UTC(2026, 11, 30);
    expect(diceDominioLibre("cafeluna.cl", no, hoy)).toEqual({ t: "Parece libre", libre: true }); expect(diceDominioLibre("cafeluna.com", no, hoy).t).toBe("Libre");
    expect(diceDominioLibre("x.com", { existe: true, desde: "2009-12-29", recibe: true }, hoy)).toEqual({ t: "Tomado hace 17 años", libre: false }); expect(diceDominioLibre("x.cl", { existe: true, desde: null, recibe: null }, hoy).t).toBe("Tomado");
    for (const f of ["falla", { existe: null, desde: null, recibe: null }] as const) expect(diceDominioLibre("x.com", f, hoy)).toEqual({ t: "No se pudo saber", libre: false });
});
