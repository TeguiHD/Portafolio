import { expect, test } from "@playwright/test";
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { SIN_DATO } from "../../src/modules/mapa/planeta/capas";
import { leerFirms } from "../../src/modules/mapa/planeta/focos";
import { enPaises } from "../../src/modules/mapa/planeta/lugares";
import { archivoDe, empaca, INDICE, type Indice } from "../../src/modules/mapa/planeta/paquete";
import { zonas } from "../../src/modules/mapa/planeta/recolecta";
import { resumir } from "../../src/modules/mapa/planeta/resumir";
import type { Sismo } from "../../src/modules/mapa/planeta/sismos";
import { crear, cuadro, deEventos, deSismos, dura, planeta } from "../../src/modules/mapa/servidor/planeta";
import { boletin, M, red, texto } from "./mapa-planeta-ayuda";

/** Los recortes de sismos terminan a las 20:15 del 28. */
const INICIO = Date.parse("2026-12-28T20:30:00Z");
type Falla = "usgs" | "emsc" | "gdacs" | "eonet" | "PHEB" | "PAAQ" | "solar";
const DE: Record<Falla, string> = { usgs: "earthquake.usgs.gov", emsc: "seismicportal", gdacs: "gdacs.org", eonet: "eonet", PHEB: "PHEBCAP", PAAQ: "PAAQCAP", solar: "swpc.noaa.gov" };
const escalas = (g = "0") => { const x = (d: string, h: string) => ({ DateStamp: d, TimeStamp: h, R: { Scale: "0" }, S: { Scale: "0" }, G: { Scale: g } }); return JSON.stringify({ "0": x("2026-12-28", "20:24:00"), "2": x("2026-12-29", "00:00:00") }); };
/** Las siete fuentes con sus recortes; las de `caidas` contestan 503. */
function mundo(caidas: Set<Falla> = new Set(), aviso = texto("tsunami.xml")) {
    return red((u) => {
        const cual = (Object.keys(DE) as Falla[]).find((k) => u.includes(DE[k]))!;
        if (caidas.has(cual)) return 503;
        return cual === "PHEB" ? aviso : cual === "PAAQ" ? texto("tsunami.xml") : cual === "solar" ? escalas() : texto(`${cual}.json`);
    });
}
const sismo = (o: Partial<Sismo> = {}): Sismo => ({ id: "x", t: M - 60, la: -33, lo: -71, prof: 30, m: 6.1, tipo: "mww", segun: "USGS", otras: [], donde: "", revisado: true, tsunami: false, alerta: null, fuentes: ["usgs"], ...o });

test.describe("qué pasa en el mundo", () => {
    test("una visita trae las cinco capas, con fuente, hora y en español", async () => {
        const r = mundo();
        const d = await planeta(crear(r.p, "", () => INICIO), () => INICIO);
        expect(r.pedidos.length).toBe(7);
        expect(d.sismos).toMatchObject({ estado: "al-dia", fuente: "USGS y EMSC", respaldo: false, dice: "" });
        expect(d.graves).toMatchObject({ estado: "al-dia", fuente: "GDACS", respaldo: false, dice: "" });
        expect(d.tsunami).toMatchObject({ estado: "al-dia", avisos: [], dice: "" });
        expect(d.solar).toMatchObject({ estado: "al-dia", g: 0, manana: 0, hasta: INICIO / 60_000 - 6 });
        expect(d.sismos.hasta).toBeGreaterThan(INICIO / 60_000 - 360);
        expect(d.sismos.lista.length).toBeGreaterThan(5);
        for (const x of d.sismos.lista) {
            expect(Math.max(x.m, ...(x.otras ?? []).map((o) => o.m))).toBeGreaterThanOrEqual(4.5);
            expect(x.d).toMatch(/^(a [\d.]+ km|cerca) de .+, .+$/);
        }
        for (const x of d.graves.lista) expect(`${x.titulo} ${x.d} ${x.nota}`).not.toMatch(/drought|earthquake|cyclone|undefined|null/i);
        expect(JSON.stringify(d).length).toBeLessThan(60_000);
    });

    test("cien visitas a la vez provocan una sola bajada, y las siguientes ninguna hasta que toca", async () => {
        const r = mundo();
        let t = INICIO;
        const m = crear(r.p, "", () => t);
        await Promise.all(Array.from({ length: 100 }, () => planeta(m, () => t)));
        expect(r.pedidos.length).toBe(7);
        t += 2 * 60_000;
        await planeta(m, () => t);
        expect(r.pedidos.length).toBe(7);
        t += 4 * 60_000;
        await Promise.all(Array.from({ length: 100 }, () => planeta(m, () => t)));
        await new Promise((ya) => setTimeout(ya, 50));
        expect(r.pedidos.length).toBe(7 + 5); // sismos, tsunami y tormenta solar; lo más grave todavía no
    });

    test("lo calculado se entrega igual a todos: no se vuelve a buscar la ciudad de cada sismo", async () => {
        const m = crear(mundo().p, "", () => INICIO);
        const [a, b] = [await planeta(m, () => INICIO), await planeta(m, () => INICIO)];
        expect(a.sismos.lista[0]).toBe(b.sismos.lista[0]);
        expect(a.graves.lista[0]).toBe(b.graves.lista[0]);
    });

    test("si una fuente se cae queda lo anterior con su hora; después dice que está atrasado y al final que no hay dato", async () => {
        const caidas = new Set<Falla>();
        let t = INICIO;
        const m = crear(mundo(caidas).p, "", () => t);
        const antes = await planeta(m, () => t);
        for (const k of Object.keys(DE) as Falla[]) caidas.add(k);
        t += 12 * 60_000;
        await planeta(m, () => t);
        const luego = await planeta(m, () => t);
        expect(luego.graves.hasta).toBe(antes.graves.hasta);
        expect(luego.graves.estado).toBe("al-dia");
        t += 40 * 60_000;
        const tarde = await planeta(m, () => t);
        expect(tarde.graves).toMatchObject({ estado: "atrasada", dice: "Este dato está atrasado." });
        expect(tarde.graves.lista.length).toBe(antes.graves.lista.length);
        t += 25 * 3_600_000;
        const nada = await planeta(m, () => t);
        expect(nada.graves).toMatchObject({ estado: "sin-dato", hasta: null, lista: [], dice: SIN_DATO.eventos });
        expect(nada.sismos).toMatchObject({ estado: "sin-dato", lista: [], dice: SIN_DATO.sismos });
        expect(nada.solar).toMatchObject({ estado: "sin-dato", hasta: null });
        expect(dura(nada, false)).toBe(15);
    });

    test("sin GDACS la lista sale del respaldo y lo dice; sin un catálogo de sismos, dice cuál falta", async () => {
        const g = await planeta(crear(mundo(new Set<Falla>(["gdacs"])).p, "", () => INICIO), () => INICIO);
        expect(g.graves).toMatchObject({ respaldo: true, fuente: "USGS y NASA EONET" });
        expect(g.graves.dice).toBe("GDACS no contesta. Mientras tanto, la lista trae solo sismos y ciclones.");
        expect(dura(g, false)).toBe(60);
        const e = await planeta(crear(mundo(new Set<Falla>(["emsc"])).p, "", () => INICIO), () => INICIO);
        expect(e.sismos).toMatchObject({ estado: "al-dia", fuente: "USGS" });
        expect(e.sismos.dice).toContain("El EMSC no contesta");
    });

    test("dos magnitudes que difieren en 0,3 o más van las dos, con quien las firma, también en lo más grave", () => {
        const q = sismo({ otras: [{ m: 6.5, tipo: "mw", segun: "JMA, Japón" }] });
        expect(deSismos([q])[0]).toMatchObject({ m: 6.1, s: "USGS", otras: [{ m: 6.5, s: "JMA, Japón" }] });
        const e = { id: "gdacs-EQ1", tipo: "sismo" as const, nivel: 3 as const, la: -33, lo: -71, nombre: "", paises: ["CL"], medida: 6.1, desde: q.t, hasta: q.t, actualizado: q.t, fuente: "gdacs" as const, enlace: null, mismos: ["x"] };
        expect(deEventos([e], [q])[0]).toMatchObject({ titulo: "Sismo de magnitud 6,1 o 6,5", nota: "6,1 según USGS, 6,5 según JMA, Japón" });
        expect(deEventos([{ ...e, medida: 5.5 }], [sismo()])[0]!.nota).toBe("6,1 según USGS, 5,5 según GDACS");
        expect(deEventos([{ ...e, medida: 6 }], [sismo()])[0]).toMatchObject({ titulo: "Sismo de magnitud 6,1", nota: "" });
        expect(deSismos([sismo({ m: 4.3, otras: [{ m: 4.6, tipo: "mb", segun: "EMSC" }] }), sismo({ m: 4.4 })]).length).toBe(1);
    });

    test("un boletín de tsunami vigente sale con quién lo emite, y al vencer desaparece", async () => {
        let t = INICIO;
        const m = crear(mundo(new Set(), boletin("Tsunami Warning", INICIO - 600_000, INICIO + 1_800_000)).p, "", () => t);
        const d = await planeta(m, () => t);
        expect(d.tsunami.avisos).toMatchObject([{ titulo: "Alerta de tsunami", hasta: INICIO / 60_000 + 30 }]);
        expect(d.tsunami.avisos[0]!.de).toContain("PTWC");
        expect(d.tsunami.avisos[0]!.enlace).toMatch(/^https:\/\/www\.tsunami\.gov\//);
        expect(dura(d, false)).toBe(60);
        t += 2 * 3_600_000;
        expect((await planeta(m, () => t)).tsunami.avisos).toEqual([]);
    });

    test("si no contesta ningún centro de tsunami, se dice; no parece que no haya avisos", async () => {
        const nada = await planeta(crear(mundo(new Set<Falla>(["PHEB", "PAAQ"])).p, "", () => INICIO), () => INICIO);
        expect(nada.tsunami).toMatchObject({ estado: "sin-dato", dice: SIN_DATO.tsunami });
        const uno = await planeta(crear(mundo(new Set<Falla>(["PAAQ"])).p, "", () => INICIO), () => INICIO);
        expect(uno.tsunami.dice).toContain("Solo contestó uno");
    });

    test("los países de una sequía van del más conocido al menos, y con «e» donde corresponde", () => {
        expect(enPaises(["AW", "BO", "BR", "CO", "EC"])).toBe("en Brasil, Colombia y 3 países más");
        expect(enPaises(["CN"])).toBe("en China");
        expect(enPaises(["FR", "IT"])).toBe("en Francia e Italia");
        expect(enPaises(["ZZ"])).toBe("");
    });
});

test.describe("focos del mundo desde la carpeta", () => {
    const T = Date.parse("2026-12-29T02:20:00Z");
    let carpeta = "";
    test.beforeEach(async () => { carpeta = await mkdtemp(join(tmpdir(), "mundo-")); });
    test.afterEach(async () => { await rm(carpeta, { recursive: true, force: true }); });
    const escribe = async (v: string, previa: string | null, cambios: Partial<Indice> = {}) => {
        const f = leerFirms(texto("firms-n20.csv"), M), r = resumir(f, M);
        const i: Indice = { v, previa, hecho: M, hasta: f.masNuevo!, horas: 24, total: r.total, bajas: r.bajas, fijas: 0, fuente: "NASA FIRMS", respaldo: false, porque: "", faltan: [], pendientes: 0, zonas: zonas(r), ...cambios };
        await writeFile(join(carpeta, archivoDe(v)), empaca(r));
        await writeFile(join(carpeta, ".x"), JSON.stringify(i));
        await rename(join(carpeta, ".x"), join(carpeta, INDICE));
        return r;
    };

    test("sin carpeta, sin archivo o con uno ilegible dice que no hay dato, y no baja nada de la NASA", async () => {
        const r = mundo();
        const nada = { estado: "sin-dato", v: null, total: 0, zonas: [], dice: SIN_DATO.focos };
        expect((await planeta(crear(r.p, "", () => T), () => T)).fuego).toMatchObject(nada);
        expect((await planeta(crear(r.p, carpeta, () => T), () => T)).fuego).toMatchObject(nada);
        await writeFile(join(carpeta, INDICE), "{ cortado");
        expect((await planeta(crear(r.p, carpeta, () => T), () => T)).fuego).toMatchObject(nada);
        expect(r.pedidos.filter((u) => u.includes("firms"))).toEqual([]);
        expect(SIN_DATO.focos).toContain("Que el mapa esté vacío no significa que no haya incendios");
    });

    test("entrega las zonas y cada cuadro; una versión o un cuadro inventados no llegan al disco", async () => {
        const r = await escribe("aaaaaa", null);
        const m = crear(mundo().p, carpeta, () => T);
        const d = (await planeta(m, () => T)).fuego;
        expect(d).toMatchObject({ estado: "al-dia", v: "aaaaaa", horas: 24, fuente: "NASA FIRMS", dice: "" });
        expect(d.total).toBe(r.total);
        expect(JSON.parse(gunzipSync((await cuadro("aaaaaa", "0-0-0", m))!).toString())).toEqual(r.niveles[0]!.get("0-0"));
        for (const [v, c] of [["bbbbbb", "0-0-0"], ["../../etc/passwd", "0-0-0"], ["aaaaaa", "../0"], ["aaaaaa", "9-0-0"]] as const) expect(await cuadro(v, c, m)).toBeNull();
        expect([...m.paquetes.keys()]).toEqual(["aaaaaa"]);
    });

    test("cuando llega otra versión, la anterior se sigue entregando a quien ya la tenía", async () => {
        await escribe("aaaaaa", null);
        let t = T;
        const m = crear(mundo().p, carpeta, () => t);
        await cuadro("aaaaaa", "0-0-0", m);
        await escribe("bbbbbb", "aaaaaa");
        t += 5 * 60_000;
        await planeta(m, () => t);
        expect(await cuadro("bbbbbb", "0-0-0", m)).not.toBeNull();
        expect(await cuadro("aaaaaa", "0-0-0", m)).not.toBeNull();
    });

    test("si el paso que los baja se detuvo, primero dice que están atrasados y al día siguiente que no hay dato", async () => {
        await escribe("aaaaaa", null, { faltan: ["NOAA-21"], pendientes: 3 });
        const mira = async (horas: number) => { const t = () => T + horas * 3_600_000; return (await planeta(crear(mundo().p, carpeta, t), t)).fuego; };
        expect((await mira(0)).dice).toBe("No pudimos leer NOAA-21: pueden faltar focos. Quedan pasadas de satélite por leer: puede haber más focos.");
        expect(await mira(7)).toMatchObject({ estado: "atrasada" });
        expect((await mira(7)).dice).toContain("Este dato está atrasado.");
        expect(await mira(30)).toMatchObject({ estado: "sin-dato", v: null, dice: SIN_DATO.focos });
    });
});
