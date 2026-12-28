import type { DefaultSchedulerCard } from "ts-fsrs";

/** Cuándo vuelve cada tarjeta. La cuenta es de FSRS (ts-fsrs): aquí solo se elige qué toca ahora y se respeta la fecha de la prueba. */
export type Nota = 1 | 2 | 3 | 4;
export const NOTAS: readonly { valor: Nota; texto: string }[] = [{ valor: 1, texto: "Olvidé" }, { valor: 2, texto: "Me costó" }, { valor: 3, texto: "Bien" }, { valor: 4, texto: "Fácil" }];
export interface Tarjeta { id: string; mazo: string; orden: number; frase: string; de: number; a: number; cuando: DefaultSchedulerCard; /** El día local en que se vio por primera vez. */ estreno?: string }

const MIN = 60_000, HORA = 60 * MIN, DIA = 24 * HORA;
/** Nuevas por día y por mazo: más que eso se junta en una semana de repasos que nadie alcanza a hacer. */
export const NUEVAS_AL_DIA = 20;
/** Lo que se está aprendiendo vuelve a los minutos: si no queda nada más, se adelanta en vez de hacer esperar. */
const ADELANTO = 20 * MIN;

let armado: ReturnType<typeof armar> | undefined;
const armar = async () => (await import("ts-fsrs")).DefaultScheduler({ desiredRetention: 0.9, enableFuzz: true, maximumInterval: 365 });
/** La librería se baja recién al guardar o repasar. */
export const calendario = () => { armado ??= armar(); armado.catch(() => { armado = undefined; }); return armado; };
export type Calendario = Awaited<ReturnType<typeof armar>>;

export const diaLocal = (f: Date) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;

/** Con fecha de prueba, ninguna tarjeta queda para después: si le tocaba más allá, vuelve cuando falte cerca de un tercio del tiempo. */
export function antesDeLaPrueba(vence: Date, ahora: Date, prueba?: string): Date {
    if (!prueba) return vence;
    const [a, m, d] = prueba.split("-").map(Number), limite = new Date(a!, m! - 1, d!).getTime(), resto = limite - ahora.getTime();
    if (!(resto > 0) || vence.getTime() < limite) return vence;
    return new Date(ahora.getTime() + (resto > DIA ? resto * 0.7 : Math.max(resto - HORA, MIN)));
}

export function responder(c: Calendario, t: Tarjeta, nota: Nota, ahora: Date, prueba?: string): Tarjeta {
    const { card } = c.review({ card: t.cuando, grade: nota, now: ahora });
    return { ...t, cuando: { ...card, dueAt: antesDeLaPrueba(card.dueAt, ahora, prueba) }, estreno: t.estreno ?? diaLocal(ahora) };
}
/** Cuánto falta para que vuelva según cada respuesta, para ponerlo en su botón. */
export function opciones(c: Calendario, t: Tarjeta, ahora: Date, prueba?: string): string[] {
    const sale: string[] = [];
    for (const p of c.preview({ card: t.cuando, now: ahora })) sale[p.grade - 1] = dentroDe(antesDeLaPrueba(p.card.dueAt, ahora, prueba).getTime() - ahora.getTime());
    return sale;
}
export function dentroDe(ms: number): string {
    const di = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
    if (ms < HORA) return `${Math.max(1, Math.round(ms / MIN))} min`;
    if (ms < DIA) return di(Math.round(ms / HORA), "hora", "horas");
    if (ms < 45 * DIA) return di(Math.round(ms / DIA), "día", "días");
    return di(Math.round(ms / (30.4 * DIA)), "mes", "meses");
}

const esNueva = (t: Tarjeta) => t.cuando.scheduleStatus === "new", enCurso = (t: Tarjeta) => t.cuando.scheduleStatus !== "new" && t.cuando.scheduleStatus !== "review";
/** Lo que toca ahora, en orden: lo que se está aprendiendo, lo vencido y las nuevas que caben hoy. */
export function cola(tarjetas: readonly Tarjeta[], ahora: Date): Tarjeta[] {
    const t = ahora.getTime(), hoy = diaLocal(ahora), porVence = (x: Tarjeta, y: Tarjeta) => x.cuando.dueAt.getTime() - y.cuando.dueAt.getTime();
    const vencidas = tarjetas.filter((x) => !esNueva(x) && x.cuando.dueAt.getTime() <= t).sort((x, y) => Number(enCurso(y)) - Number(enCurso(x)) || porVence(x, y));
    const nuevas = tarjetas.filter(esNueva).sort((x, y) => x.orden - y.orden).slice(0, Math.max(0, NUEVAS_AL_DIA - tarjetas.filter((x) => x.estreno === hoy).length));
    const lista = [...vencidas, ...nuevas];
    return lista.length ? lista : tarjetas.filter((x) => enCurso(x) && x.cuando.dueAt.getTime() <= t + ADELANTO).sort(porVence);
}
/** Cuándo hay que volver, si ahora no toca nada: null si el mazo está vacío. */
export function proxima(tarjetas: readonly Tarjeta[], ahora: Date): Date | null {
    if (tarjetas.some(esNueva)) { const m = new Date(ahora); m.setHours(24, 0, 0, 0); const v = Math.min(m.getTime(), ...tarjetas.filter((x) => !esNueva(x)).map((x) => x.cuando.dueAt.getTime())); return new Date(v); }
    return tarjetas.length ? new Date(Math.min(...tarjetas.map((x) => x.cuando.dueAt.getTime()))) : null;
}
