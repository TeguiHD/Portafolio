import version from "@/modules/emergencia/version.json" with { type: "json" };

const abierta = (ruta: string) => { try { return decodeURIComponent(ruta); } catch { return ruta; } };

/** Los archivos de teselas (150 MB) viven en public/ porque el servidor los lee de ahí; el navegador pide cada tesela, nunca el archivo. */
export const soloDelServidor = (ruta: string) => /^\/+ia\/+mapa\/.*\.pmtiles$/i.test(abierta(ruta));

/** Lo que bajan /emergencia, su kit y /manual lleva su versión en «?v=». Con otra, o sin ella, no se guarda: una copia de hoy no puede quedar puesta bajo la dirección de mañana. */
export const copiaVieja = (ruta: string, v: string | null) =>
    ruta === "/emergencia/cerca.js" ? v !== version.programa : ruta === "/emergencia/kit.js" ? v !== version.kit : ruta === "/emergencia/manual.js" ? v !== version.manual : ruta.startsWith("/ia/mapa/evacuacion/") ? v !== version.planos : false;
