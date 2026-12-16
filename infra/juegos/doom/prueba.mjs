// Página mínima para probar el motor sin el marco.
//   ?wad=<ruta>  WAD a usar (por omisión, el de Freedoom 0.13.0 tal como se descarga)
//   ?deh=<ruta>  parche DEHACKED que se carga con -deh
//   ?arg=<…>     argumentos extra para el motor (se puede repetir)
const parametros = new URLSearchParams(location.search);
const wad = parametros.get("wad") ?? "/.trabajo/fuentes/freedoomwad/codigo/freedoom-0.13.0/freedoom2.wad";
const deh = parametros.get("deh");
const extra = [...(deh ? ["-deh", "prueba.deh"] : []), ...parametros.getAll("arg")];

window.Module = {
    canvas: document.getElementById("canvas"),
    arguments: ["-iwad", "freedoom2.wad", "-window", "-nogui", ...extra],
    locateFile: (ruta) => (ruta.endsWith(".wasm") ? "/dist/freedoom/motor.wasm" : ruta),
    preRun: [() => {
        window.Module.FS.createPreloadedFile("/", "freedoom2.wad", wad, true, false);
        if (deh) window.Module.FS.createPreloadedFile("/", "prueba.deh", deh, true, false);
    }],
    print: (...t) => console.log(t.join(" ")),
    printErr: (...t) => console.warn(t.join(" ")),
};

const motor = document.createElement("script");
motor.src = "/dist/freedoom/motor.js";
document.body.append(motor);
