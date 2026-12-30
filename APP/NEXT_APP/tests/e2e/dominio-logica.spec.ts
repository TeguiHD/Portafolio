import { expect, test } from "@playwright/test";
import { MAX_PARECIDOS, parecidos, partirDominio } from "../../src/lib/tools/dominio-parecidos";
import { resumirCorreo, type DatosDominio } from "../../src/lib/tools/dominio-correo";
import { busquedasDe } from "../../src/lib/tools/dominio-buscar";
import { cargarServidor, redisFalso } from "./servidor-de-prueba";
import { MAX_CONSULTAS, revisarDominio, type Preguntas } from "../../src/lib/tools/dominio-revision";

const lista = (d: string) => parecidos(d).map((p) => p.dominio);

test("separa el nombre de su terminación, también en las de dos partes", () => {
    expect(partirDominio("www.ejemplo.cl")).toEqual({ nombre: "ejemplo", sufijo: "cl", dominio: "ejemplo.cl" });
    expect(partirDominio("tienda.ejemplo.com.ar")).toEqual({ nombre: "ejemplo", sufijo: "com.ar", dominio: "ejemplo.com.ar" });
    expect(partirDominio("www.municipio.gob.cl")).toEqual({ nombre: "municipio", sufijo: "gob.cl", dominio: "municipio.gob.cl" });
    for (const malo of ["cl", "com.ar", "", "1.2.3.4", "localhost"]) expect(partirDominio(malo), malo).toBeNull();
});
test("propone los parecidos que se usan para confundir, con su motivo", () => {
    const l = lista("floresdyd.cl");
    for (const d of ["floresdyd.com", "flores-dyd.cl", "florsdyd.cl", "fl0resdyd.cl", "folresdyd.cl", "floresdydd.cl"]) expect(l, d).toContain(d);
    expect(parecidos("floresdyd.cl").find((p) => p.dominio === "floresdyd.com")?.motivo).toBe("otra terminación");
    expect(lista("banco-uno.cl")).toContain("bancouno.cl");
    expect(lista("mercado.cl")).toContain("rnercado.cl");
});
test("nunca repite, nunca incluye el propio y solo da nombres que se pueden inscribir", () => {
    for (const d of ["a.cl", "ab.cl", "x-y.cl", "xn--diseo-pta.cl", "un-nombre-muy-largo-para-una-empresa-que-vende-de-todo-en-chile-si.cl", "ejemplo.cl", "municipio.gob.cl"]) {
        const l = lista(d);
        expect(new Set(l).size, d).toBe(l.length); expect(l, d).not.toContain(d); expect(l.length, d).toBeLessThanOrEqual(MAX_PARECIDOS);
        for (const p of l) expect(p, d).toMatch(/^(?!-)[a-z0-9-]{1,63}(?<!-)\.[a-z]{2,}(\.[a-z]{2,})?$/);
    }
    // Un nombre de una o dos letras se parece a todos: ahí solo vale cambiar la terminación.
    expect(parecidos("ab.cl").every((p) => p.motivo === "otra terminación")).toBe(true);
});

const base: DatosDominio = { dominio: "ejemplo.cl", recibeCorreo: true, spf: { hay: true, cierre: "-all", multiple: false }, dmarc: { hay: true, politica: "reject" }, dkim: ["google"], dnssec: true };
const estado = (d: Partial<DatosDominio>) => Object.fromEntries(resumirCorreo({ ...base, ...d }).filas.map((f) => [f.id, f.estado]));
test("dice si pueden mandar correos en tu nombre solo con lo que se pudo leer", () => {
    expect(resumirCorreo(base).respuesta).toBe("protegido");
    expect(resumirCorreo({ ...base, dmarc: { hay: true, politica: "none" } }).respuesta).toBe("a medias");
    expect(resumirCorreo({ ...base, dmarc: { hay: false, politica: null } }).respuesta).toBe("abierto");
    expect(resumirCorreo({ ...base, dmarc: null }).respuesta).toBe("no se sabe");
    expect(estado({ spf: null, dnssec: null, dkim: null })).toMatchObject({ spf: "sin datos", dnssec: "sin datos", dkim: "sin datos" });
    // DKIM solo se encuentra adivinando su nombre: no hallarla no es no tenerla.
    const sin = resumirCorreo({ ...base, dkim: [] }).filas.find((f) => f.id === "dkim")!;
    expect(sin.estado).toBe("no hallada"); expect(sin.texto).not.toMatch(/no tiene/i);
});
test("un dominio que no recibe correo también se puede suplantar", () => {
    expect(resumirCorreo({ ...base, recibeCorreo: false, spf: { hay: false, cierre: null, multiple: false }, dmarc: { hay: false, politica: null } }).respuesta).toBe("abierto");
});
test("las líneas para copiar son inofensivas de partida y nunca pisan un SPF que ya existe", () => {
    const nuevas = resumirCorreo({ ...base, spf: { hay: false, cierre: null, multiple: false }, dmarc: { hay: false, politica: null } }).lineas;
    expect(nuevas.find((l) => l.nombre === "_dmarc.ejemplo.cl")?.valor).toMatch(/^v=DMARC1; p=none; rua=mailto:/);
    expect(nuevas.some((l) => l.valor.startsWith("v=spf1"))).toBe(false);
    const sinCorreo = resumirCorreo({ ...base, recibeCorreo: false, spf: { hay: false, cierre: null, multiple: false }, dmarc: { hay: false, politica: null } }).lineas;
    expect(sinCorreo.map((l) => l.valor)).toEqual(["v=spf1 -all", "v=DMARC1; p=reject"]);
    expect(resumirCorreo(base).lineas).toEqual([]);
});

/** Un DNS de mentira: lo que no está escrito no existe; `falla` no contesta. */
function dns(zona: Record<string, string[]>, falla: RegExp = /^$/) {
    let n = 0; const lee = (t: string) => async (nombre: string) => { n++; const k = `${t} ${nombre}`; return falla.test(k) ? null : (zona[k] ?? []); };
    return { preguntas: { txt: lee("TXT"), mx: lee("MX"), ns: lee("NS"), ds: lee("DS") } satisfies Preguntas, cuantas: () => n };
}
const zona = { "NS ejemplo.cl": ["a.ns.cl", "b.ns.cl"], "MX ejemplo.cl": ["correo.ejemplo.cl"], "TXT ejemplo.cl": ["otra=cosa", "v=spf1 redirect=_spf.ejemplo.cl"], "TXT _spf.ejemplo.cl": ["v=spf1 ip4:1.2.3.4 -all"], "TXT _dmarc.ejemplo.cl": ["v=DMARC1; p=Quarantine"], "TXT google._domainkey.ejemplo.cl": ["v=DKIM1; k=rsa; p=MIIB"], "TXT default._domainkey.ejemplo.cl": ["v=DKIM1; p="], "DS ejemplo.cl": ["1 13 2 AA"], "NS ejemplo.com": ["x.otra.com"], "NS ejmplo.cl": ["B.ns.cl.", "a.ns.cl"] };
test("junta las respuestas del DNS y cuenta los parecidos que existen", async () => {
    const f = dns(zona), r = await revisarDominio("ejemplo.cl", f.preguntas);
    expect(r).toMatchObject({ existe: true, dominio: "ejemplo.cl", correo: { respuesta: "protegido" }, sinRespuesta: 0 });
    expect(Object.fromEntries(r.correo!.filas.map((x) => [x.id, x.estado]))).toEqual({ dmarc: "bien", spf: "bien", dkim: "bien", dnssec: "bien" });
    expect(r.parecidos).toEqual([{ dominio: "ejemplo.com", motivo: "otra terminación", mismosServidores: false }, { dominio: "ejmplo.cl", motivo: "falta una letra", mismosServidores: true }]);
    expect(f.cuantas()).toBeLessThanOrEqual(MAX_CONSULTAS);
});
test("lo que no contesta se cuenta aparte y no pasa por «no tiene» ni por «no existe»", async () => {
    const r = await revisarDominio("ejemplo.cl", dns(zona, /^(TXT _dmarc|DS|NS ejemplo\.com|MX)/).preguntas);
    expect(r.correo!.respuesta).toBe("no se sabe"); expect(r.correo!.filas.find((x) => x.id === "dnssec")!.estado).toBe("sin datos");
    expect(r.sinRespuesta).toBe(1); expect(r.parecidos.map((x) => x.dominio)).toEqual(["ejmplo.cl"]);
    expect((await revisarDominio("ejemplo.cl", dns({}, /./).preguntas)).existe).toBeNull();
    expect(await revisarDominio("ejemplo.cl", dns({}).preguntas)).toMatchObject({ existe: false, correo: null });
});
test("un SPF o un DMARC repetidos no protegen", async () => {
    const r = await revisarDominio("ejemplo.cl", dns({ ...zona, "TXT ejemplo.cl": ["v=spf1 -all", "v=spf1 ~all"], "TXT _dmarc.ejemplo.cl": ["v=DMARC1; p=reject", "v=DMARC1; p=none"] }).preguntas);
    expect(r.correo!.respuesta).toBe("abierto"); expect(r.correo!.filas.slice(0, 2).map((x) => x.estado)).toEqual(["a medias", "a medias"]);
});

test("la ruta rechaza lo que no es un dominio, no repite preguntas y pone un tope por visitante", async () => {
    const redis = redisFalso(); let vueltas = 0;
    const { POST } = await cargarServidor<{ POST: (r: Request) => Promise<Response> }>("src/app/api/tools/dominio/route.ts", { "@/lib/redis": redis.modulo, "@/lib/tools/dominio-dns.server": { preguntasDns: () => { vueltas++; return { preguntas: dns(zona).preguntas, cierra: () => undefined, cuantas: () => 0 }; } } });
    const pide = (dominio: unknown, ip = "203.0.113.7") => POST(new Request("https://x.cl/api/tools/dominio", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip, "x-real-ip": ip, "x-forwarded-for": ip }, body: JSON.stringify({ dominio }) }));
    for (const malo of ["", "localhost", "10.0.0.1", "cl", { a: 1 }]) expect((await pide(malo, "203.0.113.9")).status, String(malo)).toBe(400);
    const r = await pide("https://www.Ejemplo.cl/contacto?x=1"); expect(r.status).toBe(200); expect((await r.json()).dominio).toBe("ejemplo.cl");
    await pide("ejemplo.cl"); expect(vueltas, "la segunda sale de la memoria").toBe(1);
    const estados: number[] = []; for (let i = 0; i < 6; i++) estados.push((await pide("ejemplo.cl")).status);
    expect(estados).toEqual([200, 200, 200, 200, 429, 429]);
    expect([...redis.cuentas.keys()].join(), "la IP no queda escrita").not.toContain("203.0.113");
});
test("las búsquedas en Google llevan solo un dominio: nada que cambie la consulta", () => {
    const l = busquedasDe("ñandú.cl"); expect(l.length).toBe(4); for (const b of l) expect(new URL(b.url).origin).toBe("https://www.google.com");
    for (const x of ["", "a", "ejemplo.cl OR site:otro.cl", 'x".cl', "ejemplo.cl)", "-ejemplo.cl", "a".repeat(260)]) expect(busquedasDe(x), x).toEqual([]);
});
