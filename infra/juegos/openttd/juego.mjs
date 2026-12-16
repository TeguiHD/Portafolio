/**
 * Página de OpenTTD: une el motor (openttd.js) con el marco común y agrega lo propio del juego:
 * configuración de la primera visita, gestos táctiles convertidos en mouse y exportar o importar partidas.
 */
import { iniciarMarco } from "/marco/marco.mjs";
import { traducirGestos } from "/marco/gestos.mjs";
import { exportar, importar } from "/marco/almacen.mjs";
import { cfgInicial, PRIVADO } from "./cfg-inicial.mjs";

const CARPETA = "/home/web_user/.openttd";
const PARTIDAS = `${CARPETA}/save`;
const PESO_MB = 20; // openttd.data
const ESPERA_MAXIMA_IMAGEN = 20_000;
const LIMITE_IMPORTAR = 64 * 1024 * 1024;

const TEXTOS = {
    exportar: "Exportar partida",
    importar: "Importar partida",
    exportarAyuda: "Descarga una partida para tenerla fuera del navegador o seguirla en otro equipo.",
    sinPartidas: "Aún no hay partidas guardadas. Guarda una desde el menú Archivo del juego y vuelve a intentarlo.",
    importada: (nombre) => `«${nombre}» quedó en Cargar partida.`,
    noEsPartida: "Ese archivo no es una partida de OpenTTD (.sav).",
    muyGrande: "Esa partida pesa demasiado para importarla aquí.",
    esperaCarga: "Espera a que el juego termine de cargar.",
    primeraVez: "Tus partidas quedan guardadas en este navegador. Exporta las que no quieras perder.",
    noSeGuardo: "No se pudo guardar en el navegador: revisa que no esté lleno ni en modo privado.",
    fallo: "OpenTTD se cerró por un error. Recarga para volver a jugar; tus partidas guardadas siguen aquí.",
    salida: "Saliste de OpenTTD. Recarga para volver a jugar.",
    cerrar: "Cerrar",
};

// SDL busca el lienzo como «#canvas».
const lienzo = document.getElementById("canvas");
lienzo.addEventListener("contextmenu", (e) => e.preventDefault());

let enMarcha = false;
let pausaPedida = false;
let pausado = false;

const marco = iniciarMarco({
    juego: "openttd",
    nombre: "OpenTTD",
    lienzo,
    pesoMB: PESO_MB,
    ajustarLienzo: false, // SDL ajusta el lienzo a su tamaño en pantalla
    creditos: [
        { proyecto: "OpenTTD 15.3", licencia: "GPL-2.0", fuente: "/fuentes/openttd-15.3-source.tar.xz", sitio: "https://www.openttd.org/" },
        { proyecto: "OpenGFX 8.0", licencia: "GPL-2.0", fuente: "/fuentes/opengfx-8.0-source.tar.gz", sitio: "https://github.com/OpenTTD/OpenGFX" },
        { proyecto: "OpenSFX 1.0.3", licencia: "CC BY-SA 3.0", fuente: "/fuentes/opensfx-1.0.3-source.tar.xz", sitio: "https://github.com/OpenTTD/OpenSFX" },
    ],
    acciones: [
        { etiqueta: TEXTOS.exportar, icono: "exportar", alPulsar: () => elegirExportacion() },
        { etiqueta: TEXTOS.importar, icono: "importar", alPulsar: () => importarPartida() },
    ],
    alPausar: () => { pausaPedida = true; aplicarPausa(); },
    alReanudar: () => { pausaPedida = false; aplicarPausa(); },
});

/** El bucle de Emscripten solo se puede pausar una vez que existe. */
function aplicarPausa() {
    if (!enMarcha || pausaPedida === pausado) return;
    pausado = pausaPedida;
    if (pausado) window.Module.pauseMainLoop();
    else window.Module.resumeMainLoop();
}

/** Espera la primera imagen del juego (el lienzo deja de estar negro) para sacar la pantalla de carga. */
function esperarPrimeraImagen() {
    const muestra = new OffscreenCanvas(16, 16).getContext("2d", { willReadFrequently: true });
    const inicio = performance.now();
    const mirar = () => {
        muestra.drawImage(lienzo, 0, 0, 16, 16);
        const datos = muestra.getImageData(0, 0, 16, 16).data;
        let dibujado = false;
        for (let i = 0; i < datos.length && !dibujado; i += 4) dibujado = datos[i] + datos[i + 1] + datos[i + 2] > 24;
        if (dibujado || performance.now() - inicio > ESPERA_MAXIMA_IMAGEN) {
            enMarcha = true;
            marco.listo();
            aplicarPausa();
        } else {
            setTimeout(mirar, 200);
        }
    };
    mirar();
}

let avisoPrimerGuardado = false;

window.Module = {
    preRun: [],
    postRun: [],
    arguments: [],
    canvas: lienzo,
    // Al publicar, estos dos nombres pasan a llevar la huella del contenido (sitio/huellas.mjs).
    locateFile: (ruta) => (ruta.endsWith(".wasm") ? "openttd.wasm" : ruta.endsWith(".data") ? "openttd.data" : ruta),
    cfgInicial: cfgInicial({
        ancho: window.innerWidth,
        alto: window.innerHeight,
        densidad: window.devicePixelRatio || 1,
        tactil: matchMedia("(pointer: coarse)").matches,
    }),
    cfgPrivado: PRIVADO,
    print: (...t) => console.log(t.join(" ")),
    printErr: (...t) => console.warn(t.join(" ")),
    setStatus(texto) {
        const m = /\((\d+)\/(\d+)\)/.exec(texto);
        if (m) marco.progreso(Number(m[1]) / Number(m[2]));
    },
    monitorRunDependencies(pendientes) {
        if (pendientes === 0 && !enMarcha) esperarPrimeraImagen();
    },
    alGuardar(bien) {
        if (!bien) marco.avisar(TEXTOS.noSeGuardo);
        else if (!avisoPrimerGuardado && hayPartidas()) {
            avisoPrimerGuardado = true;
            marco.avisar(TEXTOS.primeraVez);
        }
    },
    alSalir: () => marco.error(TEXTOS.salida, true),
    alFallar: () => marco.error(TEXTOS.fallo, true),
    onAbort: () => marco.error(TEXTOS.fallo, true),
};

// Gestos: SDL recibe mouse; los toques nunca le llegan directo (los traduce el marco).
for (const tipo of ["touchstart", "touchmove", "touchend", "touchcancel"]) {
    window.addEventListener(tipo, (e) => { if (e.target === lienzo) e.stopPropagation(); }, { capture: true });
}

function mouse(tipo, x, y, boton = 0) {
    const botones = tipo === "mouseup" ? 0 : boton === 2 ? 2 : 1;
    lienzo.dispatchEvent(new MouseEvent(tipo, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: boton, buttons: botones, view: window }));
}

traducirGestos(lienzo, (g) => {
    switch (g.tipo) {
        case "clic":
        case "clic-derecho": {
            const boton = g.tipo === "clic" ? 0 : 2;
            mouse("mousemove", g.x, g.y);
            mouse("mousedown", g.x, g.y, boton);
            mouse("mouseup", g.x, g.y, boton);
            break;
        }
        case "arrastre":
            if (g.fase === "inicio") { mouse("mousemove", g.x, g.y); mouse("mousedown", g.x, g.y); }
            else if (g.fase === "medio") mouse("mousemove", g.x, g.y);
            else mouse("mouseup", g.x, g.y);
            break;
        case "rueda":
            mouse("mousemove", g.x, g.y);
            lienzo.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: g.x, clientY: g.y, deltaY: g.delta * 100, deltaMode: 0 }));
            break;
    }
});

// Partidas.
function listarPartidas() {
    const FS = window.Module?.FS;
    if (!FS?.analyzePath(PARTIDAS).exists) return [];
    const partidas = [];
    const recorrer = (carpeta) => {
        for (const nombre of FS.readdir(carpeta)) {
            if (nombre === "." || nombre === "..") continue;
            const ruta = `${carpeta}/${nombre}`;
            const info = FS.stat(ruta);
            if (FS.isDir(info.mode)) recorrer(ruta);
            else if (nombre.toLowerCase().endsWith(".sav")) partidas.push({ nombre, ruta, fecha: new Date(info.mtime) });
        }
    };
    recorrer(PARTIDAS);
    return partidas.sort((a, b) => b.fecha - a.fecha);
}

const hayPartidas = () => listarPartidas().length > 0;

const formatoFecha = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short" });
let dialogoExportar;

function elegirExportacion() {
    if (!enMarcha) {
        marco.avisar(TEXTOS.esperaCarga);
        return;
    }
    const partidas = listarPartidas();
    if (!partidas.length) {
        marco.avisar(TEXTOS.sinPartidas);
        return;
    }
    dialogoExportar?.remove();
    dialogoExportar = document.createElement("dialog");
    dialogoExportar.className = "marco-dialogo";
    dialogoExportar.setAttribute("aria-labelledby", "titulo-exportar");

    const titulo = document.createElement("h2");
    titulo.id = "titulo-exportar";
    titulo.textContent = TEXTOS.exportar;
    const ayuda = document.createElement("p");
    ayuda.className = "marco-nota";
    ayuda.textContent = TEXTOS.exportarAyuda;

    const lista = document.createElement("ul");
    lista.className = "openttd-partidas";
    for (const p of partidas) {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "openttd-partida";
        const nombre = document.createElement("span");
        nombre.textContent = p.nombre.replace(/\.sav$/i, "");
        const fecha = document.createElement("small");
        fecha.textContent = formatoFecha.format(p.fecha);
        boton.append(nombre, fecha);
        boton.addEventListener("click", () => {
            exportar(p.nombre, window.Module.FS.readFile(p.ruta));
            dialogoExportar.close();
        });
        const item = document.createElement("li");
        item.append(boton);
        lista.append(item);
    }

    const cerrar = document.createElement("button");
    cerrar.type = "button";
    cerrar.className = "marco-boton";
    cerrar.textContent = TEXTOS.cerrar;
    cerrar.addEventListener("click", () => dialogoExportar.close());
    const pie = document.createElement("div");
    pie.className = "marco-dialogo-pie";
    pie.append(cerrar);

    dialogoExportar.append(titulo, ayuda, lista, pie);
    document.body.append(dialogoExportar);
    dialogoExportar.showModal();
}

/** Nombre seguro para el sistema de archivos del juego: sin carpetas ni caracteres de control. */
function nombreSeguro(nombre) {
    const base = nombre.split(/[\\/]/).pop().replace(/[\u0000-\u001f<>:"|?*]/g, "_").trim();
    return base || "partida.sav";
}

/** Un nombre que no pise otra partida: «Nombre.sav», si no «Nombre (2).sav», «Nombre (3).sav»… */
function nombreLibre(FS, nombre) {
    const base = nombre.replace(/\.sav$/i, "");
    let libre = nombre;
    for (let n = 2; FS.analyzePath(`${PARTIDAS}/${libre}`).exists; n++) libre = `${base} (${n}).sav`;
    return libre;
}

/**
 * Trae una partida a la carpeta del juego. Solo con el juego en marcha: antes, al leer las partidas guardadas, el
 * motor borraría lo importado.
 */
async function importarPartida() {
    if (!enMarcha) {
        marco.avisar(TEXTOS.esperaCarga);
        return;
    }
    const archivo = await importar(".sav");
    if (!archivo) return;
    if (!archivo.nombre.toLowerCase().endsWith(".sav")) {
        marco.avisar(TEXTOS.noEsPartida);
        return;
    }
    if (archivo.tamano > LIMITE_IMPORTAR) {
        marco.avisar(TEXTOS.muyGrande);
        return;
    }
    const datos = await archivo.leer();
    const FS = window.Module.FS;
    if (!FS.analyzePath(PARTIDAS).exists) FS.mkdir(PARTIDAS);
    const nombre = nombreLibre(FS, nombreSeguro(archivo.nombre));
    FS.writeFile(`${PARTIDAS}/${nombre}`, datos);
    FS.syncfs(false, (error) => marco.avisar(error ? TEXTOS.noSeGuardo : TEXTOS.importada(nombre)));
}

// Motor, cuando esta pestaña tenga las partidas para ella sola.
await marco.reservarPartidas();
const motor = document.createElement("script");
motor.src = "openttd.js";
motor.addEventListener("error", () => marco.error("No se pudo descargar el juego. Revisa la conexión y recarga.", true));
document.body.append(motor);
