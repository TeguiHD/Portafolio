import { expect, test } from "@playwright/test";
import { DESAGUES, MEDIDAS, REDES, SERVIDORES } from "../../src/modules/mapa/ambiente/fuentes";
import { junta, toma } from "../../src/modules/mapa/ambiente/junta";
import { cauce, alemania, canberra, cuentas, deBelgica, deReinoUnido, finlandia, francia, nombre, singapur, sos, taiwan, vertiendo } from "../../src/modules/mapa/ambiente/lectores";
import { acumula, anota, conAyer, fotoDe, leeBase, medio } from "../../src/modules/mapa/ambiente/memoria";
import { EDAD, leeAmbiente } from "../../src/modules/mapa/ambiente/tipos";
import { lecturas, resumen } from "../../src/modules/mapa/ambiente/resumen";
import { filaDeAmbiente } from "../../src/modules/mapa/pagina/planeta/ambiente";
import type { Pedir } from "../../src/modules/mapa/servidor/red";

// Filas copiadas de lo que contestó cada red el 29-12-2026, recortadas.
const min = (s: string) => Date.parse(s) / 60_000;
const bfs = (p: object = {}) => ({ type: "Feature", geometry: { type: "Point", coordinates: [9.73, 47.92] }, properties: { kenn: "084360091", name: "Bad Waldsee", site_status: 1, end_measure: "2026-12-29T15:00:00Z", value: 0.106, unit: "µSv/h", ...p } });
const fr = (p: object = {}, c = [2.894, 42.7]) => ({ geometry: { coordinates: c }, properties: { irsnId: 1397, publicName: "PERPIGNAN", validation: "valide", doseRateRaw: 109, bruitdefond: 105, measurementDate: "2026-12-29T16:20:51+00:00", ...p } });
const serie = (label: string, c: unknown[], timestamp: number, value: number | null) => ({ station: { properties: { label }, geometry: { coordinates: c } }, lastValue: { timestamp, value } });
const lista = (l: unknown[]) => JSON.stringify({ features: l });
const FMI = (filas: string, valores: string) => `<gml:Point gml:id="point-103170" srsName="x" srsDimension="2">
  <gml:name>Helsinki Vuosaaren Satama</gml:name>
  <gml:pos>60.22290 25.17880 </gml:pos></gml:Point>
<gmlcov:positions>
  ${filas}
 </gmlcov:positions>
<gml:doubleOrNilReasonTupleList>
  ${valores}
 </gml:doubleOrNilReasonTupleList>`;

test("radiación: todas quedan en µSv/h, con su hora y su lugar", () => {
    expect(alemania(lista([bfs()]))).toEqual([{ k: "084360091", n: "Bad Waldsee", la: 47.92, lo: 9.73, x: 0.106, t: min("2026-12-29T15:00:00Z") }]);
    expect(francia(lista([fr()]))).toEqual([{ k: "1397", n: "Perpignan", la: 42.7, lo: 2.894, x: 0.109, b: 0.105, t: min("2026-12-29T16:20:00Z") }]);
    expect(finlandia("radiacion", FMI("60.22290 25.17880  1798558800", "0.116 0.009 "))).toEqual([{ k: "103170", n: "Helsinki Vuosaaren Satama", la: 60.223, lo: 25.179, x: 0.116, t: 1798558800 / 60 }]);
    // La tabla de Taiwán parte con una marca invisible y viene en hora local.
    expect(taiwan("\uFEFF監測站,監測站(英文),監測值(微西弗/時),時間,GPS經度,GPS緯度\n石門水庫,SHIMEN_RES,0.032,2026-12-30 00:15,121.24014,24.811191\n")).toEqual([{ k: "SHIMEN_RES", n: "Shimen Res", la: 24.811, lo: 121.24, x: 0.032, t: min("2026-12-29T16:15:00Z") }]);
});
test("radiación: fuera de servicio, no válida, sin valor, en cero o imposible no se muestra", () => {
    expect(alemania(lista([bfs({ site_status: 2 }), bfs({ kenn: "2", value: null }), bfs({ kenn: "3", unit: "nSv/h", value: 106 }), bfs({ kenn: "4", value: -9.99 }), bfs({ kenn: "5", value: 0 }), bfs({ kenn: "6", value: 9999 })]))).toEqual([]);
    expect(francia(lista([fr({ validation: "non valide" })]))).toEqual([]);
    expect(finlandia("radiacion", FMI("60.22290 25.17880  1798558800", "NaN NaN "))).toEqual([]);
});
test("radiación: de dos lecturas de la misma estación queda la última", () => {
    const l = francia(lista([fr({ doseRateRaw: 120, measurementDate: "2026-12-29T16:30:00+00:00" }), fr()]));
    expect(l).toHaveLength(1); expect(l[0]!.x).toBe(0.12);
});
test("aire: Reino Unido y Bélgica escriben las coordenadas al revés y cada estación queda en su país", () => {
    const uk = sos(JSON.stringify([serie("Toft Newton-Particulate matter less than 2.5 micro m (aerosol)", [53.37413, -0.449788, "NaN"], 1798556400000, 2.359), serie("Leeds Centre-Particulate matter less than 2.5 micro m (aerosol)", [53.8, -1.546, "NaN"], 1798556400000, -99)]), "la-lo", deReinoUnido);
    expect(uk).toEqual([{ k: "Toft Newton", n: "Toft Newton", la: 53.374, lo: -0.45, x: 2.4, t: 1798556400 / 60 }]);
    const be = sos(JSON.stringify([serie("44RL01 - Roeselare", [3.121155, 50.953177, "NaN"], 1798560000000, 4.317)]), "lo-la", deBelgica);
    expect(be).toEqual([{ k: "Roeselare", n: "Roeselare", la: 50.953, lo: 3.121, x: 4.3, t: 1798560000 / 60 }]);
});
test("aire: Finlandia salta la hora que todavía no se mide y se queda con la anterior", () => {
    const l = finlandia("aire", FMI("60.22290 25.17880  1798560000\n60.22290 25.17880  1798563600\n60.22290 25.17880  1798567200", "0.5 \n0.7 \nNaN "));
    expect(l).toEqual([expect.objectContaining({ x: 0.7, t: 1798563600 / 60 })]);
});
test("aire: Singapur por zonas y Canberra con su hora de verano", () => {
    const s = { data: { regionMetadata: [{ name: "north", labelLocation: { latitude: 1.41803, longitude: 103.82 } }], items: [{ timestamp: "2026-12-30T00:00:00+08:00", readings: { pm25_one_hourly: { north: 14 } } }] } };
    expect(singapur(JSON.stringify(s))).toEqual([{ k: "north", n: "Norte de Singapur", la: 1.418, lo: 103.82, x: 14, t: min("2026-12-29T16:00:00Z") }]);
    const c = (datetime: string) => canberra(JSON.stringify([{ name: "Florey", gps: { latitude: "-35.220606", longitude: "149.043539" }, datetime, pm2_5_1_hr: "15.11" }]))[0]!;
    expect(c("2026-12-30T02:00:00.000")).toEqual({ k: "Florey", n: "Florey", la: -35.221, lo: 149.044, x: 15.1, t: min("2026-12-29T15:00:00Z") });
    expect(c("2026-07-01T02:00:00.000").t).toBe(min("2026-06-30T16:00:00Z"));
});
const vierte = (o: object = {}) => ({ attributes: { Id: "SVT00325", Status: 1, StatusStart: 1798564260000, LatestEventStart: 1798560180000, Latitude: 52.96333, Longitude: -1.6209, ReceivingWaterCourse: "TRIBUTARY OF BRAILSFORD BROOK", LastUpdated: 1798567211530, ...o } });
test("vertidos: solo los que vierten, con el agua que los recibe y desde cuándo", () => {
    expect(vertiendo(lista([vierte(), vierte({ Id: "B", Status: 0 }), vierte({ Id: "C", Status: -1 })]))).toEqual([{ k: "SVT00325", n: "Afluente de Brailsford Brook", la: 52.9633, lo: -1.6209, desde: 1798560180 / 60, t: Math.floor(1798567211530 / 60_000) }]);
    // South West escribe las columnas con minúscula, y a veces no hay nombre.
    expect(vertiendo(lista([{ attributes: { Id: "S", status: 1, statusStart: 1798560180000, latestEventStart: null, latitude: 50.66, longitude: -4.38, receivingWaterCourse: null, lastUpdated: 1798566300000 } }]))[0]).toMatchObject({ n: "Sin nombre del cauce", desde: 1798560180 / 60 });
    expect(() => vertiendo(JSON.stringify({ exceededTransferLimit: true, features: [vierte()] }))).toThrow("cortada");
    expect(cuentas(lista([{ attributes: { n: 2402, Status: 0 } }, { attributes: { n: 5, Status: 1 } }, { attributes: { n: 10, Status: -1 } }]))).toEqual({ sensores: 2417, mudos: 10 });
    expect(() => cuentas(lista([]))).toThrow();
});
test("si una red cambia de formato es una falla, no una lista vacía", () => {
    const raras = Array.from({ length: 6 }, () => ({ otra: "cosa" }));
    for (const f of [() => alemania(lista(raras)), () => francia(lista(raras)), () => sos(JSON.stringify(raras), "la-lo", deReinoUnido), () => canberra(JSON.stringify(raras)), () => vertiendo(lista(raras)), () => alemania("<html>"), () => finlandia("aire", "<html>"), () => taiwan("a\nb\nc\nd\ne\nf")]) expect(f).toThrow();
});
test("los nombres en mayúsculas se escriben como nombres", () => {
    expect(["SAINT-DENIS DE LA REUNION", "LE HAVRE", "TOKYO-JAPON"].map(nombre)).toEqual(["Saint-Denis de la Reunion", "Le Havre", "Tokyo-Japon"]);
});

const AHORA = min("2026-12-29T16:30:00Z");
const contesta = (caidas: readonly string[] = []): Pedir => async (url) => {
    const h = new URL(url).hostname; if (!SERVIDORES.has(h) || caidas.includes(h)) throw new Error(`${h}: sin respuesta`);
    const l = (s: string) => ({ estado: 200, cuerpo: new TextEncoder().encode(s) });
    if (h === "www.imis.bfs.de") return l(lista([bfs()]));
    if (h === "api.teleray.asnr.fr") return l(lista([fr(), fr({ irsnId: 1000, publicName: "TOKYO-JAPON" }, [139.727, 35.647])]));
    if (h === "opendata.fmi.fi") return l(FMI("60.22290 25.17880  1798560000", "0.116 "));
    if (h === "www.nusc.gov.tw") return l("a\n石門水庫,SHIMEN_RES,0.032,2026-12-30 00:15,121.24014,24.811191");
    if (h === "uk-air.defra.gov.uk") return l(JSON.stringify([serie("Toft Newton-Particulate matter", [53.374, -0.45], 1798560000000, 2.4)]));
    if (h === "geo.irceline.be") return l(JSON.stringify([serie("44RL01 - Roeselare", [3.121, 50.953], 1798560000000, 4.3)]));
    if (h === "api-open.data.gov.sg") return l(JSON.stringify({ data: { regionMetadata: [], items: [] } }));
    if (h === "www.data.act.gov.au") return l("[]");
    return l(url.includes("groupBy") ? lista([{ attributes: { n: 100, Status: 0 } }, { attributes: { n: 1, Status: 1 } }]) : lista([vierte({ LastUpdated: AHORA * 60_000 - 300_000 })]));
};
test("el país sale de la ubicación, no de quién mide", async () => {
    const { x, fallas } = junta(null, await toma(contesta(), AHORA * 60_000), AHORA);
    expect(fallas).toEqual([]);
    expect(Object.fromEntries(x.lugares.radiacion.map((l) => [l.n, l.p]))).toEqual({ "Bad Waldsee": "DE", Perpignan: "FR", "Tokyo-Japon": "JP", "Helsinki Vuosaaren Satama": "FI", "Shimen Res": "TW" });
    expect(x.lugares.aire.map((l) => l.p).sort()).toEqual(["BE", "FI", "GB"]);
    expect(x.lugares.vertidos).toHaveLength(DESAGUES.length); expect(x.fuentes.find((f) => f.id === "wessex")).toMatchObject({ sensores: 101, mudos: 0, falla: false });
    expect(leeAmbiente(JSON.stringify(x))).toEqual(x);
});
test("una estación pegada a la frontera es del país de su red", async () => {
    // Bad Säckingen mira a Suiza y Audun-le-Tiche a Luxemburgo: por la ubicación caían al otro lado.
    const cerca: Pedir = async (url) => {
        const h = new URL(url).hostname, l = (s: string) => ({ estado: 200, cuerpo: new TextEncoder().encode(s) });
        if (h === "www.imis.bfs.de") return l(lista([{ ...bfs({ name: "Bad Säckingen" }), geometry: { coordinates: [7.95, 47.55] } }]));
        if (h === "api.teleray.asnr.fr") return l(lista([fr({ irsnId: 1, publicName: "AUDUN-LE-TICHE" }, [5.953, 49.471]), fr({ irsnId: 2, publicName: "FREIBURG" }, [7.907, 47.915])]));
        throw new Error("no");
    };
    const { x } = junta(null, await toma(cerca, AHORA * 60_000), AHORA);
    expect(Object.fromEntries(x.lugares.radiacion.map((l) => [l.n, l.p]))).toEqual({ "Bad Säckingen": "DE", "Audun-le-Tiche": "FR", Freiburg: "DE" });
});
test("una red caída conserva lo suyo, se nombra, y al envejecer desaparece sin volverse cero", async () => {
    const antes = junta(null, await toma(contesta(), AHORA * 60_000), AHORA).x, sin = await toma(contesta(["www.imis.bfs.de", "services1.arcgis.com"]), AHORA * 60_000);
    const luego = junta(antes, sin, AHORA + 20);
    expect(luego.fallas).toHaveLength(2);
    const f = (x: typeof luego.x) => x.fuentes.find((y) => y.id === "bfs")!;
    expect(luego.x.lugares.radiacion.some((l) => l.f === "bfs")).toBe(true); expect(f(luego.x)).toMatchObject({ falla: true, revisado: AHORA });
    expect(luego.x.lugares.radiacion.some((l) => l.f === "teleray")).toBe(true);
    const tarde = junta(luego.x, sin, AHORA + EDAD.radiacion + 60);
    expect(tarde.x.lugares.radiacion.some((l) => l.f === "bfs")).toBe(false); expect(f(tarde.x)).toMatchObject({ falla: true, hasta: min("2026-12-29T15:00:00Z") });
});
test("un dato con hora futura o de hace más de tres horas no cuenta como de ahora", async () => {
    const t = await toma(contesta(), AHORA * 60_000);
    expect(junta(null, t, min("2026-12-29T14:00:00Z")).x.lugares.radiacion).toEqual([]);
    expect(junta(null, t, AHORA + 400).x.lugares.aire).toEqual([]);
});
test("cada red dice quién es, con qué permiso y dónde comprobarla; y son pocos pedidos", () => {
    expect(new Set(REDES.map((r) => r.id)).size).toBe(REDES.length);
    for (const r of REDES) { expect(r.nombre.length, r.id).toBeGreaterThan(3); expect(r.licencia.length, r.id).toBeGreaterThan(3); expect(r.url, r.id).toMatch(/^https:\/\//); }
    expect(MEDIDAS.length + DESAGUES.length * 2).toBeLessThanOrEqual(40);
});

test("contra ayer: se compara cada estación con ella misma, y solo si esa hora se guardó", async () => {
    const x = junta(null, await toma(contesta(), AHORA * 60_000), AHORA).x, f = fotoDe(x);
    expect(f.vertidos).toEqual({ GB: 9 }); expect(f.radiacion).toMatchObject({ DE: 0.106, JP: 0.109 });
    const hoy = conAyer({ ...x, hecho: AHORA + 1440 }, [f]), be = hoy.lugares.aire.find((l) => l.p === "BE")!;
    expect(be.a).toBe(4.3); expect(hoy.ayer?.vertidos.GB).toBe(9); expect(leeAmbiente(JSON.stringify(hoy))).toEqual(hoy);
    const tarde = conAyer({ ...hoy, hecho: AHORA + 1440 + 51 }, [f]); expect(tarde.ayer).toBeNull(); expect(tarde.lugares.aire.every((l) => !("a" in l)), "una comparación vencida no se queda").toBe(true);
    // Con una compañía callada faltan desagües: mañana esa hora no sirve para decir que bajaron.
    expect(fotoDe(junta(null, await toma(contesta(["services1.arcgis.com"]), AHORA * 60_000), AHORA).x).vertidos).toEqual({});
});
test("las fotos van una por hora y duran 26 horas", () => {
    const f = (t: number) => ({ t, aire: {}, radiacion: {}, vertidos: {} }); let l = [f(0)];
    for (let t = 20; t <= 3000; t += 20) l = anota(l, f(t));
    expect(l.length).toBeLessThanOrEqual(54); expect(l.at(-1)!.t).toBe(3000); expect(l[0]!.t).toBeGreaterThan(3000 - 26 * 60);
});
test("radiación: de cada estación se guarda lo menor y lo mayor de cada día, por 45 días", () => {
    const l = (x: number, t: number) => [{ k: "bfs:1", n: "a", la: 1, lo: 1, p: "DE", x, t, f: "bfs" }]; let b = acumula({}, l(0.1, 0), 0);
    b = acumula(b, l(0.12, 60), 60); b = acumula(b, l(0.09, 120), 120); expect(b).toEqual({ "bfs:1": [[0, 0.09, 0.12]] });
    b = acumula(b, l(0.2, 1440), 1440); expect(b["bfs:1"]).toEqual([[0, 0.09, 0.12], [1, 0.2, 0.2]]);
    expect(acumula(b, [], 1440 * 45)).toEqual({ "bfs:1": [[1, 0.2, 0.2]] }); expect(acumula(b, [], 1440 * 60)).toEqual({});
    expect(leeBase(JSON.stringify({ a: [[1, 2, 3]], b: "x" }))).toEqual({ a: [[1, 2, 3]] }); expect(() => leeBase("[]")).toThrow();
    expect([medio([]), medio([3]), medio([1, 9, 2]), medio([1, 2, 3, 4])]).toEqual([null, 3, 2, 2.5]);
});

const visto = async (caidas: readonly string[] = [], antes = null as Awaited<ReturnType<typeof junta>>["x"] | null) => junta(antes, await toma(contesta(caidas), AHORA * 60_000), AHORA).x;
test("el resumen de un país: solo de quien mide ahí, y un país sin red no lleva línea", async () => {
    const x = await visto();
    expect(resumen(x, "radiacion", "DE", AHORA)).toMatchObject({ estado: "al-dia", n: 1, medio: 0.106, redes: [{ n: "Bundesamt für Strahlenschutz (BfS)" }], paises: ["DE"], dice: "" });
    expect(resumen(x, "radiacion", "JP", AHORA)).toMatchObject({ n: 1, redes: [{ n: "ASNR, réseau Téléray" }] });
    for (const [q, iso] of [["radiacion", "CL"], ["aire", "DE"], ["vertidos", "FR"]] as const) expect(resumen(x, q, iso, AHORA), `${q} ${iso}`).toBeNull();
    expect(resumen(x, "radiacion", null, AHORA)!.paises).toEqual(["DE", "FI", "FR", "JP", "TW"]);
    expect(resumen(x, "vertidos", "GB", AHORA)).toMatchObject({ n: 9, sensores: 909, mudos: 0 });
});
test("una red caída: se nombra, y sin mediciones se dice sin datos y nunca cero", async () => {
    const x = await visto(["www.imis.bfs.de", "services1.arcgis.com"]);
    expect(resumen(x, "radiacion", "DE", AHORA)).toMatchObject({ estado: "sin-dato", n: 0, hasta: null, dice: "No contesta Bundesamt für Strahlenschutz (BfS)." });
    expect(filaDeAmbiente("radiacion", resumen(x, "radiacion", "DE", AHORA)!, undefined, "DE", AHORA)).toMatchObject({ cifra: null, unidad: "Sin datos por ahora" });
    expect(resumen(x, "vertidos", "GB", AHORA)).toMatchObject({ estado: "al-dia", n: 8, dice: "No contesta Severn Trent Water: pueden faltar datos." });
    const ayer = [{ ...fotoDe(await visto()), t: AHORA - 1440, radiacion: {}, vertidos: { GB: 12 } }]; expect(resumen(conAyer(x, ayer), "vertidos", "GB", AHORA)!.ayer, "con una compañía menos no se compara").toBeNull(); expect(resumen(conAyer(await visto(), ayer), "vertidos", "GB", AHORA)!.ayer).toBe(12);
    // Todas las compañías contestan y ninguna vierte: ahí el cero sí es un dato.
    const seco = { ...(await visto()), lugares: { aire: [], radiacion: [], vertidos: [] } }; expect(resumen(seco, "vertidos", "GB", AHORA)).toMatchObject({ estado: "al-dia", n: 0 });
});
test("las líneas dicen qué es, con su unidad, y cada lugar su hora y quién lo midió", async () => {
    const x = conAyer({ ...(await visto()) }, [{ ...fotoDe(await visto()), t: AHORA - 1440, radiacion: { DE: 0.096 }, vertidos: { GB: 12 } }]);
    const de = filaDeAmbiente("radiacion", resumen(x, "radiacion", "DE", AHORA)!, lecturas(x, "radiacion", AHORA), "DE", AHORA)!;
    expect(de).toMatchObject({ cifra: "0,11", corta: "µSv/h", flecha: { n: "0,01", tono: "igual", dice: "0,01 más que ayer a esta hora." } });
    expect(de.items).toEqual([expect.objectContaining({ n: "Bad Waldsee", dice: "0,11 µSv/h", chico: "Hace 1 h", quien: "Bundesamt für Strahlenschutz (BfS)", enlace: "https://odlinfo.bfs.de/", t: min("2026-12-29T15:00:00Z") })]);
    const fr = filaDeAmbiente("radiacion", resumen(x, "radiacion", "FR", AHORA)!, lecturas(x, "radiacion", AHORA), "FR", AHORA)!; expect(fr.items[0]!.nota).toBe("Lo normal en ese lugar es 0,11 µSv/h");
    // Dos lugares no se comparan entre sí: manda cuánto cambió cada estación contra sí misma, y sin ayer van por nombre.
    const l = lecturas(x, "radiacion", AHORA), f0 = l.filas.find((f) => f[4] === "DE")!, con = (n: string, v: number, a: number): typeof f0 => [n, n, f0[2], f0[3], "DE", v, f0[6], f0[7], 0, a], orden = (filas: (typeof f0)[]) => filaDeAmbiente("radiacion", resumen(x, "radiacion", "DE", AHORA)!, { ...l, filas }, "DE", AHORA)!;
    const movidas = orden([con("Alta", 0.3, 0.3), con("Sin ayer", 0.4, -1), con("Subió", 0.12, 0.08), con("Bajó", 0.08, 0.1)]); expect(movidas.items.map((i) => i.n)).toEqual(["Subió", "Bajó", "Alta", "Sin ayer"]); expect(movidas.items[0]!.nota).toBe("Ayer a esta hora, 0,08 µSv/h");
    expect(orden([con("Zwickau", 0.3, -1), con("Aachen", 0.1, -1)]).items.map((i) => i.n)).toEqual(["Aachen", "Zwickau"]);
    const gb = filaDeAmbiente("vertidos", resumen(x, "vertidos", "GB", AHORA)!, lecturas(x, "vertidos", AHORA), "GB", AHORA)!;
    expect(gb).toMatchObject({ cifra: "9", corta: "vierten", flecha: { dif: -3, tono: "bien" } }); expect(gb.items[0]).toMatchObject({ titulo: "Vierte aguas servidas", quien: "Severn Trent Water" }); expect(gb.items[0]!.nota).toMatch(/^Empezó hace .+, según el sensor\. La compañía todavía no revisa este dato$/);
    const mundo = filaDeAmbiente("aire", resumen(x, "aire", null, AHORA)!, lecturas(x, "aire", AHORA), null, AHORA)!; expect(mundo.items.map((i) => i.n)).toContain("Roeselare, Bélgica"); expect(mundo.cifra).toBe("4");
    // Antes de abrir la línea hay cifra; la lista llega después, y si no llega se dice.
    expect(filaDeAmbiente("aire", resumen(x, "aire", null, AHORA)!, undefined, null, AHORA)).toMatchObject({ cifra: "4", items: [], aviso: "" }); expect(filaDeAmbiente("aire", resumen(x, "aire", null, AHORA)!, null, null, AHORA)!.aviso).toContain("no se pudo bajar");
});
test("ninguna línea califica: ni «alto», ni «peligroso», ni «seguro»", async () => {
    const x = await visto();
    for (const q of ["aire", "radiacion", "vertidos"] as const) { const t = JSON.stringify(filaDeAmbiente(q, resumen(x, q, null, AHORA)!, lecturas(x, q, AHORA), null, AHORA)); expect(t, q).not.toMatch(/peligr|segur[oa]|(?<!más )\balt[oa]s?\b|contaminad[oa]s? por|normal(?! en ese lugar)/i); }
});
test("el cauce se entiende: sin siglas de la compañía ni mayúsculas sueltas", () => {
    for (const [a, b] of [["RIVER TEES", "Río Tees"], ["Nether Beck, tributary of the River Keer", "Nether Beck, afluente del río Keer"], ["Tributary Of River Caen", "Afluente del río Caen"], ["Trib Of River Walkham", "Afluente del río Walkham"], ["(S) Trib Cranford Water", "Afluente de Cranford Water"], ["Nelly BurdonS Beck", "Nelly Burdon's Beck"], ["River Tamar (Estuarine)", "Río Tamar"], ["BLACKBROOK RIVER(S)", "Blackbrook River"], ["Clovelly Bay (Coastal Waters)", "Clovelly Bay"], ["RIVER SEVERN (TRIB)", "Afluente del río Severn"], ["Trib Of River Ure (Culverted) (Via Sw.Sewer)", "Afluente del río Ure"], ["An Unnamed Tributary Of Whitelass Beck", "Afluente de Whitelass Beck"], ["Atlantic Ocean (C)", "Océano Atlántico"], ["n/a", "Sin nombre del cauce"], ["", "Sin nombre del cauce"], ["Unnamed Tributary of the River Tame", "Afluente del río Tame"], ["Tribute Brook", "Tribute Brook"]] as const) expect(cauce(a), a).toBe(b);
});
test("si el paso que las baja se atrasa, una lectura de más de tres horas deja de contar como «ahora»", async () => {
    const x = await visto(), nueva = Math.max(...x.lugares.radiacion.filter((y) => y.p === "DE").map((y) => y.t));
    expect(resumen(x, "radiacion", "DE", nueva + 180)!.estado).toBe("al-dia"); expect(resumen(x, "radiacion", "DE", nueva + 181)).toMatchObject({ estado: "sin-dato", n: 0, dice: "Ahora no hay mediciones de las últimas tres horas." });
    expect(lecturas(x, "radiacion", nueva + 181).filas.filter((f) => f[4] === "DE")).toEqual([]);
});
