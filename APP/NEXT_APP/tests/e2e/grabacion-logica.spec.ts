import { expect, test } from "@playwright/test";
import { curva, espectro, FS, pasoDe, seInforma, sonido } from "../../src/lib/tools/grabacion/doppler";
import { aLaMitad } from "../../src/lib/tools/grabacion/escucha";
import { avion, ruido } from "./avion-de-prueba";

test("un avión inventado sale con su velocidad y su distancia", () => {
    for (const [V, R, f0] of [[65, 300, 90], [90, 600, 120], [45, 180, 75]] as const) {
        const p = pasoDe(avion({ V, R, f0, dura: 60, tc: 28, hz: FS }))!;
        expect(seInforma(p), `${V} m/s a ${R} m`).toBe(true);
        expect(Math.abs(p.V / V - 1), `velocidad ${V}: ${p.V}`).toBeLessThan(.08); expect(Math.abs(p.R / R - 1), `distancia ${R}: ${p.R}`).toBeLessThan(.15); expect(Math.abs(p.tc - 28)).toBeLessThan(1.5);
    }
});
test("ni el ruido, ni un motor quieto, ni el mismo avión al revés se informan", () => {
    const x = avion({ V: 65, R: 300, f0: 90, dura: 60, tc: 28, hz: FS }), quieto = ruido(60 * FS, 5).map((v, i) => v + .2 * Math.sin((2 * Math.PI * 90 * i) / FS));
    for (const [que, y] of [["ruido", ruido(60 * FS, 3)], ["quieto", quieto], ["al revés", x.slice().reverse()]] as const) { const p = pasoDe(y); expect(!!p && seInforma(p), que).toBe(false); }
    expect(pasoDe(new Float32Array(11 * FS))).toBeNull();
});
test("bajar a la mitad conserva lo grave y no deja que lo agudo aparezca como grave", () => {
    const tono = (f: number) => Float32Array.from({ length: 8000 }, (_, i) => Math.sin((2 * Math.PI * f * i) / 8000)), fuerza = (x: Float32Array) => Math.sqrt(x.slice(200, 3800).reduce((s, v) => s + v * v, 0) / 3600);
    for (const f of [60, 400, 1200, 1500]) expect(fuerza(aLaMitad(tono(f))), `${f} Hz`).toBeGreaterThan(.68);
    for (const f of [2400, 3000, 3800]) expect(fuerza(aLaMitad(tono(f))), `${f} Hz`).toBeLessThan(.01);
});
test("el tono baja al pasar, y el dibujo pone lo fuerte donde dice la curva", () => {
    const c = sonido(15); expect(curva(-20, 65, 300 / 65, c)[0]).toBeGreaterThan(.15); expect(Math.abs(curva(0, 65, 300 / 65, c)[0])).toBeLessThan(.02); expect(curva(20, 65, 300 / 65, c)[0]).toBeLessThan(-.13);
    const e = espectro(avion({ V: 65, R: 300, f0: 90, dura: 60, tc: 28, hz: FS }), 90); let en = 0, fuera = 0, n = 0;
    for (let t = 60; t < 160; t++) { const s = curva(e.t0 + t * e.dt - 28, 65, 300 / 65, c)[0], y = Math.round(((Math.log(90) + s - e.de) / (e.a - e.de)) * e.alto); if (y < 3 || y > e.alto - 30) continue; n++; en += Math.max(e.px[t * e.alto + y - 1]!, e.px[t * e.alto + y]!, e.px[t * e.alto + y + 1]!); fuera += e.px[t * e.alto + y + 24]!; }
    expect(n).toBeGreaterThan(80); expect(en / n).toBeGreaterThan(3 * (fuera / n));
});
