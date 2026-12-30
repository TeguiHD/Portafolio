import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { leerContenedores, presion, resumir, tiemposCpu, usoCpu, veredicto, type Muestra } from "../../src/lib/maquina";
import { BaseIp, bytesDeIp } from "../../src/lib/mmdb";
import { nombreOrigen } from "../../src/lib/origen-visita";
import { nombreAccion } from "../../src/modules/admin/visitas/nombres";
import { esUso } from "../../src/lib/usos";
import { filaDeVisita } from "../../src/modules/medidas/fila";
import { MAX_SUCESOS, cabeceraReserva, deAgente, esDeCentroDeDatos, esNumeroDeVista, esRobot, etiquetaLimpia, familiaDe, guardaTexto, ipRecortada, leerCierre, seMide } from "../../src/modules/medidas/reglas";

const VISTA = "0f9b1f52-6d3e-4c1a-9b7e-2f6a1d3c5e70";
const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36";
const FIREFOX = "Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

test.describe("Qué se mide de una visita", () => {
    test("las zonas privadas y las direcciones con clave no se miden", () => {
        for (const r of ["/admin", "/admin/analytics", "/acceso", "/cotizacion/abc", "/aprobar/x", "/amigo-secreto/yo", "/api/health", "/investigacion/senales"]) expect(seMide(r), r).toBe(false);
        for (const r of ["/", "/juegos/dudo", "/investigacion/aprende", "/administrar"]) expect(seMide(r), r).toBe(true);
        // Lo que se guarda después es un enlace en el panel: «//otro-sitio» y las barras invertidas llevarían afuera.
        for (const r of ["//otro-sitio.com", "//otro-sitio.com/juegos", "/\\otro-sitio.com", "/juegos\\x", "/a\tb", "https://otro-sitio.com", "javascript:alert(1)", ""]) expect(seMide(r), r).toBe(false);
    });
    test("cada ruta sabe de qué familia es", () => {
        expect(familiaDe("/")).toEqual({ familia: "portada", slug: "" });
        expect(familiaDe("/juegos/taca-taca")).toEqual({ familia: "juego", slug: "taca-taca" });
        expect(familiaDe("/herramientas/qr")).toEqual({ familia: "herramienta", slug: "qr" });
        expect(familiaDe("/ia/voz").familia).toBe("ia");
        expect(familiaDe("/juegos")).toEqual({ familia: "otra", slug: "juegos" });
    });
    test("el texto de un botón solo se guarda donde lo escribí yo, y nunca si parece un dato de alguien", () => {
        expect(guardaTexto("/")).toBe(true); expect(guardaTexto("/servicios")).toBe(true);
        for (const r of ["/herramientas/qr", "/juegos/carioca", "/ia/voz"]) expect(guardaTexto(r), r).toBe(false);
        expect(etiquetaLimpia("  Ver\n proyectos ")).toBe("Ver proyectos");
        for (const t of ["ana@correo.cl", "Llama al +56 9 1234 5678", "12.345.678-9", "26° 04:16 Tiempo en Iquique: Mayormente despejado.", "", 7]) expect(etiquetaLimpia(t), String(t)).toBeUndefined();
    });
    test("lo que llega se recorta y lo que no calza se descarta", () => {
        const c = leerCierre({
            vista: VISTA, segundos: 99_999, hondura: 140, tramos: { portada: 12.4, "<script>": 3, historia: "x" },
            sucesos: [
                { t: "toque", o: "#hablemos>a:nth-of-type(1)", e: "Hablemos", x: 1.4, y: 0.5 }, { t: "toque", o: "div[onclick]" }, { t: "otra", o: "main" }, { t: "3d", o: "casa:techo" }, { t: "3d", o: "<b>" }, null,
            ],
        }, "/")!;
        expect(c.segundos).toBe(7200); expect(c.hondura).toBe(100);
        expect(c.tramos).toEqual({ portada: 12 });
        expect(c.sucesos).toEqual([{ t: "toque", o: "#hablemos>a:nth-of-type(1)", e: "Hablemos", x: 1, y: 0.5 }, { t: "3d", o: "casa:techo" }]);
        expect(leerCierre({ vista: "1 OR 1=1" }, "/")).toBeNull();
        expect(leerCierre({ vista: VISTA, sucesos: Array.from({ length: 500 }, () => ({ t: "juego", o: "dudo" })) }, "/juegos/dudo")!.sucesos).toHaveLength(MAX_SUCESOS);
    });
    test("en una herramienta el texto del botón se bota aunque el navegador lo mande", () => {
        expect(leerCierre({ vista: VISTA, sucesos: [{ t: "toque", o: "main>button:nth-of-type(1)", e: "contrato de Ana.pdf" }] }, "/herramientas/pdf")!.sucesos[0]).toEqual({ t: "toque", o: "main>button:nth-of-type(1)" });
    });
    test("el número de vista es un UUID al azar y nada más", () => {
        expect(esNumeroDeVista(VISTA)).toBe(true); expect(esNumeroDeVista(crypto.randomUUID())).toBe(true);
        expect(esNumeroDeVista("0f9b1f52-6d3e-1c1a-9b7e-2f6a1d3c5e70")).toBe(false); expect(esNumeroDeVista(null)).toBe(false);
    });
});

test.describe("Quién visita", () => {
    test("robots y vistas previas no son personas", () => {
        for (const ua of [undefined, "", "curl/8.9", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", `${ANDROID} Chrome-Lighthouse`, "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36", "Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/150.0", "WhatsApp/2.23.20.0 A"]) expect(esRobot(ua), String(ua)).toBe(true);
        for (const ua of [ANDROID, FIREFOX, MAC]) expect(esRobot(ua), ua).toBe(false);
    });

    test("un servidor en la nube no es una persona, aunque diga ser un iPhone; un proveedor de internet y una VPN sí pueden serlo", () => {
        for (const red of ["Amazon.com, Inc.", "Amazon Data Services Ireland Ltd", "Amazon Technologies Inc.", "Google LLC", "Google Cloud EMEA Ltd", "Microsoft Corporation", "DigitalOcean, LLC", "Hetzner Online GmbH", "OVH SAS", "Contabo GmbH", "SCALEWAY S.A.S.", "The Constant Company, LLC", "Alibaba (US) Technology Co., Ltd.", "Tencent Cloud Computing (Beijing) Co., Ltd", "Hostinger International Limited", "Oracle Corporation"])
            expect(esDeCentroDeDatos(red), red).toBe(true);
        // Nombres reales de la base que se parecen: internet para casas en Brasil, la fibra de Google, las VPN y el relevo privado de Apple.
        for (const red of [null, undefined, "", "TELEFÓNICA CHILE S.A.", "ENTEL CHILE S.A.", "AMAZONET TELECOMUNICACOES LTDA", "AMAZON TELECOM LTDA", "AMAZON+ SERVICOS DE INTERNET LTDA", "Google Fiber Inc.", "Google Access LLC", "GOVH SAS", "Cloudflare, Inc.", "Akamai Technologies, Inc.", "Fastly, Inc.", "Datacamp Limited", "M247 Europe SRL", "Banco da Amazonia S/A"])
            expect(esDeCentroDeDatos(red), String(red)).toBe(false);
    });
    test("aparato, navegador y sistema", () => {
        expect(deAgente(ANDROID)).toEqual({ equipo: "celular", navegador: "Chrome", sistema: "Android" });
        expect(deAgente(FIREFOX)).toEqual({ equipo: "computador", navegador: "Firefox", sistema: "Linux" });
        expect(deAgente(MAC)).toEqual({ equipo: "computador", navegador: "Safari", sistema: "macOS" });
        // Un iPad se presenta como Mac: solo lo delata la pantalla táctil.
        expect(deAgente(MAC, true)).toEqual({ equipo: "tableta", navegador: "Safari", sistema: "iPadOS" });
        expect(deAgente("Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36").equipo).toBe("tele");
        expect(deAgente(`${ANDROID} Edg/150.0`).navegador).toBe("Edge");
    });
    test("de la IP queda la red, no el equipo", () => {
        expect(ipRecortada("190.20.30.40")).toBe("190.20.30.x"); expect(ipRecortada("::ffff:190.20.30.40")).toBe("190.20.30.x");
        expect(ipRecortada("2800:300:6a10:1b2c:1:2:3:4")).toBe("2800:300:6a10::"); expect(ipRecortada("2800::1")).toBe("2800:0:0::");
        expect(ipRecortada("no es una ip")).toBeUndefined();
    });
});

/** Una base MaxMind de juguete: 200.0.0.0/8 es Chile y 10.0.0.0/8 no está. */
function baseDePrueba(bits: 24 | 28 | 32): Buffer {
    const texto = (s: string) => Buffer.concat([Buffer.from([0x40 + Buffer.byteLength(s)]), Buffer.from(s)]), mapa = (o: [string, Buffer][]) => Buffer.concat([Buffer.from([0xe0 + o.length]), ...o.flatMap(([k, v]) => [texto(k), v])]);
    const numero = (tipo: number, n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return Buffer.concat([tipo > 7 ? Buffer.from([4, tipo - 7]) : Buffer.from([(tipo << 5) + 4]), b]); };
    const chile = texto("CL"), pais = mapa([["iso_code", Buffer.from([0x20, 0])]]), datos = Buffer.concat([chile, mapa([["country", pais], ["city", mapa([["names", mapa([["es", texto("Ñuñoa")]])]])]])]);
    // Un nodo por bit de 200 (11001000); el lado que no calza apunta a «no está» (= cantidad de nodos).
    const NODOS = 8, camino = [1, 1, 0, 0, 1, 0, 0, 0], hoja = NODOS + 16 + chile.length;
    const arbol = Buffer.concat(camino.map((b, i) => {
        const sigue = i === 7 ? hoja : i + 1, [izq, der] = b ? [NODOS, sigue] : [sigue, NODOS], n = Buffer.alloc(bits / 4);
        if (bits === 24) { n.writeUIntBE(izq!, 0, 3); n.writeUIntBE(der!, 3, 3); }
        else if (bits === 32) { n.writeUInt32BE(izq!, 0); n.writeUInt32BE(der!, 4); }
        else { n.writeUIntBE(izq! & 0xffffff, 0, 3); n[3] = ((izq! >> 24) << 4) | (der! >> 24); n.writeUIntBE(der! & 0xffffff, 4, 3); }
        return n;
    }));
    const meta = mapa([["node_count", numero(6, NODOS)], ["record_size", numero(5, bits)], ["ip_version", numero(5, 4)], ["build_epoch", numero(9, 1_766_000_000)]]);
    return Buffer.concat([arbol, Buffer.alloc(16), datos, Buffer.from("\xab\xcd\xefMaxMind.com", "latin1"), meta]);
}

test.describe("La base de ubicaciones", () => {
    for (const bits of [24, 28, 32] as const) test(`se lee con nodos de ${bits} bits`, () => {
        const d = mkdtempSync(join(tmpdir(), "mmdb-"));
        try {
            writeFileSync(join(d, "x.mmdb"), baseDePrueba(bits));
            const b = new BaseIp(join(d, "x.mmdb"));
            expect(b.buscar("200.1.2.3")).toEqual({ country: { iso_code: "CL" }, city: { names: { es: "Ñuñoa" } } });
            expect(b.buscar("10.0.0.1")).toBeNull(); expect(b.buscar("2800:300::1")).toBeNull(); expect(b.buscar("nada")).toBeNull();
            expect(b.hecha.getTime()).toBe(1_766_000_000_000);
            b.cerrar();
        } finally { rmSync(d, { recursive: true }); }
    });
    test("un archivo cualquiera no pasa por base", () => {
        const d = mkdtempSync(join(tmpdir(), "mmdb-"));
        try { writeFileSync(join(d, "x.mmdb"), "hola"); expect(() => new BaseIp(join(d, "x.mmdb"))).toThrow("no es una base"); } finally { rmSync(d, { recursive: true }); }
    });
    test("las direcciones se leen en sus formas válidas", () => {
        expect([...bytesDeIp("190.20.30.40")!]).toEqual([190, 20, 30, 40]);
        expect(bytesDeIp("::1")!.at(-1)).toBe(1); expect(bytesDeIp("2800:300::")!.subarray(0, 4).toString("hex")).toBe("28000300");
        for (const x of ["256.1.1.1", "1.2.3", "1::2::3", "1:2:3:4:5:6:7", "1:2:3:4:5:6:7:8:9", "12345::"]) expect(bytesDeIp(x), x).toBeNull();
    });
});

const SANA = { cpu: 12, memoria: 48, esperaCpu: 0.4, esperaMem: 0, esperaDisco: 0.1, sitio: 40 };
test.describe("Qué tan cargada está la máquina", () => {
    test("un procesador ocupado que no hace esperar a nadie no es saturación", () => {
        expect(veredicto(SANA)).toMatchObject({ nivel: "holgada", que: null });
        expect(veredicto({ ...SANA, cpu: 97 }).nivel).toBe("exigida");
        expect(veredicto({ ...SANA, cpu: 60, esperaCpu: 55 })).toMatchObject({ nivel: "saturada", que: "cpu" });
    });
    test("la falta de memoria manda sobre lo demás", () => {
        expect(veredicto({ ...SANA, esperaMem: 20, esperaCpu: 80 }).que).toBe("memoria");
        expect(veredicto({ ...SANA, memoria: 88 })).toMatchObject({ nivel: "exigida", que: "memoria" });
        expect(veredicto({ ...SANA, sitio: 96 })).toMatchObject({ nivel: "saturada", que: "sitio" });
    });
    test("se leen los archivos del sistema, o cero si no están", () => {
        expect(presion("some avg10=1.50 avg60=3.25 avg300=0.80 total=1\nfull avg10=0.00 avg60=9.99 avg300=0.00 total=0")).toBe(3.25); expect(presion(null)).toBe(0);
        const a = tiemposCpu("cpu  100 0 100 700 100 0 0 0 0 0\ncpu0 1 1 1 1 1")!, b = tiemposCpu("cpu  150 0 150 1000 200 0 0 0 0 0")!;
        expect(a).toEqual({ ocupado: 200, total: 1000 }); expect(usoCpu(a, b)).toBeCloseTo(20); expect(usoCpu(b, a)).toBe(0); expect(tiemposCpu("nada")).toBeNull();
    });
    test("cinco minutos se guardan como uno: promedios, y el máximo del procesador", () => {
        const m = (cpu: number, baseMs: number | null): Muestra => ({ momento: new Date(cpu), ...SANA, cpu, cpuMax: cpu, disco: 40, baseMs });
        expect(resumir([m(10, 2), m(30, null), m(80, 4)])).toMatchObject({ cpu: 40, cpuMax: 80, baseMs: 3, momento: new Date(80) }); expect(resumir([])).toBeNull();
    });
    test("el uso por contenedor caduca a los diez minutos", () => {
        const t = (fecha: string) => JSON.stringify({ fecha, contenedores: [{ nombre: "portfolio_web", memoria: 3e8, tope: 6.7e8, cpu: 4.2, estado: "healthy", reinicios: 0 }, { nombre: "x", memoria: 1, tope: 0, cpu: -3, estado: "exited", reinicios: 2 }] }), ahora = Date.parse("2026-12-24T12:00:00Z");
        const [a, b] = leerContenedores(t("2026-12-24T11:59:00Z"), ahora);
        expect(a).toMatchObject({ nombre: "portfolio_web", tope: 6.7e8 }); expect(b).toMatchObject({ tope: null, cpu: 0, reinicios: 2 });
        expect(leerContenedores(t("2026-12-24T11:40:00Z"), ahora)).toEqual([]); expect(leerContenedores("{", ahora)).toEqual([]);
    });
});

test.describe("Lo que promete la página de privacidad", () => {
    const LUGAR = { pais: "CL", region: "Tarapacá", ciudad: "Iquique", red: "Entel" }, CUERPO = { type: "pageview", path: "/juegos?utm_source=x", vista: VISTA, visita: VISTA, vuelve: true, ancho: 390, tactil: true };
    const visita = (reserva: boolean) => filaDeVisita({ path: "/juegos?utm_source=x", ua: ANDROID, robot: false, reserva, origen: "https://www.google.com", huella: "abc", ipCorta: "190.1.2.x", lugar: LUGAR, cuerpo: CUERPO });

    test("con «No rastrear» se guarda la página, el país y el tipo de equipo, y nada más", () => {
        expect(visita(true)).toEqual({ path: "/juegos", robot: false, country: "CL", equipo: "celular" });
    });
    test("sin pedir reserva sigue quedando lo de siempre", () => {
        expect(visita(false)).toMatchObject({ path: "/juegos?utm_source=x", userAgent: ANDROID, referrer: "https://www.google.com", ip: "abc", ipCorta: "190.1.2.x", navegador: "Chrome", sistema: "Android", ciudad: "Iquique", vista: VISTA, ancho: 390 });
        expect(Object.keys(filaDeVisita({ path: "/", ua: FIREFOX, robot: false, reserva: false, lugar: null, cuerpo: {} }))).not.toContain("vista");
    });
    test("la cabecera del navegador basta, diga lo que diga la página", () => {
        for (const [h, si] of [[{ dnt: "1" }, true], [{ "sec-gpc": "1" }, true], [{ dnt: "0" }, false], [{}, false]] as const) expect(cabeceraReserva(new Headers(h)), JSON.stringify(h)).toBe(si);
    });
    test("cada uso que manda una herramienta lo acepta el servidor", () => {
        for (const x of ["view", "use", "generate", "download", "process", "copy", "convert"]) expect(esUso(x), x).toBe(true);
        for (const x of ["security_incident", "", null, 3, ["view"]]) expect(esUso(x)).toBe(false);
    });
});

test.describe("Los nombres que se leen en el panel", () => {
    test("de dónde llegó, con el nombre del sitio y sin confundir uno con otro", () => {
        for (const [url, n] of [["https://www.google.com", "Google"], ["https://gemini.google.com", "Gemini"], ["https://t.co", "X (Twitter)"], ["https://chatgpt.com", "ChatGPT"], ["https://es.linkedin.com", "LinkedIn"], ["https://netflix.com", "netflix.com"], ["https://notgithub.com", "notgithub.com"], [null, "Entrada directa"]] as const) expect(nombreOrigen(url), String(url)).toBe(n);
    });
    test("cada acción se dice entera, con sus tildes", () => {
        expect(nombreAccion("juego", "taca-taca")).toBe("Jugar Taca-taca");
        expect(nombreAccion("uso", "herramientas:qr", new Map([["qr", "Generador de QR"]]))).toBe("Usar Generador de QR");
        expect(nombreAccion("3d", "ferreteria:cajon-imagenes")).toBe("Ferretería: cajón imágenes");
        expect(nombreAccion("3d", "historia:girar")).toBe("La historia: la giraron");
        expect(nombreAccion("contacto", "copia-correo")).toBe("Copiar el correo");
    });
});
