import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { metadatosSeguros, paisCliente } from "../../src/lib/datos-registro";
import { ipParaUso } from "../../src/lib/ip-uso";

test("lo que manda el navegador queda en pocos datos, cortos y sin anidar", () => {
    const r = metadatosSeguros({ label: "x".repeat(5000), ok: true, n: 3, malo: NaN, hondo: { a: { b: 1 } }, lista: [1, 2], "a b<c>": "v", "": "sin nombre" });
    expect(r).toEqual({ label: "x".repeat(200), ok: true, n: 3, abc: "v" });
    expect(Object.keys(metadatosSeguros(Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`k${i}`, i]))))).toHaveLength(10);
    for (const malo of [null, undefined, "texto", 7, [1, 2], () => 1]) expect(metadatosSeguros(malo)).toEqual({});
    // Una clave «__proto__» no toca el objeto ni a los demás.
    const p = metadatosSeguros(JSON.parse('{"__proto__":"x","constructor":"y"}')); expect(Object.getPrototypeOf(p)).toBe(Object.prototype); expect(({} as Record<string, unknown>).x).toBeUndefined();
});

test("el país sale de la cabecera de Cloudflare y solo si es un país", () => {
    const de = (v?: string) => paisCliente(new Headers(v === undefined ? {} : { "cf-ipcountry": v }));
    expect(de("CL")).toBe("CL"); expect(de("cl")).toBe("CL");
    for (const v of [undefined, "XX", "T1", "", "CHL", "<b>"]) expect(de(v), String(v)).toBeNull();
});

test("la huella de la IP depende de la clave del servidor: con el código público no se puede volver a la dirección", () => {
    const deMemoria = createHash("sha256").update("203.0.113.7" + "salt-for-privacy").digest("hex");
    expect(ipParaUso("203.0.113.7")).not.toContain(deMemoria.slice(0, 16)); expect(deMemoria).not.toContain(ipParaUso("203.0.113.7"));
    expect(ipParaUso("203.0.113.7")).toBe(ipParaUso("203.0.113.7")); expect(ipParaUso("203.0.113.7")).not.toBe(ipParaUso("203.0.113.8"));
});
