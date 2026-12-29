import { expect, test } from "@playwright/test";
import { DESTINOS } from "../../src/lib/destinos";

/** Compartir desde el computador: el título y la dirección llegan enteros, también con signos que en una dirección significan otra cosa. */
test("cada destino recibe el título y la dirección sin romperse", () => {
    const titulo = "¿Lluvia & viento? 50 % más #1", url = "https://devnico.cl/mapa#ver=lluvia&en=-33.4,-70.6";
    const lleva: Record<string, (u: URL) => (string | null)[]> = {
        whatsapp: (u) => [u.searchParams.get("text")], gmail: (u) => [u.searchParams.get("su"), u.searchParams.get("body")], correo: (u) => [u.searchParams.get("subject"), u.searchParams.get("body")],
        linkedin: (u) => [u.searchParams.get("url")], facebook: (u) => [u.searchParams.get("u")], x: (u) => [u.searchParams.get("text"), u.searchParams.get("url")], telegram: (u) => [u.searchParams.get("text"), u.searchParams.get("url")],
    };
    const solo: Record<string, string[]> = { whatsapp: [`${titulo} ${url}`], linkedin: [url], facebook: [url] };
    for (const d of DESTINOS) {
        const u = new URL(d.href(titulo, url)); expect(u.protocol, d.id).toMatch(/^(https|mailto):$/); expect(lleva[d.id]!(u), d.id).toEqual(solo[d.id] ?? [titulo, url]);
        expect(d.href(titulo, url), "un + en un correo se lee como un +, no como un espacio").not.toContain("+");
    }
    expect(Object.keys(lleva).sort()).toEqual(DESTINOS.map((d) => d.id).sort());
});
