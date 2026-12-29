/**
 * Dónde está quien usa la página. Solo se pide cuando toca el botón; el punto vive en la memoria de la página: no se guarda ni se manda.
 * El navegador puede contestar tarde, a medias o nunca, y cada caso se resuelve distinto: por eso cada uno tiene su nombre.
 */
export interface Punto { la: number; lo: number; /** Error en metros. La norma lo define con 68 % de confianza: una de cada tres veces la persona está más lejos. */ m: number; cuando: number }
export type Motivo =
    /** El navegador o el equipo la niegan sin preguntar: pedir de nuevo no cambia nada. */
    | "bloqueada"
    /** Dijo que no, o cerró el aviso: se puede volver a pedir. */
    | "sin-permiso"
    /** El navegador dice que hay permiso y aun así no llega: apagada en el equipo o, en Safari, bloqueada para este sitio. */
    | "apagada"
    | "demora"
    | "sin-soporte";
export type Ubicacion =
    | { e: "pidiendo"; /** El aviso del navegador espera respuesta. */ permiso: boolean; /** Pasaron unos segundos y nada: toca ofrecer la salida a mano. */ tarda?: true }
    | { e: "lista"; p: Punto; /** Sigue buscando una lectura mejor. */ afina: boolean }
    | { e: "falla"; por: Motivo };
export type Navegador = Pick<Navigator, "geolocation" | "permissions">;

/** Con este radio alcanza para decir qué punto queda más cerca; seguir buscando solo gasta batería. */
const BASTA_M = 50;
/** Nadie alcanza a leer y cerrar un aviso en este tiempo: si el «no» llega antes, no hubo aviso. Safari dice que puede preguntar aunque esté bloqueada. */
const SIN_AVISO_MS = 250;
/** El tiempo límite del navegador recién corre cuando hay permiso. Sin un reloj propio, quien no ve el aviso se queda esperando para siempre. */
const TARDA_MS = 4000;
/** La primera vez sirve lo que el equipo ya sabía hace un rato. Quien vuelve a pedirla se movió: ahí se pide con 0. */
const EDAD_MS = 30_000;

const estadoDe = async (nav: Navegador): Promise<PermissionStatus | null> => { try { return await nav.permissions.query({ name: "geolocation" }); } catch { return null; } };
function puntoDe({ coords: c, timestamp }: GeolocationPosition): Punto | null {
    const { latitude: la, longitude: lo, accuracy: m } = c;
    return Math.abs(la) <= 90 && Math.abs(lo) <= 180 && m >= 0 && Number.isFinite(m) ? { la, lo, m, cuando: timestamp } : null;
}

/**
 * Pide la ubicación y avisa cada cambio. Entrega la primera lectura apenas llega y la afina unos segundos: en una emergencia sirve más una
 * aproximada ya que una exacta después. Si el GPS no contesta, prueba con la red. Devuelve cómo dejar de pedirla.
 */
export function ubica(avisa: (u: Ubicacion) => void, nav: Navegador = navigator, afinaMs = 12_000, tardaMs = TARDA_MS, edadMs = EDAD_MS): () => void {
    const geo = nav.geolocation;
    if (!geo) { avisa({ e: "falla", por: "sin-soporte" }); return () => {}; }
    const desde = Date.now();
    let vivo = true, mejor: Punto | null = null, mirando: number | null = null, reloj: ReturnType<typeof setTimeout> | undefined, permiso: PermissionStatus | null = null, tarda = false;
    const da = (u: Ubicacion) => { if (vivo) avisa(u); };
    const alPermiso = () => { if (!mejor && permiso?.state !== "denied") da({ e: "pidiendo", permiso: permiso?.state === "prompt", ...(tarda && { tarda }) }); };
    const espera = setTimeout(() => { tarda = true; alPermiso(); }, tardaMs);
    const suelta = () => { if (mirando !== null) geo.clearWatch(mirando); mirando = null; clearTimeout(reloj); permiso?.removeEventListener("change", alPermiso); };
    const cierra = () => { suelta(); clearTimeout(espera); vivo = false; };
    const llega = (sigue: boolean) => (g: GeolocationPosition) => {
        const p = puntoDe(g);
        if (!vivo || !p) return;
        const primera = !mejor;
        if (primera || p.m <= mejor!.m) mejor = p;
        const afina = sigue && mejor!.m > BASTA_M;
        da({ e: "lista", p: mejor!, afina });
        if (!afina) cierra(); else if (primera) reloj = setTimeout(termina, afinaMs);
    };
    const termina = () => { da({ e: "lista", p: mejor!, afina: false }); cierra(); };
    const falla = (sigue: boolean) => (e: GeolocationPositionError) => {
        if (!vivo) return;
        if (mejor) { termina(); return; }
        if (e.code === 1) {
            const callado = Date.now() - desde < SIN_AVISO_MS;
            void estadoDe(nav).then((s) => { da({ e: "falla", por: s?.state === "granted" ? "apagada" : s?.state === "denied" || callado ? "bloqueada" : "sin-permiso" }); cierra(); });
        } else if (sigue) {
            suelta();
            geo.getCurrentPosition(llega(false), falla(false), { enableHighAccuracy: false, maximumAge: 600_000, timeout: 10_000 });
        } else { da({ e: "falla", por: e.code === 3 ? "demora" : "apagada" }); cierra(); }
    };
    da({ e: "pidiendo", permiso: false });
    // En el mismo turno del toque: así el navegador sabe que lo pidió la persona.
    mirando = geo.watchPosition(llega(true), falla(true), { enableHighAccuracy: true, maximumAge: edadMs, timeout: 15_000 });
    void estadoDe(nav).then((s) => {
        if (!vivo || mejor || !s) return;
        permiso = s; s.addEventListener("change", alPermiso);
        if (s.state === "prompt") alPermiso();
    });
    return cierra;
}

/** Avisa cuando la persona levanta el bloqueo desde los ajustes del navegador, para no hacerle tocar otra vez. Devuelve cómo dejar de mirar. */
export function alPermitir(hace: () => void, nav: Navegador = navigator): () => void {
    let vivo = true, quita = () => {};
    void estadoDe(nav).then((s) => {
        if (!vivo || !s) return;
        const mira = () => { if (s.state === "granted") hace(); };
        s.addEventListener("change", mira); quita = () => s.removeEventListener("change", mira);
    });
    return () => { vivo = false; quita(); };
}

/** Una lectura vieja no es dónde está ahora: desde el minuto se dice de cuándo es. */
export function haceCuanto(cuando: number, ahora = Date.now()): string {
    const min = Math.floor((ahora - cuando) / 60_000);
    return min >= 1 ? (min < 60 ? `hace ${min} min` : "hace más de una hora") : "";
}

/** «20 m», «1,5 km»: hacia arriba, para no prometer más precisión de la que hay. */
export function diceRadio(m: number): string {
    const sube = (v: number, paso: number) => Math.ceil(v / paso) * paso;
    if (m <= 900) return `${Math.max(10, sube(m, m <= 100 ? 10 : 100))} m`;
    return `${m < 10_000 ? (sube(m, 100) / 1000).toLocaleString("es-CL") : Math.ceil(m / 1000)} km`;
}

/** Dónde se levanta el bloqueo. Chrome en Android y iPhone, según sus páginas de ayuda; en los demás, el ícono junto a la dirección. */
export function pasosParaPermitir(ua: string): string {
    if (/iPhone|iPad/.test(ua)) return "Se cambia en el menú de la página: Configuración del sitio web, Ubicación. Si ahí ya está permitida, en Configuración del equipo: Privacidad y seguridad, Localización.";
    if (/Android/.test(ua) && /Chrome\//.test(ua)) return "Se cambia en el menú ⋮ del navegador: Controles del sitio, Ubicación.";
    return "Se cambia en el ícono a la izquierda de la dirección de la página.";
}

/** Con un radio mayor no se sabe ni la comuna: no sirve para decir qué queda cerca. */
export const LEJOS_M = 5000;
/** Hasta aquí se sabe en qué calle está; más allá, solo en qué sector. */
export const CERCA_M = 100;

/** Una línea con lo que está pasando. */
export function diceUbicacion(u: Ubicacion | null, salida = "escribe tu comuna"): string {
    if (!u || u.e === "falla") return "";
    if (u.e === "pidiendo") return `${u.permiso ? "El navegador te pregunta si la permites." : "Buscando dónde estás…"}${u.tarda ? ` Si no aparece, ${salida}.` : ""}`;
    const hace = haceCuanto(u.p.cuando);
    return `Ubicación ${u.p.m > LEJOS_M ? "muy aproximada" : u.p.m > CERCA_M ? "aproximada" : "lista"}, con un error de unos ${diceRadio(u.p.m)}.${hace ? ` Es de ${hace}.` : ""}`;
}

export const FALLAS: Record<Motivo, string> = {
    bloqueada: "La ubicación está bloqueada para este sitio.",
    "sin-permiso": "Sin tu permiso no se puede saber dónde estás.",
    apagada: "El equipo no entrega la ubicación: puede estar apagada o bloqueada para este sitio.",
    demora: "El equipo no alcanzó a ubicarse.",
    "sin-soporte": "Este navegador no entrega la ubicación.",
};
