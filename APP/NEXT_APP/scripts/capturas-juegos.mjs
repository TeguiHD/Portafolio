#!/usr/bin/env node
/**
 * Capturas de los juegos propios para sus tarjetas (/juegos, la portada) y su JSON-LD: abre la página del juego en el
 * servidor local con una posición fija ya guardada, captura el área del juego y escribe public/juegos/<slug>.avif
 * (1280 × 720) y sus versiones de 960 y 640 px.
 *
 *   node scripts/capturas-juegos.mjs empalme [cualquiera de los de POSICIONES]
 *   (Volantines se juega solo y cambia cada vez: su tarjeta sale de scripts/captura-volantines.mjs)
 *   BASE=http://127.0.0.1:3000 (por omisión: el servidor de prod-local.sh)
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const sharp = require("sharp");

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const DESTINO = fileURLToPath(new URL("../public/juegos/", import.meta.url));

/** La partida que se guarda antes de abrir cada juego: una posición a media partida, con la persona por jugar. */
const POSICIONES = {
    // A media partida, mirando desde el taco: once en la mesa y la 11 al fondo.
    pool: {
        ventana: { width: 1800, height: 1100 },
        area: ".po-escenario",
        clave: "juegos:pool:partida",
        valor: { v: 1, nivel: "medio", sonido: false, camara: "taco", partida: { modo: "duo", mesa: "S[0,11,0,2,0,0,0,-713502,351319,0,-614038,52574,0,-1296000,661000,1,700398,-539582,0,838500,159230,0,266043,-205549,0,-214597,357663,0,-794995,217826,0,-805963,-216764,0,0,685000,2,-376147,603159,0,628200,39562,0,1296000,-661000,6,-1296000,661000,1,-678715,485982,0,1296000,661000,3]" } },
        antes: async (pagina) => {
            await pagina.getByRole("button", { name: "Seguir donde quedaste" }).click();
            await pagina.addStyleTag({ content: ".po-escenario > :not(canvas) { display: none !important; }" });
            await pagina.locator(".po-escenario").focus();
            for (let i = 0; i < 88; i++) await pagina.keyboard.press("ArrowRight");
            await pagina.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
            await pagina.waitForTimeout(1500);
        },
    },
    // Un difícil a medio camino, con la esquina girada para que se vea el cobre tendido.
    empalme: {
        ventana: { width: 1600, height: 1000 },
        area: ".em-escenario",
        clave: "juegos:empalme:partida",
        valor: { v: 1, modo: "dificil", fecha: null, semilla: 7932, camino: [], ayudas: 0, sonido: false, lista: false },
        antes: async (pagina) => {
            const t = pagina.locator('.em-escenario[data-dibujo="lista"]');
            await t.waitFor({ timeout: 60_000 });
            await pagina.getByLabel("Lista de uniones").check();
            for (let i = 0; i < 3; i++) await pagina.locator(".em-lista button:enabled").first().click();
            await pagina.getByLabel("Lista de uniones").uncheck();
            await t.focus();
            for (let i = 0; i < 4; i++) await pagina.keyboard.press("Shift+ArrowLeft");
            await pagina.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
            await pagina.waitForTimeout(1500);
        },
    },
    // Con el primero planificado y el segundo a un turno de encontrarse.
    // En pleno partido (el juego corre solo): se congela en pausa, sin los botones encima.
    // El juego corre solo: se deja andar unos segundos y se congela en pausa, sin los botones encima.
    "taca-taca": {
        ventana: { width: 1800, height: 1100 },
        area: ".pi-escenario",
        clave: "juegos:taca-taca:partida",
        valor: { v: 1, nivel: "medio", sonido: false },
        antes: async (pagina) => {
            await pagina.getByRole("button", { name: "Empezar" }).click();
            await pagina.addStyleTag({ content: ".pi-centro, .pi-aviso, .tt-ayuda, .pi-tanteo { display: none !important; } .pi-escenario canvas { filter: none !important; }" });
            await pagina.waitForTimeout(5200);
            await pagina.keyboard.press("KeyP");
            await pagina.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
            await pagina.mouse.move(0, 0);
        },
    },
    // Corre solo: se deja andar hasta que hay chorros cruzados y globos en el aire, y se congela en pausa.
    "guerra-de-agua": {
        ventana: { width: 1800, height: 1100 },
        area: ".pi-escenario",
        clave: "juegos:guerra-de-agua:partida",
        valor: { v: 1, nivel: "medio", sonido: false },
        antes: async (pagina) => {
            await pagina.getByRole("button", { name: "Empezar" }).click();
            await pagina.addStyleTag({ content: ".pi-centro, .pi-aviso, .pi-tanteo, .ga-encima { display: none !important; } .ga-escenario canvas { filter: none !important; }" });
            // Con el reloj del juego: el dibujo por programa va más lento que el de verdad.
            const van = async (s) => { while ((await pagina.locator(".pi-tanteo time").textContent()).split(":").reduce((t, x) => t * 60 + Number(x), 0) > s) await pagina.waitForTimeout(60); };
            await pagina.keyboard.down("KeyD"); await van(117); await pagina.keyboard.up("KeyD");
            const c = await pagina.locator(".pi-escenario").boundingBox(); await pagina.mouse.move(c.x + c.width * 0.8, c.y + c.height * 0.45); await pagina.mouse.down(); await van(113);
            await pagina.keyboard.press("KeyP"); await pagina.mouse.up();
            await pagina.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
            await pagina.mouse.move(0, 0);
        },
    },
    pichanga: {
        ventana: { width: 1800, height: 1100 },
        area: ".pi-escenario", // solo la cancha: con el panel, los jugadores quedan del porte de una letra
        clave: "juegos:pichanga:partida",
        valor: { v: 1, nivel: "medio", sonido: false },
        antes: async (pagina) => {
            await pagina.getByRole("button", { name: "Empezar" }).click();
            await pagina.addStyleTag({ content: ".pi-centro, .pi-aviso { display: none !important; } .pi-escenario canvas { filter: none !important; }" });
            await pagina.waitForTimeout(3600);
            await pagina.keyboard.press("KeyP");
            await pagina.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
            await pagina.mouse.move(0, 0);
        },
    },
    colectivo: {
        ventana: { width: 1800, height: 1100 },
        clave: "juegos:colectivo:partida",
        valor: { v: 1, modo: "dificil", fecha: null, semilla: 12, planes: [[], []], turno: 0, pistas: 0 },
        antes: async (pagina) => {
            const pista = pagina.getByRole("button", { name: "Pista" });
            const seguir = async (turnos) => { for (let i = 0; i < turnos; i++) { await pista.click(); const s = pagina.locator("[data-sugerido][data-puede]"); if (!(await s.count())) return; await s.click(); } };
            await seguir(12);
            await pagina.getByRole("button", { name: "Manejar el segundo" }).click();
            await seguir(3);
            await pagina.mouse.move(0, 0);
            await pagina.evaluate(() => (document.activeElement instanceof HTMLElement || document.activeElement instanceof SVGElement) && document.activeElement.blur());
        },
    },
    gato: {
        clave: "juegos:gato:partida",
        valor: { v: 1, partida: { modo: "clasico", nivel: "medio", primero: "X", jugadas: [4, 0, 2, 6] }, ajustes: { modo: "clasico", nivel: "medio", empieza: "persona" } },
    },
    "cuatro-en-linea": {
        clave: "juegos:cuatro-en-linea:partida",
        valor: { v: 1, partida: { nivel: "medio", empieza: 0, jugadas: [3, 3, 2, 4, 4, 2, 5, 3] }, ajustes: { nivel: "medio", empieza: "persona" } },
    },
    // Una italiana tranquila; con la partida a medias el motor arranca solo, y la captura muestra la flecha de la pista.
    ajedrez: {
        // El panel con la lista de jugadas es más alto que el tablero: a 1280 px el área no cabe en 16:9.
        ventana: { width: 1600, height: 1000 },
        clave: "juegos:ajedrez:partida",
        valor: {
            v: 1,
            partida: { nivel: "aficionado", color: "w", jugadas: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "c2c3", "g8f6", "d2d3", "d7d6", "e1g1", "e8g8", "b1d2", "a7a6"] },
            ajustes: { nivel: "aficionado", empieza: "persona" },
        },
        antes: async (pagina) => {
            await pagina.locator(".pt-estado", { hasText: "Te toca" }).waitFor({ timeout: 20_000 });
            await pagina.getByRole("button", { name: "Pista" }).click();
            await pagina.locator(".aj-flecha").waitFor({ timeout: 5000 });
            await pagina.mouse.move(0, 0);
            await pagina.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
        },
    },
    // La sala con el rack en rojo, agrandada: la consola en chico no se lee.
    // Segunda ronda, con dos personas ya bajadas y la mano a la vista.
    carioca: {
        ventana: { width: 1500, height: 844 },
        area: ".cc-escenario",
        clave: "juegos:carioca:partida",
        valor: { v: 1, nivel: "medio", rivales: 3, largo: "media", sonido: false, colores: false, partida: {"ronda":1,"hasta":6,"paso":"roba","turno":0,"parte":1,"manos":[[32,3,17,38,88],[51,7,67,18,87,56,33,65,78,100,91,102],[36,39,34,79,50,14,60,24,16,101,1,27],[81,6,20]],"mazo":[68,61,37,92,83,9,2,42,63,26,85,66,98,58,70,94,21,47,53,84,82,72,80,31,69,55,13,25,74,40,73,30,44,49,48,43,57,93,5,64,52,59,103,15,45,29,41],"pozo":[19,11,89,23,4,10,0,62,90,35,97,71,12],"juegos":[{"clase":"trio","cartas":[54,28,104],"de":3},{"clase":"escala","cartas":[95,96,107,46,106],"de":3},{"clase":"trio","cartas":[99,86,105,8],"de":0},{"clase":"escala","cartas":[22,75,76,77],"de":0}],"bajo":[0,-1,-1,0],"vuelta":3,"robada":-1,"delPozo":false,"cuentas":[[0],[6],[5],[14]],"gano":-1,"turnos":15} },
        antes: async (pagina) => {
            await pagina.addStyleTag({ content: ".cc-mandos, .cc-gente, .cc-salir, .cc-aviso { visibility: hidden !important; } .cc-monton::after { display: none; } .cc-escenario { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; aspect-ratio: auto !important; border-radius: 0 !important; z-index: 9999; }" });
            await pagina.getByRole("button", { name: "Seguir donde quedaste" }).click();
            await pagina.waitForTimeout(1500);
        },
    },
    // Una partida suelta a dos letras de salir; sin el teclado, que en chico no se lee.
    "cinco-letras": {
        clave: "juegos:cinco-letras:partida",
        valor: { v: 1, fecha: "2026-01-01", dia: { meta: "perro", intentos: [], pista: -1 }, cuentas: { jugadas: 0, racha: 0, mejor: 0, ganadas: 0, ultima: "", reparto: [0, 0, 0, 0, 0, 0] }, modo: "libre", suelta: { meta: "playa", intentos: ["noche", "campo", "salsa", "plaza"], pista: -1 } },
        antes: async (pagina) => {
            await pagina.addStyleTag({ content: ".cq-teclado { display: none !important; }" });
            for (const l of "play") await pagina.keyboard.press(l);
            await pagina.mouse.move(0, 0); await pagina.waitForTimeout(700);
        },
    },
    // A media partida, con las cuatro pintas ya subiendo.
    solitario: {
        ventana: { width: 1600, height: 1000 },
        area: ".so-mesa",
        clave: "juegos:solitario:partida",
        valor: {"v":1,"nivel":"una","semilla":46,"jugadas":["c2f11","c2f31","c5c21","m","m","m","m","m","m","m","m","pf01","m","m","m","m","m","pf21","m","m","m","m","m","m","pf01","pc01","m","m","pc01","m","m","m","m","m","pc11","c3c11","m","m","m","m","pc51","m","m","m","pc01","c6c01","c3c61","c3f11","c6c32","c6c21","c3c03","c6c31","pc21","m","pc41","c1c43","m","m","m","pc31","c0c38","m","m","m","m","m","m","m","m","m","m","m","pc01","c5c02","pc01","m","m","m","pc01","pc01","m","m","m","pc01","m","m","m","pc01","pc01","c5c01","c5f21","c6c51","c2f21","c3f21","c1c61","m","m","m","m","pc11","c5c12","m","pc51","c4c55"],"ms":252000,"sabe":true},
        antes: async (pagina) => {
            await pagina.locator(".so-naipe").nth(51).waitFor();
            // En el sitio va casi cuadrada: aquí se ensancha para llenar la tarjeta.
            await pagina.addStyleTag({ content: ".pt .pt-cuerpo:has(.so-mesa) { --lado: 1240px !important; } .so-mesa { aspect-ratio: 16 / 9 !important; border-radius: 0 !important; }" });
            await pagina.mouse.move(0, 0); await pagina.waitForTimeout(900);
        },
    },
    // El mar propio, donde se ven los cinco barcos y lo que les han disparado.
    "batalla-naval": {
        ventana: { width: 1600, height: 1000 },
        area: ".nv-mar:not(.nv-grande)",
        clave: "juegos:batalla-naval:partida",
        valor: {"v":1,"ajustes":{"nivel":"medio","empieza":"persona"},"juego":{"nivel":"medio","par":0,"jugadas":["c0000000000000000000000000000000000000000","c0000000000000000000000000000000000000000","99","a","p","32","t","33","t","34","t","24","a","p","98","a","p","53","t","63","a","p","97","a","p","71","t","26","a","p","89","t","79","a","p","50","a","p","69","a","p","75","a","p","59","a","p","57","a","p","49","a","p","66","t","67","h4-132","44","a","p"],"mia":[62,57,106,140,132],"bot":[0,44,88,132,176],"lista":true}},
        antes: async (pagina) => {
            await pagina.locator('.nv[data-fase="jugar"]').waitFor();
            await pagina.addStyleTag({ content: ".nv-grande, .nv-faltan { display: none !important; } .nv, .nv-lado { display: block !important; } .nv-mar { border-radius: 0 !important; } .nv-ejes { display: block !important; }" });
            await pagina.mouse.move(0, 0); await pagina.waitForTimeout(700);
        },
    },
    // La letra M con las seis llenas, lista para gritar.
    bachillerato: {
        ventana: { width: 1600, height: 1000 },
        area: ".bc .pt-tablero",
        clave: "juegos:bachillerato:partida",
        valor: { v: 1, nombre: "", ritmo: "normal", modo: "bot", practico: false },
        antes: async (pagina) => {
            await pagina.getByRole("button", { name: "Aprender jugando" }).click();
            for (const [i, t] of [[2, "murciélago"], [3, "marraqueta"], [5, "mecánico"]]) await pagina.locator(".bc-casilla input").nth(i).fill(t);
            await pagina.evaluate(() => document.activeElement?.blur());
            await pagina.addStyleTag({ content: ".in-barra, .bc-guia { visibility: hidden !important; } .bc .pt-tablero { width: 660px !important; } .bc .bc-casilla input { font-size: 25px !important; }" });
            await pagina.mouse.move(0, 0); await pagina.waitForTimeout(600);
        },
    },
    // Una hoja a medio dibujar: la cordillera, el sol, una casa y un volantín.
    garabato: {
        ventana: { width: 1600, height: 1000 },
        area: ".gb-hoja",
        clave: "juegos:garabato:partida",
        valor: { v: 1, nombre: "" },
        antes: async (pagina) => {
            await pagina.locator(".pt-segmentos label", { hasText: "En una pantalla" }).click();
            for (const b of ["Empezar", "Ver la palabra", "Dibujar"]) await pagina.getByRole("button", { name: b, exact: true }).click();
            await pagina.waitForTimeout(600);
            const c = await pagina.locator(".gb-lienzo").boundingBox(), punto = ([x, y]) => [c.x + c.width * x, c.y + c.height * y];
            const trazo = async (puntos) => { await pagina.mouse.move(...punto(puntos[0])); await pagina.mouse.down(); for (const p of puntos.slice(1)) await pagina.mouse.move(...punto(p), { steps: 7 }); await pagina.mouse.up(); };
            const color = (n) => pagina.locator(".gb-color").nth(n).click(), grosor = (n) => pagina.locator(".gb-grosores button").nth(n).click();
            const vuelta = (x, y, r, n = 18) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * 6.283) * r * 0.75, y + Math.sin((i / n) * 6.283) * r]);
            await grosor(1); await color(1); await trazo([[0.04, 0.56], [0.15, 0.36], [0.22, 0.45], [0.34, 0.27], [0.46, 0.47], [0.54, 0.38], [0.68, 0.57]]);
            await color(4); await trazo(vuelta(0.55, 0.26, 0.07)); for (const [a, b] of [[0, 1], [0.8, 1], [1.6, 1], [2.4, 1], [3.1, 1], [3.9, 1], [4.7, 1], [5.5, 1]]) await trazo([[0.55 + Math.cos(a) * 0.075 * b, 0.26 + Math.sin(a) * 0.1], [0.55 + Math.cos(a) * 0.1, 0.26 + Math.sin(a) * 0.135]]);
            await color(2); await trazo([[0.2, 0.58], [0.305, 0.44], [0.41, 0.58], [0.2, 0.58]]); await color(0); await trazo([[0.225, 0.58], [0.225, 0.78], [0.385, 0.78], [0.385, 0.58]]); await color(9); await trazo([[0.28, 0.78], [0.28, 0.66], [0.33, 0.66], [0.33, 0.78]]);
            await color(5); await trazo([[0.03, 0.79], [0.3, 0.8], [0.6, 0.78], [0.97, 0.8]]);
            await color(6); await trazo([[0.82, 0.22], [0.9, 0.34], [0.82, 0.46], [0.74, 0.34], [0.82, 0.22]]); await color(2); await trazo([[0.74, 0.34], [0.9, 0.34]]); await trazo([[0.82, 0.22], [0.82, 0.46]]);
            await grosor(0); await color(0); await trazo([[0.82, 0.46], [0.8, 0.54], [0.76, 0.58], [0.73, 0.66], [0.66, 0.72]]);
            await pagina.addStyleTag({ content: ".gb-hoja, .gb-lienzo { border-radius: 0 !important; box-shadow: none !important; }" });
            await pagina.mouse.move(0, 0); await pagina.waitForTimeout(500);
        },
    },
    // A solas, en la tercera casa: el tablero con la luz testigo a un lado y el manual al otro, con dos casas ya encendidas.
    "se-corto-la-luz": {
        ventana: { width: 1360, height: 765 },
        area: ".lz-escenario",
        clave: "juegos:se-corto-la-luz:partida",
        valor: { v: 1, ritmo: "normal", sonido: false },
        antes: async (pagina) => {
            await pagina.getByRole("radio", { name: "A solas" }).check();
            await pagina.getByRole("button", { name: "Empezar", exact: true }).click();
            await pagina.locator(".lz-tablero").waitFor();
            await pagina.addStyleTag({ content: ".lz-salir, .lz-golpe { display: none !important; } .lz-escenario[data-jugando] .lz-pasaje { opacity: 1 !important; } .lz-marca { visibility: hidden; }" });
            await pagina.mouse.move(0, 0); await pagina.waitForTimeout(600);
        },
    },
    "turno-de-noche": {
        ventana: { width: 1600, height: 1000 },
        area: ".tn-sala",
        clave: "juegos:turno-de-noche:partida",
        valor: { v: 1, casos: {} },
        antes: async (pagina) => {
            await pagina.locator(".tn-sala canvas[data-vivo]").waitFor({ timeout: 60_000 });
            await pagina.getByRole("button", { name: /Error al conectar/ }).click();
            await pagina.getByRole("button", { name: "Volver a la página" }).click();
            // Fuera del panel: ahí adentro no puede crecer.
            await pagina.evaluate(() => document.body.append(document.querySelector(".tn-sala")));
            await pagina.addStyleTag({ content: ".tn-sala { position: fixed !important; inset: 40px auto auto 40px !important; width: 1520px !important; height: 855px !important; aspect-ratio: auto !important; border-radius: 0 !important; z-index: 9999; } .tn-sala canvas { inset: -9% -9% -13% !important; width: 118% !important; height: 122% !important; }" });
            await pagina.mouse.move(0, 0);
            await pagina.waitForTimeout(2500);
        },
    },
    // Un día ya pasado (no cuenta la respuesta del que se juega), con tres intentos.
    comuna: {
        ventana: { width: 1600, height: 1000 },
        clave: "juegos:comuna:partida",
        fecha: "2026-12-06T12:00:00-03:00",
        valor: { v: 1, fecha: "2026-12-06", intentos: ["07101", "15101", "04102"], cuentas: { jugadas: 23, racha: 4, mejor: 9, ganadas: 21, ultima: "2026-12-05", reparto: [1, 3, 6, 6, 4, 1] } },
        antes: async (pagina) => { await pagina.locator(".cm-intentos li").nth(2).waitFor(); await pagina.mouse.move(0, 0); },
    },
    // Un día ya pasado, con cuatro cartas puestas (la tercera, mal) y la quinta en la mano.
    "antes-o-despues": {
        clave: "juegos:antes-o-despues:partida",
        fecha: "2026-12-06T12:00:00-03:00",
        valor: { v: 1, fecha: "2026-12-06", dia: [], cuentas: { jugadas: 11, racha: 4, mejor: 6, perfectas: 2, ultima: "2026-12-05" }, modo: "dia", suelta: null },
        antes: async (pagina) => {
            const anos = new Map(JSON.parse(readFileSync(new URL("../src/modules/juegos/antes/cartas.json", import.meta.url), "utf8")).map((c) => [c.t, c.a]));
            for (let i = 0; i < 4; i++) {
                const a = anos.get(await pagina.locator(".an-hecho").textContent()), puestos = await pagina.locator("[data-carta] > * > span").evaluateAll((l) => l.map((e) => e.firstChild.textContent));
                const va = puestos.filter((t) => anos.get(t) < a).length;
                await pagina.locator(".an-lugar").nth(i === 2 ? (va > 1 ? 0 : puestos.length) : va).click();
                await pagina.locator("[data-carta]").nth(i + 1).waitFor();
            }
            await pagina.mouse.move(0, 0);
        },
    },
    // Un intermedio a medio despejar, con algunas banderas puestas.
    buscaminas: {
        clave: "juegos:buscaminas:partida",
        valor: { v: 1, nivel: "intermedio", toque: "abrir", ms: 74_000, partida: {"filas":16,"columnas":16,"minas":40,"mapa":[2,3,7,14,16,22,24,25,30,32,39,42,44,56,57,67,73,79,97,106,115,123,127,128,131,156,163,169,171,191,206,213,216,219,220,222,229,230,250,251],"abiertas":[118,135,152,151,168,167,184,183,200,199,198,182,197,181,196,180,166,165,164,150,149,148,134,133,132,117,116,102,119,136,153,137,154,138,122,121,120,105,104,103,88,87,86,101,100,85,84,70,71,69,68,54,53,52,38,37,36,51,35,50,34,49,33,19,18,17,20,21,55,72,89,4,5,6,23,8,9,10,11,28,27,26,12,29,13,40,41,43,45,46,31,15,47,58,59,60,61,62,63],"banderas":[2,3,7,14,16,22,24,25,30],"fin":null} },
        antes: async (pagina) => { await pagina.mouse.move(0, 0); },
    },
    // El sudoku clásico a medias: cifras propias en el acento y algunas notas.
    sudoku: {
        clave: "juegos:sudoku:partida",
        valor: { v: 1, modo: "medio", fecha: null, ms: 312_000, resuelto: false, repetidos: true, partida: {"puzzle":[5,3,0,0,7,0,0,0,0,6,0,0,1,9,5,0,0,0,0,9,8,0,0,0,0,6,0,8,0,0,0,6,0,0,0,3,4,0,0,8,0,3,0,0,1,7,0,0,0,2,0,0,0,6,0,6,0,0,0,0,2,8,0,0,0,0,4,1,9,0,0,5,0,0,0,0,8,0,0,7,9],"solucion":[5,3,4,6,7,8,9,1,2,6,7,2,1,9,5,3,4,8,1,9,8,3,4,2,5,6,7,8,5,9,7,6,1,4,2,3,4,2,6,8,5,3,7,9,1,7,1,3,9,2,4,8,5,6,9,6,1,5,3,7,2,8,4,2,8,7,4,1,9,6,3,5,3,4,5,2,8,6,1,7,9],"valores":[5,3,4,6,7,0,0,0,0,6,7,2,1,9,5,0,0,0,0,9,8,0,0,0,0,6,0,8,0,9,0,6,0,0,0,3,4,2,0,8,0,3,0,0,1,7,0,0,0,2,0,0,0,6,0,6,0,0,0,0,2,8,0,0,0,0,4,1,9,0,0,5,0,0,0,0,8,0,0,7,9],"notas":[0,0,0,0,0,130,257,0,0,0,0,0,66,0,0,0,0,0,0,0,0,0,0,0,20,0,0,0,0,0,0,0,0,72,0,0,0,0,0,0,0,0,261,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]} },
        antes: async (pagina) => { await pagina.locator(".sd-celda").nth(40).click(); await pagina.mouse.move(0, 0); },
    },
    // A media partida, con una dama del bot y una pieza propia elegida (sus destinos marcados).
    damas: {
        clave: "juegos:damas:partida",
        valor: { v: 1, partida: { nivel: "medio", empieza: "b", jugadas: [{"camino":[46,39],"capturas":[]},{"camino":[19,26],"capturas":[]},{"camino":[44,35],"capturas":[]},{"camino":[26,44],"capturas":[35]},{"camino":[51,37],"capturas":[44]},{"camino":[12,19],"capturas":[]},{"camino":[42,35],"capturas":[]},{"camino":[5,12],"capturas":[]},{"camino":[58,51],"capturas":[]},{"camino":[21,30],"capturas":[]},{"camino":[39,21],"capturas":[30]},{"camino":[12,30,44,58],"capturas":[21,37,51]},{"camino":[53,46],"capturas":[]},{"camino":[23,30],"capturas":[]},{"camino":[35,28],"capturas":[]},{"camino":[19,37],"capturas":[28]},{"camino":[46,28],"capturas":[37]},{"camino":[58,37],"capturas":[]},{"camino":[28,19],"capturas":[]},{"camino":[10,28],"capturas":[19]},{"camino":[62,53],"capturas":[]},{"camino":[30,39],"capturas":[]}] }, ajustes: { nivel: "medio", empieza: "persona" } },
        antes: async (pagina) => {
            await pagina.locator(".pt-estado", { hasText: "Te toca" }).waitFor({ timeout: 10_000 });
            await pagina.locator('.dm-casilla[data-movible]').first().click();
            await pagina.mouse.move(0, 0);
        },
    },
    // Reversi a media partida, con los puntos de las jugadas posibles.
    reversi: {
        clave: "juegos:reversi:partida",
        valor: { v: 1, partida: { nivel: "medio", persona: 1, jugadas: [43,26,19,44,45,11,3,42,29,12,25,37,20,52,59,33,4,21,38,24,41,5,34,39,47,2] }, ajustes: { nivel: "medio", empieza: "persona" } },
        antes: async (pagina) => {
            await pagina.locator(".pt-estado", { hasText: "Te toca" }).waitFor({ timeout: 10_000 });
            await pagina.mouse.move(0, 0);
            await pagina.waitForTimeout(900);
        },
    },
};

const TABLEROS = new Set(["cinco-letras", "colectivo", "gato", "cuatro-en-linea", "ajedrez", "buscaminas", "sudoku", "damas", "reversi"]);
/** Escenas anchas: se recortan por dentro, sin el borde ni el panel. */
const LLENAS = new Set(["solitario", "batalla-naval", "garabato", "se-corto-la-luz", "pool", "empalme", "turno-de-noche", "carioca"]);
const DESDE = process.env.DESTINO ?? DESTINO;
const slugs = process.argv.slice(2);
if (!slugs.length || slugs.some((s) => !POSICIONES[s])) {
    console.error(`Uso: capturas-juegos.mjs <${Object.keys(POSICIONES).join("|")}>…`);
    process.exit(1);
}

// WebGL por programa: la maqueta de Empalme se dibuja también en un equipo sin tarjeta gráfica.
const navegador = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
    for (const slug of slugs) {
        const { clave, valor, antes, ventana, area, fecha } = POSICIONES[slug], inclinada = TABLEROS.has(slug), llena = LLENAS.has(slug);
        const pagina = await navegador.newPage({ viewport: ventana ?? { width: 1280, height: 900 }, colorScheme: slug === "comuna" ? "light" : "dark", deviceScaleFactor: 2, serviceWorkers: "block", reducedMotion: "reduce" });
        if (fecha) await pagina.clock.setFixedTime(new Date(fecha));
        await pagina.addInitScript(([k, v]) => localStorage.setItem(k, v), [clave, JSON.stringify(valor)]);
        await pagina.goto(`${BASE}/juegos/${slug}`, { waitUntil: "networkidle" });
        // Sin las luces ni las partículas del fondo: la tarjeta muestra el juego.
        await pagina.addStyleTag({ content: ".frente, canvas:not(.em-maqueta, .gb-lienzo, .pi-escenario canvas, .po-escenario canvas, .tn-sala canvas) { display: none !important; } .nb, .sm-migas, .jg-cab > .ancho { visibility: hidden !important; }" });
        await pagina.locator(".pt").waitFor();
        // La tarjeta vale todo el año: sin los adornos de la temporada en que se capturó.
        await pagina.evaluate(() => document.documentElement.removeAttribute("data-temporada"));
        await antes?.(pagina);
        await pagina.waitForTimeout(400);
        // Un tablero cuadrado de frente deja media tarjeta vacía: se acuesta como sobre una mesa y llena el cuadro.
        if (inclinada) await pagina.addStyleTag({ content: `.pt-tablero { transform: perspective(1500px) translateY(-2%) rotateX(50deg) rotateZ(${slug === "colectivo" ? -12 : -22}deg) scale(1.24) !important; transform-origin: 50% 50%; } .pt-tablero > * { box-shadow: 0 60px 90px -30px rgb(0 0 0 / .7); } html, body, main { overflow: visible !important; }` });
        if (inclinada || llena) await pagina.addStyleTag({ content: ".pt-panel { visibility: hidden !important; }" });
        // boundingBox mide desde la ventana y el recorte, desde la página: tienen que partir del mismo lugar.
        await pagina.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        // El área del juego, agrandada hasta 16:9 con el fondo de la página alrededor (sin recortar el tablero ni el panel).
        const caja = await pagina.locator(area ?? (inclinada ? ".pt-tablero" : ".jg-escena")).evaluate((n, plano) => { const r = n.getBoundingClientRect(); if (!plano) return { x: r.x, y: r.y, width: r.width, height: r.height }; const l = plano >= 2 ? Math.min(r.width, (r.height * 16) / 9) * (plano === 3 ? 1 : 0.97) : Math.min(r.width * 0.9, r.height * 1.5); return { x: r.x + (r.width - l) / 2, y: r.y + (r.height - (l * 9) / 16) / 2, width: l, height: (l * 9) / 16 }; }, llena ? (["carioca", "solitario"].includes(slug) ? 3 : 2) : inclinada ? 1 : 0);
        const margen = inclinada || llena ? 0 : area ? 10 : 28;
        let w = caja.width + 2 * margen, h = caja.height + 2 * margen;
        if (w / h > 16 / 9) h = (w * 9) / 16; else w = (h * 16) / 9;
        const clip = { x: caja.x + caja.width / 2 - w / 2, y: caja.y + caja.height / 2 - h / 2, width: w, height: h };
        const png = await pagina.screenshot({ clip, fullPage: true });
        await pagina.close();
        for (const [ancho, sufijo] of [[1280, ""], [960, "-960"], [640, "-640"]]) {
            const info = await sharp(png)
                .resize({ width: ancho, height: Math.round((ancho * 9) / 16), fit: "cover" })
                .avif({ quality: 55, effort: 6 })
                .toFile(`${DESDE}${slug}${sufijo}.avif`);
            console.log(`${slug}${sufijo}.avif`, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
        }
    }
} finally {
    await navegador.close();
}
