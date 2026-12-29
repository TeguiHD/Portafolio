import { expect, test } from "@playwright/test";
import { constants, createSign, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { verificarFirmaJwt } from "../../src/lib/jwt-verificar";
import { generarClave, generarFrase, gruposElegidos, GRUPOS_CLAVE, SEPARADORES_FRASE, type GrupoClave } from "../../src/lib/tools/claves";

const b64 = (x: object) => Buffer.from(JSON.stringify(x)).toString("base64url");
/** Firma con OpenSSL (node:crypto), no con el código que se revisa. */
function firmado(alg: string, llave: ReturnType<typeof generateKeyPairSync>["privateKey"]): [string, string, string] {
    const h = b64({ alg, typ: "JWT" }), p = b64({ sub: "1", jti: randomUUID() }), hash = `sha${alg.slice(2)}`, datos = Buffer.from(`${h}.${p}`);
    const f = alg.startsWith("ES") ? sign(hash, datos, { key: llave as never, dsaEncoding: "ieee-p1363" })
        : alg.startsWith("PS") ? sign(hash, datos, { key: llave as never, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: constants.RSA_PSS_SALTLEN_DIGEST })
        : createSign(hash).update(datos).sign(llave as never);
    return [h, p, f.toString("base64url")];
}

for (const familia of ["RS", "PS", "ES"]) test(`JWT ${familia}: con la clave pública acepta la firma buena y rechaza un dato o una clave cambiados`, async () => {
    for (const bits of ["256", "384", "512"]) {
        const alg = familia + bits, curva = { 256: "P-256", 384: "P-384", 512: "P-521" }[bits]!;
        const par = () => (familia === "ES" ? generateKeyPairSync("ec", { namedCurve: curva }) : generateKeyPairSync("rsa", { modulusLength: 2048 }));
        const { publicKey, privateKey } = par(), t = firmado(alg, privateKey as never), pem = publicKey.export({ type: "spki", format: "pem" }).toString(), jwk = JSON.stringify(publicKey.export({ format: "jwk" }));
        const mira = async (partes: [string, string, string], texto: string) => (await verificarFirmaJwt(partes, { alg }, { tipo: "publica", texto })).estado;
        expect(await mira(t, pem), `${alg} con PEM`).toBe("valida"); expect(await mira(t, jwk), `${alg} con JWK`).toBe("valida");
        expect(await mira([t[0], b64({ sub: "2" }), t[2]], pem), `${alg}: otro contenido`).toBe("invalida");
        expect(await mira(t, par().publicKey.export({ type: "spki", format: "pem" }).toString()), `${alg}: otra clave`).toBe("invalida");
    }
});

test("claves: cada carácter sale con la misma frecuencia, y siempre hay uno de cada grupo", () => {
    const todos = Object.fromEntries(Object.keys(GRUPOS_CLAVE).map((g) => [g, g === "lowercase"])) as Record<GrupoClave, boolean>;
    // Un solo grupo: 26 letras, 260.000 tiradas. Ji cuadrado con 25 grados: pasar de 60 ocurre por azar menos de 1 vez en 10.000.
    const uno = gruposElegidos(todos, false), cuenta = new Map<string, number>(); let n = 0;
    for (let i = 0; i < 4000; i++) for (const c of generarClave(uno, 65)) { cuenta.set(c, (cuenta.get(c) ?? 0) + 1); n++; }
    const espera = n / 26, ji = [...cuenta.values()].reduce((s, v) => s + (v - espera) ** 2 / espera, 0);
    expect(cuenta.size).toBe(26); expect(ji).toBeLessThan(60);
    const varios = gruposElegidos(Object.fromEntries(Object.keys(GRUPOS_CLAVE).map((g) => [g, true])) as Record<GrupoClave, boolean>, true), primeros = new Set<number>();
    for (let i = 0; i < 2000; i++) { const c = generarClave(varios, 12); expect(c).toHaveLength(12); for (const g of varios) expect([...c].some((x) => g.includes(x))).toBe(true); primeros.add(varios.findIndex((g) => g.includes(c[0]!))); }
    expect(primeros.size, "el grupo asegurado no queda siempre en el mismo lugar").toBe(varios.length);
});

test("frases: ninguna palabra sale más de lo que toca", () => {
    const cuenta = new Map<string, number>(), separador = SEPARADORES_FRASE[0]!;
    for (let i = 0; i < 5000; i++) for (const p of generarFrase({ palabras: 6, separador: (separador as { valor: string }).valor as never, mayuscula: false, numero: false }).split((separador as { valor: string }).valor)) cuenta.set(p, (cuenta.get(p) ?? 0) + 1);
    const total = [...cuenta.values()].reduce((a, b) => a + b, 0); expect(total).toBeGreaterThanOrEqual(30_000);
    expect(Math.max(...cuenta.values()) / total).toBeLessThan(0.002);
});
