// Pasa a JPG una foto HEIC en su propio hilo, con libheif compilado a WebAssembly (libheif-js 1.23.7, LGPL-3.0, sin cambios).
// Su licencia está en /ia/documentos/libheif-1.23.7/LICENSE; su código fuente, en https://github.com/strukturag/libheif y
// https://github.com/catdad-experiments/libheif-js. Todo se sirve desde este sitio (scripts/modelos-ia.mjs).
//
// Recibe:   { id, bytes: ArrayBuffer, p3: boolean (sus colores son Display P3), calidad: 0 a 1 }
// Responde: { id, jpg: Blob } o { id, mal: "por qué no" }
/* global libheif, importScripts */
const BASE = "/ia/documentos/libheif-1.23.7/", PIXELES = 80_000_000, SALIDA = 40_000_000;
importScripts(`${BASE}libheif.js`);

let modulo = null;
// Dentro de un hilo libheif parte en el acto, antes de que la llamada devuelva: el módulo es el mismo objeto de opciones.
const cargar = () => (modulo ??= new Promise((ok, mal) => {
    const m = { locateFile: (f) => BASE + f, onRuntimeInitialized: () => ok(m), onAbort: () => mal(new Error("no partió")), print() {}, printErr() {} }; libheif(m);
}));

async function pasar({ bytes, p3, calidad }) {
    const m = await cargar(), decodificador = new m.HeifDecoder(), fotos = decodificador.decode(new Uint8Array(bytes));
    try {
        const foto = fotos.find((f) => f.is_primary()) ?? fotos[0]; if (!foto) throw new Error("no se reconoce");
        const ancho = foto.get_width(), alto = foto.get_height(); if (!(ancho > 0 && alto > 0) || ancho * alto > PIXELES) throw new Error("tamaño");
        let datos; try { datos = new ImageData(ancho, alto, { colorSpace: p3 ? "display-p3" : "srgb" }); } catch { datos = new ImageData(ancho, alto); }
        await new Promise((ok, mal) => foto.display(datos, (r) => (r ? ok() : mal(new Error("dañada")))));
        // putImageData pasa de Display P3 a los colores del lienzo (sRGB), que son los que entiende todo lo demás.
        let lienzo = new OffscreenCanvas(ancho, alto); lienzo.getContext("2d").putImageData(datos, 0, 0);
        if (ancho * alto > SALIDA) { const k = Math.sqrt(SALIDA / (ancho * alto)), chico = new OffscreenCanvas(Math.round(ancho * k), Math.round(alto * k)); chico.getContext("2d").drawImage(lienzo, 0, 0, chico.width, chico.height); lienzo = chico; }
        return await lienzo.convertToBlob({ type: "image/jpeg", quality: calidad });
    } finally { for (const f of fotos) f.free(); if (decodificador.decoder) m.heif_context_free(decodificador.decoder); }
}

let cola = Promise.resolve();
self.onmessage = ({ data }) => { cola = cola.then(() => pasar(data)).then((jpg) => self.postMessage({ id: data.id, jpg }), (e) => self.postMessage({ id: data.id, mal: String(e?.message ?? e) })); };
