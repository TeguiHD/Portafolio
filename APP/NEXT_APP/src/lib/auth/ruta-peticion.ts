/**
 * La ruta real de la petición, para decidir qué puede hacer una cuenta sin segundo factor. La pone src/proxy.ts en cada
 * petición, pisando la que mande el visitante. Antes se deducía de `referer`, `next-url` y otras cabeceras que escribe
 * cualquiera: en la práctica el bloqueo no se aplicaba nunca, porque el `referer` de un navegador es una página.
 */
export const CABECERA_RUTA = "x-ruta-peticion";

/** Lo que usa la página del perfil, donde se activa el segundo factor: solo datos de la propia cuenta. */
const EXENTAS = new Set(["/api/profile", "/api/admin/sessions", "/api/user/activity"]);

export function rutaDePeticion(cabeceras: Headers): string | null {
    return cabeceras.get(CABECERA_RUTA) || null;
}

/** La misma ruta escrita de otra forma (%61pi, //api, /API, «..») queda igual; lo que no se puede leer es null. */
function canonica(ruta: string): string | null {
    try {
        return new URL(decodeURIComponent(ruta).replace(/[\\/]{2,}/g, "/"), "http://sitio").pathname.toLowerCase();
    } catch {
        return null;
    }
}

/** Sin segundo factor no hay API, salvo entrar, activar el segundo factor y ver la propia cuenta. Ante la duda, se cierra. */
export function bloqueaApiSinMfa(ruta: string | null, mfaActivo: boolean): boolean {
    if (mfaActivo) return false;
    const r = ruta && canonica(ruta);
    if (!r) return true;
    if (r !== "/api" && !r.startsWith("/api/")) return false;
    return !EXENTAS.has(r) && !r.startsWith("/api/auth/");
}

/**
 * Con una clave temporal solo se puede cambiarla. Las páginas ya mandan a /cambiar-clave; esto cierra lo que no pasa por una
 * página: las rutas de /api y las acciones del servidor, que se llaman desde cualquier dirección del panel.
 */
export function bloqueaPorClaveTemporal(ruta: string | null, esAccion: boolean): boolean {
    const r = ruta && canonica(ruta);
    if (!r) return true;
    if (r === "/api" || r.startsWith("/api/")) return !r.startsWith("/api/auth/");
    return esAccion && r !== "/cambiar-clave";
}
