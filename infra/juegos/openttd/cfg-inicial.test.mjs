import { test } from "node:test";
import assert from "node:assert/strict";
import { cfgInicial } from "./cfg-inicial.mjs";

const telefono = { ancho: 390, alto: 844, densidad: 3, tactil: true };
const escritorio = { ancho: 1920, alto: 1080, densidad: 1, tactil: false };
const valor = (cfg, clave) => Number(cfg.match(new RegExp(`^${clave} = (-?\\d+)$`, "m"))?.[1]);

test("el juego parte en español", () => {
    assert.match(cfgInicial(telefono), /^\[misc\]$[\s\S]*^language = spanish_MX\.lng$/m);
    assert.match(cfgInicial(escritorio), /^language = spanish_MX\.lng$/m);
});

test("en un teléfono la interfaz es más grande que en el escritorio", () => {
    const enTelefono = valor(cfgInicial(telefono), "gui_scale");
    assert.ok(enTelefono > 100, `gui_scale del teléfono: ${enTelefono}`);
    assert.ok(enTelefono > valor(cfgInicial(escritorio), "gui_scale"));
});

test("la escala no depende de si el teléfono está girado", () => {
    const girado = { ...telefono, ancho: 844, alto: 390 };
    assert.equal(valor(cfgInicial(girado), "gui_scale"), valor(cfgInicial(telefono), "gui_scale"));
});

test("en el escritorio la escala es la normal y, en pantallas grandes, automática", () => {
    assert.equal(valor(cfgInicial({ ...escritorio, ancho: 1366, alto: 768 }), "gui_scale"), 100);
    assert.equal(valor(cfgInicial(escritorio), "gui_scale"), -1);
});

test("con pantalla táctil el mapa se arrastra con un dedo; con mouse, no", () => {
    assert.equal(valor(cfgInicial(telefono), "scroll_mode"), 3);
    assert.doesNotMatch(cfgInicial(escritorio), /^scroll_mode/m);
});

test("se autoguarda cada pocos minutos", () => {
    assert.ok(valor(cfgInicial(escritorio), "autosave_interval") > 0);
});

test("con pantalla táctil, tocar un campo de texto abre el teclado del juego", () => {
    assert.equal(valor(cfgInicial(telefono), "osk_activation"), 3);
    assert.doesNotMatch(cfgInicial(escritorio), /^osk_activation/m);
});

test("declara la versión del formato: sin ella OpenTTD no lee private.cfg (y pregunta por la encuesta)", () => {
    assert.match(cfgInicial(escritorio), /^\[version\]\nini_version = 7$/m);
});

test("pueblos con nombres latinoamericanos, montos con $ y cifras a la chilena", () => {
    const cfg = cfgInicial(escritorio);
    assert.match(cfg, /^\[game_creation\]\ntown_name = latin$/m);
    assert.match(cfg, /^\[locale\]$/m);
    assert.match(cfg, /^currency = USD$/m);
    assert.match(cfg, /^digit_group_separator = "\."$/m);
    assert.match(cfg, /^digit_group_separator_currency = "\."$/m);
    assert.match(cfg, /^digit_decimal_separator = ","$/m);
});
