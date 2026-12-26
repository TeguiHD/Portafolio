import { existsSync, readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { esConfigModeloIA, esModeloIA, RUTAS_MODELOS_IA } from "../../src/lib/ia-rutas";

// @ts-expect-error: el script es JavaScript sin tipos
import * as versiones from "../../scripts/version-workers.mjs";

/**
 * Las rutas de los modelos de IA (scripts/modelos-ia.mjs): solo las carpetas y archivos con su versión en el nombre
 * reciben un año de caché inmutable, y solo sus config.json esquivan la trampa para quien busca config.json ajenos.
 */
test.describe("rutas de los modelos de IA", () => {
    test("solo lo que lleva versión se guarda un año", () => {
        expect(esModeloIA("/ia/relieve/depth-anything-v2-small-4472b73/onnx/model_quantized.onnx")).toBe(true);
        expect(esModeloIA("/ia/voz/transformers-4.3.2/transformers.min.js")).toBe(true);
        expect(esModeloIA("/ia/tararea/basic-pitch-0.4.0/nmp.onnx")).toBe(true);
        expect(esModeloIA("/ia/lapiz/hand_landmarker-float16-1.task")).toBe(true);
        // Los de Trino, Oído, Colorea, Limpia y Encuentra, dentro de las carpetas que ya guarda la regla de caché de Cloudflare.
        for (const r of ["/ia/tararea/birdnet-v3-chile-1/aves.onnx", "/ia/tararea/birdnet-v3-chile-1/aves.json", "/ia/tararea/oido-mn10-1/oido.onnx", "/ia/relieve/colorea-sig17-1/modelo.onnx",
            "/ia/voz/dpdfnet-dd6818d/dpdfnet2_48khz_hr.onnx", "/ia/voz/dpdfnet-dd6818d/inicio.json", "/ia/voz/siglip2-b32-256-7efccb8/vision.onnx", "/ia/voz/siglip2-b32-256-7efccb8/texto.onnx", "/ia/voz/siglip2-b32-256-7efccb8/tokenizer.json"]) expect(esModeloIA(r), r).toBe(true);
        expect(esModeloIA("/ia/tararea/oido-mn10-2/oido.onnx")).toBe(false);
        // Otra versión que no existe, un archivo nuevo sin versión, la foto de ejemplo, prefijos parecidos.
        expect(esModeloIA("/ia/relieve/depth-anything-v2-small-9999999/config.json")).toBe(false);
        expect(esModeloIA("/ia/relieve/nuevo.js")).toBe(false);
        expect(esModeloIA("/ia/relieve-ejemplo.jpg")).toBe(false);
        expect(esModeloIA("/ia/relieve.worker.js")).toBe(false);
        expect(esModeloIA("/ia/lapiz/hand_landmarker-float16-1.task.bak")).toBe(false);
        expect(esModeloIA("/ia/voz/transformers-4.3.2x/transformers.min.js")).toBe(false);
        expect(esModeloIA("/ia/voz/transformers-4.3.2/../../secreto")).toBe(false);
        // Segmentos vacíos, codificados, ocultos o con barras invertidas: ningún archivo publicado se llama así.
        expect(esModeloIA("/ia/voz/transformers-4.3.2//transformers.min.js")).toBe(false);
        expect(esModeloIA("/ia/voz/transformers-4.3.2/%2e%2e/config.json")).toBe(false);
        expect(esModeloIA("/ia/voz/transformers-4.3.2/%2e/config.json")).toBe(false);
        expect(esModeloIA("/ia/voz/transformers-4.3.2/.env")).toBe(false);
        expect(esModeloIA("/ia/voz/transformers-4.3.2/a\\b.js")).toBe(false);
        expect(esModeloIA("/ia/voz/transformers-4.3.2/")).toBe(false);
    });

    test("solo los config.json de los modelos publicados no caen en la trampa", () => {
        expect(esConfigModeloIA("/ia/voz/whisper-base_timestamped-608c49e/config.json")).toBe(true);
        expect(esConfigModeloIA("/ia/relieve/depth-anything-v2-small-4472b73/config.json")).toBe(true);
        expect(esConfigModeloIA("/ia/relieve/depth-anything-v2-small-falso/config.json")).toBe(false);
        // Solo los dos config.json que existen: ni en subcarpetas ni en carpetas de modelos que no traen uno.
        expect(esConfigModeloIA("/ia/voz/whisper-base_timestamped-608c49e/sub/config.json")).toBe(false);
        expect(esConfigModeloIA("/ia/voz/transformers-4.3.2/config.json")).toBe(false);
        expect(esConfigModeloIA("/ia/relieve/config.json")).toBe(false);
        expect(esConfigModeloIA("/ia/voz/whisper-base_timestamped-608c49e/tokenizer.json")).toBe(false);
    });

    test("la lista cubre todo lo que baja el instalador, y nada más", () => {
        // Los destinos del instalador, hasta antes de la parte variable (${...}) si la tienen.
        const texto = readFileSync("scripts/modelos-ia.mjs", "utf8");
        const destinos = [...texto.matchAll(/destino: [`"]([^`"$]+)/g)].map((m) => m[1]);
        expect(destinos.length).toBeGreaterThan(6);
        const cubierto = (d: string) => RUTAS_MODELOS_IA.archivos.includes(d) || RUTAS_MODELOS_IA.carpetas.some((c) => d === c || d.startsWith(`${c}/`));
        for (const d of destinos) expect(cubierto(d), d).toBe(true);
        for (const c of [...RUTAS_MODELOS_IA.carpetas, ...RUTAS_MODELOS_IA.archivos]) expect(destinos.some((d) => d === c || d.startsWith(`${c}/`)), c).toBe(true);
    });

    test("cada ruta de la lista está instalada en public/ia", () => {
        test.skip(!existsSync("public/ia/voz"), "los modelos no están instalados (node scripts/modelos-ia.mjs)");
        for (const c of [...RUTAS_MODELOS_IA.carpetas, ...RUTAS_MODELOS_IA.archivos, ...RUTAS_MODELOS_IA.configs]) expect(existsSync(`public/ia/${c}`), c).toBe(true);
        // Cada archivo instalado pasa por la regla (caché de un año), y los config.json instalados son los de la lista.
        const archivos = readdirSync("public/ia", { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
            .map((d) => `${d.parentPath}/${d.name}`.replace(/^public/, ""));
        expect(archivos.length).toBeGreaterThan(20);
        for (const a of archivos.filter((a) => RUTAS_MODELOS_IA.carpetas.some((c) => a.startsWith(`/ia/${c}/`)))) expect(esModeloIA(a), a).toBe(true);
        expect(archivos.filter((a) => a.endsWith("/config.json")).sort()).toEqual(RUTAS_MODELOS_IA.configs.map((c) => `/ia/${c}`).sort());
    });
});

test("cada programa de /ia lleva la huella de su contenido (si falla: node scripts/version-workers.mjs)", () => {
    // Cloudflare los guarda una semana: sin huella nueva, la página recién desplegada carga el programa viejo y se queda esperando.
    const todas = (versiones as { menciones: () => { f: string; texto: string; con: string }[] }).menciones();
    expect(todas.filter((m) => m.con !== m.texto).map((m) => m.f)).toEqual([]);
    expect(todas.flatMap((m) => m.texto.match(/["'`]\/ia\/[\w-]+\.worker\.js\?v=[0-9a-f]{8}["'`]/g) ?? []).length).toBeGreaterThanOrEqual(17);
});
