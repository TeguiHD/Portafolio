/**
 * Guardar partidas en el dispositivo: saber si se puede (navegación privada, almacenamiento lleno) y sacar o traer una
 * partida como archivo, para que no dependa de que el navegador conserve sus datos.
 */
const BASE_DE_PRUEBA = "devnico-juegos-prueba";

/** ¿Hay IndexedDB usable? Responde en a lo más 3 s (Safari a veces no avisa nunca). */
export async function disponible() {
    if (!globalThis.indexedDB) return false;
    return new Promise((resolver) => {
        const espera = setTimeout(() => resolver(false), 3000);
        const fin = (valor) => { clearTimeout(espera); resolver(valor); };
        let pedido;
        try {
            pedido = indexedDB.open(BASE_DE_PRUEBA);
        } catch {
            fin(false);
            return;
        }
        pedido.onsuccess = () => {
            pedido.result.close();
            try { indexedDB.deleteDatabase(BASE_DE_PRUEBA); } catch { /* da igual */ }
            fin(true);
        };
        pedido.onerror = () => fin(false);
    });
}

/** Descarga `datos` como un archivo llamado `nombre`. */
export function exportar(nombre, datos) {
    const url = URL.createObjectURL(new Blob([datos], { type: "application/octet-stream" }));
    const enlace = Object.assign(document.createElement("a"), { href: url, download: nombre });
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Pide un archivo a la persona. `null` si cancela. No lo lee: quien llama mira primero `tamano` y recién entonces
 * llama a `leer()`, para no cargar en memoria un archivo enorme que igual va a rechazar.
 */
export function importar(aceptar = "") {
    return new Promise((resolver) => {
        const entrada = Object.assign(document.createElement("input"), { type: "file", accept: aceptar });
        entrada.addEventListener("change", () => {
            const archivo = entrada.files?.[0];
            resolver(archivo ? { nombre: archivo.name, tamano: archivo.size, leer: async () => new Uint8Array(await archivo.arrayBuffer()) } : null);
        }, { once: true });
        entrada.addEventListener("cancel", () => resolver(null), { once: true });
        entrada.click();
    });
}

/**
 * Un solo juego abierto a la vez por navegador. Cada pestaña carga una copia de las partidas y, al guardar, reemplaza
 * el almacén entero con la suya: con dos abiertas, una borraría las partidas nuevas de la otra. Si ya hay otra, avisa
 * con `alEsperar` y se resuelve cuando esa se cierra. El cerrojo dura lo que dura la página.
 */
export async function reservarPartidas(juego, alEsperar) {
    if (!navigator.locks) return;
    const nombre = `partidas:${juego}`;
    const tomar = (opciones) => new Promise((tomado) => {
        navigator.locks.request(nombre, opciones, (cerrojo) => {
            tomado(Boolean(cerrojo));
            return cerrojo ? new Promise(() => {}) : undefined;
        });
    });
    if (await tomar({ ifAvailable: true })) return;
    alEsperar();
    await tomar({});
}
