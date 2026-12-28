import { expect, test } from "@playwright/test";
import { AJUSTES_BASE, aPlanilla, sanearAjustes, sanearRegistro } from "../../src/modules/ia/oido/guardado";
import { corte, cuenta, dura, enHorario, FAMILIAS, HZ, masAltos, MODOS, modoDe, PASO_S, PAUSA_S, Remuestreo, sonido, SONIDOS, sucesosDe, Vigia, type Eleccion } from "../../src/modules/ia/oido/oido";

/** «Oído» sin micrófono: cuándo un puntaje se vuelve suceso o aviso, los modos, el horario, el remuestreo y lo que se guarda. */
const paso = (v: Record<string, number>) => Float32Array.from(SONIDOS, (s) => v[s.clave] ?? 0);
const seguido = (pasos: Record<string, number>[]) => { const p = new Float32Array(pasos.length * SONIDOS.length); pasos.forEach((v, k) => p.set(paso(v), k * SONIDOS.length)); return p; };
const veces = (n: number, v: Record<string, number>) => Array.from({ length: n }, () => v);

test.describe("oído", () => {
    test("los sonidos y los modos son válidos", () => {
        expect(new Set(SONIDOS.map((s) => s.clave)).size).toBe(SONIDOS.length);
        for (const s of SONIDOS) {
            expect(FAMILIAS).toContain(s.familia);
            for (const [i, u] of s.clases) { expect(i >= 0 && i < 447, s.clave).toBe(true); expect(u, s.clave).toBeGreaterThan(0); }
            // «Solo lo claro» pide más que lo normal, y «todo lo que parezca», menos.
            expect(corte(s, "mas"), s.clave).toBeLessThan(1); expect(corte(s, "menos"), s.clave).toBeGreaterThan(1);
            expect(corte(s, "mas", true), s.clave).toBeLessThan(corte(s, "normal", true)); expect(corte(s, "menos", true), s.clave).toBeGreaterThan(corte(s, "normal", true));
        }
        for (const m of MODOS) { for (const c of Object.keys(m.sonidos)) expect(sonido(c), `${m.clave}: ${c}`).toBeTruthy(); expect(modoDe(m.sonidos)).toBe(m.clave); }
        expect(modoDe({ ...MODOS[0].sonidos, tren: "avisar" })).toBeNull();
        // Que alguien habló solo se anota si la persona lo elige: ningún modo lo trae.
        expect(SONIDOS.filter((s) => s.reservado).map((s) => s.clave)).toEqual(["voz"]); for (const m of MODOS) expect(m.sonidos.voz, m.clave).toBeUndefined();
    });

    test("un timbre avisa en el primer paso que llega al umbral y no en el que no llega", () => {
        const v = new Vigia({ timbre: "avisar" });
        expect(v.oir(paso({ timbre: 0.95 }), 0)).toEqual({ nuevos: [], cambio: false, avisos: [] });
        const r = v.oir(paso({ timbre: 1.02 }), PASO_S);
        expect(r.nuevos.map((s) => s.clave)).toEqual(["timbre"]); expect(r.avisos.map((s) => s.clave)).toEqual(["timbre"]);
    });

    test("un ruido largo tiene que durar tres pasos y parte contando desde el primero", () => {
        const l = sucesosDe(seguido([...veces(4, {}), ...veces(2, { auto: 3 }), ...veces(4, {}), ...veces(3, { auto: 3 })]), { auto: "anotar" }, "normal");
        expect(l).toHaveLength(1); expect(l[0].de).toBeCloseTo(10 * PASO_S, 5); expect(l[0].a).toBeCloseTo(13 * PASO_S, 5);
    });

    test("un perro que ladra seguido cuenta una vez; después de una pausa larga, otra", () => {
        const ladra = { perro: 5 }, l = sucesosDe(seguido([ladra, {}, {}, ladra, {}, {}, ladra, ...veces(12, {}), ladra]), { perro: "anotar" }, "normal");
        expect(l).toHaveLength(2); expect(l[0].a).toBeCloseTo(7 * PASO_S, 5); expect(cuenta(l)).toEqual([{ clave: "perro", nombre: "Perro que ladra", n: 2 }]);
    });

    test("lo que solo se anota no avisa, y lo que no se eligió ni siquiera se anota", () => {
        const v = new Vigia({ perro: "anotar" }), r = v.oir(paso({ perro: 9, bebe: 9 }), 0);
        expect(r.nuevos.map((s) => s.clave)).toEqual(["perro"]); expect(r.avisos).toEqual([]);
    });

    test("no repite el mismo aviso antes de tiempo, y un llanto que sigue vuelve a avisar al minuto", () => {
        const v = new Vigia({ timbre: "avisar", bebe: "avisar" }), avisos: [string, number][] = [];
        for (let k = 0; k < 140; k++) { const t = k * PASO_S; for (const a of v.oir(paso({ bebe: 4, timbre: k === 0 || k === 12 || k === 30 ? 4 : 0 }), t).avisos) avisos.push([a.clave, t]); }
        const timbres = avisos.filter(([c]) => c === "timbre"), llantos = avisos.filter(([c]) => c === "bebe");
        // El de los 5,8 s cae dentro de la pausa; el de los 14,4 s, no.
        expect(timbres.map(([, t]) => t)).toEqual([0, 30 * PASO_S]); expect(12 * PASO_S).toBeLessThan(PAUSA_S);
        expect(llantos).toHaveLength(2); expect(llantos[1][1]).toBeGreaterThanOrEqual(60);
    });

    test("la fineza cambia lo que cuenta", () => {
        const p = seguido([{ timbre: 0.5 }]), q = seguido([{ timbre: 2 }]), e: Eleccion = { timbre: "avisar" };
        expect(sucesosDe(p, e, "normal")).toHaveLength(0); expect(sucesosDe(p, e, "mas")).toHaveLength(1);
        expect(sucesosDe(q, e, "normal")).toHaveLength(1); expect(sucesosDe(q, e, "menos")).toHaveLength(0);
    });

    test("con el micrófono abierto cada sonido tiene su propia vara", () => {
        const s = sonido("trueno")!, v = corte(s, "normal", true), e: Eleccion = { trueno: "anotar" }; expect(v).toBeGreaterThan(1);
        expect(new Vigia(e).oir(paso({ trueno: 1.1 }), 0).nuevos).toHaveLength(1);
        expect(new Vigia(e, "normal", true).oir(paso({ trueno: 1.1 }), 0).nuevos).toHaveLength(0); expect(new Vigia(e, "normal", true).oir(paso({ trueno: v + 0.01 }), 0).nuevos).toHaveLength(1);
        const alto = masAltos(paso({ trueno: v, timbre: 0.1 }))[0]; expect(alto.clave).toBe("trueno"); expect(alto.p).toBeCloseTo(1, 5);
    });

    test("el horario entiende la noche que cruza la medianoche", () => {
        const a = enHorario(new Date(2026, 11, 26, 23, 0), "22:00", "07:00"); expect(a.dentro).toBe(true); expect(a.cambia).toEqual(new Date(2026, 11, 27, 7, 0));
        const b = enHorario(new Date(2026, 11, 26, 3, 0), "22:00", "07:00"); expect(b.dentro).toBe(true); expect(b.cambia).toEqual(new Date(2026, 11, 26, 7, 0));
        const c = enHorario(new Date(2026, 11, 26, 12, 0), "22:00", "07:00"); expect(c.dentro).toBe(false); expect(c.cambia).toEqual(new Date(2026, 11, 26, 22, 0));
        const d = enHorario(new Date(2026, 11, 26, 9, 0), "09:00", "18:00"); expect(d.dentro).toBe(true); expect(d.cambia).toEqual(new Date(2026, 11, 26, 18, 0));
        const e = enHorario(new Date(2026, 11, 26, 18, 0), "09:00", "18:00"); expect(e.dentro).toBe(false); expect(e.cambia).toEqual(new Date(2026, 11, 27, 9, 0));
    });

    test("el remuestreo conserva un tono grave, borra uno que no cabe y da lo mismo de a trozos", () => {
        const tono = (hz: number, f: number) => Float32Array.from({ length: hz }, (_, i) => Math.sin((2 * Math.PI * f * i) / hz));
        const fuerza = (x: Float32Array) => { const y = x.subarray(2000, x.length - 200); return Math.sqrt(y.reduce((s, v) => s + v * v, 0) / y.length); };
        for (const hz of [44100, 48000]) {
            const y = new Remuestreo(hz).pasar(tono(hz, 1000));
            expect(Math.abs(y.length - HZ)).toBeLessThan(60); expect(fuerza(y)).toBeCloseTo(Math.SQRT1_2, 2);
            expect(fuerza(new Remuestreo(hz).pasar(tono(hz, 12000)))).toBeLessThan(0.01);
            const r = new Remuestreo(hz), x = tono(hz, 440), partes: number[] = []; for (let i = 0; i < x.length; i += 4096) partes.push(...r.pasar(x.subarray(i, i + 4096)));
            const entero = new Remuestreo(hz).pasar(x); expect(partes.length).toBe(entero.length); for (let i = 0; i < entero.length; i += 97) expect(partes[i]).toBeCloseTo(entero[i], 3);
        }
    });

    test("lo guardado roto o viejo vuelve a la base sin botar lo que sirve", () => {
        for (const x of [null, "hola", 3, [], {}]) expect(sanearAjustes(x)).toEqual(AJUSTES_BASE);
        const a = sanearAjustes({ sonidos: { timbre: "avisar", trompeta: "avisar", perro: "gritar" }, fineza: "mas", tiempo: "999", desde: "25:00", hasta: "06:30", trozos: "sí", notificar: true });
        expect(a).toEqual({ ...AJUSTES_BASE, sonidos: { timbre: "avisar" }, fineza: "mas", hasta: "06:30", notificar: true });
        expect(sanearRegistro([{ id: "1", clave: "timbre", t: 5, dura: 1 }, { id: "2", clave: "nada", t: 5, dura: 1 }, null, { id: 3 }])).toEqual([{ id: "1", clave: "timbre", t: 5, dura: 1 }]);
        expect(sanearRegistro("x")).toEqual([]);
    });

    test("la duración y la planilla se leen bien", () => {
        expect([0.4, 12, 60, 200, 3900, 7200].map(dura)).toEqual(["1 s", "12 s", "1 min", "3 min 20 s", "1 h 5 min", "2 h"]);
        expect(aPlanilla(["a", "b"], [["1;2", "di \"hola\""]])).toBe("\uFEFFa;b\r\n\"1;2\";\"di \"\"hola\"\"\"\r\n");
    });
});
