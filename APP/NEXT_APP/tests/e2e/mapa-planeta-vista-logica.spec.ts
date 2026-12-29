import { expect, test } from "@playwright/test";
import { escribeMundo, leeEnlace, leeMundo } from "../../src/modules/mapa/pagina/enlace";
import { DEL_MUNDO, filasDelMundo, itemCerca, marcasDelMundo } from "../../src/modules/mapa/pagina/planeta/filas";
import { FocosMundo } from "../../src/modules/mapa/pagina/planeta/focos";
import type { Lienzo } from "../../src/modules/mapa/pagina/lienzo";
import { SIN_DATO } from "../../src/modules/mapa/planeta/capas";
import type { Estado, Planeta } from "../../src/modules/mapa/planeta/tipos";

const T = Math.floor(Date.parse("2026-12-29T15:00:00Z") / 60_000);
const bien = (fuente: string): Estado => ({ estado: "al-dia", fuente, respaldo: false, hasta: T - 5, dice: "" });
const nada = (dice: string): Estado => ({ estado: "sin-dato", fuente: "", respaldo: false, hasta: null, dice });
const base: Planeta = {
    hecho: T,
    graves: { ...bien("GDACS"), lista: [
        { id: "gdacs-EQ1", tipo: "sismo", nivel: 3, titulo: "Sismo de magnitud 6,1 o 6,5", d: "a 59 km de Neijiang, China", nota: "6,1 según USGS, 6,5 según EMSC", la: 29.08, lo: 105.64, desde: T - 300, hasta: T - 300, enlace: "https://www.gdacs.org/report.aspx?eventid=1" },
        { id: "gdacs-DR2", tipo: "sequia", nivel: 2, titulo: "Sequía", d: "en Brasil, Colombia y 9 países más", nota: "", la: 1, lo: -65, desde: T - 200 * 1440, hasta: T - 1440, enlace: "https://otro.example/x" },
    ] },
    sismos: { ...bien("USGS y EMSC"), lista: [
        { id: "us7000abcd", t: T - 300, la: 29.08, lo: 105.64, k: 10, m: 6.1, s: "USGS", otras: [{ m: 6.5, s: "EMSC" }], d: "a 59 km de Neijiang, China" },
        { id: "emsc-20261229_1", t: T - 3000, la: -20, lo: -175, k: null, m: 4.6, s: "GeoNet, Nueva Zelandia", d: "a 140 km de Nukualofa, Tonga" },
    ] },
    tsunami: { ...bien("PTWC y NTWC"), avisos: [] },
    fuego: { ...bien("NASA FIRMS"), v: "aaaaaa", hecho: T - 10, horas: 24, total: 57_772, zonas: [{ la: 7.83, lo: 24.22, d: "a 200 km de Ouadda, República Centroafricana", n: 1421, p: 515, u: T - 200 }, { la: -10, lo: 130, d: "cerca de Darwin, Australia", n: 40, p: 12, u: T - 900 }] },
    cortes: {
        ...bien(""), cerrados: 2, aMedias: 1, obras: 778, sinLugar: 34, paises: ["ar", "es", "nl"],
        lista: [
            { id: "es-dgt:1", e: "cerrado", titulo: "No se pasa: derrumbe", lugar: "A-1604, km 13,5, Sabiñánigo", de: "Lo informa la DGT", t: T - 120, nota: "", pais: "es", enlace: null, la: 42.4, lo: -0.3 },
            { id: "nl-ndw:2", e: "cerrado", titulo: "No se pasa: sin causa informada", lugar: "Lugar sin precisar", de: "Lo informa NDW", t: null, nota: "", pais: "nl", enlace: null, la: 52, lo: 5 },
            { id: "es-dgt:3", e: "a-medias", titulo: "Se pasa a medias: nieve", lugar: "A-139, Benasque", de: "Lo informa la DGT", t: T - 30, nota: "Solo a ciertas horas.", pais: "es", enlace: "https://www.dgt.es/x", la: 42.6, lo: 0.5 },
        ],
        aChile: [{ id: "ar-rutas:9", e: "cerrado", titulo: "No se pasa: sin causa informada", lugar: "Ruta Nacional 150, San Juan, Arrequintin a límite con Chile", de: "Lo informa Vialidad Nacional de Argentina", t: T - 300, nota: "", pais: "ar", enlace: null }],
    },
};
const fila = (p: Planeta | null | undefined, id: (typeof DEL_MUNDO)[number]) => filasDelMundo(p, T).find((f) => f.id === id)!;

test.describe("las filas del mundo", () => {
    test("van en orden, con su cifra, su nota y su lista en español", () => {
        const f = filasDelMundo(base, T);
        expect(f.map((x) => x.id)).toEqual(["graves", "sismos", "cortes", "fuego", "temperatura", "viento", "lluvia"]);
        expect(f[0]).toMatchObject({ cifra: "1", unidad: "en rojo y 1 en naranjo", nota: "Sismo de magnitud 6,1 o 6,5, a 59 km de Neijiang, China" });
        expect(f[1]).toMatchObject({ cifra: "1", unidad: "sismo de 4,5 o más en 24 horas", nota: "El mayor de la semana fue de 6,1 o 6,5, a 59 km de Neijiang, China, a las 07:00", cuantos: "2 sismos", flecha: { dif: 1, tono: "mal" } });
        expect(fila(base, "cortes")).toMatchObject({ cifra: "2", unidad: "caminos cerrados", nota: "En 3 países que lo publican. De Chile no hay fuente", cuantos: "3 caminos" });
        expect(fila(base, "fuego")).toMatchObject({ cifra: "57.772", unidad: "focos de calor", nota: "En 24 horas. Donde hay más, a 200 km de Ouadda, República Centroafricana" });
    });

    test("cada línea dice dónde, cuándo y quién la firma si las fuentes difieren", () => {
        const [a, b] = fila(base, "sismos").items;
        expect(a).toMatchObject({ n: "A 59 km de Neijiang, China", dice: "6,1 o 6,5", titulo: "Sismo de 6,1 o 6,5", donde: "a 59 km de Neijiang, China", t: T - 300, quien: "USGS", enlace: "https://earthquake.usgs.gov/earthquakes/eventpage/us7000abcd" });
        expect(a!.chico).toBe("A las 07:00, a 10 km de profundidad. 6,1 según USGS, 6,5 según EMSC");
        expect(b!.enlace).toBeNull();
        expect(b!.quien).toBe("GeoNet, Nueva Zelandia");
        const [s, d] = fila(base, "graves").items;
        expect(s).toMatchObject({ dice: "Rojo", tono: "roja", quien: "GDACS", enlace: "https://www.gdacs.org/report.aspx?eventid=1" });
        expect(d!.chico).toMatch(/^En Brasil, Colombia y 9 países más, desde el \d+ de junio$/);
        expect(d!.enlace, "una dirección que no es de la fuente no se enlaza").toBeNull();
        expect(fila(base, "fuego").items[1]).toMatchObject({ tono: "brasa", titulo: "40 focos de calor" });
    });

    test("sin datos no hay un cero: dice que falta, y en fuego que el mapa vacío no significa que no haya incendios", () => {
        const p: Planeta = { ...base, graves: { ...nada(SIN_DATO.eventos), lista: [] }, sismos: { ...nada(SIN_DATO.sismos), lista: [] }, fuego: { ...base.fuego, ...nada(SIN_DATO.focos), v: null, total: 0, zonas: [] }, cortes: { ...base.cortes, ...nada(SIN_DATO.cortes), lista: [], aChile: [], paises: [] } };
        for (const f of filasDelMundo(p, T).slice(0, 4)) {
            expect(f).toMatchObject({ cifra: null, unidad: "Sin datos por ahora", items: [], hasta: null });
            expect(f.aviso.length).toBeGreaterThan(20);
        }
        expect(fila(p, "fuego").aviso).toContain("no significa que no haya incendios");
        expect(fila(p, "cortes").aviso).toContain("No sabemos si hay caminos cerrados");
        for (const f of filasDelMundo(null, T, null)) expect(f).toMatchObject({ cifra: null, unidad: "Sin datos por ahora", aviso: "No se pudo bajar. Se vuelve a pedir solo." });
        for (const f of filasDelMundo(undefined, T)) expect(f).toMatchObject({ cifra: null, unidad: "Bajando…", aviso: "" });
    });

    test("un corte dice el país, quién lo informa y a qué hora, y Chile nunca parece sin cortes", () => {
        const f = fila(base, "cortes"), [a, b, d] = f.items;
        expect(a).toMatchObject({ n: "A-1604, km 13,5, Sabiñánigo, España", chico: "No se pasa: derrumbe. Lo informa la DGT, a las 10:00", tono: "corte" });
        expect(b).toMatchObject({ n: "Países Bajos", chico: "No se pasa: sin causa informada. Lo informa NDW, sin hora" });
        expect(d).toMatchObject({ tono: "medias", quien: "DGT", enlace: "https://www.dgt.es/x" });
        expect(f.deChile).toEqual([
            "De Chile no sabemos: todavía no hay una fuente que se pueda usar.",
            "No se pasa: sin causa informada. Ruta Nacional 150, San Juan, Arrequintin a límite con Chile, según Argentina, a las 07:00.",
        ]);
        expect(f.fuera).toBe("No se muestran 778 obras y cierres programados, ni 34 avisos que no dicen el punto.");
        expect(JSON.stringify(f)).not.toMatch(/segur[ao]|camino abierto|alternativ/i);
    });

    test("un dato atrasado lo dice en la fila, con su hora", () => {
        const f = fila({ ...base, fuego: { ...base.fuego, estado: "atrasada", hasta: T - 500, dice: "Este dato está atrasado." } }, "fuego");
        expect(f.nota).toMatch(/^Dato de las 03:40\. En 24 horas\./);
        expect(f.aviso).toBe("Este dato está atrasado.");
    });

    test("nada grave de verdad es un cero, y se dice de quién", () => {
        expect(fila({ ...base, graves: { ...bien("GDACS"), lista: [] } }, "graves")).toMatchObject({ cifra: "0", unidad: "en rojo o naranjo", nota: "Ahora no hay nada en esos niveles", origen: { n: "GDACS" } });
    });

    test("se elige el más cercano, y ninguno si queda lejos", () => {
        const l = [{ la: 0, lo: 0 }, { la: 0, lo: 5 }];
        expect(itemCerca(l, (x) => Math.abs(x.lo - 4), 3)).toBe(l[1]);
        expect(itemCerca(l, (x) => Math.abs(x.lo - 50), 3)).toBeNull();
    });
});

test.describe("el alcance en el enlace", () => {
    test("va y vuelve, también al otro lado del mundo", () => {
        for (const v of [{ ver: "graves", en: null }, { ver: "sismos", en: { la: 35.68, lo: 139.69 } }, { ver: "fuego", en: { la: -8, lo: -179.5 } }, { ver: "graves", en: { la: 35.6812, lo: 139.7671, z: 16 } }] as const) expect(leeMundo(escribeMundo(v))).toEqual(v);
        expect(escribeMundo({ ver: "sismos", en: { la: 35.6812, lo: 139.6934 } })).toBe("#mundo=sismos&en=35.68,139.69");
        expect(escribeMundo({ ver: "graves", en: { la: 35.6812, lo: 139.7671, z: 16 } })).toBe("#mundo=graves&en=35.68120,139.76710&z=16"); for (const z of ["0", "40", "x"]) expect(leeMundo(`#mundo=graves&en=35.68,139.69&z=${z}`)!.en).toEqual({ la: 35.68, lo: 139.69 });
    });

    test("un país va con sus letras, y sin línea abierta no la nombra", () => {
        for (const v of [{ ver: "todo", pais: "AR", en: null }, { ver: "fuego", pais: "PE", en: { la: -12.05, lo: -77.04 } }] as const) expect(leeMundo(escribeMundo(v))).toEqual(v);
        expect(escribeMundo({ ver: "todo", pais: "AR", en: null })).toBe("#pais=AR"); expect(escribeMundo({ ver: "fuego", pais: "AR", en: null })).toBe("#pais=AR&ver=fuego");
    });

    test("los enlaces viejos siguen abriendo Chile", () => {
        for (const h of ["", "#", "#ver=lluvia&en=-33.45,-70.67&h=4", "#ver=sismos", "#fondo=relaves"]) expect(leeMundo(h), h).toBeNull();
        expect(leeEnlace("#ver=lluvia&en=-33.45,-70.67&h=4")).toEqual({ ver: "lluvia", en: { la: -33.45, lo: -70.67 }, paso: 4, fechas: null, fondo: "relieve" });
        // Un punto de Japón sin decir «mundo» también se entiende: la página lo abre en «Todo el mundo».
        expect(leeEnlace("#en=35.68,139.69").en).toEqual({ la: 35.68, lo: 139.69 });
    });

    test("uno escrito a mano con basura no rompe nada", () => {
        expect(leeMundo("#mundo=")).toEqual({ ver: "todo", en: null });
        expect(leeMundo("#mundo=constructor&en=95,200")).toEqual({ ver: "todo", en: null });
        for (const h of ["#pais=<b>", "#pais=arg", "#pais="]) expect(leeMundo(h), h).toBeNull();
        expect(leeMundo("#mundo=fuego&en=<script>")).toEqual({ ver: "fuego", en: null });
    });
});

test.describe("los focos sobre el mapa", () => {
    /** Una cámara quieta sobre el mundo entero, y un lienzo que cuenta lo que se dibuja. */
    const camara = { z: 1, w: 800, h: 500, escala: 512, colores: { fuego: "f", brasa: "b" }, aMundo: (x: number, y: number) => [80 - (y / 500) * 160, (x / 800) * 360 - 180], aPantalla: (la: number, lo: number) => [((lo + 180) / 360) * 512, ((90 - la) / 180) * 500] } as unknown as Lienzo;
    const tela = () => { const t = { n: 0, fillStyle: "", globalAlpha: 1, fillRect() { this.n++; } }; return t; };
    const pinta = (f: FocosMundo) => { const t = tela(); f.pintura.alto!(t as unknown as CanvasRenderingContext2D, camara); return t.n; };

    test("si un cuadro no baja lo dice, lo vuelve a pedir solo y al llegar deja de decirlo", async () => {
        const dice: boolean[] = []; let mala = true, pedidos = 0, avisos = 0;
        const f = new FocosMundo(async () => { pedidos++; if (mala) throw new Error("503"); return { c: [100, 5], n: [3, 1], p: [9, 2], e: [1, 90], s: [0, 1] }; }, T, () => T, () => { avisos++; pinta(f); }, (falta) => dice.push(falta), 40);
        expect(pinta(f)).toBe(0);
        await expect.poll(() => dice.at(-1)).toBe(true);
        mala = false;
        await expect.poll(() => dice.at(-1), "sin que nadie mueva el mapa").toBe(false);
        expect(pedidos).toBeGreaterThan(1); expect(avisos).toBeGreaterThan(0);
        expect(pinta(f)).toBeGreaterThan(0);
        f.cierra();
    });

    test("al cerrarse no avisa ni vuelve a pedir", async () => {
        const dice: boolean[] = []; let pedidos = 0;
        const f = new FocosMundo((_, s) => new Promise((_ok, no) => { pedidos++; s.addEventListener("abort", () => no(new Error("cortado"))); }), T, () => T, () => pinta(f), (falta) => dice.push(falta), 5);
        pinta(f); await expect.poll(() => pedidos).toBe(1);
        f.cierra(); await new Promise((r) => setTimeout(r, 60));
        expect(pedidos).toBe(1); expect(dice).toEqual([]);
    });
});

test("un sismo lejos de toda ciudad lleva solo su magnitud: el nombre de una a mil kilómetros engaña", () => {
    const a = fila(base, "sismos").items[0], m = (d: string) => marcasDelMundo(fila({ ...base, sismos: { ...base.sismos, lista: [{ ...base.sismos.lista[0]!, d }] } }, "sismos"))[0]!;
    expect(m("a 59 km de Neijiang, China").n).toBe("Neijiang"); expect(m("a 300 km de Palu, Indonesia").n).toBe("Palu");
    expect(m("a 1.150 km de Monrovia, Liberia").n).toBe(""); expect(m("a 301 km de Palu, Indonesia").n).toBe(""); expect(m("a 1.150 km de Monrovia, Liberia").v).toBe(a!.dice);
});
