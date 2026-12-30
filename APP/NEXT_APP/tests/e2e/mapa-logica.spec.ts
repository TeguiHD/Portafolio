import { expect, test } from "@playwright/test";
import { getDefaultAutoSelectFamilyAttemptTimeout, setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { GET as rutaBase } from "../../src/app/api/mapa/base/[z]/[x]/[y]/route";
import { GET as rutaCapa } from "../../src/app/api/mapa/capa/[capa]/[z]/[x]/[y]/route";
import { GET as rutaTiempo } from "../../src/app/api/mapa/tiempo/route";
import { GET as rutaHora } from "../../src/app/api/mapa/tiempo/[v]/[archivo]/route";
import { CAPAS, capa, leerCapa, nodoDe, valorEn } from "../../src/modules/mapa/capas";
import { Comunas, km, rumbo, type ArchivoComunas } from "../../src/modules/mapa/geo";
import { fichaDe, type DatosPunto } from "../../src/modules/mapa/punto";
import { alDia, junta as juntaAire, leerAire, pedirAire } from "../../src/modules/mapa/servidor/aire";
import { binarioDe } from "../../src/modules/mapa/servidor/binario";
import { cercaDe, comunas } from "../../src/modules/mapa/servidor/datos";
import { agrupar, armarHoy, leerFirms, type PasadaSatelite } from "../../src/modules/mapa/servidor/focos";
import { leerGrib } from "../../src/modules/mapa/servidor/grib";
import { aMinuto, desdeChile, enChile } from "../../src/modules/mapa/servidor/hora";
import { codigoComuna, leerCortes, pedirLuz, ultimaHora } from "../../src/modules/mapa/servidor/luz";
import { pedir, type Pedir } from "../../src/modules/mapa/servidor/red";
import { Reserva, type Lectura } from "../../src/modules/mapa/servidor/reserva";
import { alertasDe, leerFilas, pedirRios } from "../../src/modules/mapa/servidor/rios";
import { leerSismos } from "../../src/modules/mapa/servidor/sismos";
import { idTesela, leerDirectorio, Teselas } from "../../src/modules/mapa/servidor/teselas";
import { pedirTiempo, serieDe, urlGfs, vientoEn, PASOS } from "../../src/modules/mapa/servidor/tiempo";
import { esperaConexiones } from "../../src/lib/conexiones";

// Sin red: todo sale de recortes de respuestas reales del 28-12-2026 (tests/e2e/muestras/mapa) o de archivos armados aquí.
const MUESTRAS = join("tests", "e2e", "muestras", "mapa"), muestra = (n: string) => readFileSync(join(MUESTRAS, n)), json = (n: string) => JSON.parse(muestra(n).toString("utf8"));
const HORA = 3_600_000, AHORA = Date.UTC(2026, 11, 28, 23, 0), MIN = aMinuto(AHORA);
const responde = (x: unknown, estado = 200) => ({ estado, cuerpo: x instanceof Uint8Array ? x : new TextEncoder().encode(typeof x === "string" ? x : JSON.stringify(x)) });

// — GRIB —
test("GRIB: cada empaque da la misma malla y los mismos valores que eccodes, también con huecos", () => {
    const esperado = json("eccodes.json") as Record<string, { nx: number; ny: number; lat0: number; lon0: number; escala: number; valores: (number | null)[] }>;
    expect(Object.keys(esperado).sort()).toEqual(["complejo", "complejo-huecos", "diferencias", "diferencias-huecos", "lluvia", "simple", "simple-huecos"]);
    for (const [n, e] of Object.entries(esperado)) {
        const [c] = leerGrib(muestra(`${n}.grib2`));
        expect([c!.nx, c!.ny, c!.lat0, c!.lon0], n).toEqual([e.nx, e.ny, e.lat0, e.lon0]);
        e.valores.forEach((v, i) => { const x = c!.valores[i]!; if (v === null ? !Number.isNaN(x) : !(Math.abs(x - v) < e.escala)) throw new Error(`${n}, valor ${i}: ${x} en vez de ${v}`); });
    }
});
test("GRIB: rechaza lo cortado, los largos imposibles y las mallas enormes", () => {
    for (const n of ["simple", "complejo", "diferencias", "simple-huecos"]) {
        const b = muestra(`${n}.grib2`);
        for (let l = 0; l < b.length; l += 7) expect(() => leerGrib(b.subarray(0, l)), `${n} cortado en ${l}`).toThrow(/GRIB/);
        // Un octeto cambiado en cualquier parte da otro valor o un error propio, nunca otra excepción ni un bucle.
        for (let i = 0; i < b.length; i++) { const m = Uint8Array.from(b); m[i] = m[i]! ^ 0xff; try { leerGrib(m); } catch (e) { expect((e as Error).name, `${n}, octeto ${i}: ${e}`).toBe("ErrorGrib"); } }
    }
    const s3 = 16 + 21, b = Buffer.from(muestra("simple.grib2")); expect(b[s3 + 4]).toBe(3);
    const grande = Buffer.from(b); grande.writeUInt32BE(1000 * 1000, s3 + 6); grande.writeUInt32BE(1000, s3 + 30); grande.writeUInt32BE(1000, s3 + 34);
    expect(() => leerGrib(grande)).toThrow(/1000000 puntos/);
    const largo = Buffer.from(b); largo.writeUInt32BE(0xffffffff, s3); expect(() => leerGrib(largo)).toThrow(/largo imposible/);
    const cero = Buffer.from(b); cero.writeUInt32BE(0, s3); expect(() => leerGrib(cero)).toThrow(/largo imposible/);
});

/** Un campo de valor parejo, con el empaque simple de cero bits: basta para armar un pronóstico entero en pocos octetos. */
function campo({ cat, num, nivel, valor, corrida, desde, hasta }: { cat: number; num: number; nivel: [number, number]; valor: number; corrida: number; desde: number; hasta: number }, nx = 53, ny = 161): Buffer {
    const s = (n: number, l: number, f: (b: Buffer) => void) => { const b = Buffer.alloc(l); b.writeUInt32BE(l, 0); b[4] = n; f(b); return b; }, fecha = (b: Buffer, o: number, ms: number) => { const d = new Date(ms); b.writeUInt16BE(d.getUTCFullYear(), o); b.set([d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), 0, 0], o + 2); };
    const acumula = hasta > desde, menos = (x: number) => (x < 0 ? (0x80000000 + -x * 1e6) : x * 1e6);
    const cuerpo = Buffer.concat([
        s(1, 21, (b) => fecha(b, 12, corrida)),
        s(3, 72, (b) => { b.writeUInt32BE(nx * ny, 6); b.writeUInt32BE(nx, 30); b.writeUInt32BE(ny, 34); b.writeUInt32BE(menos(-57), 46); b.writeUInt32BE(281e6, 50); b.writeUInt32BE(menos(-57 + (ny - 1) / 4), 55); b.writeUInt32BE(281e6 + (nx - 1) * 25e4, 59); b[71] = 64; }),
        s(4, acumula ? 58 : 34, (b) => { b.writeUInt16BE(acumula ? 8 : 0, 7); b[9] = cat; b[10] = num; b[17] = 1; b.writeUInt32BE((desde - corrida) / HORA, 18); b[22] = nivel[0]; b.writeUInt32BE(nivel[1], 24); if (acumula) fecha(b, 34, hasta); }),
        s(5, 21, (b) => { b.writeUInt32BE(nx * ny, 5); b.writeFloatBE(valor, 11); }), s(6, 6, (b) => { b[5] = 255; }), s(7, 5, () => {}),
    ]), cabeza = Buffer.alloc(16); cabeza.write("GRIB"); cabeza[7] = 2; cabeza.writeUInt32BE(cuerpo.length + 20, 12);
    return Buffer.concat([cabeza, cuerpo, Buffer.from("7777")]);
}
/** Como lo entrega NOAA: la lluvia viene acumulada desde la última hora múltiplo de 6. Aquí llueven `f` milímetros en cada tramo de 3 horas. */
function pasoGfs(corrida: number, f: number, norte = 3): Buffer {
    const hasta = corrida + f * HORA, yo = { corrida, desde: hasta, hasta }, base = corrida + Math.floor((f - 1) / 6) * 6 * HORA;
    return Buffer.concat([
        campo({ ...yo, cat: 2, num: 2, nivel: [103, 10], valor: 4 }), campo({ ...yo, cat: 2, num: 3, nivel: [103, 10], valor: norte }), campo({ ...yo, cat: 2, num: 22, nivel: [1, 0], valor: 10 }),
        campo({ ...yo, cat: 0, num: 0, nivel: [1, 0], valor: 320 }), campo({ ...yo, cat: 0, num: 0, nivel: [103, 2], valor: 273.15 + 20.5 }), campo({ ...yo, cat: 1, num: 1, nivel: [103, 2], valor: 45 }),
        campo({ corrida, desde: base, hasta, cat: 1, num: 8, nivel: [1, 0], valor: f % 6 ? f : f + (f - 3) }),
    ]);
}
const pideDe = (u: string) => { const q = new URL(u).searchParams, m = /gfs\.(\d{4})(\d\d)(\d\d)\/(\d\d)/.exec(q.get("dir")!)!; return { corrida: Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!), f: Number(q.get("file")!.slice(-3)) }; };
const FUTURA = "<html>Request for Future Data. This data is not yet available</html>";

test("pronóstico: usa la corrida anterior si la nueva no está, junta 17 horas y resta la lluvia acumulada", async () => {
    const pedidos: string[] = []; let publicada = Date.UTC(2026, 11, 28, 12);
    const red: Pedir = async (u) => { pedidos.push(u); const { corrida, f } = pideDe(u); return corrida > publicada ? responde(FUTURA, 403) : responde(pasoGfs(corrida, f)); };
    let reloj = AHORA; const trae = pedirTiempo(red, () => reloj), t = await trae(null);
    expect(t.v).toBe("2026122812-009"); expect(t.horas).toHaveLength(PASOS); expect(t.horas[0]).toBe(Date.UTC(2026, 11, 28, 21));
    expect(pedidos).toHaveLength(1 + PASOS); // una sola pregunta por la corrida que no está, no 17
    const nodo = nodoDe(t.malla, -33.45, -70.66), s = serieDe(t, nodo)!;
    expect([s.la, s.lo]).toEqual([-33.5, -70.75]);
    expect([s.viento[0], s.rumbo[0], s.rafaga[0], s.temperatura[0], s.humedad[0]]).toEqual([18, 52, 36, 20.5, 45]);
    // En f009 el modelo ya da 3 horas; en f012 da 6 y hay que restar las de f009.
    expect(s.lluvia.slice(0, 4)).toEqual([9, 12, 15, 18]);
    // Media hora después solo se pregunta si salió la corrida nueva.
    pedidos.length = 0; reloj += HORA / 2; expect(await trae(t)).toBe(t); expect(pedidos).toHaveLength(1);
    pedidos.length = 0; reloj = Date.UTC(2026, 11, 29, 0, 5); const t2 = await trae(t); expect(t2.v).toBe("2026122812-012"); expect(pedidos.map((u) => pideDe(u).f)).toEqual([54, 60]); // la última de la corrida de las 18, que no está, y la que se agrega a la de las 12
    expect(serieDe(t2, nodo)!.lluvia[0]).toBe(12);
    publicada = Date.UTC(2026, 11, 28, 18); expect((await trae(t2)).v).toBe("2026122818-006");
});
test("pronóstico: un rechazo de verdad es una falla, y una hora que no es la pedida también", async () => {
    await expect(pedirTiempo(async () => responde("Forbidden", 403), () => AHORA)(null)).rejects.toThrow(/respuesta 403/);
    await expect(pedirTiempo(async (u) => { const { corrida, f } = pideDe(u); return responde(pasoGfs(corrida, f + 3)); }, () => AHORA)(null)).rejects.toThrow(/no es la pedida/);
    const bueno = await pedirTiempo(async (u) => { const { corrida, f } = pideDe(u); return responde(pasoGfs(corrida, f)); }, () => AHORA)(null);
    await expect(pedirTiempo(async () => { throw new Error("caída"); }, () => AHORA + 6 * HORA)(bueno)).rejects.toThrow("caída");
    expect(new URL(urlGfs(Date.UTC(2026, 0, 2, 6), 9)).searchParams.get("dir")).toBe("/gfs.20260102/06/atmos");
});
test("pronóstico: el binario se lee con la cabecera, y el viento de un lugar se interpola entre horas", async () => {
    const t = await pedirTiempo(async (u) => { const { corrida, f } = pideDe(u); return responde(pasoGfs(corrida, f, f === 6 ? 3 : -3)); }, () => AHORA)(null), nodo = nodoDe(t.malla, -53.16, -70.91);
    const exacto = async (k: "viento" | "lluvia", h: number | null) => { const b = gunzipSync((await binarioDe(t, capa(k), h))!); return leerCapa(new Uint8Array(b).buffer, capa(k), t.malla, h === null ? PASOS : 1); };
    expect(valorEn(await exacto("viento", 0), capa("viento"), t.malla, 0, nodo)).toBe(14);
    expect(valorEn(await exacto("viento", 0), capa("viento"), t.malla, 0, nodo, 1)).toBe(-11); expect(valorEn(await exacto("viento", 1), capa("viento"), t.malla, 0, nodo, 1)).toBe(11);
    expect(valorEn(await exacto("lluvia", null), capa("lluvia"), t.malla, 2, nodo)).toBeCloseTo(serieDe(t, nodo)!.lluvia[2]!, 5);
    expect(await binarioDe(t, capa("viento"), PASOS)).toBeNull(); expect(() => leerCapa(new ArrayBuffer(10), capa("viento"), t.malla, 1)).toThrow(/no calza/);
    const en = vientoEn(t); expect(t.v).toBe("2026122818-003"); expect(en(-33.45, -70.66, MIN)).toEqual([14, 75, 36]); // dos tercios del camino entre las 21 y las 24 UTC
    expect(en(-27.15, -109.43, MIN)).toBeNull(); expect(en(-33.45, -70.66, MIN + 5 * 1440)).toBeNull(); expect(vientoEn(null)(-33, -70, MIN)).toBeNull();
});

test("rutas: la cabecera, cada capa en un .gz, un nodo, y lo que no existe", async () => {
    const tiempo = new Reserva({ cadaMs: HORA, pedir: pedirTiempo(async (u) => { const { corrida, f } = pideDe(u); return responde(pasoGfs(corrida, f)); }) });
    (globalThis as { __mapa?: unknown }).__mapa = { tiempo, versiones: new Map() };
    const pide = (q: string) => rutaTiempo(new Request(`http://x/api/mapa/tiempo${q}`)), c = await (await pide("")).json();
    expect(c).toMatchObject({ nx: 53, ny: 161, lat0: -17, lon0: -79, paso: .25, fuente: { falla: false } }); expect(c.capas).toEqual(CAPAS); expect(c.horas).toHaveLength(PASOS);
    const r = await pide(`?v=${c.v}&k=viento&h=0`); expect(r.headers.get("cache-control")).toContain("immutable"); expect(gunzipSync(Buffer.from(await r.arrayBuffer())).length).toBe(53 * 161 * 2);
    // Next quita Content-Encoding de lo que responde una ruta: si alguien vuelve a ponerlo, la página recibe un .gz que nadie abre.
    expect(r.headers.get("content-encoding")).toBeNull(); expect(r.headers.get("content-type")).toBe("application/gzip");
    expect((await (await pide(`?v=${c.v}&nodo=3531`)).json()).horas).toEqual(c.horas);
    // La misma capa con su nombre de archivo: así Cloudflare la guarda sin que haya que pedírselo.
    const hora = (v: string, archivo: string) => rutaHora(new Request("http://x"), { params: Promise.resolve({ v, archivo }) }), a = await hora(c.v, "viento-0.gz");
    expect(a.headers.get("cache-control")).toBe("public, max-age=86400, immutable"); expect(a.headers.get("content-type")).toBe("application/gzip"); expect(gunzipSync(Buffer.from(await a.arrayBuffer())).length).toBe(53 * 161 * 2);
    for (const [v, n, estado] of [[c.v, "viento-17.gz", 404], [c.v, "nieve-0.gz", 400], [c.v, "viento.gz", 400], [c.v, "viento-0", 400], [c.v, "viento-01.gz", 400], [c.v, "../viento-0.gz", 400], ["x", "viento-0.gz", 400], ["2020010100-003", "viento-0.gz", 404]] as const) { const m = await hora(v, n); expect(m.status, `${v}/${n}`).toBe(estado); expect(m.headers.get("cache-control"), "lo que falla no se guarda").toBe("no-store"); }
    for (const [q, estado] of [[`?v=${c.v}`, 400], ["?v=x&k=viento", 400], [`?v=${c.v}&k=nieve`, 400], [`?v=${c.v}&k=viento&h=-1`, 400], [`?v=${c.v}&k=viento&h=17`, 404], ["?v=2020010100-003&k=viento&h=0", 404], [`?v=${c.v}&nodo=99999`, 404]] as const) expect((await pide(q)).status, q).toBe(estado);
    delete (globalThis as { __mapa?: unknown }).__mapa;
});

test("una fuente que falla se vuelve a pedir pronto, y cada vez con más calma", async () => {
    let t = 0, pedidos = 0, bien = false; const r = new Reserva<number>({ ahora: () => t, cadaMs: HORA, pausaMs: 180_000, pedir: async () => { pedidos++; if (!bien) throw new Error("caída"); return 7; } });
    const cuando: number[] = []; for (; t < 700_000; t += 1000) { const n = pedidos; await r.leer(); if (pedidos > n) cuando.push(t / 1000); }
    // A los 10 segundos, 40 después, 160 después, y de ahí cada tres minutos: el tope de siempre.
    expect(cuando).toEqual([0, 10, 50, 210, 390, 570]);
    bien = true; t = 750_000; expect(await r.leer()).toEqual({ dato: 7, revisado: 750_000, falla: false });
    bien = false; t += HORA; await r.leer(); await new Promise((ya) => setTimeout(ya, 0)); const n = pedidos; t += 9_000; await r.leer(); expect(pedidos, "tras una buena, la cuenta parte de nuevo").toBe(n); t += 1_000; await r.leer(); expect(pedidos).toBe(n + 1);
});
test("al partir, el servidor espera lo suficiente cada conexión", () => {
    const antes = getDefaultAutoSelectFamilyAttemptTimeout(); setDefaultAutoSelectFamilyAttemptTimeout(250); esperaConexiones();
    // A la NASA se llega en unos 150 ms: con los 250 de Node, una red algo lenta la daba por caída.
    expect(getDefaultAutoSelectFamilyAttemptTimeout()).toBe(1500); setDefaultAutoSelectFamilyAttemptTimeout(antes);
    expect(readFileSync("src/instrumentation.ts", "utf8")).toContain("esperaConexiones()");
});

// — Focos —
const CABEZA = "latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,confidence,version,bright_ti5,frp,daynight";
const fila = (la: number, lo: number, t: number, frp = 5, confianza = "nominal", dia = "D") => { const d = new Date(t).toISOString(); return `${la},${lo},330.1,0.4,0.4,${d.slice(0, 10)},${d.slice(11, 13)}${d.slice(14, 16)},N20,${confianza},2.0NRT,290.2,${frp},${dia}`; };
const lectura = (dato: PasadaSatelite | null, falla = false): Lectura<PasadaSatelite> => ({ dato, revisado: dato ? AHORA - 5 * 60_000 : null, falla }), SIN_VIENTO = { fuente: { visto: null, revisado: null, falla: true }, en: () => null };
test("focos: el archivo «24h» trae focos de 37 horas y no pasan; tampoco los de Argentina ni los de una hora futura", () => {
    const p = leerFirms([CABEZA, fila(-37.8, -72.71, AHORA - 37 * HORA), fila(-37.8, -72.71, AHORA - 2 * HORA), fila(-37.81, -72.71, AHORA - 24 * HORA + 60_000), fila(-32.89, -68.83, AHORA - HORA), fila(-37.8, -72.71, AHORA + 3 * HORA), "", "basura"].join("\r\n"), MIN);
    expect(p.focos).toHaveLength(3); expect(p.visto).toBe(aMinuto(AHORA - HORA)); // el de Mendoza no es un lugar, pero dice qué tan al día viene el archivo
    const h = armarHoy([lectura(p), lectura(null, true), lectura({ visto: null, focos: [] })], SIN_VIENTO, MIN);
    expect(h.lugares).toHaveLength(1); expect(h.lugares[0]).toMatchObject({ n: "Angol", f: 2, u: aMinuto(AHORA - 2 * HORA), s: ["NOAA-20"], w: null });
    expect(h.fuentes.focos).toEqual({ visto: aMinuto(AHORA - HORA), revisado: MIN - 5, falla: true });
});
test("focos: columnas en otro orden se leen por nombre; si falta una, lo dice", () => {
    const p = leerFirms("frp,acq_time,acq_date,longitude,latitude,daynight,confidence\n12.5,48,2026-12-28,-72.71,-37.8,N,high", MIN); expect(p.focos[0]).toMatchObject({ la: -37.8, lo: -72.71, frp: 12.5, t: aMinuto(Date.UTC(2026, 11, 28, 0, 48)) });
    expect(() => leerFirms("latitude,longitude,acq_date,frp,confidence,daynight\n-37,-72,2026-12-28,3,nominal,D", MIN)).toThrow("FIRMS: faltan columnas (acq_time)");
    expect(() => leerFirms("<html>Mantenimiento</html>", MIN)).toThrow(/faltan columnas/);
});
test("focos: el reflejo del sol en el desierto no es un incendio", () => {
    // El 28-12-2026 el mapa mostraba «Inca de Oro» (tres lecturas de baja confianza) y «Vallenar» (un parque solar) como fuego.
    const h = (f: string[]) => armarHoy([lectura(leerFirms([CABEZA, ...f].join("\n"), MIN))], SIN_VIENTO, MIN), t = AHORA - 2 * HORA;
    expect(h([fila(-26.967, -69.834, t, 12, "low"), fila(-26.969, -69.844, t, 21, "low"), fila(-37.8, -72.71, t, 5, "12")]).lugares, "12 de 100 es la baja de MODIS").toEqual([]);
    expect(h([fila(-28.60405, -70.79035, t, 8)])).toMatchObject({ fijas: 1, lugares: [] });
    expect(h([fila(-28.60405, -70.79035, t, 8, "nominal", "N")]).lugares, "de noche no hay sol: eso sí es calor").toHaveLength(1);
    expect(h([fila(-37.8, -72.71, t, 5, "64")]).lugares).toHaveLength(1); expect(leerFirms([CABEZA, fila(-26.967, -69.834, t, 12, "low")].join("\n"), MIN).visto, "aunque no se muestre, dice que el satélite pasó").toBe(aMinuto(t));
});
test("focos: el borde, Isla de Pascua y los sitios que siempre están calientes", () => {
    const p = leerFirms([CABEZA, fila(-27.13, -109.35, AHORA - HORA), fila(-33.03, -71.632, AHORA - HORA), fila(-33, -72.5, AHORA - HORA), fila(-52.94, -70.81, AHORA - HORA)].join("\n"), MIN);
    expect(p.focos.map((f) => f.fija)).toEqual([false, false, true]); // el de altamar no entra
    const h = armarHoy([lectura(p)], SIN_VIENTO, MIN); expect(h.fijas).toBe(1); expect(h.lugares.map((l) => l.n).sort()).toEqual(["Hanga Roa", "Valparaíso"]);
});
test("focos: se agrupan en cadena, también en el extremo sur, y se ordenan por cantidad y hora", () => {
    const cadena = Array.from({ length: 6 }, (_, i) => ({ la: -53.2, lo: -70.9 + i * .035 })); expect(km(-53.2, 0, -53.2, .035)).toBeLessThan(2.5);
    expect(agrupar([...cadena, { la: -53.5, lo: -70.9 }]).map((g) => g.length)).toEqual([6, 1]);
    const f = (la: number, t: number) => ({ la, lo: -72, t: MIN - t, frp: 1, fija: false }), h = armarHoy([lectura({ visto: MIN, focos: [f(-37, 60), f(-38, 30), f(-39, 90), f(-39.01, 80)] })], SIN_VIENTO, MIN);
    expect(h.lugares.map((l) => Math.round(l.la))).toEqual([-39, -38, -37]);
});

// — Reserva —
test("una fuente: dos pedidos a la vez hacen uno solo; si se cae queda lo anterior con su hora; a las 24 horas ya no se entrega", async () => {
    let reloj = AHORA, veces = 0, cae = false, suelta: (() => void) | null = null;
    const r = new Reserva<string>({ cadaMs: 10 * 60_000, pausaMs: 60_000, ahora: () => reloj, pedir: async () => { veces++; await new Promise<void>((ya) => { suelta = ya; }); if (cae) throw new Error("caída"); return `dato ${veces}`; } });
    const dos = Promise.all([r.leer(), r.leer()]); await Promise.resolve(); suelta!();
    expect(await dos).toEqual([{ dato: "dato 1", revisado: AHORA, falla: false }, { dato: "dato 1", revisado: AHORA, falla: false }]); expect(veces).toBe(1);
    // Vencido: entrega lo guardado sin esperar, y renueva por detrás.
    const espera = () => new Promise((ya) => setTimeout(ya, 5));
    reloj += 11 * 60_000; cae = true; expect((await r.leer()).dato).toBe("dato 1"); expect(veces).toBe(2); suelta!(); await espera();
    expect(await r.leer()).toEqual({ dato: "dato 1", revisado: AHORA, falla: true }); expect(veces).toBe(2); // recién falló: no insiste
    reloj += 61_000; await r.leer(); expect(veces).toBe(3); suelta!(); await espera();
    reloj = AHORA + 24 * HORA; const tarde = r.leer(); await Promise.resolve(); suelta!(); expect(await tarde).toEqual({ dato: null, revisado: AHORA, falla: true });
    reloj += 61_000; cae = false; const vuelve = r.leer(); await Promise.resolve(); suelta!(); expect((await vuelve).falla).toBe(false);
});
test("lo que ya está viejo espera su renovación, y si no llega se entrega con su hora", async () => {
    let reloj = AHORA, muda = false, veces = 0;
    const r = new Reserva<string>({ cadaMs: 60_000, viejoMs: 30 * 60_000, ahora: () => reloj, pedir: () => (++veces, muda ? new Promise(() => {}) : Promise.resolve(`dato ${veces}`)) });
    await r.leer(); reloj += 29 * 60_000; expect((await r.leer()).dato, "vencido pero reciente: contesta al momento").toBe("dato 1"); await new Promise((ya) => setTimeout(ya, 5));
    reloj += 31 * 60_000; expect((await r.leer()).dato, "viejo: espera el nuevo").toBe("dato 3");
    reloj += 40 * 60_000; muda = true; const l = await r.leer(20); expect(l).toEqual({ dato: "dato 3", revisado: AHORA + 60 * 60_000, falla: false });
});
test("una fuente muda no deja esperando a la página", async () => {
    const r = new Reserva<string>({ cadaMs: 1000, pedir: () => new Promise(() => {}) }); expect(await r.leer(20)).toEqual({ dato: null, revisado: null, falla: true });
});
test("la red solo sale a los servidores escritos en el código", async () => {
    for (const u of ["https://ejemplo.cl/x", "http://earthquake.usgs.gov/x", "https://earthquake.usgs.gov:8443/x", "https://127.0.0.1/"]) await expect(pedir(u, { maxBytes: 10 }), u).rejects.toThrow("destino no permitido");
});

// — Aire, luz, ríos y sismos —
test("aire: el valor sale de la tabla y no de la altura del gráfico, y la hora es UTC-4 aunque sea verano", () => {
    const e = leerAire(json("sinca.json")), calama = e.find((x) => x.n === "Hospital del Cobre")!;
    expect(calama.m.slice(0, 3).map((m) => [m.q, m.x, m.h])).toEqual([["mp25", 5, 24], ["mp10", 26, 24], ["so2", 2.39, 1]]); // en el gráfico dicen 15, 36 y 12,39
    expect(e.find((x) => x.n === "Jardín Infantil Integra")).toBeUndefined(); // su única medición viene vacía
    const crudo = json("sinca.json").find((x: { nombre: string }) => x.nombre === "Alto Hospicio"), hora = crudo.realtime[0].tableRow.datetime as string;
    expect(e.find((x) => x.n === "Alto Hospicio")!.m[0]!.t).toBe(aMinuto(Date.parse(`${hora.slice(0, 10)}T${hora.slice(11, 16)}:00-04:00`)));
    const t = calama.m[0]!.t; expect(alDia([calama], t + 180)[0]!.m[0]!.atrasado).toBe(false); expect(alDia([calama], t + 181)[0]!.m[0]!.atrasado).toBe(true); expect(alDia([calama], t + 1441)).toEqual([]);
    const otra = structuredClone(crudo); otra.realtime[0].tableRow.unit = "mg/m3"; expect(() => leerAire([otra])).toThrow(/ninguna medición/); expect(() => leerAire({ error: 1 })).toThrow(/sin estaciones/);
});
// El 30-12-2026 SINCA entregó dos estaciones, y el mapa cambió las de todo Chile por esas dos.
test("aire: si SINCA entrega solo algunas estaciones, de las demás queda la última medición con su hora", async () => {
    const crudas = json("sinca.json"), todas = leerAire(crudas), calama = todas.find((x) => x.n === "Hospital del Cobre")!, t = calama.m[0]!.t;
    const corta = [{ ...calama, m: [{ ...calama.m[1]!, x: 99, t: t + 60 }] }], l = juntaAire(todas, corta), de = (x: typeof todas, q: string) => x.find((e) => e.k === calama.k)!.m.find((m) => m.q === q);
    expect(l.length).toBe(todas.length); expect(de(l, "mp10")).toMatchObject({ x: 99, t: t + 60 }); expect(de(l, "mp25")).toMatchObject({ x: 5, t });
    expect(de(juntaAire(corta, todas), "mp10"), "lo viejo no pisa lo nuevo").toMatchObject({ x: 99, t: t + 60 }); expect(juntaAire(null, todas)).toEqual(todas);
    expect(alDia(l, t + 1500).every((e) => e.k === calama.k), "a las 24 horas lo guardado ya no sale").toBe(true);
    const una = crudas.filter((x: { nombre: string }) => x.nombre === "Alto Hospicio"); const red: Pedir = async () => responde(una);
    expect((await pedirAire(red)(todas)).length).toBe(todas.length); expect((await pedirAire(red)()).length).toBe(1);
});
test("luz: los nombres raros de la SEC calzan con su comuna y lo que no calza se cuenta", async () => {
    for (const [n, c] of [["Sierra;rda", 2203], ["Punitagui", 4304], ["Llaillay", 5703], ["Calera", 5502], ["San Vicente", 6117], ["Machali", 6108], ["Ñuñoa", 13120], ["Nunoa", 13120], ["Marchihue", 6204], ["Treguaco", 16207], ["O`Higgins", 11302], ["Atlántida", null]] as const) expect(codigoComuna(n), n).toBe(c);
    const pedidos: unknown[] = [], red: Pedir = async (u, o) => { pedidos.push(o.json); return responde(u.endsWith("/Get") ? json("sec-horas.json") : json("sec-comunas.json")); }, l = await pedirLuz(red)();
    expect(pedidos).toEqual([{}, { anho: 2026, mes: 12, dia: 28, hora: 20 }]); expect(l.t).toBe(aMinuto(Date.UTC(2026, 11, 28, 23))); // las 20 en Chile, en verano
    expect(l.comunas[0]).toEqual([2101, 413]); expect(l.comunas.reduce((s, c) => s + c[1], 0)).toBe(l.total); expect(l.sinUbicar).toEqual({ nombres: 0, clientes: 0 });
    expect(leerCortes([{ NOMBRE_COMUNA: "Atlántida", CLIENTES_AFECTADOS: 7 }], 0, 7)).toMatchObject({ total: 7, comunas: [], sinUbicar: { nombres: 1, clientes: 7 } });
    expect(() => leerCortes([], 0, 500)).toThrow(/todavía no trae/); expect(leerCortes([], 0, 0).total).toBe(0); expect(() => ultimaHora([{ anho: 2026 }])).toThrow(/ninguna hora/);
});
test("la hora de Chile se convierte bien en verano, en invierno y al pasar la medianoche", () => {
    expect(desdeChile(2026, 12, 28, 20)).toBe(Date.UTC(2026, 11, 28, 23)); expect(desdeChile(2026, 7, 1, 20)).toBe(Date.UTC(2026, 6, 2, 0)); expect(enChile(Date.UTC(2027, 0, 1, 2, 30))).toEqual({ anho: 2026, mes: 12, dia: 31, hora: 23, minuto: 30 });
});
test("ríos: vale la lectura más nueva de cada estación, su hora es la de Chile, y un error dentro de un 200 no es «sin alertas»", async () => {
    const f = leerFilas(json("dga.json")), a = alertasDe(f); expect(f).toHaveLength(6); expect(a.map((r) => r.nivel)).toEqual([3, 1, 1]);
    expect(a[0]).toMatchObject({ k: "04302001-3", n: "Río Toro", en: "antes de la junta con Río la Laguna", c: 4106, x: .64, umbral: .6 });
    const crudo = 1798486200000; expect(a[0]!.t).toBe(aMinuto(crudo + 3 * HORA)); // rotulada UTC, pero es la hora de acá
    expect(alertasDe([...f, { ...f[4]!, t: a[0]!.t + 30, nivel: 0 }])).toHaveLength(2); // bajó de nivel: ya no va
    expect(() => leerFilas({ error: { code: 500, message: "x" } })).toThrow("DGA: error 500"); expect(() => leerFilas({ features: [], exceededTransferLimit: true })).toThrow(/incompleta/); expect(leerFilas({ features: [] })).toEqual([]);
    const donde: string[] = []; await pedirRios(async (u) => { donde.push(new URL(u).searchParams.get("where")!); return responde(json("dga.json")); })(); expect(donde).toEqual(["mod_alerta<>0", "CODBNA IN ('01020004-0','03430003-8','04302001-3')"]);
    let veces = 0; expect(await pedirRios(async () => (++veces > 1 ? responde({ error: { code: 400 } }) : responde(json("dga.json"))))()).toHaveLength(3);
    // El servicio de alertas estuvo detenido del 28 al 30-12-2026. El ministerio publica la misma tabla en otra dirección, con otros nombres de campo.
    const urls: string[] = [], r = await pedirRios(async (u) => { urls.push(new URL(u).pathname); return u.includes("/DGA/ALERTAS/") ? responde({ error: { code: 500, message: "Service may be stopped" } }) : responde(json(u.includes("/MapServer/1/") ? "dga-lecturas.json" : "dga-respaldo.json")); })();
    expect(urls.map((u) => u.slice(u.indexOf("services/") + 9))).toEqual(["DGA/ALERTAS/MapServer/0/query", "EMERGENCIA/MAPA_ESTACIONES_DGA/MapServer/0/query", "EMERGENCIA/MAPA_ESTACIONES_DGA/MapServer/1/query"]);
    const copiapo = r.find((x) => x.k === "03430003-8"); expect(copiapo).toMatchObject({ n: "Río Copiapó", en: "Pastillo", nivel: 1, umbral: 1.23 });
    expect(copiapo, "vale la lectura de la 1:30, no la de la 1:00 que trae la capa").toMatchObject({ x: 1.23, t: aMinuto(Date.parse("2026-12-30T01:30:00-03:00")) });
    expect(await pedirRios(async (u) => (u.includes("/MapServer/0/") && u.includes("ESTACIONES") ? responde(json("dga-respaldo.json")) : responde({ error: { code: 500 } })))(), "sin la tabla quedan igual las alertas").toHaveLength(4);
    await expect(pedirRios(async () => responde({ error: { code: 500 } }))()).rejects.toThrow("DGA: error 500");
});
test("sismos: entran los de mar adentro frente a Chile y no los de Argentina lejos de la frontera ni las explosiones", () => {
    const q = (la: number, lo: number, extra = {}) => ({ id: `us${la}${lo}`, properties: { mag: 4.46, time: AHORA - HORA, type: "earthquake", ...extra }, geometry: { coordinates: [lo, la, 35.4] } });
    const s = leerSismos({ features: [q(-33.1, -72.6), q(-31.5, -66.5), q(-27.5, -109.6), q(-33.1, -71.6, { type: "explosion" }), q(-33.1, -71.6, { mag: null }), q(35, 139)] }, MIN);
    expect(s).toHaveLength(2); expect(s[0]).toMatchObject({ m: 4.5, k: 35, t: MIN - 60 }); expect(s[1]!.n).toBe("Hanga Roa"); expect(() => leerSismos([], MIN)).toThrow(/sin sismos/);
});

// — Fondo —
const varint = (n: number) => { const s: number[] = []; do { s.push((n % 128) + (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return s; };
const directorio = (e: { id: number; rep: number; n: number; o: number }[]) => { let id = 0; return Buffer.from([...varint(e.length), ...e.flatMap((x) => { const d = x.id - id; id = x.id; return varint(d); }), ...e.flatMap((x) => varint(x.rep)), ...e.flatMap((x) => varint(x.n)), ...e.flatMap((x) => varint(x.o + 1))]); };
function pmtiles(raiz: Buffer, hojas: Buffer, datos: Buffer): Buffer {
    const c = Buffer.alloc(127), r = gzipSync(raiz); c.write("PMTiles"); c[7] = 3; [127, r.length, 0, 0, 127 + r.length, hojas.length, 127 + r.length + hojas.length, datos.length].forEach((x, i) => c.writeBigUInt64LE(BigInt(x), 8 + i * 8)); c[97] = 2; c[98] = 2; c[99] = 1; c[101] = 2; return Buffer.concat([c, r, hojas, datos]);
}
test("fondo: entrega la tesela, 204 donde no hay, y nada fuera de la cuadrícula", async () => {
    const dir = await mkdtemp(join(tmpdir(), "mapa-")), ruta = join(dir, "x.pmtiles");
    try {
        const hoja = gzipSync(directorio([{ id: 5, rep: 3, n: 4, o: 3 }])); await writeFile(ruta, pmtiles(directorio([{ id: 0, rep: 1, n: 3, o: 0 }, { id: 5, rep: 0, n: hoja.length, o: 0 }]), hoja, Buffer.from("unoDOS!")));
        const t = await Teselas.abrir(ruta); expect((await t.tesela(0, 0, 0))!.toString()).toBe("uno"); expect(idTesela(2, 0, 0)).toBe(5); expect((await t.tesela(2, 0, 0))!.toString()).toBe("DOS!");
        expect(await t.tesela(1, 0, 0)).toBeNull(); for (const [z, x, y] of [[3, 0, 0], [2, 4, 0], [2, 0, -1], [2, .5, 0], [NaN, 0, 0], [1, 0, 2]] as const) expect(await t.tesela(z, x, y), `${z}/${x}/${y}`).toBeUndefined();
        await t.cerrar();
        // Una entrada que apunta fuera de los datos no lee el resto del archivo.
        await writeFile(ruta, pmtiles(directorio([{ id: 0, rep: 1, n: 900, o: 0 }]), Buffer.alloc(0), Buffer.from("uno"))); const malo = await Teselas.abrir(ruta); await expect(malo.tesela(0, 0, 0)).rejects.toThrow(/fuera del archivo/); await malo.cerrar();
        await writeFile(ruta, "PMTiles"); await expect(Teselas.abrir(ruta)).rejects.toThrow(/no es PMTiles/);
    } finally { await rm(dir, { recursive: true, force: true }); }
});
test("fondo: un entero sin fin o una cantidad mentirosa se rechazan sin pedir memoria", () => {
    expect(() => leerDirectorio(Buffer.alloc(40, 0xff))).toThrow(/entero sin fin/); expect(() => leerDirectorio(Buffer.from([...varint(150_000), 1, 1, 1]))).toThrow(/150000 entradas/); expect(() => leerDirectorio(Buffer.from(varint(2 ** 52)))).toThrow(/entradas/);
    expect(() => leerDirectorio(Buffer.from([1, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x7f, 1, 1, 1]))).toThrow(/entero imposible/); expect(() => leerDirectorio(Buffer.from([1, 0, 1, 0, 1]))).toThrow(/entrada vacía/); expect(() => leerDirectorio(Buffer.from([]))).toThrow(/cortado/);
});

test("rutas: una tesela con números raros es 404 y la de Hanga Roa llega entera", async () => {
    const pide = (z: string, x: string, y: string) => rutaBase(new Request("http://x"), { params: Promise.resolve({ z, x, y }) });
    for (const [z, x, y] of [["11", "1e3", "5"], ["-1", "0", "0"], ["011", "0", "0"], ["..", "0", "0"], ["1", "0", "9999999"], ["1", "", "0"], ["1", "0", "0.png"], ["1", "0.gz", "0"], ["1", "0", "0.gz.gz"], ["1", "0", ".gz"]] as const) expect((await pide(z, x, y)).status, `${z}/${x}/${y}`).toBe(404);
    test.skip(!existsSync("public/ia/mapa/chile-z11.pmtiles"), "falta el fondo: node scripts/mapa-base.mjs");
    const r = await pide("11", "401", "1184"); expect(r.status).toBe(200); expect(r.headers.get("cache-control")).toBe("public, max-age=604800"); expect(gunzipSync(Buffer.from(await r.arrayBuffer())).includes("Hanga Roa")).toBe(true);
    // Con la extensión, Cloudflare la guarda sola. Sin ella sigue contestando: una pestaña abierta antes del cambio la pide así.
    const g = await pide("11", "401", "1184.gz"); expect(g.status).toBe(200); expect(g.headers.get("cache-control")).toBe("public, max-age=604800"); expect(gunzipSync(Buffer.from(await g.arrayBuffer())).includes("Hanga Roa")).toBe(true);
    const capa = async (c: string, z: string, x: string, y: string) => { const s = await rutaCapa(new Request("http://x"), { params: Promise.resolve({ capa: c, z, x, y }) }); return `${s.status} ${s.headers.get("content-type")}`; };
    expect(await capa("sombra", "6", "19", "38.png")).toBe("200 image/png"); expect(await capa("tsunami", "8", "76", "153.gz")).toBe("200 application/gzip"); expect(await capa("sombra", "6", "19", "38")).toBe("200 image/png");
    for (const [c, y] of [["sombra", "38.gz"], ["tsunami", "38.png"], ["nada", "38.png"], ["constructor", "38.png"]] as const) expect(await capa(c, "6", "19", y), `${c} ${y}`).toBe("404 null");
    expect((await pide("11", "0", "0")).status).toBe(204); expect((await pide("12", "0", "0")).status).toBe(404); expect((await pide("3", "8", "0")).status).toBe(404);
});

// — Comunas y ficha —
test("comunas: son 346, y el mar, las islas y los vecinos quedan donde corresponde", () => {
    expect(new Set(comunas.lista.map((c) => c.c)).size).toBe(346);
    const de = (la: number, lo: number, m = 0) => comunas.de(la, lo, m)?.n ?? null;
    expect([de(-33.45, -70.66), de(-37.8, -72.71), de(-27.15, -109.43), de(-33.637, -78.835), de(-62.2, -58.96), de(-54.93, -67.61, 2)]).toEqual(["Santiago", "Angol", "Isla de Pascua", "Juan Fernández", "Antártica", "Cabo de Hornos"]);
    expect([de(-32.89, -68.83, 2), de(-41.13, -71.31, 2), de(-54.8, -68.3, 2), de(-18.01, -70.25, 2), de(-33, -73, 2)]).toEqual([null, null, null, null, null]);
    expect(cercaDe(-33.583, -70.551).n).toBe("Puente Alto"); expect(rumbo(0, -1)).toBe(180);
    for (const [c, n, la, lo] of JSON.parse(readFileSync("src/modules/mapa/datos/centros.json", "utf8")) as [number, string, number, number][]) expect(comunas.de(la, lo, 1), n).toEqual({ c, n });
});
test("comunas: chile.json son anillos cerrados que cubren las ciudades y dejan fuera a los vecinos", () => {
    const anillos = JSON.parse(readFileSync("src/modules/mapa/datos/chile.json", "utf8")) as [number, number][][];
    for (const a of anillos) expect(a[0]).toEqual(a[a.length - 1]);
    const dentro = (la: number, lo: number) => anillos.some((a) => { let si = false; for (let i = 1; i < a.length; i++) { const [x1, y1] = a[i - 1]!, [x2, y2] = a[i]!; if ((y1 > la) !== (y2 > la) && lo < x1 + (la - y1) / (y2 - y1) * (x2 - x1)) si = !si; } return si; });
    for (const [la, lo] of [[-33.45, -70.66], [-20.25, -70.1], [-53.16, -70.95], [-42.6, -73.9], [-27.12, -109.37], [-33.64, -78.85]]) expect(dentro(la!, lo!), `${la} ${lo}`).toBe(true);
    for (const [la, lo] of [[-32.89, -68.83], [-41.13, -71.2], [-18.01, -70.25], [-33, -73], [-54.8, -68.3]]) expect(dentro(la!, lo!), `${la} ${lo}`).toBe(false);
});
const f = (visto: number | null, falla = false) => ({ visto, revisado: visto === null ? null : MIN, falla });
const lugar = { n: "Angol", d: 3, la: -37.81, lo: -72.7, f: 2, frp: 9, u: MIN - 30, s: ["NOAA-20"], w: null, p: [[-37.85, -72.7, MIN - 200], [-37.81, -72.7, MIN - 30]] as [number, number, number][] };
const serie = { v: "x", corrida: MIN - 300, la: -37.75, lo: -72.75, horas: Array.from({ length: 17 }, (_, i) => MIN - 120 + i * 180), viento: Array(17).fill(20), rumbo: Array(17).fill(45), rafaga: Array(17).fill(30), temperatura: Array(17).fill(25), humedad: Array(17).fill(40), lluvia: Array.from({ length: 17 }, (_, i) => i) };
const datos: DatosPunto = {
    ahora: MIN, comunas, tiempo: serie, hoy: { hecho: MIN, fuentes: { focos: f(MIN - 30), viento: f(MIN - 300) }, fijas: 0, lugares: [lugar] },
    aire: { hecho: MIN, fuente: f(MIN - 60), estaciones: [{ k: "1", n: "Solo gases", la: -37.8, lo: -72.71, c: "Angol", m: [{ q: "so2", x: 1, u: "µg/m³N", h: 1, t: MIN - 60, atrasado: false }] }, { k: "2", n: "Con partículas", la: -37.6, lo: -72.6, c: "Angol", m: [{ q: "mp25", x: 12, u: "µg/m³", h: 24, t: MIN - 60, atrasado: false }] }] },
    luz: { hecho: MIN, fuente: f(MIN - 60), total: 30, comunas: [[9201, 30]], sinUbicar: { nombres: 0, clientes: 0 } },
    rios: { hecho: MIN, fuente: f(MIN - 90), alertas: [{ k: "a", n: "rio x", la: -37, lo: -72, c: 0, nivel: 1, x: 1, umbral: .9, t: MIN - 90 }] },
    sismos: { hecho: MIN, fuente: f(MIN - 10), sismos: [{ t: MIN - 10, m: 4, k: 30, la: -20, lo: -70, n: "Iquique", d: 30 }, { t: MIN - 500, m: 3, k: 30, la: -37, lo: -73, n: "Concepción", d: 20 }] },
};
test("ficha: junta lo más cercano al punto, cada cosa con su hora y su fuente", () => {
    const x = fichaDe(-37.8, -72.71, datos); expect(x.comuna).toEqual({ c: 9201, n: "Angol" });
    expect(x.fuego).toMatchObject({ hay: true, km: 1.4, hacia: 142, t: MIN - 30, fuente: "firms" }); // el foco más cercano, no el centro del grupo
    expect(x.aire).toMatchObject({ hay: true, estacion: { n: "Con partículas" }, t: MIN - 60, fuente: "sinca" });
    expect(x.tiempo).toMatchObject({ hay: true, t: MIN - 300, lluvia24: 1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 }); expect(x.tiempo.hay && x.tiempo.horas[0]!.t).toBe(MIN + 60);
    expect(x.luz).toMatchObject({ hay: true, clientes: 30, t: MIN - 60 }); expect(x.rio).toMatchObject({ hay: true, fuente: "dga" }); expect(x.sismo).toMatchObject({ hay: true, cerca: true, sismo: { n: "Concepción" } });
});
test("ficha: «no hay», «no se sabe», «lejos» y «no cubre» son cosas distintas", () => {
    const pascua = fichaDe(-27.15, -109.43, { ...datos, tiempo: "fuera" }); expect(pascua.comuna!.n).toBe("Isla de Pascua");
    expect([pascua.fuego, pascua.aire, pascua.tiempo, pascua.rio].map((p) => !p.hay && p.motivo)).toEqual(["lejos", "lejos", "fuera", "lejos"]); expect(pascua.luz).toMatchObject({ hay: true, clientes: 0 }); expect(pascua.sismo).toMatchObject({ hay: true, cerca: false, sismo: { n: "Iquique" } });
    expect(fichaDe(-33.637, -78.835, datos).comuna!.n).toBe("Juan Fernández"); expect(fichaDe(-62.2, -58.96, datos).comuna!.n).toBe("Antártica");
    const mar = fichaDe(-37.8, -75, datos); expect(mar.comuna).toBeNull(); expect(mar.luz).toMatchObject({ hay: false, motivo: "fuera" });
    const caida = { ...datos, hoy: { ...datos.hoy!, lugares: [], fuentes: { focos: f(null, true), viento: f(null, true) } }, rios: { ...datos.rios!, alertas: [], fuente: f(null, true) }, luz: { ...datos.luz!, comunas: [], sinUbicar: { nombres: 1, clientes: 4 } } } as DatosPunto, c = fichaDe(-37.8, -72.71, caida);
    expect([c.fuego, c.rio, c.luz].map((p) => !p.hay && p.motivo)).toEqual(["sin-fuente", "sin-fuente", "sin-fuente"]);
    expect(fichaDe(-37.8, -72.71, { ...datos, rios: { ...datos.rios!, alertas: [] } }).rio).toMatchObject({ hay: false, motivo: "ninguno" });
    const nada = fichaDe(-37.8, -72.71, { ahora: MIN, comunas: null, hoy: null, aire: null, luz: null, rios: null, sismos: null, tiempo: null }); expect([nada.fuego, nada.aire, nada.tiempo, nada.luz, nada.rio, nada.sismo].every((p) => !p.hay && p.motivo === "sin-fuente")).toBe(true);
});
test("comunas: un archivo de dos cuadrados vecinos comparte su lado y da un solo contorno", () => {
    const a: ArchivoComunas = { escala: 1, arcos: [[1, 0, 0, 1], [1, 1, -1, 0, 0, -1, 1, 0], [1, 1, 1, 0, 0, -1, -1, 0]], comunas: [{ c: 1, n: "A", a: [[0, 1]] }, { c: 2, n: "B", a: [[0, 2]] }] }, c = new Comunas(a);
    expect([c.de(.5, .5)?.n, c.de(.5, 1.5)?.n, c.de(.5, 2.5)?.n, c.de(.5, 2.005, 2)?.n]).toEqual(["A", "B", undefined, "B"]); expect(c.contorno()).toHaveLength(2);
});
