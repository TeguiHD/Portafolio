import { expect, test } from "@playwright/test";
import { recuerdo } from "../../src/modules/pulse/lib/recuerdo";

/** Un titular que no salió fiel se quedaba en inglés hasta reiniciar el servidor: Redis lo olvidaba a las seis horas y la memoria no. */
test("lo que se guarda con plazo se olvida solo, y lo demás queda", () => {
    const r = recuerdo<{ t: string }>(); r.guarda("bueno", { t: "Llega X" }); r.guarda("fallido", { t: "" }, 3_600, 1_000_000);
    expect(r.lee("fallido", 1_000_000 + 3_599_000)).toEqual({ t: "" }); expect(r.lee("fallido", 1_000_000 + 3_600_000)).toBeUndefined();
    expect(r.lee("bueno", Number.MAX_SAFE_INTEGER)).toEqual({ t: "Llega X" }); expect(r.lee("nunca")).toBeUndefined();
});

test("al llenarse sale lo más antiguo, no lo recién puesto", () => {
    const r = recuerdo<number>(3); for (let i = 0; i < 3; i++) r.guarda(String(i), i); expect(r.lee("0")).toBe(0);
    r.guarda("3", 3); expect([0, 1, 2, 3].map((i) => r.lee(String(i)))).toEqual([undefined, 1, 2, 3]);
});
