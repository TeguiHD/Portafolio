import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { anguloDe, csv, deFrente, leerResumen, medir, mejorLado, nombreCon, Registro, resumen, Sesion, type Cuerpo, type Marca } from "../../src/modules/ia/angulo/medir";

/** Lo que el modelo vio en el video de ejemplo, unas 15 veces por segundo: tres sentadillas de perfil. Solo guarda los puntos que se usan. */
const USA = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const video = (JSON.parse(readFileSync("tests/fixtures/sentadillas.json", "utf8")) as [number, Marca[]][]).map(([t, p]) => { const c: Marca[] = Array.from({ length: 33 }, () => [0, 0, 0, 0, 0, 0] as const); USA.forEach((k, i) => { c[k] = p[i]!; }); return [t, c as Cuerpo] as const; });
const en = (x: number, y: number) => ({ x, y });

test("0° es estirado y crece al doblar; en el hombro, 0° es el brazo abajo", () => {
    expect(anguloDe(en(0, 0), en(0, 1), en(0, 2), "rodilla")).toBeCloseTo(0);
    expect(anguloDe(en(0, 0), en(0, 1), en(1, 1), "rodilla")).toBeCloseTo(90);
    expect(anguloDe(en(0, 1), en(0, 0), en(0, 1), "hombro")).toBeCloseTo(0);
    expect(anguloDe(en(0, 1), en(0, 0), en(0, -1), "hombro")).toBeCloseTo(180);
    expect(anguloDe(en(1, 1), en(1, 1), en(2, 2), "codo")).toBe(0);
});

test("cuenta las tres sentadillas del video, y ninguna de más", () => {
    const r = new Registro(); let lado = mejorLado(video[0]![1], "rodilla");
    for (const [t, c] of video) { lado = mejorLado(c, "rodilla", lado); const m = medir(c, "rodilla", lado); if (!m.duda) r.sumar(t, m.angulo); }
    expect(r.repeticiones).toHaveLength(3);
    for (const p of r.repeticiones) { expect(p.maximo).toBeGreaterThan(125); expect(p.maximo).toBeLessThan(165); expect(p.minimo).toBeLessThan(20); }
    expect(r.maximo!).toBeLessThan(165);
});

test("de perfil casi nunca duda, y no salta de una pierna a la otra", () => {
    let lado = mejorLado(video[0]![1], "rodilla"), cambios = 0, dudas = 0;
    for (const [, c] of video) { const antes = lado; lado = mejorLado(c, "rodilla", lado); if (lado !== antes) cambios++; if (medir(c, "rodilla", lado).duda) dudas++; }
    expect(cambios).toBeLessThanOrEqual(1); expect(dudas / video.length).toBeLessThan(0.1);
});

test("de frente avisa en la rodilla, pero no en el codo", () => {
    const c: Marca[] = Array.from({ length: 33 }, () => [0.5, 0.5, 1, 0, 0, 0] as const), pon = (i: number, x: number, y: number) => { c[i] = [x, y, 1, 0, x, y]; };
    pon(11, 0.35, 0.2); pon(12, 0.65, 0.2); pon(23, 0.4, 0.6); pon(24, 0.6, 0.6); pon(25, 0.4, 0.8); pon(27, 0.4, 1); pon(13, 0.3, 0.35); pon(15, 0.3, 0.5);
    expect(deFrente(c)).toBeGreaterThan(0.55); expect(medir(c, "rodilla", "izquierda").duda).toBe("de-frente"); expect(medir(c, "codo", "izquierda").duda).toBeNull();
    c[27] = [0.4, 1, 0.2, 0, 0.4, 1]; expect(medir(c, "rodilla", "izquierda").duda).toBe("tapado");
});

test("un salto de un cuadro no mueve el máximo ni suma repeticiones", () => {
    const r = new Registro(); for (let i = 0; i < 40; i++) r.sumar(i / 15, i === 20 ? 160 : 10);
    expect(r.maximo).toBe(10); expect(r.repeticiones).toHaveLength(0);
});

test("un temblor no es una repetición; quedarse doblado tampoco", () => {
    const r = new Registro(); for (let i = 0; i < 90; i++) r.sumar(i / 15, 40 + 10 * Math.sin(i / 4)); expect(r.repeticiones).toHaveLength(0);
    const q = new Registro(); for (let i = 0; i < 60; i++) q.sumar(i / 15, Math.min(90, i * 4)); expect(q.repeticiones).toHaveLength(0);
});

test("la planilla lleva coma decimal y los nombres concuerdan", () => {
    const r = new Registro(); for (let i = 0; i < 4; i++) r.sumar(i / 2, 12.34);
    expect(csv(r).split("\n")[1]).toBe("1,00;12,3"); expect(nombreCon("rodilla", "derecha")).toBe("Rodilla derecha"); expect(nombreCon("codo", "izquierda")).toBe("Codo izquierdo");
});

test("medir otra articulación con lo ya visto, y volver a leer lo guardado", () => {
    const cuerpos = video.map(([t, c]) => ({ t, c })), rodilla = Sesion.de(cuerpos, "rodilla", "auto"), cadera = Sesion.de(cuerpos, "cadera", "auto");
    expect(rodilla.registro.repeticiones).toHaveLength(3); expect(cadera.registro.repeticiones).toHaveLength(3); expect(rodilla.aviso).toBeNull();
    const texto = resumen(nombreCon("rodilla", rodilla.lado), rodilla.registro); expect(leerResumen(texto)).toEqual({ que: nombreCon("rodilla", rodilla.lado), maximo: Math.round(rodilla.registro.maximo!), minimo: Math.round(rodilla.registro.minimo!) }); expect(leerResumen("Rodilla derecha: 87° en una foto")).toBeNull();
});

test("sin nadie a la vista avisa después de medio segundo, no al primer cuadro", () => {
    const s = new Sesion("rodilla", "auto"); s.ver(0, null); expect(s.aviso).toBeNull(); for (let i = 1; i < 6; i++) s.ver(i / 15, null); expect(s.aviso).toBe("nadie"); expect(s.registro.maximo).toBeNull();
});

/** El 25-12-2026, con el equipo saturado, Firefox pasaba más de un segundo sin mirar un cuadro; cada hueco borraba lo anterior y no se anotaba casi nada: 65° en vez de 152°. */
test("con menos de un cuadro por segundo igual anota lo que ve, y lo advierte", () => {
    for (let desde = 0; desde < 17; desde += 4) { const r = Sesion.de(video.filter((_, i) => i % 17 === desde).map(([t, c]) => ({ t, c })), "rodilla", "auto").registro; expect(r.curva.length, `desde ${desde}`).toBeGreaterThanOrEqual(6); expect(r.maximo!).toBeGreaterThan(110); expect(r.pocos).toBe(true); }
});

test("un equipo lento mide lo mismo: cada cuadro cuenta y lo dice si son muy pocos", () => {
    const todo = Sesion.de(video.map(([t, c]) => ({ t, c })), "rodilla", "auto").registro; expect(todo.pocos).toBe(false);
    for (const cada of [2, 3, 5]) for (let desde = 0; desde < cada; desde++) {
        const r = Sesion.de(video.filter((_, i) => i % cada === desde).map(([t, c]) => ({ t, c })), "rodilla", "auto").registro;
        expect(r.repeticiones, `uno de cada ${cada}, desde ${desde}`).toHaveLength(3); expect(Math.abs(r.maximo! - todo.maximo!), `uno de cada ${cada}, desde ${desde}`).toBeLessThan(12); expect(r.pocos).toBe(cada === 5);
    }
});
