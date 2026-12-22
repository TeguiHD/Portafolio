import { expect, test } from "@playwright/test";
import { lecturaDelDominio, tiempoTtl, yaLoTienen, type ResumenDns } from "../../src/lib/tools/dns-resumen";
import { analizarDmarc, analizarSpf } from "../../src/lib/tools/dns-correo";

const reg = (...v: string[]) => v.map((value) => ({ value, ttl: null }));
const base: ResumenDns = { modo: "resumen", domain: "ejemplo.cl", resolver: "x", noExiste: false, inversa: null, registros: { A: reg("1.2.3.4"), AAAA: [], CNAME: [], MX: reg("1 aspmx.l.google.com", "5 alt1.aspmx.l.google.com"), NS: reg("ada.ns.cloudflare.com", "bob.ns.cloudflare.com"), TXT: reg("v=spf1 include:_spf.google.com ~all"), CAA: [], SOA: null } };

test("lee quién administra el DNS y quién recibe el correo, sin repetir y sin inventar", () => {
    expect(lecturaDelDominio(base)).toEqual(["El DNS lo administra Cloudflare: los cambios de registros se hacen ahí.", "El correo lo recibe Google Workspace.", "Tiene IPv4, pero no IPv6."]);
    const otro = lecturaDelDominio({ ...base, registros: { ...base.registros, NS: reg("ns1.raro.cl"), MX: reg("10 correo.ejemplo.cl."), TXT: [], AAAA: null } });
    expect(otro).toEqual(["El correo lo recibe correo.ejemplo.cl.", "Recibe correo, pero no tiene SPF: sus mensajes pueden caer en spam. Revísalo en «Correo»."]);
    expect(lecturaDelDominio({ ...base, registros: { ...base.registros, MX: reg("0 ") } })).toContain("Declara que no recibe correo (MX nulo).");
    // Un nombre que solo contiene «google.com» no es de Google.
    expect(lecturaDelDominio({ ...base, registros: { ...base.registros, MX: reg("10 google.com.estafa.cl") } }).join()).not.toContain("Google Workspace");
    expect(lecturaDelDominio({ ...base, noExiste: true })).toHaveLength(1);
});
test("cuenta los resolvedores que ya tienen el valor nuevo", () => {
    const nodos = [{ status: "success", records: reg("1.2.3.4") }, { status: "success", records: reg("5.6.7.8", "1.2.3.4") }, { status: "success", records: reg("9.9.9.9") }, { status: "error", records: [] }];
    expect(yaLoTienen(nodos, " 1.2.3.4 ")).toBe(2);
    expect(yaLoTienen(nodos, "1.2.3")).toBe(0);
    expect(yaLoTienen(nodos, "")).toBe(0);
    expect(yaLoTienen([{ status: "success", records: reg("10 Mail.Ejemplo.cl.") }], "mail.ejemplo.cl")).toBe(1);
    expect(yaLoTienen([{ status: "success", records: reg("v=spf1 include:_spf.google.com ~all") }], '"v=spf1  include:_spf.google.com ~all"')).toBe(1);
    expect([30, 300, 3600, 86_400, 172_800].map(tiempoTtl)).toEqual(["30 s", "5 min", "1 h", "1 día", "2 días"]);
});
test("spf y dmarc: cuenta las consultas de los include y avisa los dos registros a la vez", async () => {
    const zona: Record<string, string[]> = { "_spf.a.cl": ["v=spf1 include:_spf.b.cl a mx -all"], "_spf.b.cl": ["v=spf1 ip4:1.2.3.0/24 -all"] };
    const leer = async (n: string) => zona[n] ?? [];
    const spf = await analizarSpf("ejemplo.cl", ["v=spf1 include:_spf.a.cl ~all", "otra-cosa=1"], leer);
    expect(spf.estado).toBe("ok");
    expect(spf.consultas.total).toBe(4); // include + (include, a, mx)
    expect((await analizarSpf("ejemplo.cl", ["v=spf1 -all", "v=spf1 ~all"], leer)).estado).toBe("varios");
    expect((await analizarSpf("ejemplo.cl", [], leer)).estado).toBe("sin-registro");
    expect((await analizarSpf("ejemplo.cl", null, leer)).estado).toBe("error-consulta");
    expect(analizarDmarc("ejemplo.cl", ["v=DMARC1; p=reject; rua=mailto:d@ejemplo.cl"]).estado).toBe("ok");
    expect(analizarDmarc("ejemplo.cl", []).estado).toBe("sin-registro");
});
