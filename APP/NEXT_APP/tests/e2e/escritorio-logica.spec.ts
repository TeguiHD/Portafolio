import { expect, test } from "@playwright/test";
import { enmarcableEnEscritorio } from "../../src/lib/escritorio/enmarcable";
import { areaUtil, contener, rectZona, zonaEncaje, posicionInicial } from "../../src/modules/escritorio/geometria";
import { APPS, idDeRuta } from "../../src/modules/escritorio/apps";
import { aplanar, arbol, buscarNodo, padre } from "../../src/modules/escritorio/aplicaciones/vfs";
import { activaDe, reducir, type Estado } from "../../src/modules/escritorio/ventanas";
import type { App } from "../../src/modules/escritorio/apps";
import { interpretarPrefs, PREFS_BASE } from "../../src/modules/escritorio/preferencias";
import { centroide, duracionSobre, energiaEntre, sintetizarAviso, sintetizarClic, sintetizarTecla } from "../../src/modules/escritorio/sintesis";
import { interpretarPreferencias } from "../../src/modules/escritorio/sonido";
import { FONDOS, fondoPorDefecto, miniFondo, srcsetFondo } from "../../src/modules/escritorio/fondos";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { ubicar } from "../../src/modules/escritorio/posiciones";
import sharp from "sharp";

/**
 * Modo escritorio (/escritorio): la lógica que no necesita navegador. Qué páginas se pueden abrir en una ventana,
 * cómo se encajan las ventanas en los bordes y a qué ventana lleva cada enlace del sitio.
 */
test.describe("escritorio: lógica", () => {
    test("solo las páginas públicas se pueden enmarcar", () => {
        for (const ruta of ["/", "/herramientas/qr", "/sobre-mi", "/blog", "/contacto", "/indice-web-chilena/metodologia", "/servicios/tiendas-en-linea"]) {
            expect(enmarcableEnEscritorio(ruta), ruta).toBe(true);
        }
        for (const ruta of ["/admin", "/admin/finanzas", "/api/contact", "/acceso", "/cambiar-clave", "/cotizacion", "/cotizacion/abc"]) {
            expect(enmarcableEnEscritorio(ruta), ruta).toBe(false);
        }
    });

    test("el área útil deja libre la barra de tareas de abajo", () => {
        const a = areaUtil(1440, 900);
        expect(a).toEqual({ x: 0, y: 0, w: 1440, h: 900 - 48 });
        expect(areaUtil(390, 844, true).h).toBeLessThan(844);
    });

    test("arrastrar al borde encaja a la mitad, a una esquina un cuarto y arriba maximiza", () => {
        expect(zonaEncaje(1, 400, 1440, 900)).toBe("izq");
        expect(zonaEncaje(1439, 400, 1440, 900)).toBe("der");
        expect(zonaEncaje(700, 0, 1440, 900)).toBe("max");
        expect(zonaEncaje(1, 10, 1440, 900)).toBe("si");
        expect(zonaEncaje(1439, 10, 1440, 900)).toBe("sd");
        expect(zonaEncaje(1, 840, 1440, 900)).toBe("ii");
        expect(zonaEncaje(1439, 840, 1440, 900)).toBe("id");
        expect(zonaEncaje(10, 0, 1440, 900)).toBe("si");
        expect(zonaEncaje(700, 400, 1440, 900)).toBeNull();
    });

    test("las zonas de acople llenan el área sin huecos ni encimarse", () => {
        const a = areaUtil(1440, 900);
        const izq = rectZona("izq", a), der = rectZona("der", a);
        expect(izq.x).toBe(0); expect(izq.w + der.w).toBe(1440); expect(der.x).toBe(izq.w);
        const [si, sd, ii, id] = (["si", "sd", "ii", "id"] as const).map((z) => rectZona(z, a));
        expect(si.w + sd.w).toBe(1440); expect(si.h + ii.h).toBe(a.h); expect(id.x).toBe(si.w); expect(id.y).toBe(si.h);
        const [t1, t2, t3] = (["t1", "t2", "t3"] as const).map((z) => rectZona(z, a));
        expect(t1.w + t2.w + t3.w).toBe(1440); expect(t2.x).toBe(t1.w); expect(t3.x).toBe(t1.w + t2.w);
        const t12 = rectZona("t12", a);
        expect(t12.x).toBe(0); expect(t12.w).toBe(t1.w + t2.w);
        expect(rectZona("max", a)).toEqual(a);
    });

    test("una ventana nunca queda fuera de alcance", () => {
        const a = areaUtil(1280, 800);
        const lejos = contener({ x: 5000, y: -300, w: 3000, h: 3000 }, a);
        expect(lejos.w).toBeLessThanOrEqual(a.w);
        expect(lejos.h).toBeLessThanOrEqual(a.h);
        expect(lejos.y).toBeGreaterThanOrEqual(a.y);
        expect(lejos.x).toBeLessThanOrEqual(a.x + a.w - 120);
        const chica = contener({ x: 100, y: 100, w: 50, h: 50 }, a);
        expect(chica.w).toBeGreaterThanOrEqual(360);
        expect(chica.h).toBeGreaterThanOrEqual(240);
    });

    test("las ventanas nuevas se escalonan dentro del área", () => {
        const a = areaUtil(1440, 900), p0 = posicionInicial(0, 900, 600, a), p1 = posicionInicial(1, 900, 600, a);
        expect(p1.x).not.toBe(p0.x);
        expect(p1.y).not.toBe(p0.y);
        for (const p of [p0, p1, posicionInicial(5, 2000, 2000, a)]) {
            expect(p.x).toBeGreaterThanOrEqual(a.x);
            expect(p.y).toBeGreaterThanOrEqual(a.y);
            expect(p.x + p.w).toBeLessThanOrEqual(a.x + a.w);
            expect(p.y + p.h).toBeLessThanOrEqual(a.y + a.h);
        }
    });

    test("cada enlace del sitio lleva a su ventana", () => {
        expect(idDeRuta("/herramientas/qr", "")).toBe("herramientas/qr");
        expect(idDeRuta("/herramientas", "")).toBe("herramientas");
        expect(idDeRuta("/sobre-mi", "")).toBe("sobre-mi");
        expect(idDeRuta("/indice-web-chilena/metodologia", "")).toBe("indice");
        expect(idDeRuta("/servicios", "")).toBe("servicios");
        expect(idDeRuta("/servicios/tienda-online", "")).toBe("servicios/tienda-online");
        expect(idDeRuta("/juegos", "")).toBe("juegos");
        // OpenTTD y Freedoom salieron: sus enlaces viejos ya no abren ventana.
        expect(idDeRuta("/juegos/openttd", "")).toBeNull();
        expect(idDeRuta("/juegos/freedoom", "")).toBeNull();
        expect(idDeRuta("/juegos/doom", "")).toBeNull();
        expect(idDeRuta("/", "#proyectos")).toBe("proyectos");
        expect(idDeRuta("/", "#contacto")).toBe("correo");
        expect(idDeRuta("/contacto", "")).toBe("correo");
        expect(idDeRuta("/admin", "")).toBeNull();
        expect(idDeRuta("/cotizacion", "")).toBeNull();
    });

    test("el Explorador: proyectos con sus capturas y su sitio, herramientas por familia y documentos", () => {
        const raiz = arbol({
            herramientas: [{ slug: "qr", nombre: "Generador de QR", familia: "generación" }, { slug: "comprimir-imagen", nombre: "Comprimir imagen", familia: "imágenes" }, { slug: "redimensionar", nombre: "Redimensionar", familia: "imágenes" }],
            proyectos: [{ id: "floresdyd", titulo: "FloresDyD", tipo: "Tienda en línea", texto: "Una tienda", imagen: "/a.webp", imagenAlt: "Portada", cta: "Visitar tienda", href: "https://floresdyd.cl", externo: true, direccion: "floresdyd.cl", vistas: [{ nombre: "Portada", escritorio: "/p.jpg", celular: "/pc.jpg" }, { nombre: "Catálogo", escritorio: "/c.jpg", celular: "/cc.jpg" }] }],
            servicios: [{ slug: "tienda-online", nombre: "Tiendas en línea a medida", resumen: "Para vender" }],
        });
        expect(raiz.hijos?.map((h) => h.nombre)).toEqual(["Escritorio", "Proyectos", "Servicios", "Herramientas", "Juegos", "Documentos"]);
        const flores = buscarNodo(raiz, "proyectos/floresdyd");
        expect(flores?.tipo).toBe("carpeta");
        const imagenes = flores?.hijos?.filter((h) => h.tipo === "imagen") ?? [];
        expect(imagenes.length).toBe(4);
        expect(imagenes[0].abrir).toEqual({ app: "fotos", args: { proyecto: "floresdyd", indice: 0 } });
        expect(flores?.hijos?.find((h) => h.tipo === "enlace")?.abrir).toEqual({ externo: "https://floresdyd.cl" });
        const imgs = buscarNodo(raiz, "herramientas/imagenes");
        expect(imgs?.hijos?.map((h) => h.nombre)).toEqual(["Comprimir imagen", "Redimensionar"]);
        expect(imgs?.hijos?.[0].abrir).toEqual({ app: "herramientas/comprimir-imagen" });
        expect(buscarNodo(raiz, "servicios")?.hijos?.[0].abrir).toEqual({ app: "servicios/tienda-online" });
        expect(buscarNodo(raiz, "documentos")?.hijos?.map((h) => h.abrir && "app" in h.abrir ? h.abrir.app : "")).toContain("sobre-mi");
        expect(buscarNodo(raiz, "no/existe")).toBeNull();
        expect(padre("proyectos/floresdyd")).toBe("proyectos");
        expect(padre("proyectos")).toBe("");
        expect(padre("")).toBeNull();
    });

    test("«Escritorio» en el Explorador: los íconos del escritorio, con las carpetas como accesos que se abren ahí mismo", () => {
        const raiz = arbol({
            herramientas: [{ slug: "qr", nombre: "Generador de QR", familia: "generación" }],
            proyectos: [{ id: "floresdyd", titulo: "FloresDyD", tipo: "Tienda en línea", texto: "Una tienda", imagen: "/a.webp", imagenAlt: "Portada", cta: "Visitar tienda", href: "https://floresdyd.cl", externo: true }],
            servicios: [],
        });
        const escritorio = buscarNodo(raiz, "escritorio");
        // Sueldo líquido no viene en estos datos: lo que no existe no aparece.
        expect(escritorio?.hijos?.map((h) => h.nombre)).toEqual(["Proyectos", "Servicios", "Herramientas", "Documentos", "Juegos", "Sobre mí", "Correo", "Noticias", "Índice de la Web Chilena", "Generador de QR", "Ajedrez", "Hypersomnia"]);
        expect(escritorio?.hijos?.find((h) => h.nombre === "Ajedrez")).toMatchObject({ abrir: { app: "juegos/ajedrez" }, acceso: true });
        // La carpeta Juegos: los propios son apps del escritorio (vista «juego»); Hypersomnia, un juego en un iframe.
        expect(buscarNodo(raiz, "juegos")?.hijos?.map((h) => [h.nombre, h.abrir])).toEqual([
            ["La Feria", { app: "juegos/la-feria" }], ["Comuna", { app: "juegos/comuna" }],
            ["Pichanga", { app: "juegos/pichanga" }], ["Volantines", { app: "juegos/volantines" }], ["Empalme", { app: "juegos/empalme" }], ["¿Me deja en la esquina?", { app: "juegos/colectivo" }],
            ["Gato", { app: "juegos/gato" }], ["Cuatro en línea", { app: "juegos/cuatro-en-linea" }], ["Ajedrez", { app: "juegos/ajedrez" }],
            ["Buscaminas", { app: "juegos/buscaminas" }], ["Sudoku", { app: "juegos/sudoku" }], ["Damas", { app: "juegos/damas" }], ["Reversi", { app: "juegos/reversi" }],
            ["Hypersomnia", { app: "juegos/hypersomnia" }],
        ]);
        expect(APPS["juegos/gato"]).toMatchObject({ tipo: "vista", vista: "juego", args: { juego: "gato" }, enlace: "/juegos/gato" });
        expect(APPS["juegos/hypersomnia"]).toMatchObject({ tipo: "juego", ruta: "https://play.hypersomnia.io/", enlace: "/juegos/hypersomnia" });
        expect(idDeRuta("/juegos/ajedrez", "")).toBe("juegos/ajedrez");
        expect(escritorio?.hijos?.[0]).toMatchObject({ tipo: "carpeta", ir: "proyectos" });
        expect(escritorio?.hijos?.find((h) => h.nombre === "Correo")?.abrir).toEqual({ app: "correo" });
        expect(escritorio?.hijos?.find((h) => h.nombre === "Generador de QR")).toMatchObject({ abrir: { app: "herramientas/qr" }, acceso: true });
        expect(APPS.juegos.descripcion).toBe("Juegos contra un bot y en línea.");
        expect(Object.keys(APPS).filter((id) => /openttd|freedoom/.test(id))).toEqual([]);
        // Buscar desde Inicio no muestra dos veces lo de las carpetas que también están en el escritorio.
        expect(aplanar(raiz).filter((n) => n.nombre === "FloresDyD")).toHaveLength(1);
    });

    test("traer ventanas al frente una y otra vez no hace crecer el apilado sin tope", () => {
        const app = (id: string) => ({ id, titulo: id, icono: "carpeta", tipo: "vista", tam: [600, 400] }) as App;
        let e: Estado = { wins: [], z: 10 };
        for (const id of ["a", "b", "c"]) e = reducir(e, { t: "abrir", app: app(id), args: {}, r: { x: 0, y: 0, w: 600, h: 400 }, zona: null, foco: true });
        for (let i = 0; i < 20000; i++) e = reducir(e, { t: "enfocar", id: ["a", "b", "c"][i % 3] });
        // Las ventanas quedan bajo la guía de acople (9000), la barra de tareas (9500) y el bloqueo (9900).
        expect(Math.max(...e.wins.map((w) => w.z))).toBeLessThan(9000);
        // Y en el orden en que se trajeron: la última arriba.
        expect([...e.wins].sort((x, y) => x.z - y.z).map((w) => w.id)).toEqual(["c", "a", "b"]);
        expect(activaDe(e)?.id).toBe("b");
        // Una sesión guardada con números enormes (de antes de este tope) también vuelve dentro del tope.
        const guardada = reducir({ wins: [], z: 10 }, { t: "restaurar", wins: e.wins.map((w, i) => ({ ...w, z: 50000 + i })) });
        expect(Math.max(...guardada.wins.map((w) => w.z))).toBeLessThan(9000);
        expect(activaDe(guardada)?.id).toBe(e.wins.at(-1)?.id);
    });
});

const SR = 44100;
const pico = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/**
 * El sonido se fabrica con síntesis, sin archivos. El clic de mouse tiene el carácter del que le gustó al dueño (bait.cl,
 * medido de nuevo el 28-11 en ventanas de 1 ms y bandas de tercio de octava): unos 6 ms de roce antes del golpe, el golpe
 * con la energía entre 5 y 11 kHz y casi nada sobre 11 kHz, y rebotes que siguen sonando hasta unos 30 ms después.
 */
/** Nivel por banda de tercio de octava (dB por Hz), relativo a la banda más fuerte entre 2,5 y 16 kHz. */
const CENTROS = [2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000];
function bandasAgudas(x: Float32Array): number[] {
    const e = CENTROS.map((c) => energiaEntre(x, SR, c / 2 ** (1 / 6), c * 2 ** (1 / 6)) / c);
    const m = Math.max(...e);
    return e.map((v) => 10 * Math.log10(v / m + 1e-12));
}
/** Envolvente en ventanas de 1 ms (dB respecto del pico) y en qué ventana está el pico. */
function envolvente(x: Float32Array): { db: number[]; pico: number } {
    const v = Math.round(SR / 1000), n: number[] = [];
    for (let i = 0; i + v <= x.length; i += v) {
        let s = 0;
        for (let j = 0; j < v; j++) s += x[i + j] * x[i + j];
        n.push(Math.sqrt(s / v));
    }
    const m = Math.max(...n);
    return { db: n.map((a) => 20 * Math.log10(a / m + 1e-9)), pico: n.indexOf(m) };
}

test.describe("escritorio: sonido", () => {
    test("el clic de mouse tiene el roce, el golpe y los rebotes del de bait.cl", () => {
        for (const fase of ["presionar", "soltar"] as const) {
            for (const s of [1, 2, 3, 4]) {
                const x = sintetizarClic("mouse", fase, s, SR), donde = `${fase}, semilla ${s}`;
                const { db, pico: ip } = envolvente(x);
                // El roce: entre 5 y 3 ms antes del golpe ya suena algo, bajo (bait.cl: -25 al presionar, -15 al soltar).
                expect(ip, donde).toBeGreaterThanOrEqual(5);
                expect(Math.max(...db.slice(ip - 5, ip - 2)), donde).toBeGreaterThan(-35);
                expect(Math.max(...db.slice(ip - 5, ip - 2)), donde).toBeLessThan(-8);
                // Los rebotes: entre 9 y 14 ms después del golpe sigue sonando a unos -22 dB (bait.cl: -21 a -25).
                const rebotes = db.slice(ip + 9, ip + 15);
                expect(rebotes.reduce((a, b) => a + b, 0) / rebotes.length, donde).toBeGreaterThan(-28);
                // El espectro: lo fuerte entre 5 y 11 kHz; sobre 11 kHz cae (bait.cl: 12,5 kHz a -20 dB o menos).
                const b = bandasAgudas(x);
                expect(Math.max(b[5], b[6]), donde).toBeGreaterThan(-4);
                expect(b[7], donde).toBeLessThan(-12);
                expect(b[0], donde).toBeLessThan(-15);
                const c = centroide(x, SR);
                expect(c, donde).toBeGreaterThan(5000);
                expect(c, donde).toBeLessThan(10000);
                expect(pico(x)).toBeLessThanOrEqual(1);
                expect(pico(x)).toBeGreaterThan(0.5);
            }
        }
    });

    // Como en el de bait.cl, soltar casi no tiene cuerpo entre 3 y 6 kHz (allí presionar suena «clic» y soltar «tic»).
    test("soltar es más fino y más suave que presionar", () => {
        const cuerpo = (x: Float32Array) => energiaEntre(x, SR, 3000, 6400) / energiaEntre(x, SR, 6400, 16000);
        for (const s of [1, 2, 3, 4, 5, 6]) {
            const p = sintetizarClic("mouse", "presionar", s, SR), q = sintetizarClic("mouse", "soltar", s, SR);
            expect(cuerpo(q), `semilla ${s}`).toBeLessThan(cuerpo(p) * 0.5);
            expect(pico(q)).toBeLessThan(pico(p));
        }
    });

    test("el silencioso es grave y el retro queda entre medio", () => {
        expect(centroide(sintetizarClic("silencioso", "presionar", 1, SR), SR)).toBeLessThan(4000);
        const r = centroide(sintetizarClic("retro", "presionar", 1, SR), SR);
        expect(r).toBeGreaterThan(2500);
        expect(r).toBeLessThan(6500);
    });

    test("misma semilla, mismo sonido; otra semilla, otro", () => {
        const a = sintetizarClic("mouse", "presionar", 7, SR), b = sintetizarClic("mouse", "presionar", 7, SR), c = sintetizarClic("mouse", "presionar", 8, SR);
        expect(Array.from(a)).toEqual(Array.from(b));
        expect(Array.from(a)).not.toEqual(Array.from(c));
    });

    test("la tecla suena a teclado mecánico y los avisos son cortos", () => {
        for (const s of [1, 2, 3]) {
            const c = centroide(sintetizarTecla(s, SR), SR);
            expect(c, `tecla ${s}`).toBeGreaterThan(2000);
            expect(c, `tecla ${s}`).toBeLessThan(6500);
        }
        for (const t of ["notificacion", "inicio"] as const) {
            const x = sintetizarAviso(t, SR);
            expect(x.length / SR).toBeLessThan(1.6);
            expect(pico(x)).toBeLessThanOrEqual(1);
            expect(pico(x)).toBeGreaterThan(0.1);
        }
    });

    test("las preferencias de la versión anterior caen a lo de fábrica", () => {
        const v1 = JSON.stringify({ activo: false, volumen: 0.3, tipo: "suave", clic: true, teclas: false, ventanas: true });
        const p = interpretarPreferencias(v1, false);
        expect(p.tipo).toBe("mouse");
        expect(p.activo).toBe(false);
        expect(p.volumen).toBe(0.3);
        expect(p.teclas).toBe(false);
        expect(p.avisos).toBe(true);
        expect(interpretarPreferencias(JSON.stringify({ tipo: "toString" }), false).tipo).toBe("mouse");
        expect(interpretarPreferencias("{roto", true).activo).toBe(false);
        expect(interpretarPreferencias(null, false).activo).toBe(true);
    });

    // bait.cl toca su clic sin volumen general (directo a la salida): para que suene igual, de fábrica el volumen es 100 %.
    test("de fábrica el volumen es el completo, como el clic de bait.cl", () => {
        expect(interpretarPreferencias(null, false).volumen).toBe(1);
    });
});

/** Los fondos son imágenes propias generadas por scripts/escritorio/fondos (no se descargan de ningún lado). */
test.describe("escritorio: fondos", () => {
    test("los fondos de imagen son opacos: nada de lo que hay detrás se asoma por ellos", async () => {
        // Un fondo con píxeles transparentes deja ver lo de atrás (en el bloqueo, los íconos del escritorio).
        const dir = "public/escritorio/fondos";
        for (const f of readdirSync(dir).filter((x) => /-(1280\.(avif|webp)|mini\.webp)$/.test(x))) {
            expect((await sharp(`${dir}/${f}`).stats()).isOpaque, f).toBe(true);
        }
    });

    test("cada fondo de imagen tiene sus tres tamaños en AVIF y WebP, y su miniatura", () => {
        const deImagen = FONDOS.filter((f) => f.tipo === "imagen");
        expect(deImagen.length).toBe(8);
        for (const f of deImagen) {
            for (const formato of ["avif", "webp"] as const) {
                const archivos = srcsetFondo(f.id, formato).split(", ").map((x) => x.split(" ")[0].split("?")[0]);
                expect(archivos, f.id).toHaveLength(3);
                for (const a of archivos) {
                    const ruta = `public${a}`;
                    expect(existsSync(ruta), ruta).toBe(true);
                    expect(statSync(ruta).size, ruta).toBeLessThan(900_000);
                }
            }
            expect(existsSync(`public${miniFondo(f.id).split("?")[0]}`), f.id).toBe(true);
        }
    });

    test("preferencias rotas o de la versión anterior caen a lo de fábrica", () => {
        expect(interpretarPrefs(null)).toEqual(PREFS_BASE);
        expect(interpretarPrefs("{roto")).toEqual(PREFS_BASE);
        const p = interpretarPrefs(JSON.stringify({ fondo: "olas", solido: "red", alinear: "arriba", iconos: "enormes", animaciones: "si", anclados: ["correo", 3, null, "explorador"] }));
        expect(p.fondo).toBeNull();
        expect(p.solido).toBe(PREFS_BASE.solido);
        expect(p.alinear).toBe("centro");
        expect(p.iconos).toBe("medianos");
        expect(p.animaciones).toBe(true);
        expect(p.anclados).toEqual(["correo", "explorador"]);
        expect(interpretarPrefs(JSON.stringify({ fondo: "pacifico", alinear: "izq", iconos: "grandes", noMolestar: true })))
            .toMatchObject({ fondo: "pacifico", alinear: "izq", iconos: "grandes", noMolestar: true });
    });

    test("sin elección, el fondo sigue al tema", () => {
        expect(fondoPorDefecto("oscuro")).toBe("pampa");
        expect(fondoPorDefecto("claro")).toBe("cordillera");
        expect(FONDOS.find((f) => f.id === "pampa")?.tema).toBe("oscuro");
        expect(FONDOS.find((f) => f.id === "cordillera")?.tema).toBe("claro");
        expect(FONDOS.some((f) => f.tipo === "vivo")).toBe(true);
        expect(FONDOS.some((f) => f.tipo === "solido")).toBe(true);
    });
});

test.describe("escritorio: íconos y apps", () => {
    test("las posiciones guardadas que no caben se reacomodan sin salirse ni encimarse", () => {
        const p = ubicar(["a", "b", "c", "d"], { a: [9, 0], b: [0, 0], c: [1, 5] }, 2, 3);
        const celdas = Object.values(p).map(([c, r]) => `${c},${r}`);
        expect(new Set(celdas).size).toBe(4);
        for (const [c, r] of Object.values(p)) { expect(c).toBeLessThan(3); expect(r).toBeLessThan(2); }
        expect(p.b).toEqual([0, 0]);
    });

    test("cada herramienta del sitio tiene su app en el escritorio", () => {
        const carpetas = readdirSync("src/app/herramientas", { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`src/app/herramientas/${d.name}/page.tsx`)).map((d) => d.name).sort();
        const mapa = [...readFileSync("src/modules/escritorio/herramientas-app.ts", "utf8").matchAll(/^\s+"([a-z0-9-]+)": /gm)].map((m) => m[1]).sort();
        expect(mapa).toEqual(carpetas);
    });
});
