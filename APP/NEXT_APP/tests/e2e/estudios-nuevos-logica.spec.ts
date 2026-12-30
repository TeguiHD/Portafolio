import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { SISTEMAS } from "../../src/modules/investigacion/hora/datos";
import { enHoras, momentos, NOCHES, pared, turno } from "../../src/modules/investigacion/hora/noche";
import { ARTICULO_3, CONTEO, LETRAS } from "../../src/modules/investigacion/idiomas/datos";
import { abrir, partir } from "../../src/modules/investigacion/idiomas/partir";
import { esconder, limpiar, PALABRA, prueba, PRUEBA_VISIBLE, revisar } from "../../src/modules/investigacion/invisible/invisibles";
import { CURVAS, TOPES } from "../../src/modules/investigacion/ruido/datos";
import { atacar, corregir, GRUPOS, leer, memoria, mejor, PESOS, PIXELES } from "../../src/modules/investigacion/ruido/red";

/** Las cuentas de los estudios de idiomas, ruido, hora y texto invisible, sin navegador. */
const publico = (f: string) => new Uint8Array(gunzipSync(readFileSync(new URL(`../../public/investigacion/${f}`, import.meta.url))));

test.describe("idiomas", () => {
    const d = abrir(publico("pedazos-o200k.bin.gz"));
    test("parte como o200k: los pedazos de ejemplo salen iguales y al juntarlos vuelve el texto", () => {
        expect(d.size).toBe(199_998);
        for (const [l, p] of Object.entries(ARTICULO_3)) { const t = p.map((x) => x ?? "").join(""), r = partir(t, d); expect(r.map((x) => x.texto), l).toEqual(p); }
        for (const [t, n] of [["", 0], ["Hola", 1], ["Hello world", 2], ["  dos  espacios ", 5]] as const) expect(partir(t, d).length, t).toBe(n);
        expect(partir("👩‍🚀 ñandú 1234567", d).filter((x) => !x.trozo).map((x) => x.texto).join("")).toContain("1234567");
    });
    test("lo que dice la página se sostiene: el mapudungun tiene menos letras que el inglés y más del doble de tokens con cuatro de los cinco", () => {
        expect(LETRAS.arn).toBeLessThan(LETRAS.eng); const r = Object.values(CONTEO).map((c) => c.arn.tokens / c.eng.tokens); expect(r.filter((x) => x > 2).length).toBe(4); expect(Math.min(...r)).toBeGreaterThan(1.9);
        for (const c of Object.values(CONTEO)) for (const x of Object.values(c)) { const v = x.tokens / c.eng.tokens; expect(x.rango[0]).toBeLessThanOrEqual(v + 0.006); expect(x.rango[1]).toBeGreaterThanOrEqual(v - 0.006); }
        const filas = readFileSync(new URL("../../public/investigacion/idiomas.csv", import.meta.url), "utf8").trim().split("\n"); expect(filas.length).toBe(1 + 5 * 9 * 30); expect(filas.slice(1).filter((f) => f.startsWith("openai/gpt-oss-20b,arn,")).reduce((s, f) => s + Number(f.split(",")[3]), 0)).toBe(CONTEO.o200k.arn.tokens);
    });
});

test.describe("ruido", () => {
    const b = publico("ruido.bin.gz"), una = GRUPOS.length * 4 + PESOS, m = memoria();
    const red = (en: number) => { const e = new Float32Array(b.slice(en, en + GRUPOS.length * 4).buffer), q = new Int8Array(b.buffer, b.byteOffset + en + GRUPOS.length * 4, PESOS), w = new Float32Array(PESOS); GRUPOS.forEach(([a, z], g) => { for (let i = a; i < z; i++) w[i] = q[i]! * e[g]!; }); return w; };
    const digito = (k: number) => Float32Array.from(b.subarray(2 * una + k * PIXELES, 2 * una + (k + 1) * PIXELES), (v) => v / 255), comun = red(0), firme = red(una);
    test("los pesos publicados leen los ejemplos; el ruido engaña a la red común sin pasarse del tope, y mucho menos a la firme", () => {
        let bien = 0, cae = 0, caeFirme = 0, cambio = 0, fuera = 0;
        for (let k = 0; k < 120; k += 3) {
            const x = digito(k), es = Math.floor(k / 12); if (mejor(leer(comun, x, m)) === es) bien++;
            const y = atacar(comun, x, es, 0.2, 30, m); for (let i = 0; i < PIXELES; i++) { cambio = Math.max(cambio, Math.abs(y[i]! - x[i]!)); if (y[i]! < 0 || y[i]! > 1) fuera++; }
            if (mejor(leer(comun, y, m)) !== es) cae++; if (mejor(leer(firme, atacar(firme, x, es, 0.2, 30, m), m)) !== es) caeFirme++;
        }
        expect(cambio).toBeLessThanOrEqual(0.2001); expect(fuera).toBe(0); expect(bien).toBe(40); expect(cae).toBe(40); expect(caeFirme).toBeLessThan(12);
    });
    test("con una meta la lleva a ese número, y la cuenta hacia atrás coincide con mover el píxel a mano", () => {
        let llega = 0; for (let c = 0; c < 10; c++) if (c !== 7 && mejor(leer(comun, atacar(comun, digito(c * 12), c, 0.25, 30, m, { meta: 7 }), m)) === 7) llega++; expect(llega).toBeGreaterThanOrEqual(7);
        const x = digito(30), error = () => -Math.log(leer(comun, x, m)[5]!); leer(comun, x, m); corregir(comun, x, 5, m, null); const g = m.dx.slice();
        for (const i of [300, 406, 462]) { const v = x[i]!; x[i] = v + 0.004; const a = error(); x[i] = v - 0.004; const z = error(); x[i] = v; expect(Math.abs((a - z) / 0.008 - g[i]!)).toBeLessThan(0.12 + Math.abs(g[i]!) * 0.1); }
    });
    test("las curvas dicen lo que cuenta la página", () => {
        for (const c of Object.values(CURVAS)) expect(c.length).toBe(TOPES.length);
        expect(CURVAS.comun[0]).toBeGreaterThan(98); expect(CURVAS.comun[2]).toBeLessThan(15); expect(CURVAS.azar[2]).toBeGreaterThan(97); expect(CURVAS.firme[4]).toBeGreaterThan(75); expect(CURVAS.firme[0]).toBeLessThan(CURVAS.comun[0]!); expect(CURVAS.firme[6]).toBeLessThan(CURVAS.firme[4]! - 30);
    });
});

test.describe("hora", () => {
    test("la noche que se atrasa: las 23:30 son dos momentos y el reloj vuelve a las 23:00", () => {
        const n = NOCHES.atrasa; expect(momentos(n, "23:30")).toEqual([150, 210]); expect(momentos(n, "22:00")).toEqual([60]); expect(momentos(n, "00:30")).toEqual([270]); expect(pared(n, 179)).toBe("23:59"); expect(pared(n, 180)).toBe("23:00");
        expect(turno(n, "22:00", "06:00")).toMatchObject({ real: 540, resta: 480 }); expect(turno(n, "23:30", "23:45", { entra: 0, sale: 1 }).real).toBe(75); expect(turno(n, "23:30", "23:45", { entra: 1, sale: 0 }).real).toBeNull();
    });
    test("la noche que se adelanta: las 00:30 no existen y el turno dura una hora menos", () => {
        const n = NOCHES.adelanta; expect(momentos(n, "00:30")).toEqual([]); expect(momentos(n, "01:00")).toEqual([180]); expect(pared(n, 179)).toBe("23:59"); expect(pared(n, 180)).toBe("01:00"); expect(turno(n, "22:00", "06:00")).toMatchObject({ real: 420, resta: 480 }); expect(turno(n, "00:30", "06:00").real).toBeNull();
    });
    test("coincide con la zona horaria del sistema", () => {
        const de = (utc: string) => new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(utc));
        for (const min of [0, 150, 179, 180, 210, 300]) { expect(pared(NOCHES.atrasa, min)).toBe(de(new Date(Date.parse("2027-04-04T00:00Z") + min * 6e4).toISOString())); expect(pared(NOCHES.adelanta, min)).toBe(de(new Date(Date.parse("2027-09-05T01:00Z") + min * 6e4).toISOString())); }
        expect(enHoras(540)).toBe("9 horas"); expect(enHoras(61)).toBe("1 hora y 1 minuto"); expect(enHoras(0)).toBe("0 minutos");
    });
    test("lo que afirma la página de los sistemas sale de las respuestas guardadas", () => {
        expect(SISTEMAS.length).toBe(14); expect(SISTEMAS.filter((s) => s.elige === 2).map((s) => s.quien)).toEqual(["Ruby, Time", "PostgreSQL"]); expect(SISTEMAS.filter((s) => s.hueco === "error").length).toBe(2);
    });
});

test.describe("texto invisible", () => {
    test("encuentra la orden escondida y dice qué dice; al limpiar queda solo lo que se veía", () => {
        const t = prueba(), r = revisar(t), malo = r.find((x) => x.tipo !== "texto")!; expect(malo.tipo).toBe("etiqueta"); expect("dice" in malo && malo.dice).toContain(PALABRA); expect(limpiar(t)).toBe(PRUEBA_VISIBLE); expect([...t].length).toBeGreaterThan([...PRUEBA_VISIBLE].length + 30);
    });
    test("lee los datos metidos en selectores de variante", () => {
        const t = `😀${[...new TextEncoder().encode("hola")].map((b) => String.fromCodePoint(b < 16 ? 0xfe00 + b : 0xe0100 + b - 16)).join("")}`; expect(revisar(t).filter((x) => x.tipo === "variante")).toEqual([expect.objectContaining({ cuantos: 4, dice: "hola" })]);
    });
    test("cuenta los de ancho cero y los cambios de dirección", () => { const r = revisar("ho\u200Bla\u200B\u2060 mun\u202Edo\uFEFF"); expect(r.filter((x) => x.tipo === "nulo").reduce((s, x) => s + (x.tipo === "nulo" ? x.cuantos : 0), 0)).toBe(4); expect(r.some((x) => x.tipo === "direccion")).toBe(true); expect(limpiar("ho\u200Bla")).toBe("hola"); });
    test("deja pasar lo legítimo: emojis unidos, banderas, corazones con color, persa e hindi", () => {
        for (const t of ["👩‍🚀 👨‍👩‍👧 🏳️‍🌈 🏴󠁧󠁢󠁳󠁣󠁴󠁿 ❤️ 🇨🇱 👍🏽 🤷🏽‍♀️", "می‌خواهم", "क्‍ष", "Texto común, con ñ y «comillas»."]) { expect(revisar(t).every((x) => x.tipo === "texto"), t).toBe(true); expect(limpiar(t)).toBe(t); }
        expect(revisar("")).toEqual([]); expect(limpiar(esconder("x"))).toBe("");
    });
});

test("cada estudio abierto está una sola vez en /investigacion, a la vista o entre las pruebas cortas", async () => {
    const { CORTAS, LINEAS, TEMAS } = await import("../../src/lib/investigacion");
    expect([...TEMAS.flatMap((t) => t.rutas), ...CORTAS].sort()).toEqual(LINEAS.map((l) => l.ruta).sort());
});
