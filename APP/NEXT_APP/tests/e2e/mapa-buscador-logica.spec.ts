import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ciudadDe } from "../../src/modules/mapa/pagina/planeta/paises";
import { busca, type Lista } from "../../src/modules/planeta/lugares";

/** Escribir un nombre y apretar Enter, con la lista de verdad. En /planeta el buscador mira Chile; en /mapa, el país abierto o ninguno. */
const LISTA = JSON.parse(readFileSync(join("public", "planeta", "lugares.json"), "utf8")) as Lista;
const va = (texto: string, pais: string | null) => { const c = ciudadDe((t, n, p) => busca(p ? LISTA.filter((x) => x[1] === p) : LISTA, t, n), texto, pais); return c && `${c[0]}, ${c[1]}`; };

test("mirando Chile, el nombre exacto de una ciudad de afuera le gana a una comuna que solo se parece", () => {
    expect(["Lima", "la paz", "San Francisco", "Lagos", "Berna", "Lima, Perú"].map((x) => va(x, "Chile"))).toEqual(["Lima, Perú", "La Paz, Bolivia", "San Francisco, Estados Unidos", "Lagos, Nigeria", "Berna, Suiza", "Lima, Perú"]);
    expect(["conce", "valpar", "Santiago", "san pedro", "Los Angeles", "ñuñoa"].map((x) => va(x, "Chile")?.split(", ")[1])).toEqual(Array<string>(6).fill("Chile")); expect(va("conce", "Chile")).toBe("Concepción, Chile"); expect(va("Santiago", "Chile")).toBe("Santiago, Chile");
});
test("toda comuna escrita tal cual sigue llegando a Chile", () => {
    expect(LISTA.filter((x) => x[1] === "Chile" && va(x[0], "Chile") !== `${x[0]}, Chile`).map((x) => x[0])).toEqual([]);
});
test("mirando otro país, lo suyo va primero aunque el nombre exacto esté en otra parte", () => {
    expect([va("Santa Cruz", "Bolivia"), va("San Miguel", "Argentina"), va("Victoria", "México")].map((x) => x?.split(", ").at(-1))).toEqual(["Bolivia", "Argentina", "México"]);
    expect(va("Lima", null)).toBe("Lima, Perú"); expect(va("lim", null), "sin país abierto, a medias no se adivina antes que la comuna").toBeUndefined(); expect(va("zzzz", "Chile")).toBeUndefined();
});
