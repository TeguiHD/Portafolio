import { getCached, setCached } from "@/lib/redis";
import { crearCache, pedirJson, pedirTexto } from "@/modules/pulse/lib/red";
import { PROGRAMAS, armarRadar, type CicloVersion, type DatosRadar, type EntradaKev } from "@/modules/pulse/lib/programas";

/**
 * Los datos de «¿Te afecta?»: el catálogo de fallas en uso de CISA (dominio público) y los fines de soporte de endoflife.date.
 * Se leen dos veces al día y sirven para todos: qué programas marcó cada persona no sale de su navegador.
 */
const KEV = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const HORAS = 3_600_000, RESPALDO = "pulse:radar:v1";
const cache = crearCache<DatosRadar>("radar", 12 * HORAS, 14 * 24 * HORAS);

const hoyEnChile = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());

async function leerCatalogo(): Promise<EntradaKev[]> {
    // Lo nuevo va al comienzo: con 600 KB alcanza de sobra para tres meses (el archivo entero pasa de 2 MB).
    const texto = await pedirTexto(KEV, { plazo: 12_000, maxBytes: 600_000, truncar: true });
    const lista = (texto.slice(texto.indexOf("[")).match(/\{[^{}]*\}/g) ?? []).flatMap((t) => { try { return [JSON.parse(t) as EntradaKev]; } catch { return []; } });
    if (lista.length < 20) throw new Error("el catálogo de CISA vino vacío");
    return lista;
}
async function cargar(): Promise<DatosRadar> {
    const pendientes = [...new Set(PROGRAMAS.flatMap((p) => p.ciclos ?? []))], ciclos: Record<string, CicloVersion[]> = {};
    const lectores = Array.from({ length: 4 }, async () => {
        for (let c = pendientes.shift(); c; c = pendientes.shift()) {
            const lista = await pedirJson<CicloVersion[]>(`https://endoflife.date/api/${c}.json`, { plazo: 8000 }).catch(() => null);
            if (Array.isArray(lista)) ciclos[c] = lista;
        }
    });
    const [kev] = await Promise.all([leerCatalogo(), ...lectores]);
    return armarRadar(kev, ciclos, hoyEnChile());
}

export async function getRadarCached(): Promise<DatosRadar> {
    if (!cache.verGuardado()) {
        const previa = await getCached<DatosRadar>(RESPALDO).catch(() => null);
        if (previa?.fallas?.length) cache.sembrar(previa);
    }
    const { valor, cacheado } = await cache.leer(cargar);
    if (!cacheado) void setCached(RESPALDO, valor, 14 * 86_400).catch(() => undefined);
    return valor;
}
