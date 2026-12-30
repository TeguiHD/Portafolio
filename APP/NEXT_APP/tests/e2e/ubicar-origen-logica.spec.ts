import { expect, test } from "@playwright/test";
import { BUSCADORES, enCommons, huella, lee, pregunta, texto } from "../../src/lib/tools/ubicar/origen";

/* La respuesta es la forma real de Commons para «Moai Rano raraku.jpg» (leída el 30-12-2026), recortada. */
const MOAI = { query: { pages: [{ title: "File:Moai Rano raraku.jpg", imageinfo: [{ user: "Anetode", descriptionurl: "https://commons.wikimedia.org/wiki/File:Moai_Rano_raraku.jpg", extmetadata: { Artist: { value: '<a href="https://en.wikipedia.org/wiki/User:Aurbina" title="en:User:Aurbina">Aurbina</a>' }, LicenseShortName: { value: "Public domain" } } }], coordinates: [{ lat: -27.12638889, lon: -109.28861111 }],
    globalusage: [{ title: "Chili", wiki: "af.wikipedia.org", url: "https://af.wikipedia.org/wiki/Chili", ns: "0" }, { title: "Moai", wiki: "en.wikipedia.org", url: "https://en.wikipedia.org/wiki/Moai", ns: "0" }, { title: "Usuario:Alguien", wiki: "es.wikipedia.org", url: "https://es.wikipedia.org/wiki/Usuario:Alguien", ns: "2" }, { title: "Isla_de_Pascua", wiki: "es.wikipedia.org", url: "https://es.wikipedia.org/wiki/Isla_de_Pascua", ns: "0" }, { title: "Isla_de_Pascua", wiki: "es.wikipedia.org", url: "https://es.wikipedia.org/wiki/Isla_de_Pascua", ns: "0" }] }] } };

test("la huella es el SHA-1 del archivo tal cual", async () => {
    expect(await huella(new Blob(["abc"]))).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
});
test("dice la página, el autor, el lugar y en qué artículos aparece, primero en español", () => {
    const [h] = lee(MOAI);
    expect(h).toMatchObject({ titulo: "Moai Rano raraku", url: "https://commons.wikimedia.org/wiki/File:Moai_Rano_raraku.jpg", autor: "Aurbina", licencia: "Public domain", hayMas: false }); expect(h!.lugar!.lat).toBeCloseTo(-27.126, 3);
    // Sin repetidos ni páginas de usuario.
    expect(h!.usos.map((u) => [u.de, u.titulo])).toEqual([["es", "Isla de Pascua"], ["en", "Moai"], ["af", "Chili"]]);
});
test("lo que escribió un desconocido no trae código ni enlaces a otra parte", () => {
    const malo = structuredClone(MOAI) as typeof MOAI; malo.query.pages[0]!.imageinfo[0]!.extmetadata.Artist.value = '<img src=x onerror=alert(1)>Ana &amp; <b>Luis</b> &#x1F600;'; malo.query.pages[0]!.globalusage[0]!.url = "https://wikipedia.org.malo.cl/";
    (malo.query.pages[0]!.imageinfo[0]!.extmetadata as Record<string, unknown>).LicenseUrl = { value: "javascript:alert(1)" };
    const [h] = lee(malo); expect(h!.autor).toBe("Ana & Luis 😀"); expect(h!.usos.some((u) => u.url.includes("malo"))).toBe(false); expect(h!.licenciaUrl).toBe("");
    const otra = structuredClone(MOAI); otra.query.pages[0]!.imageinfo[0]!.descriptionurl = "javascript:alert(1)"; expect(lee(otra)).toEqual([]); expect(texto("&#99999999;x")).toBe("&#99999999;x");
});
test("sin calce contesta una lista vacía, y si Commons falla lo dice", async () => {
    const con = (cuerpo: unknown, status = 200) => (async () => new Response(JSON.stringify(cuerpo), { status })) as unknown as typeof fetch, s = "a".repeat(40);
    expect(await enCommons(s, con({ batchcomplete: true }))).toEqual([]); for (const raro of [null, {}, { query: {} }, { query: { pages: {} } }]) expect(lee(raro)).toEqual([]);
    await expect(enCommons(s, con({}, 429))).rejects.toThrow("429"); await expect(enCommons(s, con({ error: { code: "maxlag" } }))).rejects.toThrow(); await expect(enCommons("../x", con({}))).rejects.toThrow("huella inválida");
});
test("al preguntar solo viaja la huella, y los buscadores se abren en su portada, sin nada de la foto", () => {
    const u = new URL(pregunta("b".repeat(40))); expect(u.origin).toBe("https://commons.wikimedia.org"); expect(u.searchParams.get("gaisha1")).toBe("b".repeat(40)); expect(u.searchParams.get("origin")).toBe("*");
    for (const b of BUSCADORES) { const u = new URL(b.url); expect(u.protocol, b.n).toBe("https:"); expect(u.search, b.n).toBe(""); }
});
