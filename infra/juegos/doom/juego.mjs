/**
 * Página de Freedoom: une el motor (motor.js, Chocolate Doom en WebAssembly) con el marco común. Primero se elige la
 * fase; recién entonces se descarga su WAD, se montan las partidas guardadas del navegador y arranca el motor, con los
 * controles táctiles y el mando conectados a sus funciones exportadas.
 */
import { iniciarMarco } from "/marco/marco.mjs";
import { elegirFase } from "./inicio.mjs";
import { crearEntrada, escucharMando, montarControles } from "./controles.mjs";

// SDL_GetPrefPath() deja la configuración y las partidas bajo esta carpeta.
const CARPETA = "/libsdl";
const PARTIDAS = `${CARPETA}/doom-ws-wasm/savegames`;
const PESO_MB = 12; // lo que se transfiere publicado: un WAD en gzip (10–11 MB) y el motor comprimido
const ESPERA_MAXIMA_ARRANQUE = 20_000;

const TEXTOS = {
    noSeDescargo: "No se pudo descargar el juego. Revisa la conexión y recarga.",
    noSeGuardo: "No se pudo guardar en el navegador: revisa que no esté lleno ni en modo privado.",
    primeraPartida: "La partida quedó guardada en este navegador.",
    mando: "Mando conectado. Start abre el menú.",
    fallo: "Freedoom se cerró por un error. Recarga para volver a jugar; tus partidas guardadas siguen aquí.",
    salida: "Saliste de Freedoom. Recarga para volver a jugar.",
};

// SDL busca el lienzo como «#canvas».
const lienzo = document.getElementById("canvas");
lienzo.addEventListener("contextmenu", (e) => e.preventDefault());
// En el escritorio, SDL bloquea el puntero al hacer clic dentro de un nivel. En pantallas táctiles no: los toques
// quedarían atrapados en el lienzo y los controles dejarían de responder.
if (matchMedia("(pointer: coarse)").matches) lienzo.requestPointerLock = () => Promise.resolve();

let enMarcha = false;
let pausaPedida = false;
let pausado = false;

const marco = iniciarMarco({
    juego: "freedoom",
    nombre: "Freedoom",
    lienzo,
    pesoMB: PESO_MB,
    ajustarLienzo: false, // SDL ajusta el lienzo a su tamaño en pantalla
    creditos: [
        { proyecto: "Freedoom 0.13.0", licencia: "BSD-3-Clause", fuente: "/fuentes/freedoom-0.13.0-source.tar.gz", sitio: "https://freedoom.github.io/" },
        { proyecto: "Chocolate Doom, versión doom-wasm", licencia: "GPL-2.0", fuente: "/fuentes/doom-wasm-65e0d3a-source.tar.gz", sitio: "https://github.com/cloudflare/doom-wasm" },
    ],
    alPausar: () => { pausaPedida = true; aplicarPausa(); },
    alReanudar: () => { pausaPedida = false; aplicarPausa(); },
});

// Lo que piden los controles llega al motor recién cuando corre.
const entrada = crearEntrada({
    tecla: (t, abajo) => { if (enMarcha) window.Module._toque_tecla(t, abajo ? 1 : 0); },
    mando: (botones, lateral) => { if (enMarcha) window.Module._toque_mando(botones, 0, 0, lateral); },
    giro: (dx) => { if (enMarcha) window.Module._toque_giro(dx); },
});
montarControles(document.body, entrada);
escucharMando(entrada, () => marco.avisar(TEXTOS.mando));

/**
 * Al pausar: nada queda presionado, se abre el menú (con él abierto el mundo queda quieto, así que al volver no
 * corre el tiempo perdido) y se detiene el bucle. Con la pestaña oculta también se guarda la configuración.
 */
function aplicarPausa() {
    if (!enMarcha || pausaPedida === pausado) return;
    pausado = pausaPedida;
    if (pausado) {
        entrada.soltarTodo();
        window.Module._abrir_menu();
        if (document.hidden) window.Module._guardar_config();
        window.Module.pauseMainLoop();
    } else {
        window.Module.resumeMainLoop();
    }
}

addEventListener("pagehide", () => { if (enMarcha) window.Module._guardar_config(); });

function empezar() {
    if (enMarcha) return;
    enMarcha = true;
    requestAnimationFrame(() => {
        marco.listo();
        aplicarPausa();
    });
}

/** Partidas guardadas, para avisar la primera vez que se guarda una. */
function contarPartidas(FS) {
    let total = 0;
    const recorrer = (ruta) => {
        for (const nombre of FS.readdir(ruta)) {
            if (nombre === "." || nombre === "..") continue;
            const completa = `${ruta}/${nombre}`;
            if (FS.isDir(FS.stat(completa).mode)) recorrer(completa);
            else if (nombre.endsWith(".dsg")) total++;
        }
    };
    if (FS.analyzePath(PARTIDAS).exists) recorrer(PARTIDAS);
    return total;
}

/** Sincroniza con el almacenamiento del navegador, una vez a la vez. */
let sincronizando = false;
let otraVez = false;
let partidasConocidas = 0;
function guardarEnNavegador() {
    if (sincronizando) {
        otraVez = true;
        return;
    }
    sincronizando = true;
    const FS = window.Module.FS;
    FS.syncfs(false, (error) => {
        sincronizando = false;
        if (error) marco.avisar(TEXTOS.noSeGuardo);
        else {
            const partidas = contarPartidas(FS);
            if (partidasConocidas === 0 && partidas > 0) marco.avisar(TEXTOS.primeraPartida);
            partidasConocidas = partidas;
        }
        if (otraVez) {
            otraVez = false;
            guardarEnNavegador();
        }
    });
}

/**
 * Descarga el WAD en las partes que indica wads.json, con avance real (el tamaño viene de ahí, porque la respuesta
 * puede llegar comprimida y entonces su Content-Length no sirve). Publicado, cada parte va en gzip (pesa un tercio)
 * y se descomprime aquí mismo.
 */
async function descargarWad(nombre, alAvanzar) {
    const indice = await fetch("wads.json");
    if (!indice.ok) throw new Error(`wads.json: ${indice.status}`);
    const info = (await indice.json())[nombre];
    if (!info) throw new Error(`wads.json no tiene ${nombre}`);
    const datos = new Uint8Array(info.bytes);
    let recibido = 0;
    for (const parte of info.partes) {
        const respuesta = await fetch(parte);
        if (!respuesta.ok) throw new Error(`${parte}: ${respuesta.status}`);
        const cuerpo = parte.endsWith(".gz") ? respuesta.body.pipeThrough(new DecompressionStream("gzip")) : respuesta.body;
        const lector = cuerpo.getReader();
        for (;;) {
            const { done, value } = await lector.read();
            if (done) break;
            if (recibido + value.length > datos.length) throw new Error(`${nombre} es más grande de lo anunciado`);
            datos.set(value, recibido);
            recibido += value.length;
            alAvanzar(recibido / datos.length);
        }
    }
    if (recibido !== datos.length) throw new Error(`${nombre} llegó incompleto`);
    return datos;
}

await marco.reservarPartidas();
const wad = await elegirFase(document.body);
const wadListo = descargarWad(wad, (f) => marco.progreso(f));
wadListo.catch(() => marco.error(TEXTOS.noSeDescargo, true));

window.Module = {
    canvas: lienzo,
    arguments: ["-iwad", wad, "-window", "-nogui"],
    locateFile: (ruta) => (ruta.endsWith(".wasm") ? "motor.wasm" : ruta),
    preRun: [() => {
        const { FS, addRunDependency, removeRunDependency } = window.Module;
        FS.mkdir(CARPETA);
        FS.mount(FS.filesystems.IDBFS, {}, CARPETA);
        addRunDependency("almacen");
        FS.syncfs(true, (error) => {
            if (error) marco.avisar(TEXTOS.noSeGuardo);
            else partidasConocidas = contarPartidas(FS);
            removeRunDependency("almacen");
        });
        addRunDependency("wad");
        wadListo.then((datos) => {
            FS.writeFile(`/${wad}`, datos);
            removeRunDependency("wad");
        }, () => {});
    }],
    // d_main.c avisa justo antes de entregar el control al bucle del navegador.
    print(...t) {
        const linea = t.join(" ");
        if (linea.includes("emscripten_set_main_loop")) empezar();
        console.log(linea);
    },
    printErr: (...t) => console.warn(t.join(" ")),
    monitorRunDependencies(pendientes) {
        // Por si el aviso de print() no llegara: el juego igual se muestra.
        if (pendientes === 0 && !enMarcha) setTimeout(empezar, ESPERA_MAXIMA_ARRANQUE);
    },
    guardarEnNavegador,
    onExit: (codigo) => marco.error(codigo === 0 ? TEXTOS.salida : TEXTOS.fallo, true),
    onAbort: () => marco.error(TEXTOS.fallo, true),
};

const motor = document.createElement("script");
motor.src = "motor.js";
motor.addEventListener("error", () => marco.error(TEXTOS.noSeDescargo, true));
document.body.append(motor);
