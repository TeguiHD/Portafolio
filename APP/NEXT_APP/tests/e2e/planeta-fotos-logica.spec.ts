/** Las dos fotos de satélite de /planeta: qué par se elige, a quién se le pide y qué se rechaza. Los archivos se arman aquí; nada sale a internet. */
import { test } from "@playwright/test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { deflateSync } from "node:zlib";
import sharp from "sharp";
import { suelta, type Pedir } from "../../src/modules/mapa/servidor/red";
import { compara, espesor, LADO_AIRE } from "../../src/modules/planeta/fotos/aire";
import { entrega, paquete, responde } from "../../src/modules/planeta/fotos/entrega";
import { jpeg } from "../../src/modules/planeta/fotos/jpeg";
import { abre, arma, escribeOtra, escribePunto, leeOtra, leePunto, type Motivo, type Otra } from "../../src/modules/planeta/fotos/paquete";
import { cieloDe, direccion, elige, entreEpocas, EPOCA, escenasDe, LADO, pares, TOPE_POLVO, ventanaDe, type Cielo, type Escena } from "../../src/modules/planeta/fotos/par";
import { nubeBlanca } from "../../src/modules/planeta/fotos/revisa";
import { dosFotos, pedirFotos } from "../../src/modules/planeta/fotos/servidor";
import { AIRE, CABECERA, CLASES, COLOR, ErrorFoto, hojaDe, recorta, type Forma } from "../../src/modules/planeta/fotos/tiff";
import { Lleno, tasa, turnos } from "../../src/modules/planeta/fotos/turnos";
import { centroDeFotos, type Lista } from "../../src/modules/planeta/lugares";
import { aUtm } from "../../src/modules/planeta/utm";

const DIA = 86_400_000, dia = (f: string) => Date.parse(f) / DIA, SANTIAGO = [-33.45, -70.67] as const;
const escena = (f: string, nube = 0, cuadro = "19HCD"): Escena => ({ id: `S2A_${cuadro}_${f.replaceAll("-", "")}_0_L2A`, cuadro, huso: 19, sur: true, dia: dia(f), nube, sol: 50 });
const cielo = (x: Partial<Cielo> = {}): Cielo => ({ nube: 0, bruma: 0, nieve: 0, vacio: 0, manchas: new Set(), ...x });

/** Un TIFF como los de Sentinel-2, con solo las etiquetas que hacen falta. `cambia` pisa el valor de una. */
function tiff(f: Forma, bloque: (bx: number, by: number) => Uint8Array, cambia: Record<number, number> = {}) {
    const n = Math.ceil(f.lado / f.bloque), hechos = new Map<Uint8Array, { desde: number; b: Buffer }>(), desde: number[] = [], pesa: number[] = []; let fin = CABECERA; const cola: Buffer[] = [];
    for (let by = 0; by < n; by++) for (let bx = 0; bx < n; bx++) {
        const crudo = bloque(bx, by); let h = hechos.get(crudo);
        if (!h) { const r = crudo.slice(), n = f.octetos === 2 ? new Uint16Array(r.buffer) : r, a = f.bloque * f.canales; for (let i = n.length - 1; i >= 0; i--) if (i % a >= f.canales) n[i] = n[i]! - n[i - f.canales]!; h = { desde: fin, b: deflateSync(r, { level: 1 }) }; hechos.set(crudo, h); cola.push(h.b); fin += h.b.length; }
        desde.push(h.desde); pesa.push(h.b.length);
    }
    const cab = Buffer.alloc(CABECERA), et: [number, number, number[]][] = [[256, 3, [f.lado]], [257, 3, [f.lado]], [258, 3, Array(f.canales).fill(f.octetos * 8)], [259, 3, [8]], [277, 3, [f.canales]], [317, 3, [2]], [322, 3, [f.bloque]], [323, 3, [f.bloque]], [324, 4, desde], [325, 4, pesa]];
    cab.write("II"); cab.writeUInt16LE(42, 2); cab.writeUInt32LE(8, 4); cab.writeUInt16LE(et.length, 8); let libre = 10 + et.length * 12 + 4;
    et.forEach(([e, tipo, v], i) => {
        const o = 10 + i * 12, tam = tipo === 3 ? 2 : 4, vv = cambia[e] === undefined ? v : [cambia[e]]; cab.writeUInt16LE(e, o); cab.writeUInt16LE(tipo, o + 2); cab.writeUInt32LE(vv.length, o + 4);
        const a = vv.length * tam <= 4 ? o + 8 : libre; if (a === libre) { cab.writeUInt32LE(libre, o + 8); libre += vv.length * tam; } vv.forEach((x, k) => (tam === 2 ? cab.writeUInt16LE(x, a + 2 * k) : cab.writeUInt32LE(x, a + 4 * k)));
    });
    return Buffer.concat([cab, ...cola]);
}
const CHICA: Forma = { lado: 100, bloque: 32, canales: 3, octetos: 1 };
const color = (x: number, y: number, c: number) => (x * 7 + y * 13 + c * 31) & 255;
const chica = (cambia?: Record<number, number>) => tiff(CHICA, (bx, by) => { const b = new Uint8Array(32 * 32 * 3); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) for (let c = 0; c < 3; c++) b[(y * 32 + x) * 3 + c] = color(bx * 32 + x, by * 32 + y, c); return b; }, cambia);

test("la dirección se arma solo con el nombre de una foto de Sentinel-2, siempre en el mismo servidor", () => {
    assert.equal(direccion("S2A_19HCD_20170218_1_L2A", "TCI"), "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/19/H/CD/2017/2/S2A_19HCD_20170218_1_L2A/TCI.tif");
    for (const id of ["", "S2A_19HCD_20170218_1_L2A/../../otro", "../../S2A_19HCD_20170218_1_L2A", "S2A_19HCD_20170218_1_L2A\n", "https://ajeno.cl/S2A_19HCD_20170218_1_L2A", "S2A_19HCD_20170218_1_L1C", "S2A_19ICD_20170218_1_L2A", "S2A_19HCD_19990218_1_L2A", "S2A_19HCD_20170218_1_L2A?x=1"]) assert.equal(direccion(id, "TCI"), null, id);
});

test("del buscador se acepta solo lo que se entiende, y de cada pasada la última versión", () => {
    const f = (id: string, datetime: unknown = "2017-02-18T14:40:00Z", nube: unknown = 3) => ({ id, properties: { datetime, "eo:cloud_cover": nube, "view:sun_elevation": 50 }, assets: { visual: { href: "https://ajeno.cl/x.tif" } } });
    const l = escenasDe({ features: [f("S2A_19HCD_20170218_0_L2A"), f("S2A_19HCD_20170218_1_L2A"), f("ajeno"), f("S2A_19HCD_20170219_0_L2A", "nunca"), f("S2A_19HCD_20170220_0_L2A", "2017-02-20T14:40:00Z", "poca"), f("S2A_19HCD_20170221_0_L2A", "2017-02-21T14:40:00Z", 140), null, 7] }, -70.67);
    assert.deepEqual(l.map((e) => e.id), ["S2A_19HCD_20170218_1_L2A"]); assert.equal(JSON.stringify(l).includes("ajeno"), false);
    for (const j of [null, 3, "x", {}, { features: "x" }]) assert.deepEqual(escenasDe(j, 0), []);
    // En Nueva Zelanda, las 22:20 UTC ya son el día siguiente: la fecha que se muestra es la de allá.
    const [nz] = escenasDe({ features: [f("S2A_60GUV_20170218_0_L2A", "2017-02-18T22:20:00Z")] }, 175); assert.equal(nz!.dia, dia("2017-02-19"));
});

test("dos fotos se comparan solo si son de la misma época del año y del mismo cuadro", () => {
    assert.equal(Math.round(entreEpocas(dia("2017-12-20"), dia("2026-01-05"))), 16);
    const antes = [escena("2017-01-10"), escena("2017-07-10")], despues = [escena("2026-01-20"), escena("2026-03-01"), escena("2026-01-12", 0, "19HBD")], l = pares(antes, despues, () => 0);
    assert.deepEqual(l.map((p) => [p.antes.id, p.despues.id]), [["S2A_19HCD_20170110_0_L2A", "S2A_19HCD_20260120_0_L2A"]]); assert.ok(entreEpocas(l[0]!.antes.dia, l[0]!.despues.dia) <= EPOCA);
    assert.deepEqual(pares(antes, despues, () => null), [], "un punto fuera del cuadro no tiene fotos ahí");
});

test("nunca se elige una nublada: si no hay dos despejadas, no hay par", async () => {
    const antes = [escena("2017-01-10"), escena("2018-01-12")], despues = [escena("2026-01-10"), escena("2025-01-20")], l = pares(antes, despues, () => 0);
    assert.equal((await elige(l, async () => cielo()))!.antes.id, antes[0]!.id);
    // La del mejor par está nublada justo ahí: se pasa a la siguiente, aunque la foto entera diga 0 % de nubes.
    const con = (malas: Record<string, Partial<Cielo> | null>) => elige(l, async (e) => (e.id in malas ? (malas[e.id] === null ? null : cielo(malas[e.id]!)) : cielo()));
    for (const mala of [{ nube: 0.3 }, { nube: 0.005, manchas: new Set([1, 2, 3]) }, { bruma: 0.4 }, { vacio: 0.1 }, null]) {
        const p = await con({ [antes[0]!.id]: mala }); assert.equal(p!.antes.id, antes[1]!.id, JSON.stringify(mala));
        assert.equal(await con({ [antes[0]!.id]: mala, [antes[1]!.id]: mala && { ...mala, ...("manchas" in mala && { manchas: new Set([8, 9]) }) } }), null, JSON.stringify(mala));
    }
});

test("lo que está en el mismo punto dos días distintos es un techo y no una nube; y se miran a lo más las que se dijo", async () => {
    const antes = [escena("2017-01-10"), escena("2018-01-12")], despues = [escena("2026-01-10"), escena("2025-01-20")], l = pares(antes, despues, () => 0), techo = new Set([5, 6, 7]);
    assert.ok(await elige(l, async () => cielo({ nube: 0.004, manchas: techo })));
    // Con el cielo cubierto las manchas también se repiten de un día a otro, y no son techos.
    assert.notEqual((await elige(l, async (e) => cielo({ nube: e === antes[0] ? 0.3 : 0.004, manchas: techo })))!.antes, antes[0]);
    let k = 0; assert.equal(await elige(l, async () => cielo({ nube: 0.004, manchas: new Set([k++ * 10]) })), null);
    const muchas = pares(Array.from({ length: 28 }, (_, i) => escena(`2017-01-${String(i + 1).padStart(2, "0")}`)), Array.from({ length: 28 }, (_, i) => escena(`2026-01-${String(i + 1).padStart(2, "0")}`)), () => 0); let vistas = 0;
    assert.equal(await elige(muchas, async () => { vistas++; return cielo({ nube: 0.5 }); }, new Map(), 20), null); assert.equal(vistas, 20);
});

test("con mucho polvo o lavada por la bruma no se muestra; entre dos buenas gana la más limpia, y no se miran todas", async () => {
    const antes = [escena("2017-01-10"), escena("2018-01-12"), escena("2019-01-12")], despues = [escena("2026-01-10"), escena("2025-01-20")], l = pares(antes, despues, () => 0), normal = azul(campo);
    const con = (malas: Record<string, Partial<Cielo>>) => elige(l, async (e) => cielo({ polvo: 0.1, azul: normal, ...malas[e.id] }));
    assert.equal((await con({}))!.antes, antes[0]);
    for (const mala of [{ polvo: TOPE_POLVO + 0.01 }, { polvo: 0.3 }, { polvo: 0.2, azul: azul((x, y) => campo(x, y) + 400) }, { azul: azul((x, y) => campo(x, y) + (x > 40 && x < 50 && y > 40 && y < 50 ? 900 : 0)) }]) assert.equal((await con({ [antes[0]!.id]: mala }))!.antes, antes[1], JSON.stringify(mala).slice(0, 40));
    const lavada = { azul: azul((x, y) => campo(x, y) + 400) }, todas = (l: Escena[], mala: Partial<Cielo>) => con(Object.fromEntries(l.map((e) => [e.id, mala])));
    for (const mala of [{ polvo: TOPE_POLVO + 0.01 }, lavada]) assert.equal(await todas(despues, mala), null); assert.ok(await todas([...antes, ...despues], lavada), "si se ve así en todas las fechas, ese es su color");
    // Un poco de polvo en todas: la siguiente se supone igual, y se deja de mirar.
    const dias = (a: string) => Array.from({ length: 28 }, (_, i) => escena(`${a}-01-${String(i + 1).padStart(2, "0")}`)), muchas = pares(dias("2017"), dias("2026"), () => 0); let vistas = 0;
    assert.ok(await elige(muchas, async () => { vistas++; return cielo({ polvo: 0.25, azul: normal }); })); assert.ok(vistas <= 20, String(vistas));
});

test("la clasificación: cuentan las nubes y su sombra, no un píxel suelto", () => {
    const L = 40, c = new Uint8Array(L * L).fill(4); c[500] = 9; assert.equal(cieloDe(c).nube, 0);
    for (let y = 10; y < 16; y++) for (let x = 10; x < 16; x++) { c[y * L + x] = 9; c[(y + 12) * L + x] = 3; }
    const v = cieloDe(c); assert.equal(v.nube, 32 / 1600); c.fill(0, 0, L); assert.equal(cieloDe(c).vacio, 40 / 1600);
});

test("una mancha blanca que está en una sola foto es una nube, aunque la clasificación no la viera", () => {
    const L = 64, base = new Uint8Array(L * L * 3).fill(60), con = base.slice(); for (let y = 20; y < 40; y++) for (let x = 20; x < 40; x++) con.fill(230, (y * L + x) * 3, (y * L + x) * 3 + 3);
    assert.ok(nubeBlanca(con, [base]) > 0.02); assert.equal(nubeBlanca(con, [base, con]), 0, "si está en otra foto, es un techo"); assert.equal(nubeBlanca(base, [con]), 0);
});

test("la ventana queda dentro del cuadro, en números pares y con el lugar a un kilómetro o más del borde", () => {
    const e = { cuadro: "19HCD", huso: 19, sur: true }; let dentro = 0;
    for (let i = 0; i < 400; i++) {
        const lat = -33.5 + (i % 20) * 0.052, lon = -71.2 + Math.floor(i / 20) * 0.065, w = ventanaDe(e, lat, lon); if (!w) continue; dentro++;
        assert.ok(w.x % 2 === 0 && w.y % 2 === 0 && w.x >= 0 && w.y >= 0 && w.x + LADO <= COLOR.lado && w.y + LADO <= COLOR.lado);
        if (w.x > 0 && w.y > 0 && w.x + LADO < COLOR.lado && w.y + LADO < COLOR.lado) assert.ok(w.corrida <= LADO / 2 - 99, `${lat} ${lon} ${w.corrida}`);
    }
    assert.ok(dentro > 200); assert.equal(ventanaDe(e, -33.45, -60), null);
});

test("el lector devuelve los píxeles que se guardaron, crucen o no un borde de bloque", async () => {
    const b = chica(), tramo = async (_: string, d: number, n: number) => b.subarray(d, d + n), h = hojaDe(b.subarray(0, CABECERA), CHICA);
    for (const w of [{ x: 0, y: 0, lado: 20 }, { x: 25, y: 60, lado: 30 }, { x: 70, y: 70, lado: 30 }]) {
        const p = await recorta(tramo, "x", h, w); for (let y = 0; y < w.lado; y++) for (let x = 0; x < w.lado; x++) for (let c = 0; c < 3; c++) assert.equal(p[(y * w.lado + x) * 3 + c], color(w.x + x, w.y + y, c));
    }
    for (const w of [{ x: -1, y: 0, lado: 20 }, { x: 90, y: 0, lado: 20 }, { x: 0.5, y: 0, lado: 20 }, { x: 0, y: 0, lado: 64 }]) await assert.rejects(recorta(tramo, "x", h, w), ErrorFoto);
});

test("un archivo cortado, de otro tipo o con medidas imposibles se rechaza", async () => {
    const b = chica(), cab = b.subarray(0, CABECERA), h = hojaDe(cab, CHICA);
    for (const n of [0, 8, 15, 60, 130, 200]) assert.throws(() => hojaDe(cab.subarray(0, n), CHICA), ErrorFoto, String(n));
    assert.throws(() => hojaDe(new TextEncoder().encode("<?xml version='1.0'?><Error>AccessDenied</Error>".repeat(200)), CHICA), /no es el TIFF/);
    for (const [e, v] of [[256, 200], [257, 99], [258, 8], [259, 7], [277, 1], [317, 1], [322, 64], [323, 64], [324, 9000], [325, 9000]]) assert.throws(() => hojaDe(chica({ [e!]: v! }).subarray(0, CABECERA), CHICA), ErrorFoto, String(e));
    // Un bloque que dice pesar 4 GB, y una lista de mil millones.
    const pesado = Buffer.from(cab), o = 10 + 9 * 12; pesado.writeUInt32LE(4_000_000_000, pesado.readUInt32LE(o + 8)); assert.throws(() => hojaDe(pesado, CHICA), /demasiado grande/);
    const larga = Buffer.from(cab); larga.writeUInt32LE(1e9, 10 + 8 * 12 + 4); assert.throws(() => hojaDe(larga, CHICA), /cuenta imposible/);
    const w = { x: 0, y: 0, lado: 20 }, k = h.desde[0]!, n = h.pesa[0]!;
    await assert.rejects(recorta(async (_, d, m) => b.subarray(d, d + m - 1), "x", h, w), /bloque cortado/);
    await assert.rejects(recorta(async (_, d, m) => Buffer.alloc(m, 7), "x", h, w), /ilegible/);
    // Comprimido pesa poco y abierto pesa 60 MB: se corta antes de ocupar la memoria.
    const bomba = deflateSync(Buffer.alloc(60_000_000)), con = { ...h, desde: h.desde.with(0, 0), pesa: h.pesa.with(0, bomba.length) }; await assert.rejects(recorta(async () => bomba, "x", con, { x: 0, y: 0, lado: 32 }), /ilegible/);
    const corto = deflateSync(Buffer.alloc(100)); await assert.rejects(recorta(async (_, d, m) => corto.subarray(d, d + m), "x", { ...h, desde: h.desde.with(0, 0), pesa: h.pesa.with(0, corto.length) }, w), /otro tamaño/);
    for (let i = 0; i < 1500; i++) { const x = Buffer.from(cab); x[(i * 7919) % 400]! ^= 1 + (i % 255); try { hojaDe(x, CHICA); } catch (e) { assert.ok(e instanceof ErrorFoto, String(e)); } }
    assert.ok(k >= CABECERA && n > 0);
});

test("los números de dos octetos se leen enteros, y un archivo de uno no pasa por uno de dos", async () => {
    const F: Forma = { lado: 100, bloque: 32, canales: 1, octetos: 2 }, valor = (x: number, y: number) => (x * 701 + y * 977) & 65535;
    const b = tiff(F, (bx, by) => new Uint8Array(Uint16Array.from({ length: 1024 }, (_, i) => valor(bx * 32 + (i % 32), by * 32 + (i >> 5))).buffer)), h = hojaDe(b.subarray(0, CABECERA), F);
    const v = new Uint16Array((await recorta(async (_, d, n) => b.subarray(d, d + n), "x", h, { x: 25, y: 60, lado: 30 })).buffer); for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) assert.equal(v[y * 30 + x], valor(25 + x, 60 + y));
    assert.throws(() => hojaDe(b.subarray(0, CABECERA), { ...F, octetos: 1 }), /cambió de formato/);
});

test("de cada bloque se baja solo lo que hace falta; si no alcanza se pide el resto, y los de color van de a uno", async () => {
    // Arriba liso y abajo ruido: casi todo el peso está abajo, y sobra con el comienzo. Al revés, el comienzo no alcanza.
    const ruido = randomBytes(1024 * 1024 * 3), F = COLOR, w = { x: 0, y: 0, lado: 512 };
    for (const [abajo, veces] of [[true, 1], [false, 2]] as const) {
        const crudo = new Uint8Array(ruido); if (abajo) crudo.fill(7, 0, 1024 * 3 * 300); else crudo.fill(7, 1024 * 3 * 600); const b = tiff(F, () => crudo), h = hojaDe(b.subarray(0, CABECERA), F), pedidos: number[] = [];
        const p = await recorta(async (_, d, n) => { pedidos.push(n); return b.subarray(d, d + n); }, "x", h, w), total = pedidos.reduce((s, n) => s + n, 0);
        assert.equal(pedidos.length, veces); assert.ok(abajo ? total < h.pesa[0]! * 0.7 : total === h.pesa[0], `${total} de ${h.pesa[0]}`); for (const y of [0, 299, 300, 511]) assert.deepEqual(p.subarray(y * 512 * 3, y * 512 * 3 + 1536), crudo.subarray(y * 3072, y * 3072 + 1536));
    }
    const liso = new Uint8Array(1024 * 1024 * 3), b = tiff(F, () => liso), h = hojaDe(b.subarray(0, CABECERA), F); let van = 0, juntos = 0;
    await recorta(async (_, d, n) => { juntos = Math.max(juntos, ++van); await new Promise((y) => setTimeout(y, 5)); van--; return b.subarray(d, d + n); }, "x", h, { x: 700, y: 700, lado: 512 }); assert.equal(juntos, 1);
});

test("la memoria de lo que ya se leyó se devuelve en el momento, menos la que comparte otro", async () => {
    const solo = new Uint8Array(1000), parte = new Uint8Array(1000).subarray(10, 20); suelta(solo); suelta(parte); assert.equal(solo.buffer.byteLength, 0); assert.equal(parte.buffer.byteLength, 1000);
    const b = chica(), dados: Uint8Array[] = []; await recorta(async (_, d, n) => { const x = Uint8Array.from(b.subarray(d, d + n)); dados.push(x); return x; }, "x", hojaDe(b.subarray(0, CABECERA), CHICA), { x: 25, y: 60, lado: 30 }); assert.ok(dados.length > 1 && dados.every((x) => x.buffer.byteLength === 0));
});

/** Una fecha en la banda azul: `v` por celda de 60 m. */
const azul = (v: (x: number, y: number) => number) => Uint16Array.from({ length: LADO_AIRE ** 2 }, (_, i) => v(i % LADO_AIRE, Math.floor(i / LADO_AIRE)));
const campo = (x: number, y: number) => 300 + ((x * 7 + y * 11) % 60);
test("la bruma aclara toda la foto y una nube chica un pedazo; un techo nuevo está en más de una fecha", () => {
    const nube = (x: number, y: number) => campo(x, y) + (x > 40 && x < 46 && y > 40 && y < 46 ? 900 : 0), normal = azul(campo);
    const [v, c, l] = compara([azul((x, y) => campo(x, y) + 300), azul(nube), normal, normal, normal]); assert.ok(v!.velo > 0.5 && v!.manchas === 0, JSON.stringify(v)); assert.ok(c!.velo < 0.05 && c!.manchas > 15, JSON.stringify(c)); assert.deepEqual(l, { velo: 0, manchas: 0 });
    assert.equal(compara([azul(nube), azul(nube), normal, normal])[0]!.manchas, 0, "techo"); assert.equal(compara([azul(nube), normal])[0]!.manchas, 0, "con dos fechas no se sabe");
    // Una celda sola es un techo que brilla; y un lago entero que ese día refleja el sol no es una nube.
    assert.equal(compara([azul((x, y) => campo(x, y) + (x === 40 && y === 40 ? 5000 : 0)), normal, normal])[0]!.manchas, 0); assert.ok(compara([azul((x, y) => campo(x, y) + (y < 40 ? 900 : 0)), normal, normal])[0]!.manchas < 600);
    assert.equal(espesor(Uint16Array.from([900, 120, 130, 110, 5000])), 0.13, "el del medio");
});

test("el JPEG se abre y se parece a la foto", async () => {
    const L = 64, p = new Uint8Array(L * L * 3); for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) p.set([x * 4, y * 4, 128 + 60 * Math.sin((x + y) / 9)], (y * L + x) * 3);
    const { data, info } = await sharp(jpeg(p, L, L, 80)).raw().toBuffer({ resolveWithObject: true }); assert.deepEqual([info.width, info.height, info.channels], [L, L, 3]);
    let e = 0; for (let i = 0; i < p.length; i++) e += (p[i]! - data[i]!) ** 2; assert.ok(10 * Math.log10(255 ** 2 / (e / p.length)) > 34);
});

const foto = (n: number) => { const b = new Uint8Array(n).fill(9); b.set([0xff, 0xd8]); b.set([0xff, 0xd9], n - 2); return b; };
test("las dos fotos viajan juntas; una respuesta cortada, alargada o ajena no se muestra", () => {
    const x = { antes: { fecha: "2017-02-18", jpeg: foto(300) }, despues: { fecha: "2026-02-16", jpeg: foto(400) }, donde: { huso: 19, x: 300_020, y: 6_290_040 } }, b = arma(x), v = abre(b); assert.ok(typeof v !== "string"); assert.deepEqual([v.antes.fecha, v.despues.fecha, v.antes.jpeg.length, v.despues.jpeg.length], ["2017-02-18", "2026-02-16", 300, 400]); assert.deepEqual(v.donde, x.donde);
    for (let n = 0; n < b.length; n += 13) assert.throws(() => abre(b.subarray(0, n)), Error, String(n)); assert.throws(() => abre(new Uint8Array([...b, 0]))); assert.throws(() => abre(b.subarray(0, b.length - 1)));
    const mala = (c: object) => assert.throws(() => abre(arma({ ...x, ...c }))); mala({ antes: { fecha: "ayer", jpeg: foto(300) } }); mala({ donde: undefined }); mala({ donde: { huso: 61, x: 0, y: 0 } }); mala({ donde: { huso: 19, x: 0.5, y: 0 } }); mala({ antes: { fecha: "2017-02-18", jpeg: foto(300).fill(1) } }); mala({ antes: { fecha: "2017-02-18", jpeg: foto(700_000) } });
    for (const m of ["nubes", "sin-fotos", "blanco"] as Motivo[]) assert.equal(abre(arma(m)), m); assert.throws(() => abre(arma("otro" as Motivo)));
});

test("al servidor le llega el punto con dos decimales, y si trae más no lo acepta", () => {
    assert.equal(escribePunto({ lat: -33.437812, lon: -70.650441 }), "-33.44,-70.65"); assert.equal(escribePunto({ lat: -0.001, lon: 0.004 }), "0,0"); assert.deepEqual(leePunto("-33.44,-70.65"), { lat: -33.44, lon: -70.65 });
    for (const t of [null, "", "-33.4378,-70.65", "-33.44,-70.6504", "-33.44", "91,0", "0,181", "0,0,0", "a,b", "1e1,2", " 0,0", "0,0\n"]) assert.equal(leePunto(t), null, String(t));
});

/** Un buscador y un almacén de mentira, con archivos de la medida real. `nublado`: las fechas con una nube encima; `pinta`: un bloque de color. */
function mundo({ antes = ["2017-01-10", "2018-01-12"], despues = ["2026-01-10", "2025-01-20"], nublado = () => false, pinta = () => gris, caida = () => false, polvo = () => 100, azules = () => cerro }: { polvo?: (id: string) => number; azules?: (id: string) => Uint8Array; antes?: string[]; despues?: string[]; nublado?: (id: string) => boolean; pinta?: (id: string) => Uint8Array; caida?: (url: string) => boolean } = {}) {
    const pedidos: { url: string; octetos: number; cuerpo?: string }[] = [], archivos = new Map<string, Buffer>();
    const p: Pedir = async (url, o) => {
        pedidos.push({ url, octetos: o.tramo ? o.tramo[1] - o.tramo[0] + 1 : 0, cuerpo: o.json === undefined ? undefined : JSON.stringify(o.json) }); if (caida(url)) throw new Error("sin conexión");
        if (o.json) { const viejas = String((o.json as { datetime: string }).datetime).startsWith("2016"), l = viejas ? antes : despues; return { estado: 200, cuerpo: Buffer.from(JSON.stringify({ features: l.map((f) => ({ id: `S2A_19HCD_${f.replaceAll("-", "")}_0_L2A`, properties: { datetime: `${f}T14:40:00Z`, "eo:cloud_cover": 1, "view:sun_elevation": 55 } })) })) }; }
        const id = url.split("/").at(-2)!, que = url.slice(-7, -4), clave = que === "SCL" ? String(nublado(id)) : que === "AOT" ? `polvo ${polvo(id)}` : url; let a = archivos.get(clave);
        if (!a) archivos.set(clave, (a = que === "TCI" ? tiff(COLOR, () => pinta(id)) : que === "SCL" ? tiff(CLASES, () => (nublado(id) ? nubes : suelo)) : que === "AOT" ? tiff(AIRE, () => dos(() => polvo(id))) : tiff(AIRE, () => azules(id))));
        return { estado: 206, cuerpo: a.subarray(o.tramo![0], o.tramo![1] + 1) };
    };
    return { p, pedidos };
}
const liso = (B: number, c: number, v: (x: number, y: number) => number) => { const b = new Uint8Array(B * B * c); for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) b.fill(v(x, y), (y * B + x) * c, (y * B + x) * c + c); return b; };
const dos = (v: (x: number, y: number) => number) => new Uint8Array(Uint16Array.from({ length: 65_536 }, (_, i) => v(i % 256, i >> 8)).buffer), cerro = dos(campo), velada = dos((x, y) => campo(x, y) + 400), humo = dos((x, y) => campo(x, y) + (x % 40 < 8 && y % 40 < 8 ? 900 : 0));
const suelo = liso(512, 1, () => 4), nubes = liso(512, 1, () => 9), gris = liso(1024, 3, (x, y) => 60 + ((x * 3 + y * 5) % 40)), blanca = liso(1024, 3, () => 255), conNube = liso(1024, 3, (x, y) => (x % 256 < 60 && y % 256 < 60 ? 240 : 60 + ((x * 3 + y * 5) % 40)));
const HOY = Date.UTC(2026, 11, 29), trae = (m: ReturnType<typeof mundo>, lat: number = SANTIAGO[0], lon: number = SANTIAGO[1]) => dosFotos(lat, lon, m.p, HOY);
const fechas = (x: Awaited<ReturnType<typeof dosFotos>>) => (typeof x === "string" ? x : [x.antes.escena.id.slice(10, 18), x.despues.escena.id.slice(10, 18)]);

test("de punta a punta: pide solo a los dos servidores de la fuente y entrega la fecha de cada foto", async () => {
    const m = mundo(), v = abre(await paquete({ lat: SANTIAGO[0], lon: SANTIAGO[1] }, null, (a, o) => dosFotos(a, o, m.p, HOY))); assert.ok(typeof v !== "string"); assert.deepEqual([v.antes.fecha, v.despues.fecha], ["2017-01-10", "2026-01-10"]);
    assert.deepEqual([...new Set(m.pedidos.map((x) => new URL(x.url).hostname))].sort(), ["earth-search.aws.element84.com", "sentinel-cogs.s3.us-west-2.amazonaws.com"]);
    for (const f of [v.antes, v.despues]) { const i = await sharp(f.jpeg).metadata(); assert.deepEqual([i.width, i.height], [LADO, LADO]); }
});

test("el módulo no puede pedir a otro servidor", async () => {
    for (const u of ["https://ejemplo.cl/x", "http://sentinel-cogs.s3.us-west-2.amazonaws.com/x", "https://otro-balde.s3.us-west-2.amazonaws.com/x", "https://sentinel-cogs.s3.us-west-2.amazonaws.com:8443/x", "https://sentinel-cogs.s3.us-west-2.amazonaws.com.ejemplo.cl/x", "https://127.0.0.1/x"]) await assert.rejects(pedirFotos(u, { maxBytes: 10, plazo: 500 }), /destino no permitido/, u);
});

test("nublado siempre: lo dice, y no muestra nada", async () => {
    assert.equal(await trae(mundo({ nublado: () => true })), "nubes"); assert.deepEqual(fechas(await trae(mundo({ nublado: (id) => id.includes("20170110") }))), ["20180112", "20260110"]);
});
test("una nube que la clasificación no vio, o una foto con bruma o humo, se cambia por otra", async () => {
    assert.deepEqual(fechas(await trae(mundo({ pinta: (id) => (id.includes("20260110") ? conNube : gris) }))), ["20170110", "20250120"]);
    // La Agencia pone 0,2 cuando no puede calcular el polvo: ahí solo se nota comparando fechas. Y una foto sin ese archivo no se usa.
    const mala = (c: Parameters<typeof mundo>[0]) => trae(mundo(c)).then(fechas), otra = ["20180112", "20260110"], es = (id: string) => id.includes("20170110");
    assert.deepEqual(await mala({ polvo: (id) => (es(id) ? 500 : 100) }), otra); assert.deepEqual(await mala({ polvo: (id) => (es(id) ? 201 : 100), azules: (id) => (es(id) ? velada : cerro) }), otra); assert.deepEqual(await mala({ azules: (id) => (es(id) ? humo : cerro) }), otra);
    assert.equal(await trae(mundo({ polvo: () => 500 })), "nubes"); const sinPolvo = mundo(), p = sinPolvo.p; sinPolvo.p = async (u, o) => { if (es(u) && u.endsWith("AOT.tif")) throw new Error("respuesta 404"); return p(u, o); }; assert.deepEqual(fechas(await trae(sinPolvo)), otra);
    assert.equal(await trae(mundo({ despues: ["2026-01-10"], pinta: (id) => (id.includes("20260110") ? conNube : gris) })), "nubes");
});
test("un salar o la nieve salen blancos del todo, y se dice eso", async () => { assert.equal(await trae(mundo({ pinta: () => blanca })), "blanco"); });
test("si el satélite no pasa por ahí lo dice; cerca de los polos ni siquiera pregunta", async () => {
    assert.equal(await trae(mundo({ antes: [], despues: [] })), "sin-fotos"); assert.equal(await trae(mundo({ antes: [] })), "sin-fotos");
    const m = mundo(); assert.equal(await trae(m, 88, 0), "sin-fotos"); assert.equal(m.pedidos.length, 0);
});
test("una falla de la red es una falla, y no «no hay fotos»", async () => {
    await assert.rejects(trae(mundo({ caida: (u) => u.endsWith("SCL.tif") })), ErrorFoto); await assert.rejects(trae(mundo({ caida: (u) => u.endsWith("/search") }))); await assert.rejects(trae(mundo({ caida: (u) => u.endsWith("TCI.tif") })));
});
test("lo que se baja y lo que se espera por una persona tienen tope", async () => {
    // Clasificaciones que casi no se comprimen, un punto donde se cruzan cuatro bloques y sesenta fotos por mirar: sin tope serían 41 MB.
    const ruido = randomBytes(512 * 512), a = tiff(CLASES, () => ruido), dias = Array.from({ length: 30 }, (_, i) => String(i + 1).padStart(2, "0"));
    const m = mundo({ antes: dias.map((d) => `2018-06-${d}`), despues: dias.map((d) => `2026-06-${d}`) }), pide: Pedir = async (url, o) => { const r = await m.p(url, o); return o.tramo ? { estado: 206, cuerpo: a.subarray(o.tramo[0], o.tramo[1] + 1) } : r; };
    const cruce = Array.from({ length: 4000 }, (_, i) => [-33.4 + (i % 63) * 0.012, -71 + Math.floor(i / 63) * 0.013] as const).find(([lat, lon]) => { const w = ventanaDe(escena("2018-06-01"), lat, lon); return w && w.x % 1024 > 512 && w.y % 1024 > 512; })!;
    const cuanto = () => m.pedidos.reduce((s, x) => s + x.octetos, 0); await dosFotos(cruce[0], cruce[1], pide, HOY).catch(() => null); assert.ok(cuanto() > 25_000_000 && cuanto() <= 36_000_000, String(cuanto()));
    // Un servidor que demora tres segundos en cada cosa: a los 25 se deja de pedir.
    const reloj = Date.now, parte = reloj(); let pasa = 0; Date.now = () => parte + pasa;
    try {
        const lento = mundo({ antes: dias.map((d) => `2018-06-${d}`), despues: dias.map((d) => `2026-06-${d}`), nublado: () => true }), plazos: number[] = [];
        await assert.rejects(dosFotos(...SANTIAGO, async (url, o) => { plazos.push(o.plazo!); pasa += 3000; return lento.p(url, o); }, HOY)); assert.ok(plazos.length < 14, String(plazos.length)); assert.ok(plazos.every((x) => x > 0 && x <= 12_000)); assert.ok(plazos.at(-1)! < 12_000);
    } finally { Date.now = reloj; }
});

test("la ruta atiende de a una persona y deja esperar a cuatro: más no caben en la memoria", async () => {
    let van = 0, juntas = 0; const hace = async () => { juntas = Math.max(juntas, ++van); await new Promise((y) => setTimeout(y, 5)); van--; return arma("nubes"); };
    const r = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => entrega({ lat: 10 + i, lon: 20 }, () => false, null, Date.now(), hace))); assert.equal(juntas, 1); assert.deepEqual(r.map((x) => (x.status === "fulfilled" ? "bien" : x.reason instanceof Lleno ? "lleno" : "falla")), [...Array(5).fill("bien"), ...Array(3).fill("lleno")]);
});

test("los turnos: van los que se dijo, esperan los que se dijo, y al que no cabe se le avisa enseguida", async () => {
    const t = turnos(2, 1), abiertos: (() => void)[] = [], orden: number[] = [], uno = (n: number) => t(async () => { orden.push(n); await new Promise<void>((y) => abiertos.push(y)); return n; });
    const a = uno(1), b = uno(2), c = uno(3); await assert.rejects(uno(4), Lleno); await new Promise((y) => setTimeout(y)); assert.deepEqual(orden, [1, 2]);
    abiertos.shift()!(); await a; await new Promise((y) => setTimeout(y)); assert.deepEqual(orden, [1, 2, 3]); abiertos.forEach((f) => f()); await Promise.all([b, c]);
    // Uno que falla también deja su lugar.
    const s = turnos(1, 5); await assert.rejects(s(async () => { throw new Error("x"); })); assert.equal(await s(async () => 8), 8);
    const q = tasa(2, 1000); q(0); q(10); assert.throws(() => q(20), Lleno); q(1001);
});

test("la ruta: sin un punto válido no hace nada, y dice distinto «hay mucha gente» y «falló»", async () => {
    const pide = (punto: string | null, da: typeof entrega) => responde(new Request("http://x/api/planeta/fotos?punto=1,1", punto === null ? {} : { headers: { "x-punto": punto } }), da); let veces = 0;
    const bien: typeof entrega = async () => { veces++; return arma("nubes"); };
    // Fuera de Chile no hay mapa de cambios que probar con fotos.
    for (const t of [null, "-33.4378,-70.6504", "https://ejemplo.cl", "0,0", "-34.6,-58.4"]) assert.equal((await pide(t, bien)).status, 400); assert.equal(veces, 0);
    const r = await pide("-33.45,-70.67", bien); assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), "no-store"); assert.equal(r.headers.get("x-punto"), "-33.45,-70.67", "dice de qué punto es"); assert.equal(abre(new Uint8Array(await r.arrayBuffer())), "nubes");
    const ll = await pide("-33.45,-70.67", async () => { throw new Lleno(); }); assert.equal(ll.status, 503); assert.ok(ll.headers.get("retry-after"));
    const f = await pide("-33.45,-70.67", async () => { throw new ErrorFoto("https://ejemplo.cl/-33.45"); }); assert.equal(f.status, 502); assert.equal(await f.text(), "");
});

test("con «Mi ubicación» las fotos se centran en la ciudad de al lado y no en la persona", () => {
    const lista: Lista = [["Valdivia", "Chile", -39.81, -73.25], ["Lanco", "Chile", -39.45, -72.78]], yo = { nombre: "", lat: -39.8, lon: -73.2, cerca: [-39.82113, -73.22784] as [number, number] };
    const c = centroDeFotos(yo, lista); assert.deepEqual([c.lat, c.lon], [-39.81, -73.25]);
    // A más de 10 km de la ciudad queda la décima de grado, que es lo que ya estaba en la dirección. Y lo que se eligió a mano queda donde se eligió.
    const lejos = { ...yo, lat: -39.6, lon: -72.9, cerca: [-39.5513, -72.9032] as [number, number] }; assert.equal(centroDeFotos(lejos, lista), lejos); const mano = { nombre: "x", lat: -39.82, lon: -73.22 }; assert.equal(centroDeFotos(mano, lista), mano); assert.equal(centroDeFotos(yo, null), yo);
});

test("«Otra fecha» cambia la que se pidió y conserva la otra; si con ella no hay más, busca otro par", async () => {
    const pide = (m: ReturnType<typeof mundo>, otra: Otra) => dosFotos(...SANTIAGO, m.p, HOY, otra).then(fechas), tres = () => mundo({ antes: ["2017-01-10", "2018-01-12"], despues: ["2026-01-10", "2025-01-20", "2024-01-15"] });
    assert.deepEqual(await pide(tres(), { cual: "despues", queda: "2017-01-10", sin: ["2026-01-10"] }), ["20170110", "20250120"]);
    assert.deepEqual(await pide(tres(), { cual: "despues", queda: "2018-01-12", sin: ["2026-01-10", "2025-01-20"] }), ["20180112", "20240115"], "se conserva aunque otra sea mejor");
    assert.deepEqual(await pide(tres(), { cual: "antes", queda: "2025-01-20", sin: ["2017-01-10"] }), ["20180112", "20250120"]);
    assert.equal(await pide(tres(), { cual: "antes", queda: "2026-01-10", sin: ["2017-01-10", "2018-01-12"] }), "sin-fotos", "ya se vieron todas");
    // La de enero no calza con una de julio: se cambia también la que se quería conservar, y no se dice que no hay.
    assert.deepEqual(await pide(mundo({ antes: ["2017-01-10", "2018-07-12"], despues: ["2026-01-10", "2025-07-20"] }), { cual: "despues", queda: "2017-01-10", sin: ["2026-01-10"] }), ["20180712", "20250720"]);
});
test("lo que se pide con «Otra fecha» se lee entero o no se acepta", async () => {
    const o: Otra = { cual: "despues", queda: "2017-01-10", sin: ["2026-01-10", "2025-01-20"] }; assert.deepEqual(leeOtra(escribeOtra(o)), o); assert.equal(leeOtra(null), null);
    for (const t of ["", "despues", "despues,2017-01-10", "ayer,2017-01-10,2026-01-10", "despues,2017-01-10,hoy", "despues,2017-01-10,2026-01-10\r\nx: 1", `despues${",2017-01-10".repeat(9)}`]) assert.equal(leeOtra(t), undefined, t);
    let otra: Otra | null = null; const r = (t: string) => responde(new Request("http://x/", { headers: { "x-punto": "-33.45,-70.67", "x-otra": t } }), async (_p, _s, x) => { otra = x ?? null; return arma("nubes"); });
    assert.equal((await r("despues,2017-01-10,hoy")).status, 400); assert.equal(otra, null); assert.equal((await r(escribeOtra(o))).status, 200); assert.deepEqual(otra, o);
});
test("la foto dice dónde está: el lugar pedido cae dentro, a un kilómetro o más del borde", () => {
    for (let i = 0; i < 60; i++) {
        const lat = -33.2 - (i % 10) * 0.05, lon = -70.9 + Math.floor(i / 10) * 0.05, w = ventanaDe(escena("2018-01-01"), lat, lon); if (!w) continue;
        const p = aUtm(lat, lon, 19, true), dx = (p.x - w.este) / 10, dy = (w.norte - p.y) / 10; assert.ok(dx >= 99 && dx <= LADO - 99 && dy >= 99 && dy <= LADO - 99, `${lat} ${lon} ${dx} ${dy}`);
        assert.equal(w.este % 20, 0); assert.equal(w.norte % 20, 0);
    }
});
