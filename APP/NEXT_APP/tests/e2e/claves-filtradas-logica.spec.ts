import { expect, test } from "@playwright/test";
import { consultarFiltracion, huellaSha1, vecesFiltrada } from "../../src/lib/tools/filtradas";

/** «¿Ya se filtró?»: solo viajan los 5 primeros caracteres de la huella SHA-1 (servicio de Have I Been Pwned). */
test("la huella SHA-1 es la conocida, también con tildes (UTF-8)", async () => {
    expect(await huellaSha1("password")).toBe("5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8");
    expect(await huellaSha1("contraseña")).toBe("8C31B65BDECDC9F18B695D7318186FD1FEED690D");
});
test("busca el resto de la huella en la lista que llega, sin confundir líneas parecidas", () => {
    const lista = "003D68EB55068C33ACE09247EE4C639306B:29\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:10434004\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD9:3";
    expect(vecesFiltrada(lista, "1E4C9B93F3F0682250B6CF8331B7EE68FD8")).toBe(10_434_004);
    expect(vecesFiltrada(lista, "1E4C9B93F3F0682250B6CF8331B7EE68FD0")).toBe(0);
    expect(vecesFiltrada("", "1E4C9B93F3F0682250B6CF8331B7EE68FD8")).toBe(0);
});
test("la consulta manda solo el prefijo, sin credenciales ni procedencia, y falla en voz alta si el servicio no responde", async () => {
    const pedidos: { url: string; opciones?: RequestInit }[] = [];
    const falso = (async (url: string, opciones?: RequestInit) => { pedidos.push({ url, opciones }); return new Response("1E4C9B93F3F0682250B6CF8331B7EE68FD8:7"); }) as typeof fetch;
    expect(await consultarFiltracion("password", undefined, falso)).toBe(7);
    expect(pedidos[0]!.url).toBe("https://api.pwnedpasswords.com/range/5BAA6");
    expect(pedidos[0]!.opciones).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer" });
    expect(JSON.stringify(pedidos)).not.toMatch(/password"|1E4C9B/);
    await expect(consultarFiltracion("password", undefined, (async () => new Response("", { status: 503 })) as typeof fetch)).rejects.toThrow();
});
