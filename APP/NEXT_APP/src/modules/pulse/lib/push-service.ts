import { getRedisClient, isRedisAvailable } from "@/lib/redis";
import { enviar, idDe, pushConfigurado, type Suscripcion } from "@/lib/push";
import { armarAviso, armarResumen, elegir, esDeNoche, HORA_RESUMEN, horaLocal, leerPreferencias, MAX_POR_DIA, type Carga, type PreferenciasAviso } from "@/modules/pulse/lib/avisos";
import type { PulseNewsItem } from "@/modules/pulse/types";

/**
 * Los avisos del blog. Cada navegador tiene sus temas y su ritmo; nada de noche, cuatro al día como máximo y nunca dos
 * veces la misma nota. Se guarda en Redis solo lo que hace falta para enviar: ni nombre, ni correo, ni dirección IP.
 */
const LISTA = "pulse:push:subscriptions", UNA = (id: string) => `pulse:push:subscription:${id}`, ENVIADAS = (id: string) => `pulse:push:enviadas:${id}`;
const DIA_S = 86_400;
/** Más que esto no es un blog personal: es alguien llenando la base. */
const MAX_SUSCRIPCIONES = 5000;

interface Guardada extends Suscripcion { prefs: PreferenciasAviso }

export async function guardarSuscripcion(s: Suscripcion, prefs: PreferenciasAviso, notas: PulseNewsItem[] = []): Promise<"ok" | "lleno"> {
    if (!(await isRedisAvailable())) throw new Error("Redis no disponible para suscripciones push");
    const r = await getRedisClient(), id = idDe(s.endpoint), nueva = !(await r.sIsMember(LISTA, id));
    if (nueva && (await r.sCard(LISTA)) >= MAX_SUSCRIPCIONES) return "lleno";
    await r.set(UNA(id), JSON.stringify({ ...s, prefs } satisfies Guardada));
    await r.sAdd(LISTA, id);
    // Quien se suscribe hoy no recibe de golpe lo que ya estaba publicado: eso lo tiene en pantalla.
    if (nueva && notas.length) { await r.sAdd(ENVIADAS(id), notas.map((n) => idDe(n.id))); await r.expire(ENVIADAS(id), 3 * DIA_S); }
    return "ok";
}

export async function leerGuardada(endpoint: string): Promise<Guardada | null> {
    if (!(await isRedisAvailable())) return null;
    const crudo = await (await getRedisClient()).get(UNA(idDe(endpoint)));
    return crudo ? leer(crudo) : null;
}
function leer(crudo: string): Guardada | null {
    // Las suscripciones de antes de las preferencias no traen `prefs`: quedan con todo y solo lo importante.
    try { const d = JSON.parse(crudo) as Partial<Guardada>; return d.endpoint && d.keys ? { endpoint: d.endpoint, keys: d.keys, prefs: leerPreferencias(d.prefs) } : null; } catch { return null; }
}

export async function quitarSuscripcion(endpoint: string): Promise<void> {
    if (!(await isRedisAvailable())) return;
    const id = idDe(endpoint), r = await getRedisClient();
    await r.del([UNA(id), ENVIADAS(id)]);
    await r.sRem(LISTA, id);
}

/** El navegador cambió su dirección de avisos: la nueva hereda las preferencias. Solo si la anterior existía. */
export async function renovarSuscripcion(anterior: string, nueva: Suscripcion): Promise<boolean> {
    const g = await leerGuardada(anterior);
    if (!g) return false;
    if (anterior !== nueva.endpoint) { await guardarSuscripcion(nueva, g.prefs); await quitarSuscripcion(anterior); }
    return true;
}

/** Una vuelta: decide qué le toca a cada navegador a esta hora y lo manda. */
export async function avisarSuscriptores(notas: PulseNewsItem[], ahora = new Date()): Promise<{ enviados: number }> {
    let enviados = 0;
    if (!pushConfigurado() || !notas.length || !(await isRedisAvailable())) return { enviados };
    const r = await getRedisClient();
    for (const id of await r.sMembers(LISTA)) {
        const crudo = await r.get(UNA(id)), g = crudo ? leer(crudo) : null;
        if (!g) { await r.sRem(LISTA, id); continue; }
        const { hora, fecha } = horaLocal(g.prefs.zona, ahora);
        if (esDeNoche(hora)) continue;
        let carga: Carga | null = null, marcar: string[] = [];
        if (g.prefs.ritmo === "diario") {
            if (hora < HORA_RESUMEN) continue;
            carga = armarResumen(notas, g.prefs, ahora);
            // La marca se pone antes de enviar: si el servicio falla, se pierde un resumen, no se repite cada 15 minutos.
            if (!carga || (await r.set(`pulse:push:diario:${id}:${fecha}`, "1", { NX: true, EX: 2 * DIA_S })) !== "OK") continue;
        } else {
            const ya = new Set(await r.sMembers(ENVIADAS(id)));
            const nota = elegir(notas.filter((n) => !ya.has(idDe(n.id))), g.prefs, new Set(), ahora);
            if (!nota) continue;
            const cuenta = `pulse:push:cuenta:${id}:${fecha}`, van = await r.incr(cuenta);
            if (van === 1) await r.expire(cuenta, 2 * DIA_S);
            if (van > MAX_POR_DIA) continue;
            carga = armarAviso(nota); marcar = [idDe(nota.id)];
        }
        if (marcar.length) { await r.sAdd(ENVIADAS(id), marcar); await r.expire(ENVIADAS(id), 3 * DIA_S); }
        const como = await enviar(g, carga, { horas: g.prefs.ritmo === "diario" ? 10 : 6 });
        if (como === "ok") enviados++;
        else if (como === "ida") await quitarSuscripcion(g.endpoint);
    }
    return { enviados };
}
