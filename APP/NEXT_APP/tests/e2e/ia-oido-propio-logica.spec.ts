import { expect, test } from "@playwright/test";
import { DESVIO, MEDIA } from "../../src/modules/ia/oido/escala";
import { sanearRegistro } from "../../src/modules/ia/oido/guardado";
import { corte, cuenta, HZ, PASO, sonido, SONIDOS, Vigia } from "../../src/modules/ia/oido/oido";
import { aprender, comoSonido, deTexto, energias, ensuciar, normal, sanearPropios, SALIDAS, textoDe, valor, type Propio } from "../../src/modules/ia/oido/propio";

/** Un modelo de mentira: lo de siempre en todas las salidas, y mucho en las `altas` cuando el paso suena fuerte. */
const puntajes = (altas: number[], p = 0.6) => { const y = MEDIA.map((m, i) => 1 / (1 + Math.exp(-m - 0.05 * DESVIO[i]! * Math.sin(i * (altas.length ? 7 : 5))))); for (const i of altas) y[i] = p; return y; };
const falso = (cuandoSuena: number[], enCalma: number[] = []) => async (audio: Float32Array, desde: number, pasos: number) => {
    const y = new Float32Array(pasos * SALIDAS);
    for (let k = 0; k < pasos; k++) { const e = energias(audio.subarray(desde * 640 + k * PASO, desde * 640 + (k + 1) * PASO))[0]!; y.set(puntajes(e > 0.05 ? cuandoSuena : enCalma), k * SALIDAS); }
    return y;
};
/** Ocho segundos en silencio con golpes de medio segundo en los pasos pedidos. */
const grabacion = (golpes: number[], fuerza = 0.4) => { const x = new Float32Array(HZ * 8).map((_, i) => 0.0005 * Math.sin(i)); for (const g of golpes) for (let i = 0; i < PASO; i++) x[g * PASO + i] = fuerza * Math.sin(i * 0.3); return x; };
const azar = () => 0.5;

test.describe("sonidos propios", () => {
    test("con tres golpes aprende, y después reconoce ese sonido y no otro", async () => {
        const r = await aprender(grabacion([2, 6, 10]), falso([400, 20]), azar); if ("falla" in r) throw new Error(r.falla); expect(r.dudoso).toBe(false);
        const m = deTexto(r.m); expect(m).toHaveLength(6);
        expect(valor(normal(puntajes([400, 20], 0.5)), m)).toBeGreaterThan(1); expect(valor(normal(puntajes([10, 11, 12])), m)).toBeLessThan(0.2);
    });
    test("lo que no sirve para aprender se dice", async () => {
        expect(await aprender(grabacion([2, 6, 10], 0.002), falso([400]), azar)).toEqual({ falla: "bajo" });
        expect(await aprender(grabacion([2]), falso([400]), azar)).toEqual({ falla: "pocas" });
        // Suena igual cuando no hay nada: aprende, pero avisa que se puede equivocar.
        expect(await aprender(grabacion([2, 3, 4]), falso([400, 20], [400, 20]), azar)).toMatchObject({ dudoso: true });
    });
    test("una voz no se aprende: esto no es para reconocer personas", async () => {
        const voz = sonido("voz")!.clases.map(([i]) => i); expect(await aprender(grabacion([2, 6, 10]), falso([...voz, 400]), azar)).toEqual({ falla: "voz" });
    });
    test("la copia ensuciada suena a la mitad y conserva el largo", () => {
        const x = grabacion([4]), y = ensuciar(x, Math.random); expect(y).toHaveLength(x.length); const e = energias(y), f = energias(x);
        expect(e[4]! / f[4]!).toBeGreaterThan(0.4); expect(e[4]! / f[4]!).toBeLessThan(0.62); expect(e[10]!).toBeGreaterThan(f[10]! * 10);
    });
    test("guardar y leer las muestras no las cambia", () => {
        const a = normal(puntajes([3, 90, 200])), [b] = deTexto(textoDe([a])); let c = 0; a.forEach((v, i) => { c += v * b![i]!; }); expect(c).toBeGreaterThan(0.999);
    });
    const uno: Propio = { clave: "propio-1", nombre: "Lavadora", que: "avisar", m: textoDe([normal(puntajes([400]))]) };
    test("lo guardado se revisa: lo roto se descarta y no entran más de seis", () => {
        expect(sanearPropios([uno, { ...uno, clave: "timbre" }, { ...uno, m: "%%" }, { ...uno, m: "AAAA" }, { ...uno, nombre: " " }, null])).toEqual([uno]);
        expect(sanearPropios([{ ...uno, que: "gritar", nombre: "x".repeat(90) }])[0]).toMatchObject({ que: "no", nombre: "x".repeat(30) }); expect(sanearPropios("nada")).toEqual([]);
        expect(sanearPropios(Array.from({ length: 9 }, (_, i) => ({ ...uno, clave: `propio-${i}` })))).toHaveLength(6);
    });
    test("se vigila junto a los demás y lo anotado conserva su nombre aunque se borre", () => {
        const s = comoSonido(uno), lista = [...SONIDOS, s], v = new Vigia({ timbre: "avisar", [uno.clave]: "avisar" }, "normal", true, lista), p = new Float32Array(lista.length); p[SONIDOS.length] = 1.2;
        expect(v.oir(p, 0).avisos.map((x) => x.clave)).toEqual(["propio-1"]); expect(corte(s, "mas", true)).toBeLessThan(1); expect(corte(s, "menos", true)).toBeGreaterThan(1);
        const a = { id: "1", clave: "propio-1", nombre: "Lavadora", t: 1, dura: 2 }; expect(sanearRegistro([a, { ...a, nombre: undefined }])).toEqual([a]); expect(cuenta([a])).toEqual([{ clave: "propio-1", nombre: "Lavadora", n: 1 }]);
    });
});
