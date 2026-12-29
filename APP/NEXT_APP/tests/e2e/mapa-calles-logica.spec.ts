import { expect, test } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { conHijas, conPaises } from "../../scripts/mapa-calles/hijas";
import { Escritura } from "../../scripts/mapa-calles/pmtiles";
import { adelgaza, simplifica, une } from "../../src/modules/mapa/adelgaza";
import { MARCA, SERVICIO, VIA } from "../../src/modules/mapa/clases";
import { esquina, type Calle } from "../../src/modules/mapa/esquina";
import { Camara, cercaDe, desproyecta, proyecta, teselasDe } from "../../src/modules/mapa/mercator";
import { AREA, capas, escribeCapa, LINEA, PUNTO, type Forma } from "../../src/modules/mapa/mvt";
import { chocan, caja, coloca, deLetrero, formas, type Medidas, type Pedido } from "../../src/modules/mapa/rotulos";
import { pedidosDe } from "../../src/modules/mapa/pagina/letras";
import { Ajenas, direccion } from "../../src/modules/mapa/servidor/ajenas";
import { tesela, type Origenes } from "../../src/modules/mapa/servidor/mundo";
import type { Pedir } from "../../src/modules/mapa/servidor/red";
import { idTesela, Teselas } from "../../src/modules/mapa/servidor/teselas";

/** Azar que se repite: si algo falla, falla siempre igual. */
const dado = (s: number) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const L = (...n: number[]) => Int32Array.from(n);
/** Todo lo que trae una tesela, legible. */
const abre = (b: Uint8Array) => Object.fromEntries(capas(b, () => true).map((c) => [c.nombre, Array.from({ length: c.figuras }, (_, i) => { c.lee(i); return { tipo: c.tipo, p: Object.fromEntries(c.claves.flatMap((k, j) => (c.de(j) === undefined ? [] : [[k, c.de(j)]]))), trazos: Array.from({ length: c.trazos }, (_, t) => [...c.xy.slice(t ? c.fines[t - 1] : 0, c.fines[t])]) }; })]));

test.describe("el mundo es redondo", () => {
    test("proyectar y volver da el mismo punto, y los polos no se escapan", () => {
        for (const [la, lo] of [[-33.45, -70.66], [0, 0], [85, 179.999], [-85, -180], [64.1, -21.9]] as const) { const [a, b] = desproyecta(...proyecta(la, lo)); expect(a).toBeCloseTo(la, 9); expect(b).toBeCloseTo(lo, 9); }
        for (const la of [90, -90, 89]) { const [, y] = proyecta(la, 0); expect(y).toBeGreaterThanOrEqual(-1e-9); expect(y).toBeLessThanOrEqual(1 + 1e-9); }
    });
    test("en Fiyi, lo que está al otro lado de la línea de fecha queda al lado y no a la vuelta del mundo", () => {
        const [x, y] = proyecta(-17.5, 179.6), m = new Camara(x, y, 8, 390, 844), [cerca] = m.aPantalla(-17.5, -179.6), [aqui] = m.aPantalla(-17.5, 179.6);
        expect(aqui).toBeCloseTo(195, 6);
        expect(cerca - aqui).toBeCloseTo((0.8 / 360) * m.escala, 6);
        const [, lo] = m.aMundo(cerca, 422); expect(lo).toBeCloseTo(-179.6, 6);
        // Las columnas dan la vuelta: la última y la primera se piden una al lado de la otra.
        const c = teselasDe(m, 7); expect(new Set(c.map((t) => t.x))).toEqual(new Set([127, 0]));
        for (const t of c) { expect(t.x).toBeGreaterThanOrEqual(0); expect(t.x).toBeLessThan(128); expect(((t.X % 128) + 128) % 128).toBe(t.x); }
        m.x = 1.2; m.acota(); expect(m.x).toBeCloseTo(0.2, 9);
    });
    test("de lejos no se piden filas que no existen, y una pantalla ancha repite el mundo", () => {
        const m = new Camara(0.5, 0.02, 1, 1800, 700), l = teselasDe(m, 1);
        for (const t of l) expect(t.y === 0 || t.y === 1).toBe(true);
        expect(l.length).toBeGreaterThan(4);
        m.acota(); expect(m.y * m.escala).toBeGreaterThanOrEqual(Math.min(350, m.escala / 2) - 1e-6);
        expect(cercaDe(0.99, 0.01)).toBeCloseTo(-0.01, 9);
    });
});

test.describe("teselas vectoriales", () => {
    const formasDe = (azar: () => number): Forma[] => Array.from({ length: 1 + Math.floor(azar() * 12) }, () => { const tipo = 1 + Math.floor(azar() * 3), r = () => Math.floor(azar() * 9000 - 2000); return { tipo, p: { n: azar() < 0.3 ? "Ñuñoa «é» 東京" : "", k: Math.floor(azar() * 400) - 200 }, trazos: Array.from({ length: 1 + Math.floor(azar() * 4) }, () => Int32Array.from({ length: tipo === PUNTO ? 2 : 2 * (tipo + 1 + Math.floor(azar() * 6)) }, r)) }; });
    test("lo que se escribe se lee igual", () => {
        const azar = dado(3);
        for (let v = 0; v < 200; v++) {
            const f = formasDe(azar), [c] = [abre(escribeCapa("x", f))];
            expect(c.x!.map((q) => ({ tipo: q.tipo, trazos: q.trazos, n: q.p.n ?? "", k: q.p.k ?? 0 }))).toEqual(f.map((q) => ({ tipo: q.tipo, trazos: q.tipo === PUNTO ? q.trazos.map((t) => [...(t as Int32Array)]) : q.trazos.map((t) => [...(t as Int32Array)]), n: q.p.n, k: q.p.k })));
        }
    });
    test("una tesela dañada falla o se lee a medias, pero nunca se queda pegada", () => {
        const azar = dado(5), buena = escribeCapa("roads", formasDe(azar)), t0 = Date.now();
        let fallan = 0;
        for (let v = 0; v < 3000; v++) {
            const b = Uint8Array.from(v % 3 ? buena : { length: 300 }, (x) => (typeof x === "number" && azar() > 0.04 ? x : Math.floor(azar() * 256))).slice(0, v % 5 ? undefined : Math.floor(azar() * buena.length));
            try { for (const c of capas(b, () => true)) for (let i = 0; i < c.figuras; i++) c.lee(i); adelgaza(b, 14, "protomaps"); adelgaza(b, 14, "openmaptiles"); } catch (e) { fallan++; expect(e).toBeInstanceOf(RangeError); }
        }
        expect(fallan).toBeGreaterThan(200);
        expect(Date.now() - t0).toBeLessThan(20_000);
    });
});

test.describe("adelgazar", () => {
    const via = (p: Record<string, string | number>, ...t: Int32Array[]): Forma => ({ tipo: LINEA, p, trazos: t });
    test("las dos fuentes, cada una con sus palabras, terminan en lo mismo", () => {
        const a = adelgaza(Uint8Array.from([...escribeCapa("roads", [via({ kind: "major_road", kind_detail: "primary", name: "Avenida Libertad" }, L(0, 0, 500, 0)), via({ kind: "minor_road", kind_detail: "residential", name: "4 Norte" }, L(200, -300, 200, 300)), via({ kind: "path", kind_detail: "sidewalk", name: "Vereda" }, L(0, 9, 9, 9))]), ...escribeCapa("pois", [{ tipo: PUNTO, p: { kind: "fire_station", name: "Quinta Compañía" }, trazos: [L(50, 60)] }, { tipo: PUNTO, p: { kind: "bench" }, trazos: [L(1, 1)] }])]), 14, "protomaps");
        const b = adelgaza(Uint8Array.from([...escribeCapa("transportation", [via({ class: "primary" }, L(0, 0, 500, 0)), via({ class: "minor" }, L(200, -300, 200, 300))]), ...escribeCapa("transportation_name", [via({ class: "primary", name: "Avenida Libertad" }, L(0, 0, 500, 0)), via({ class: "minor", name: "4 Norte" }, L(200, -300, 200, 300))]), ...escribeCapa("poi", [{ tipo: PUNTO, p: { class: "fire_station", name: "Quinta Compañía" }, trazos: [L(50, 60)] }])]), 14, "openmaptiles");
        const A = abre(a), B = abre(b);
        expect(A.vias!.map((v) => [v.p.k, v.p.n])).toEqual([[VIA.primaria, "Avenida Libertad"], [VIA.calle, "4 Norte"]]);
        expect(B.vias!.map((v) => v.p.k)).toEqual([VIA.primaria, VIA.calle]);
        expect(B.rotulos!.map((v) => [v.p.k, v.p.n])).toEqual(A.vias!.map((v) => [v.p.k, v.p.n]));
        expect(A.puntos).toEqual(B.puntos); expect(A.puntos![0]!.p).toEqual({ k: SERVICIO.bomberos, n: "Quinta Compañía" });
    });
    test("nombres: en español si lo hay; una calle, como en su letrero; y nada que dé vuelta el texto", () => {
        const l = (p: Record<string, string>) => abre(adelgaza(escribeCapa("places", [{ tipo: PUNTO, p: { kind: "country", ...p }, trazos: [L(9, 9)] }]), 4, "protomaps")).lugares![0]!.p.n;
        expect(l({ name: "Deutschland", "name:es": "Alemania" })).toBe("Alemania"); expect(l({ name: "日本" })).toBe("日本"); expect(l({ name: "a\u202eb\u0007c\u2028d" })).toBe("a b c d");
        expect(abre(adelgaza(escribeCapa("roads", [via({ kind: "minor_road", name: "Rue de Rivoli", "name:es": "Calle Rivoli" }, L(0, 0, 9, 9))]), 14, "protomaps")).vias![0]!.p.n).toBe("Rue de Rivoli");
        expect(String(l({ name: "x".repeat(5000) })).length).toBe(120);
    });
    test("una frontera en disputa se marca como la entrega la fuente", () => {
        const f = abre(adelgaza(escribeCapa("boundaries", [via({ kind: "country" }, L(0, 0, 900, 0)), via({ kind: "country", disputed: "yes" }, L(0, 90, 900, 90))]), 5, "protomaps")).limites!;
        expect(f.map((x) => x.p.d ?? 0).sort()).toEqual([0, 1]);
    });
    test("simplificar no se aparta más de lo permitido ni mueve las puntas", () => {
        const azar = dado(8);
        for (let v = 0; v < 200; v++) {
            let y = 0; const t = Int32Array.from({ length: 80 }, (_, i) => (i % 2 ? (y += Math.round(azar() * 40 - 20)) : i * 10)), s = simplifica(t, 12);
            expect([s[0], s[1], s.at(-2), s.at(-1)]).toEqual([t[0], t[1], t.at(-2), t.at(-1)]);
            for (let i = 0; i < t.length; i += 2) { let d = Infinity; for (let j = 0; j + 3 < s.length; j += 2) { const ax = s[j]!, ay = s[j + 1]!, dx = s[j + 2]! - ax, dy = s[j + 3]! - ay, u = Math.max(0, Math.min(1, ((t[i]! - ax) * dx + (t[i + 1]! - ay) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(ax + dx * u - t[i]!, ay + dy * u - t[i + 1]!)); } expect(d).toBeLessThanOrEqual(12.001); }
        }
    });
    test("coser las cuadras de una calle no agrega ni pierde camino, y en el cruce sigue derecho", () => {
        const u = une([L(0, 0, 10, 0), L(20, 0, 10, 0), L(10, 0, 10, 50), L(20, 0, 30, 1), L(10, 0, 10, -50)]), largo = (l: readonly Int32Array[]) => l.reduce((s, t) => { for (let i = 2; i < t.length; i += 2) s += Math.hypot(t[i]! - t[i - 2]!, t[i + 1]! - t[i - 1]!); return s; }, 0);
        expect(u.length).toBe(2); expect(largo(u)).toBeCloseTo(120 + Math.hypot(10, 1), 9);
        for (const t of u) expect(t[0] === t.at(-2) || t[1] === t.at(-1) || Math.abs(t[1]! - t.at(-1)!) <= 1).toBe(true);
        expect(une([L(0, 0, 9, 0), L(9, 0, 9, 9), L(9, 9, 0, 0)]).length, "una vuelta cerrada es una sola").toBe(1);
        // Mil puntas en un mismo nudo no se comparan todas con todas.
        const t0 = Date.now(); une(Array.from({ length: 30_000 }, (_, i) => L(0, 0, 1 + (i % 700), 1 + Math.floor(i / 700)))); expect(Date.now() - t0).toBeLessThan(3000);
    });
    test("al armar los datos: las calles del nivel 15 entran en la 14, y los países del 3 en la 1", () => {
        const madre = Uint8Array.from([...escribeCapa("vias", [{ tipo: LINEA, p: { k: 6, n: "Vieja" }, trazos: [L(0, 0, 9, 9)] }]), ...escribeCapa("agua", [{ tipo: AREA, p: { k: 2 }, trazos: [L(0, 0, 100, 0, 100, 100)] }])]);
        const r = abre(conHijas(madre, [[0, 0, escribeCapa("vias", [{ tipo: LINEA, p: { k: 7, n: "Condominio" }, trazos: [L(100, 100, 4096, 100)] }])], [1, 0, escribeCapa("vias", [{ tipo: LINEA, p: { k: 7, n: "Condominio" }, trazos: [L(0, 100, 300, 100)] }])]]));
        expect(r.vias).toEqual([{ tipo: LINEA, p: { k: 7, n: "Condominio" }, trazos: [[50, 50, 2048, 50, 2198, 50]] }]); expect(r.agua!.length).toBe(1);
        const lugar = (n: string, k = 1): Forma => ({ tipo: PUNTO, p: { k, n }, trazos: [L(400, 800)] }), q = abre(conPaises(escribeCapa("lugares", [lugar("Argentina"), lugar("Lima", 3)]), 2, (dx, dy) => (dx === 1 && dy === 2 ? escribeCapa("lugares", [lugar("Chile"), lugar("Argentina"), lugar("Rancagua", 3)]) : undefined))).lugares!;
        expect(q.map((x) => x.p.n)).toEqual(["Argentina", "Lima", "Chile"]); expect(q[2]!.trazos).toEqual([[(400 + 4096) / 4, (800 + 2 * 4096) / 4]]);
    });
});

test.describe("los nombres", () => {
    const medidas: Medidas = { ancho: (t) => t.length * 7, letras: (t) => [...[...t].map((q, i) => ({ t: q, x: i * 7 })), { t: "", x: t.length * 7 }] }, estilos = { calle: { alto: 14, aire: 2.5, separa: 330 }, punto: { alto: 14, aire: 4, separa: 1e9 } }, area = [0, 0, 900, 900] as const;
    const pide = (textos: string[], linea: number[], peso = 1): Pedido => ({ textos, e: "calle", peso, x: 0, y: 0, s: 1, linea, largo: linea.reduce((s, _, i) => (i > 1 && i % 2 === 0 ? s + Math.hypot(linea[i]! - linea[i - 2]!, linea[i + 1]! - linea[i - 1]!) : s), 0) });
    test("en ciudades inventadas, ninguno toca a otro ni queda de cabeza, y siempre sale lo mismo", () => {
        const azar = dado(21);
        for (let v = 0; v < 60; v++) {
            const p = Array.from({ length: 120 }, (_, i): Pedido => { if (i % 6 === 0) return { textos: [`Lugar ${i}`], e: "punto", peso: azar() * 100, x: azar() * 900, y: azar() * 900 }; let x = azar() * 900, y = azar() * 900, g = azar() * 7; const l = [x, y]; for (let k = 0; k < 6; k++) { g += azar() - 0.5; x += Math.cos(g) * 70; y += Math.sin(g) * 70; l.push(x, y); } return pide([`Avenida Número ${i}`, `Av. ${i}`], l, azar() * 100); });
            const e = { pedidos: p, medidas, estilos, area, vista: [150, 150, 750, 750] as const, tapado: [[400, 400, 460, 440]] as const }, l = coloca(e), cajas = l.map((q) => (q.letras ? q.letras.map((k) => caja(k.x, k.y, 14 * 0.62, 14, k.giro)) : [caja(q.x, q.y, q.ancho, 14, q.giro)]));
            expect(l.length).toBeGreaterThan(15);
            const mal: string[] = [], tapado = caja(430, 420, 60, 40);
            l.forEach((q, i) => { if ((q.letras ?? [q]).some((k) => Math.cos(k.giro) < -1e-6)) mal.push(`${q.t} de cabeza`); if (cajas[i]!.some((c) => chocan(c, tapado))) mal.push(`${q.t} sobre lo tapado`); for (let j = i + 1; j < l.length; j++) if (cajas[i]!.some((c) => cajas[j]!.some((d) => chocan(c, d)))) mal.push(`${q.t} con ${l[j]!.t}`); });
            expect(mal).toEqual([]); expect(coloca(e)).toEqual(l);
        }
    });
    test("una calle larga se repite cada tanto y no pegada; en la vista lleva al menos uno", () => {
        const l = coloca({ pedidos: [pide(["Gran Avenida"], [0, 450, 900, 450])], medidas, estilos, area, vista: [300, 300, 600, 600] }).sort((a, b) => a.x - b.x);
        expect(l.length).toBeGreaterThanOrEqual(2); expect(l.some((q) => q.x > 300 && q.x < 600)).toBe(true);
        for (let i = 1; i < l.length; i++) expect(l[i]!.x - l[i - 1]!.x).toBeGreaterThan(330 * 0.75);
    });
    test("si no cabe entera, se abrevia; si tampoco, no va", () => {
        const f = formas("Avenida General Velásquez"); expect(f).toEqual(["Av. General Velásquez", "Av. Gral. Velásquez"]);
        const pon = (largo: number) => coloca({ pedidos: [pide([...f], [100, 100, 100 + largo, 100])], medidas, estilos, area, vista: area }).map((q) => q.t);
        expect(pon(160)).toEqual([f[0]]); expect(pon(142)).toEqual([f[1]]); expect(pon(90)).toEqual([]);
        expect(deLetrero("Pasaje Los Aromos")).toBe("Pje. Los Aromos"); expect(deLetrero("Avenidas Unidas")).toBe("Avenidas Unidas");
    });
    test("donde no hay calles se escriben los pueblos del mapa de más lejos, solo en ese cuadro", () => {
        const sitio = (n: string, x: number) => ({ n, k: 3, r: 11, c: 0, x, y: 100 }), linea = { n: "Ruta 40", r: "40", k: VIA.troncal, f: 0, xy: L(0, 900, 4096, 900), largo: 4096, caja: [0, 900, 4096, 900] as const };
        const d = { suelo: [], vias: [[], [], []], limites: [], lineas: [linea], rios: [], lugares: [sitio("Mendoza", 100), sitio("Los Andes", 3000)], puntos: [], aguas: [], numeros: [], puntas: 0 };
        const t = (solo?: readonly [number, number, number, number]) => pedidosDe([{ d, x: 0, y: 0, s: 0.2, ...(solo && { solo }) }], [], 13, area).map((p) => p.textos[0]);
        expect(t([0, 0, 300, 300])).toEqual(["Mendoza"]); expect(t([300, 0, 900, 300])).toEqual(["Los Andes"]); expect(t()).toEqual(["Mendoza", "Los Andes", "Ruta 40", "40"]);
    });
    test("los que ya estaban se quedan donde estaban", () => {
        const p = [pide(["Uno"], [0, 200, 900, 200]), pide(["Dos"], [0, 300, 900, 300])], a = coloca({ pedidos: p, medidas, estilos, area, vista: area }), corrido = a.map((q) => ({ ...q, x: q.x - 40 }));
        const b = coloca({ pedidos: p.map((q) => ({ ...q, x: -40 })), medidas, estilos, area, vista: area, previos: corrido });
        for (const q of corrido.filter((c) => c.x > 60)) expect(b.some((r) => r.t === q.t && Math.hypot(r.x - q.x, r.y - q.y) < 0.01), q.t).toBe(true);
    });
    const servicio = (n: string, x: number, y: number, k = 1, peso = 475): Pedido => ({ textos: [n], e: "servicio", peso, x, y, icono: { k, lado: 18 } }), conServicio = { ...estilos, servicio: { alto: 14, aire: 2, separa: 90 } };
    test("cada hospital, bomba y comisaría lleva su ícono, con nombre o sin él, aunque se llamen igual", () => {
        const pon = (p: Pedido[]) => coloca({ pedidos: p, medidas, estilos: conServicio, area, vista: area }), iconos = (l: ReturnType<typeof pon>, k = 1) => l.filter((q) => q.icono === k).length;
        // De lejos van sin nombre: antes, por eso mismo, se tomaban por uno solo.
        const sin = pon([servicio("", 100, 100), servicio("", 300, 100), servicio("", 500, 100, 2, 470), servicio("", 700, 100, 3, 465)]);
        expect([iconos(sin), iconos(sin, 2), iconos(sin, 3)]).toEqual([2, 1, 1]);
        const igual = pon([servicio("Primera Compañía", 200, 200, 2), servicio("Primera Compañía", 600, 600, 2)]);
        expect(iconos(igual, 2)).toBe(2); expect(igual.filter((q) => q.icono === undefined).length).toBe(2);
        // Dos bocas de la misma estación, una al lado de la otra, son una.
        expect(iconos(pon([servicio("Baquedano", 200, 200, 4), servicio("Baquedano", 240, 200, 4)]), 4)).toBe(1);
        // Si no caben los dos, gana el hospital; y el nombre de uno no le quita el lugar al ícono de otro.
        expect(pon([servicio("Estación", 200, 200, 4, 395), servicio("Hospital", 205, 200)]).filter((q) => q.icono !== undefined).map((q) => q.icono)).toEqual([1]);
        expect(iconos(pon([servicio("Hospital de nombre largo", 200, 200), servicio("Bomba", 240, 200, 2, 470)]), 2)).toBe(1);
    });
    test("al arrastrar, el ícono lleva un solo nombre y del mismo lado", () => {
        // Un vecino a la derecha obliga a escribir a la izquierda; al irse, el nombre se queda donde estaba.
        const h = servicio("Hospital", 400, 400), v = servicio("", 440, 400, 2, 470), corre = (l: ReturnType<typeof coloca>, d: number) => l.map((q) => ({ ...q, x: q.x - d })), nombres = (l: ReturnType<typeof coloca>) => l.filter((q) => q.t === "Hospital" && q.icono === undefined);
        const a = coloca({ pedidos: [h, v], medidas, estilos: conServicio, area, vista: area }); expect(nombres(a).map((q) => q.x < 400)).toEqual([true]);
        for (const firmes of [true, false]) { const b = coloca({ pedidos: [{ ...h, x: 360 }], medidas, estilos: conServicio, area, vista: area, previos: corre(a, 40), firmes }); expect(nombres(b).map((q) => q.x)).toEqual([nombres(a)[0]!.x - 40]); }
        // Y si el hospital ya no está, su nombre tampoco.
        expect(coloca({ pedidos: [], medidas, estilos: conServicio, area, vista: area, previos: a })).toEqual([]);
    });
    test("la capital no se pierde por un foco encima: se corre, o va al lado", () => {
        const santiago: Pedido = { textos: ["Santiago"], e: "punto", peso: 9, x: 400, y: 400, corre: 14, alLado: 16 }, pon = (p: Pedido, tapado: [number, number, number, number][]) => coloca({ pedidos: [p], medidas, estilos, area, vista: area, tapado }).map((q) => [q.x - 400, q.y - 400]);
        expect(pon(santiago, [])).toEqual([[0, 0]]); expect(pon(santiago, [[388, 370, 412, 400]])).toEqual([[0, 14]]);
        // Una columna de focos: al lado, y su orilla queda a 16 px del punto.
        expect(pon(santiago, [[388, 300, 412, 500]])).toEqual([[-(16 + 8 * 3.5), 0]]);
        // Un pueblo cualquiera no se corre: su nombre quedaría en otra parte.
        expect(pon({ ...santiago, corre: undefined, alLado: undefined }, [[388, 300, 412, 500]])).toEqual([]);
    });
    test("dos pueblos lejanos con el mismo nombre se escriben los dos; el mismo pedazo de parque repetido al lado, una vez", () => {
        const sitio = (x: number): Pedido => ({ textos: ["San Pedro"], e: "sitio", peso: 1, x, y: 300 }), pon = (...x: number[]) => coloca({ pedidos: x.map(sitio), medidas, estilos: { sitio: { alto: 14, aire: 4, separa: 300 } }, area, vista: area }).length;
        expect(pon(100, 700)).toBe(2); expect(pon(100, 250)).toBe(1); expect(pon(100, 100)).toBe(1);
    });
});

test.describe("la esquina", () => {
    const LA = -33.0246, LO = -71.5518, N = 2 ** 14, [mx, my] = proyecta(LA, LO), TX = Math.floor(mx * N), TY = Math.floor(my * N), M = 4096 / ((40075016.686 * Math.cos((LA * Math.PI) / 180)) / N);
    /** Calles en metros alrededor de un punto. `x` va al este, `y` al sur. */
    const calle = (n: string, xy: number[], k: number = VIA.calle, f = 0): Calle => ({ n, k, f, xy: xy.map((v, i) => Math.round(((i % 2 ? my * N - TY : mx * N - TX) * 4096) + v * M)) });
    const en = (l: Calle[], x = 0, y = 0, error?: number, falta = false) => { const la = LA - y / 111_320, lo = LO + x / (111_320 * Math.cos((LA * Math.PI) / 180)); return esquina(la, lo, (X, Y) => (X === TX && Y === TY ? l : falta ? undefined : []), error); };
    const LIBERTAD = calle("Avenida Libertad", [-200, 0, 200, 0]), NORTE4 = calle("4 Norte", [0, -200, 0, 200]), NORTE5 = calle("5 Norte", [110, -200, 110, 200]);
    test("en el cruce dice las dos calles y a cuánto está", () => {
        const e = en([LIBERTAD, NORTE4, NORTE5], 6, 4)!;
        expect([e.calle, e.cruce, e.entre]).toEqual(["Avenida Libertad", "4 Norte", null]); expect(e.metros).toBeCloseTo(Math.hypot(6, 4), 0);
        expect([en([LIBERTAD, NORTE4, NORTE5], 4, 6)!.calle, en([LIBERTAD, NORTE4, NORTE5], 4, 6)!.cruce], "primero la que queda más cerca").toEqual(["4 Norte", "Avenida Libertad"]);
    });
    test("a mitad de cuadra dice entre cuáles, y con una sola esquina, solo la calle", () => {
        const e = en([LIBERTAD, NORTE4, NORTE5], 50, 5)!; expect([e.calle, e.cruce, e.entre]).toEqual(["Avenida Libertad", null, ["4 Norte", "5 Norte"]]);
        const s = en([LIBERTAD, NORTE4], 90, 5)!; expect([s.calle, s.cruce, s.entre]).toEqual(["Avenida Libertad", null, null]);
    });
    test("se calla: sin calles, con dos esquinas igual de cerca, con mala ubicación o si falta bajar lo de al lado", () => {
        expect(en([])).toBeNull(); expect(en([LIBERTAD, NORTE4], 0, 0, 61)).toBeNull(); expect(en([LIBERTAD, NORTE4], 0, 0, NaN)).toBeNull();
        const cerca = [LIBERTAD, NORTE4, calle("5 Norte", [14, -200, 14, 200])]; expect(en(cerca, 7, 3)?.cruce ?? null, "a 7 metros de las dos no elige").toBeNull();
        expect(en([calle("Avenida Libertad", [-20, 0, 20, 0]), calle("Libertad", [0, -200, 0, 200])], 3, 3)?.cruce ?? null, "la misma calle escrita de dos formas").toBeNull();
        const orilla = [calle("A", [(-(mx * N - TX) * 4096) / M, 0, 200, 0]), calle("B", [(-(mx * N - TX) * 4096) / M + 4, -200, (-(mx * N - TX) * 4096) / M + 4, 200])], x = (-(mx * N - TX) * 4096) / M + 5;
        expect(en(orilla, x, 2)?.cruce, "con la vecina bajada").toBeTruthy(); expect(en(orilla, x, 2, 10, true)?.cruce ?? null, "sin la vecina puede haber otra esquina").toBeNull();
        for (const [la, lo] of [[90, 0], [NaN, 0], [0, 181], [-86, 10]] as const) expect(esquina(la, lo, () => [])).toBeNull();
    });
    test("un puente que pasa por encima no hace esquina, salvo donde empieza", () => {
        const sobre = calle("Autopista del Sol", [-200, 0, 200, 0], VIA.autopista, MARCA.puente); expect(en([sobre, NORTE4], 3, 3)?.cruce ?? null).toBeNull();
        const baja = calle("Autopista del Sol", [0, 0, 200, 0], VIA.autopista, MARCA.puente); expect(en([baja, NORTE4], 3, 3)?.cruce).toBeTruthy();
    });
    test("no nombra la esquina ajena a quien está en una tercera calle", () => {
        const e = en([LIBERTAD, NORTE4, calle("Pasaje Interior", [-60, 20, 60, 20])], 12, 19); expect(e?.cruce ?? null).not.toBe("Avenida Libertad"); expect(e === null || e.calle !== "Avenida Libertad").toBe(true);
    });
    test("del otro lado de la línea de fecha la cuenta es la misma", () => {
        const la = -16.8, [x, y] = proyecta(la, 179.99999), X = Math.floor(x * N), Y = Math.floor(y * N), m = 4096 / ((40075016.686 * Math.cos((la * Math.PI) / 180)) / N), fx = (x * N - X) * 4096, fy = (y * N - Y) * 4096;
        const a: Calle = { n: "Date Line Road", k: 6, f: 0, xy: [fx - 90 * m, fy, 4096 + 64, fy] }, b: Calle = { n: "Meridian Street", k: 6, f: 0, xy: [fx - 8 * m, fy - 90 * m, fx - 8 * m, fy + 90 * m] }, vistas = new Set<number>();
        const e = esquina(la, 179.99999, (i, j) => { vistas.add(i); return i === N - 1 && j === Y ? [a, b] : i === 0 && j === Y ? [{ ...a, xy: [-64, fy, 90 * m, fy] }] : []; })!;
        expect([...vistas].sort((p, q) => p - q)).toEqual([0, N - 1]); expect(new Set([e.calle, e.cruce])).toEqual(new Set(["Date Line Road", "Meridian Street"])); expect(e.metros).toBeCloseTo(8, 0);
    });
});

test.describe("lo que se pide afuera", () => {
    const OFM = Buffer.from(escribeCapa("transportation", [{ tipo: LINEA, p: { class: "minor" }, trazos: [L(0, 0, 900, 900)] }]));
    const con = (r: (url: string, n: number) => { estado: number; cuerpo: Uint8Array } | Promise<{ estado: number; cuerpo: Uint8Array }>, mas = {}) => { const pedidas: string[] = [], pedir: Pedir = async (u) => { pedidas.push(u); return r(u, pedidas.length); }; let t = 1e6; return { a: new Ajenas({ pedir, ahora: () => t, ...mas }), pedidas, pasa: (ms: number) => { t += ms; } }; };
    const calla = async <T>(f: () => Promise<T>): Promise<T> => { const { warn, error } = console; console.warn = console.error = () => {}; try { return await f(); } finally { console.warn = warn; console.error = error; } };
    test("se pide una vez, a una dirección fija, y las casas salen de la misma descarga", async () => {
        const { a, pedidas } = con(() => ({ estado: 200, cuerpo: gzipSync(OFM) }));
        const [p, q] = await Promise.all([a.tesela("calles", 14, 5, 9), a.tesela("calles", 14, 5, 9)]); expect(p).toBe(q);
        expect(await a.tesela("casas", 15, 11, 18)).not.toBeNull(); expect(pedidas).toEqual(["https://tiles.openfreemap.org/planet/latest/14/5/9.pbf"]); expect(direccion(1, 2, 3)).toBe("https://tiles.openfreemap.org/planet/latest/1/2/3.pbf");
        expect(abre(gunzipSync(p!)).vias![0]!.p.k).toBe(VIA.calle); expect(await a.tesela("casas", 14, 1, 1)).toBeNull();
    });
    test("caída la fuente responde de inmediato que no, descansa cada vez más y vuelve sola", async () => calla(async () => {
        let viva = false; const { a, pedidas, pasa } = con(() => { if (!viva) throw new Error("sin respuesta"); return { estado: 200, cuerpo: OFM }; });
        for (let k = 0; k < 50; k++) expect(await a.tesela("calles", 14, k, 1)).toBeNull();
        expect(pedidas.length, "con la fuente caída no se insiste").toBe(1);
        pasa(5001); await a.tesela("calles", 14, 1, 1); pasa(5001); await a.tesela("calles", 14, 1, 1); expect(pedidas.length, "la segunda pausa es más larga").toBe(2);
        viva = true; pasa(300_000); expect(await a.tesela("calles", 14, 1, 1)).not.toBeNull(); expect(a.estado.enPausa).toBe(false);
    }));
    test("lo raro no pasa: otro estado, algo que no es una tesela, una bomba comprimida", async () => calla(async () => {
        for (const r of [{ estado: 404, cuerpo: OFM }, { estado: 200, cuerpo: Buffer.from("<html>") }, { estado: 200, cuerpo: gzipSync(Buffer.alloc(40_000_000)) }]) expect(await con(() => r).a.tesela("calles", 14, 1, 1)).toBeNull();
    }));
    test("un desierto es vacío solo si la fuente lo dice; una falla nunca queda guardada como vacío", async () => calla(async () => {
        const v = con(() => ({ estado: 200, cuerpo: new Uint8Array(0) })); expect(await v.a.tesela("calles", 14, 1, 1)).toBe("vacia"); expect(await v.a.tesela("casas", 15, 3, 2)).toBe("vacia"); expect(v.pedidas.length).toBe(1);
        let bien = false; const f = con(() => ({ estado: bien ? 200 : 500, cuerpo: bien ? OFM : new Uint8Array(0) })); expect(await f.a.tesela("calles", 14, 1, 1)).toBeNull(); expect(f.a.estado.guardadas).toBe(0);
        bien = true; f.pasa(5001); expect(await f.a.tesela("calles", 14, 1, 1)).toBeInstanceOf(Buffer);
    }));
    test("una sola visita no gasta el cupo de todas", async () => {
        const { a, pedidas, pasa } = con(() => ({ estado: 200, cuerpo: OFM }), { porVisita: 4, porMinuto: 10 });
        for (let k = 0; k < 9; k++) await a.tesela("calles", 14, k, 0, "uno"); expect(pedidas.length).toBe(4);
        expect(await a.tesela("calles", 14, 3, 0, "uno"), "lo guardado no cuenta").not.toBeNull(); expect(await a.tesela("calles", 14, 50, 0, "dos")).not.toBeNull();
        for (const q of ["dos", "tres", "cuatro"]) for (let k = 0; k < 9; k++) await a.tesela("calles", 14, 60 + k, q.length, q); expect(pedidas.length, "el tope de todas").toBe(10);
        pasa(60_001); expect(await a.tesela("calles", 14, 8, 0, "uno")).not.toBeNull();
    });
    test("si la fuente se cae, lo que esperaba turno no sale a preguntar", async () => calla(async () => {
        const { a, pedidas } = con(() => new Promise((_, no) => setTimeout(() => no(new Error("caída")), 5)), { aLaVez: 2 });
        expect(await Promise.all(Array.from({ length: 12 }, (_, k) => a.tesela("calles", 14, k, 0)))).toEqual(Array(12).fill(null)); expect(pedidas.length).toBe(2);
    }));
    test("tiene topes: cuántas a la vez, cuántas por minuto y cuánta memoria", async () => {
        const abiertas: (() => void)[] = [], { a, pedidas } = con(() => new Promise((s) => { abiertas.push(() => s({ estado: 200, cuerpo: OFM })); }), { aLaVez: 3, enEspera: 5 });
        const l = Array.from({ length: 10 }, (_, k) => a.tesela("calles", 14, k, 0)); await new Promise((s) => setTimeout(s, 10)); expect(pedidas.length).toBe(3);
        for (let v = 0; v < 8; v++) { for (const f of abiertas.splice(0)) f(); await new Promise((s) => setTimeout(s, 10)); }
        expect((await Promise.all(l)).map(Boolean), "tres trabajan, cinco esperan y las demás reciben que no").toEqual([...Array(8).fill(true), false, false]);
        const m = con(() => ({ estado: 200, cuerpo: OFM }), { porMinuto: 5 }); for (let k = 0; k < 9; k++) await m.a.tesela("calles", 14, k, 0); expect(m.pedidas.length).toBe(5); m.pasa(60_001); expect(await m.a.tesela("calles", 14, 8, 0)).not.toBeNull();
        const g = con(() => ({ estado: 200, cuerpo: OFM }), { maxMemoria: 2000 }); for (let k = 0; k < 40; k++) await g.a.tesela("calles", 14, k, 0); expect(g.a.estado.memoria).toBeLessThanOrEqual(2000 + 700); expect(g.a.estado.guardadas).toBeLessThan(20);
    });
    test("cada tesela sale de donde corresponde: lejos y Chile de lo propio; lo demás, de afuera", async () => calla(async () => {
        const d = mkdtempSync(join(tmpdir(), "mapa-calles-")), abiertos: Teselas[] = [], marca = (n: string) => gzipSync(escribeCapa("lugares", [{ tipo: PUNTO, p: { n }, trazos: [L(1, 1)] }]));
        const archivo = async (n: string, z: number, x: number, y: number) => { const e = new Escritura(join(d, n)); e.pone(idTesela(z, x, y), 1, marca(n)); await e.cierra({}, [z, z], [-180, -85, 180, 85]); const t = await Teselas.abrir(join(d, n)); abiertos.push(t); return t; };
        try {
            const mundo = await archivo("mundo", 7, 3, 3), chile = await archivo("chile", 14, 4975, 9862), casas = await archivo("casas", 15, 9950, 19724), { a, pedidas } = con(() => ({ estado: 200, cuerpo: OFM })), o: Origenes = { mundo: async () => mundo, chile: async () => chile, casas: async () => casas, ajenas: a };
            const de = async (p: "calles" | "casas", z: number, x: number, y: number, q = o) => { const t = await tesela(q, p, z, x, y); return t === null || typeof t === "string" ? t : t.ajena ? "afuera" : String(abre(gunzipSync(t.gz)).lugares![0]!.p.n); };
            expect(await de("calles", 7, 3, 3)).toBe("mundo"); expect(await de("calles", 14, 4975, 9862)).toBe("chile"); expect(await de("casas", 15, 9950, 19724)).toBe("casas"); expect(pedidas).toEqual([]);
            expect(await de("calles", 14, 1, 1)).toBe("afuera"); expect(await de("calles", 7, 9, 9), "lo de lejos nunca se pide afuera").toBe("falla"); expect(pedidas.length).toBe(1);
            for (const [z, x, y] of [[-1, 0, 0], [15, 0, 0], [3, 8, 0], [3, 0, 8], [3, 0, -1], [1.5, 0, 0], [NaN, 0, 0], [2 ** 60, 1, 1]] as const) expect(await de("calles", z, x, y)).toBeNull();
            expect(await de("casas", 14, 1, 1)).toBeNull(); expect(pedidas.length, "un número que no vale no llega a pedirse").toBe(1);
            expect(await de("calles", 14, 4975, 9862, { ...o, chile: async () => { throw new Error("no está"); } }), "sin el volumen, Chile se pide afuera y el mapa sigue").toBe("afuera");
            const antes = pedidas.length, solo = { ...o, ajenas: null };
            expect(await de("calles", 7, 3, 3, solo)).toBe("mundo"); expect(await de("calles", 14, 4975, 9862, solo)).toBe("chile"); expect(await de("casas", 15, 9950, 19724, solo)).toBe("casas");
            expect(await de("calles", 14, 1, 1, solo), "apagado: aquí no hay tan de cerca, que no es lo mismo que vacío").toBe("no-hay"); expect(await de("calles", 14, 4975, 9862, { ...solo, chile: async () => { throw new Error("no está"); } })).toBe("falla"); expect(pedidas.length).toBe(antes);
        } finally { for (const t of abiertos) await t.cerrar(); rmSync(d, { recursive: true, force: true }); }
    }));
    test("el interruptor está apagado salvo que diga «si», y nada que falte se guarda", async () => calla(async () => {
        const { GET } = await import("../../src/app/api/mapa/mundo/[parte]/[z]/[x]/[y]/route"), d = mkdtempSync(join(tmpdir(), "mapa-datos-")), va = (z: number, x: number, y: number) => GET(new Request("http://x/"), { params: Promise.resolve({ parte: "calles", z: `${z}`, x: `${x}`, y: `${y}.gz` }) }), antes = { ...process.env };
        // Con el archivo de Chile puesto y sin nada en ese lugar; el del mundo no está.
        const e = new Escritura(join(d, "chile.pmtiles")); e.pone(idTesela(14, 4975, 9862), 1, gzipSync(OFM)); await e.cierra({}, [14, 14], [-180, -85, 180, 85]);
        const https = await import("node:https"), original = https.default.request; let salidas = 0; https.default.request = (() => { salidas++; throw new Error("sin red en las pruebas"); }) as unknown as typeof original;
        try {
            process.env.MAPA_DATOS = d;
            for (const v of [undefined, "", "no", "1", "true"]) { if (v === undefined) delete process.env.MAPA_CALLES_AFUERA; else process.env.MAPA_CALLES_AFUERA = v; const r = await va(14, 1, 1); expect([r.status, r.headers.get("cache-control")], `con ${v}`).toEqual([404, "no-store"]); }
            expect(salidas).toBe(0);
            const falta = await va(3, 1, 1); expect([falta.status, falta.headers.get("cache-control")], "archivo que falta").toEqual([503, "no-store"]);
            const hay = await va(14, 4975, 9862); expect([hay.status, hay.headers.get("cache-control")]).toEqual([200, "public, max-age=604800"]);
            process.env.MAPA_CALLES_AFUERA = "si"; const r = await va(14, 1, 1); expect(salidas, "encendido sale a pedir").toBe(1); expect([r.status, r.headers.get("cache-control")], "y si no puede, no lo guarda").toEqual([503, "no-store"]);
        } finally { https.default.request = original; for (const k of ["MAPA_DATOS", "MAPA_CALLES_AFUERA"]) if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k]; rmSync(d, { recursive: true, force: true }); }
    }));
    test("la ruta acepta una palabra de dos y tres números bien escritos; lo demás es 404 sin pedir nada", async () => {
        const { GET } = await import("../../src/app/api/mapa/mundo/[parte]/[z]/[x]/[y]/route"), va = (parte: string, z: string, x: string, y: string) => GET(new Request("http://x/"), { params: Promise.resolve({ parte, z, x, y }) });
        for (const p of [["calles", "14", "01", "1.gz"], ["calles", "14", "1", "1"], ["calles", "14", "1", "1.png"], ["calles", "1e1", "1", "1.gz"], ["calles", "14", "1", "../1.gz"], ["calles", "14", "-1", "1.gz"], ["calles", "15", "1", "1.gz"], ["casas", "14", "1", "1.gz"], ["planet", "14", "1", "1.gz"], ["__proto__", "1", "0", "0.gz"], ["calles", "3", "8", "0.gz"]] as const) { const [parte, z, x, y] = p, r = await va(parte, z, x, y); expect([r.status, r.headers.get("cache-control")], p.join("/")).toEqual([404, "no-store"]); }
    });
});
