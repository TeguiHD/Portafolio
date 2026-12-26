import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { CASOS_IA } from "../../src/lib/ia";
import { NOMBRES_IA } from "../../src/lib/ia-nombres";
import { esModeloIA } from "../../src/lib/ia-rutas";
import { deTransformers, pesoSinInternet, SIN_INTERNET, sobrantes } from "../../src/lib/ia-sin-internet";
import { buscarFichas, CADUCA_MS, extracto, nombreAlBajar, nombreBase, recibe, sigueEn, vigente, type Ficha } from "../../src/modules/ia/guardado/pieza";

/** Lo que se guarda de los casos de IA, cómo se busca, a qué caso puede seguir y qué necesita cada uno para andar sin internet. */
const ficha = (f: Partial<Ficha>): Ficha => ({ id: "a", caso: "voz", titulo: "", texto: "", fecha: 0, tipo: "", nombre: "", bytes: 0, seAbre: false, ...f });
const nombre = (c: Ficha["caso"]) => NOMBRES_IA[c];

test.describe("lo guardado de los casos de IA", () => {
    test("los nombres aparte son los mismos de los casos", () => {
        expect(NOMBRES_IA).toEqual(Object.fromEntries(CASOS_IA.map((c) => [c.slug, c.nombre])));
    });

    test("busca por todas las palabras, sin tildes, en el título, el texto y el nombre del caso", () => {
        const f = [ficha({ id: "1", titulo: "Reunión del lunes", texto: "Hablamos de la migración", fecha: 1 }), ficha({ id: "2", caso: "limpia", titulo: "Entrevista", texto: "", fecha: 3 }), ficha({ id: "3", titulo: "Clase", texto: "la reunión fue corta", fecha: 2 })];
        const ids = (q: string, c: Ficha["caso"] | "" = "") => buscarFichas(f, q, c, nombre).map((x) => x.id);
        expect(ids("")).toEqual(["2", "3", "1"]);
        expect(ids("REUNION")).toEqual(["3", "1"]);
        expect(ids("migracion lunes")).toEqual(["1"]);
        expect(ids("limpia")).toEqual(["2"]);
        expect(ids("", "voz")).toEqual(["3", "1"]);
        expect(ids("migracion", "limpia")).toEqual([]);
    });

    test("el extracto muestra lo buscado y no parte palabras", () => {
        const texto = `${"palabra ".repeat(60)}migración de los servidores ${"final ".repeat(60)}`;
        const e = extracto(texto, "migracion");
        expect(e).toContain("migración");
        expect(e.startsWith("…") && e.endsWith("…")).toBe(true);
        expect(e.replaceAll("…", "").split(" ").every((p) => ["palabra", "migración", "de", "los", "servidores", "final"].includes(p))).toBe(true);
        expect(extracto("corto  y\nlimpio", "")).toBe("corto y limpio");
    });

    test("el nombre al bajar lleva la extensión que corresponde", () => {
        expect(nombreAlBajar({ nombre: "voz.webm", titulo: "x", tipo: "audio/webm" })).toBe("voz.webm");
        expect(nombreAlBajar({ nombre: "", titulo: "Reunión: lunes / martes", tipo: "" })).toBe("Reunión lunes martes.txt");
        expect(nombreAlBajar({ nombre: "", titulo: "toma", tipo: "audio/webm;codecs=opus" })).toBe("toma.webm");
        expect(nombreBase("../../etc/pasw?d.wav")).toBe("etc pasw d");
        expect(nombreBase("???")).toBe("archivo");
    });

    test("una pieza sigue en otro caso, nunca en el mismo, y solo donde la reciben", () => {
        expect(sigueEn("limpia", "audio/wav")).toEqual(["voz", "tararea"]);
        expect(sigueEn("voz", "audio/webm")).toEqual(["limpia"]);
        expect(sigueEn("trino", "audio/webm")).toEqual([]);
        expect(sigueEn("colorea", "image/png")).toEqual(["recorta", "relieve"]);
        expect(sigueEn("voz", "")).toEqual([]);
        expect(recibe("voz", "video/mp4")).toBe(true);
        expect(recibe("boleta", "image/png")).toBe(false);
        // Cada caso que se ofrece como destino toma lo que le dejan.
        const destinos = new Set(["audio/wav", "video/mp4", "image/png"].flatMap((t) => sigueEn("oido", t)));
        for (const d of destinos) {
            const carpeta = `src/modules/ia/${d}`, codigo = readdirSync(carpeta).filter((a) => a.endsWith(".tsx")).map((a) => readFileSync(`${carpeta}/${a}`, "utf8")).join("\n");
            expect(codigo, d).toContain(`useLlegada("${d}"`);
        }
    });

    test("lo dejado para otro caso caduca a los diez minutos", () => {
        expect(vigente(1000, 1000 + CADUCA_MS - 1)).toBe(true);
        expect(vigente(1000, 1000 + CADUCA_MS)).toBe(false);
        expect(vigente(5000, 1000)).toBe(false);
    });
});

test.describe("los casos sin internet", () => {
    test("cada archivo existe, pesa lo anotado y lleva versión", () => {
        test.skip(!existsSync("public/ia/voz"), "los modelos no están instalados (node scripts/modelos-ia.mjs)");
        for (const [caso, s] of Object.entries(SIN_INTERNET)) {
            if (!s) continue;
            for (const [ruta, bytes] of s.archivos) {
                expect(existsSync(`public${ruta}`), `${caso}: ${ruta}`).toBe(true);
                expect(statSync(`public${ruta}`).size, `${caso}: ${ruta}`).toBe(bytes);
                expect(esModeloIA(ruta), ruta).toBe(true);
            }
            for (const w of s.workers) expect(existsSync(`public${w.split("?")[0]}`), w).toBe(true);
        }
    });

    test("solo Lápiz necesita internet, y el peso no baja del que anuncia el caso", () => {
        expect(Object.entries(SIN_INTERNET).filter(([, s]) => !s).map(([c]) => c)).toEqual(["lapiz"]);
        for (const c of CASOS_IA) { const s = SIN_INTERNET[c.slug]; if (s) expect(pesoSinInternet(s) / 1e6, c.slug).toBeGreaterThan(c.pesoMB - 3); }
    });

    test("al quitar un caso quedan los archivos que usa otro", () => {
        const motor = "/ia/tararea/ort-1.31.0-dev.20260914/ort-wasm-simd-threaded.wasm";
        expect(sobrantes("trino", ["trino", "oido"])).not.toContain(motor);
        expect(sobrantes("trino", ["trino", "oido"])).toContain("/ia/tararea/birdnet-v3-chile-1/aves.onnx");
        expect(sobrantes("trino", ["trino"])).toContain(motor);
        expect(sobrantes("titere", ["titere", "sin-manos"])).toEqual([]);
        expect(sobrantes("lapiz", [])).toEqual([]);
    });

    test("lo de transformers.js va a su propia caché", () => {
        expect(deTransformers("/ia/voz/whisper-base_timestamped-608c49e/config.json")).toBe(true);
        expect(deTransformers("/ia/voz/ort-1.31.0-dev.20260914/ort-wasm-simd-threaded.asyncify.wasm")).toBe(true);
        expect(deTransformers("/ia/voz/transformers-4.3.2/transformers.min.js")).toBe(false);
        expect(deTransformers("/ia/tararea/oido-mn10-1/oido.onnx")).toBe(false);
    });

    test("el service worker lee la misma caché que llena la página", () => {
        const sw = readFileSync("public/sw.js", "utf8");
        expect(sw).toContain('const CASOS_IA = "ia-sin-internet"');
        expect("ia-sin-internet".startsWith("portfolio-")).toBe(false);
    });
});
