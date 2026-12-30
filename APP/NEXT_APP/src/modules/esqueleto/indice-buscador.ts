import { preparar, type Guardada, type Preparada } from "@/lib/buscar";

let indice: Promise<Preparada[]> | null = null;
/** Una vez por visita. Si falla (sin conexión), la próxima apertura lo intenta de nuevo. */
export const pedirIndice = () => (indice ??= fetch("/buscar.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Guardada[]>; }).then(preparar).catch((e) => { indice = null; throw e; }));
/** Al acercarse a la lupa: que al abrir ya esté todo. */
export const adelantarBuscador = () => { void import("./Buscador"); pedirIndice().catch(() => { /* se reintenta al abrir */ }); };
