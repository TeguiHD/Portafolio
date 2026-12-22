import type { Indicadores } from "./indicadores";
import type { SerieIpc } from "./ipc";

export interface DatosDelDia {
    /** La fecha en Chile cuando el servidor armó la página: con el reloj del navegador, el HTML y la página no calzarían. */
    hoy: string;
    indicadores: Indicadores | null;
    ipc: SerieIpc | null;
}
