import { deAgente, esNumeroDeVista, esRobot } from "./reglas";

export interface Visita {
    /** La ruta con sus marcas de campaña (utm_*). */ path: string; ua?: string; robot: boolean; reserva: boolean; origen?: string | null; huella?: string; ipCorta?: string;
    lugar: { pais?: string | null; region?: string | null; ciudad?: string | null; red?: string | null } | null;
    /** Lo que mandó la página. */ cuerpo: Record<string, unknown>;
}

/**
 * Lo que se guarda de una visita. A quien pide no ser rastreado se le guarda la página, el país y el tipo de equipo: es lo que promete /privacidad.
 * El resto se agrega después de esa línea para que un campo nuevo no se cuele.
 */
export function filaDeVisita({ path, ua, robot, reserva, origen, huella, ipCorta, lugar, cuerpo }: Visita) {
    const { equipo, navegador, sistema } = deAgente(ua ?? "", !reserva && cuerpo.tactil === true), country = lugar?.pais ?? undefined, esDeRobot = robot || esRobot(ua);
    if (reserva) return { path: path.split("?")[0]!, robot: esDeRobot, country, equipo };
    const ancho = Number(cuerpo.ancho), base = { path, userAgent: ua, robot: esDeRobot, referrer: origen ?? undefined, ip: huella, country, equipo, navegador, sistema };
    if (!esNumeroDeVista(cuerpo.vista)) return base;
    return {
        ...base, vista: cuerpo.vista as string, visita: esNumeroDeVista(cuerpo.visita) ? (cuerpo.visita as string) : undefined, vuelve: typeof cuerpo.vuelve === "boolean" ? cuerpo.vuelve : undefined,
        ancho: ancho >= 100 && ancho <= 10_000 ? Math.round(ancho) : undefined, region: lugar?.region ?? undefined, ciudad: lugar?.ciudad ?? undefined, red: lugar?.red ?? undefined, ipCorta, ultima: new Date(),
    };
}
