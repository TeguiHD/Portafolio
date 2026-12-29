/** Quién entrega las calles que este sitio no tiene, y si quien mira lo aceptó. Lo pesado (./afuera) se baja recién cuando hace falta la primera. */
import { proyecta } from "../mercator";
import { NIVEL_MUNDO } from "../niveles";
import type { Afuera, Trae } from "./afuera";

/** Las cajas donde puede haber calles propias: Chile continental con Juan Fernández, y Rapa Nui. Fuera de ellas no se le pregunta al servidor. */
const PROPIAS = ([[-17.3, -81, -56.2, -66], [-26, -110, -28, -105]] as const).map(([n, o, s, e]) => [...proyecta(n, o), ...proyecta(s, e)] as const);
export function puedeSerPropia(z: number, x: number, y: number): boolean {
    const n = 2 ** z; return z <= NIVEL_MUNDO || PROPIAS.some(([x0, y0, x1, y1]) => (x + 1) / n > x0 && x / n < x1 && (y + 1) / n > y0 && y / n < y1);
}

const CLAVE = "mapa-calles-afuera";
/** Sin permiso para guardar (ventana privada, datos bloqueados) la elección vale mientras la página siga abierta. */
const guarda = (si: boolean) => { try { if (si) localStorage.setItem(CLAVE, "si"); else localStorage.removeItem(CLAVE); } catch { /* No se guarda. */ } };
const lee = () => { try { return localStorage.getItem(CLAVE) === "si"; } catch { return false; } };

export class CallesAfuera {
    private servicio: Promise<Afuera> | null = null;
    aceptadas = lee();
    /** Si se arma con lo que otro programa ya bajó, para probarla. */
    constructor(private readonly arma: () => Promise<Afuera> = () => import("./afuera").then((m) => new m.Afuera())) {}

    private readonly entrega = {
        antes: (z: number, x: number, y: number) => !puedeSerPropia(z, x, y),
        trae: (async (...a) => { const s = (this.servicio ??= this.arma()); try { return await (await s).trae(...a); } catch (e) { if (this.servicio === s) await s.catch(() => { this.servicio = null; }); throw e; } }) as Trae,
    };
    /** Null mientras no se acepten: el mapa agranda el propio y lo dice. */
    readonly quien = () => (this.aceptadas ? this.entrega : null);
    elige(si: boolean): void { this.aceptadas = si; guarda(si); if (!si) this.cierra(); }
    cierra(): void { void this.servicio?.then((s) => s.cierra(), () => {}); this.servicio = null; }
}
