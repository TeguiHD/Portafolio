import "server-only";
import { prisma } from "@/lib/prisma";
import { PUBLICAS } from "@/modules/admin/hoy/datos";

/**
 * Las cifras de «Visitas». Todo se cuenta en la base, en días de Chile, y solo personas en el sitio público (PUBLICAS). Una
 * «visita» es una pestaña desde que se abre: las filas de antes de medirlas así se juntan por huella y día.
 */
export const RANGOS = [1, 7, 30, 90] as const;
export function rangoDe(v: string | string[] | undefined): number { const n = Number(Array.isArray(v) ? v[0] : v); return (RANGOS as readonly number[]).includes(n) ? n : 30; }

const DESDE = `((((now() AT TIME ZONE 'America/Santiago')::date - ($1::int - 1))::timestamp AT TIME ZONE 'America/Santiago') AT TIME ZONE 'UTC')`;
const VISITA = `coalesce(visita, ip || to_char("createdAt", 'YYMMDD'), id::text)`;
const RUTA = `split_part(path, '?', 1)`;
const EN = `"createdAt" >= ${DESDE} AND ${PUBLICAS}`;
const sql = <T>(q: string, ...v: unknown[]) => prisma.$queryRawUnsafe<T[]>(q, ...v);

export interface Fila { clave: string; n: number; extra?: string | null }

export interface Personas {
    visitas: number; personas: number; vuelven: number | null; paginas: number; mediana: number | null;
    paises: Fila[]; ciudades: Fila[]; redes: Fila[]; equipos: Fila[]; navegadores: Fila[]; sistemas: Fila[];
    /** [día de la semana, lunes = 0][hora] */
    horas: number[][];
    ultimas: { id: string; cuando: string; pais: string | null; region: string | null; ciudad: string | null; red: string | null; ip: string | null; equipo: string | null; navegador: string | null; sistema: string | null; origen: string | null; vuelve: boolean | null; segundos: number | null; rutas: string[] }[];
}
export async function datosPersonas(dias: number): Promise<Personas> {
    const por = (col: string, extra = "NULL::text", tope = 8) => sql<Fila>(`SELECT ${col} AS clave, count(DISTINCT ${VISITA})::int AS n, min(${extra}) AS extra FROM "PageView" WHERE ${EN} AND ${col} IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT ${tope}`, dias);
    const [[t], [m], paises, ciudades, redes, equipos, navegadores, sistemas, horas, ultimas] = await Promise.all([
        sql<{ visitas: number; personas: number; paginas: number; vuelven: number | null }>(`SELECT count(DISTINCT ${VISITA})::int AS visitas, count(DISTINCT ip)::int AS personas, count(*)::int AS paginas,
            (count(DISTINCT visita) FILTER (WHERE vuelve) * 100.0 / nullif(count(DISTINCT visita) FILTER (WHERE vuelve IS NOT NULL), 0))::float8 AS vuelven FROM "PageView" WHERE ${EN}`, dias),
        sql<{ s: number | null }>(`SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY s)::float8 AS s FROM (SELECT sum(segundos) AS s FROM "PageView" WHERE ${EN} AND visita IS NOT NULL AND segundos IS NOT NULL GROUP BY visita) x`, dias),
        por("country"), por("ciudad", `concat_ws(', ', region, country)`, 12), por("red", "NULL::text", 10), por("equipo"), por("navegador"), por("sistema"),
        sql<{ d: number; h: number; n: number }>(`SELECT extract(isodow FROM l)::int - 1 AS d, extract(hour FROM l)::int AS h, count(DISTINCT v)::int AS n FROM (SELECT ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Santiago') AS l, ${VISITA} AS v FROM "PageView" WHERE ${EN}) x GROUP BY 1, 2`, dias),
        sql<Personas["ultimas"][number]>(`SELECT ${VISITA} AS id, to_char(min("createdAt"), 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS cuando, min(country) AS pais, min(region) AS region, min(ciudad) AS ciudad, min(red) AS red, min("ipCorta") AS ip, min(equipo) AS equipo,
            min(navegador) AS navegador, min(sistema) AS sistema, min(referrer) AS origen, bool_or(vuelve) AS vuelve, sum(segundos)::int AS segundos, (array_agg(${RUTA} ORDER BY "createdAt"))[1:12] AS rutas
            FROM "PageView" WHERE ${EN} GROUP BY 1 ORDER BY max("createdAt") DESC LIMIT 25`, dias),
    ]);
    const reja = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
    for (const h of horas) reja[h.d]![h.h] = h.n;
    return { visitas: t?.visitas ?? 0, personas: t?.personas ?? 0, vuelven: t?.vuelven ?? null, paginas: t?.paginas ?? 0, mediana: m?.s ?? null, paises, ciudades, redes, equipos, navegadores, sistemas, horas: reja, ultimas };
}

/** El nombre de cada herramienta como está en el panel. */
export const nombresHerramientas = async (): Promise<Map<string, string>> => new Map((await prisma.tool.findMany({ select: { slug: true, name: true } })).map((h) => [h.slug, h.name]));

export interface FilaContenido { ruta: string; vistas: number; personas: number; /** De cada cien que la abrieron, cuántas la usaron. */ uso: number | null; mediana: number | null }
/** Cada página con cuánto se abre, cuánto se usa de verdad y cuánto rato se queda la gente. */
export async function datosContenido(dias: number): Promise<{ filas: FilaContenido[]; herramientas: Map<string, string> }> {
    const [filas, herramientas] = await Promise.all([
        sql<FilaContenido>(`WITH v AS (SELECT ${RUTA} AS ruta, vista, ${VISITA} AS quien, segundos FROM "PageView" WHERE ${EN}), u AS (SELECT DISTINCT vista FROM "Interaccion" WHERE "createdAt" >= ${DESDE} AND tipo IN ('uso', 'juego'))
            SELECT v.ruta, count(*)::int AS vistas, count(DISTINCT v.quien)::int AS personas, (count(u.vista) * 100.0 / nullif(count(v.vista), 0))::float8 AS uso, percentile_cont(0.5) WITHIN GROUP (ORDER BY v.segundos)::float8 AS mediana
            FROM v LEFT JOIN u ON u.vista = v.vista GROUP BY 1 ORDER BY 3 DESC, 2 DESC, 1 LIMIT 400`, dias),
        nombresHerramientas(),
    ]);
    return { filas, herramientas };
}

export interface Recorrido {
    /** Veces que se abrió la portada con medidas. */
    portada: number; tramos: Fila[]; medianas: Record<string, number>; hondura: { p: number; n: number }[]; mediana: number | null;
    con3d: number; piezas: Fila[]; historia: Fila[];
    contacto: { ven: number; abren: number; escriben: number; envian: number; copian: number; mensajes: number };
    llegan: Fila[]; siguen: Fila[];
}
export async function datosRecorrido(dias: number): Promise<Recorrido> {
    const casa = `${EN} AND ${RUTA} = '/' AND segundos IS NOT NULL`, desde = `"createdAt" >= ${DESDE}`;
    const [[p], tramos, piezas, historia, [c], [vio], [men], llegan, siguen, [d3]] = await Promise.all([
        sql<{ n: number; m: number | null; a: number; b: number; c: number; d: number }>(`SELECT count(*)::int AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY segundos)::float8 AS m, count(*) FILTER (WHERE hondura >= 25)::int AS a, count(*) FILTER (WHERE hondura >= 50)::int AS b, count(*) FILTER (WHERE hondura >= 75)::int AS c, count(*) FILTER (WHERE hondura >= 97)::int AS d FROM "PageView" WHERE ${casa}`, dias),
        sql<Fila & { m: number }>(`SELECT t.key AS clave, count(*)::int AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY t.value::float8)::float8 AS m FROM "PageView", jsonb_each_text(tramos) t WHERE ${casa} AND tramos IS NOT NULL GROUP BY 1`, dias),
        sql<Fila>(`SELECT objetivo AS clave, count(DISTINCT vista)::int AS n FROM "Interaccion" WHERE ${desde} AND tipo = '3d' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 12`, dias),
        sql<Fila>(`SELECT objetivo AS clave, count(DISTINCT vista)::int AS n FROM "Interaccion" WHERE ${desde} AND tipo = 'historia' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 16`, dias),
        sql<{ abren: number; escriben: number; envian: number; copian: number }>(`SELECT count(DISTINCT vista) FILTER (WHERE objetivo = 'abre')::int AS abren, count(DISTINCT vista) FILTER (WHERE objetivo = 'escribe')::int AS escriben, count(DISTINCT vista) FILTER (WHERE objetivo = 'envia')::int AS envian, count(DISTINCT vista) FILTER (WHERE objetivo = 'copia-correo')::int AS copian FROM "Interaccion" WHERE ${desde} AND tipo = 'contacto'`, dias),
        sql<{ n: number }>(`SELECT count(*)::int AS n FROM "PageView" WHERE ${EN} AND vista IS NOT NULL AND (${RUTA} = '/contacto' OR tramos ? 'contacto')`, dias),
        sql<{ n: number }>(`SELECT count(*)::int AS n FROM "ContactMessage" WHERE ${desde} AND NOT "isSpam"`, dias),
        sql<Fila>(`SELECT ruta AS clave, count(*)::int AS n FROM (SELECT DISTINCT ON (${VISITA}) ${RUTA} AS ruta FROM "PageView" WHERE ${EN} ORDER BY ${VISITA}, "createdAt") x GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 8`, dias),
        sql<Fila>(`SELECT coalesce(sigue, '') AS clave, count(*)::int AS n FROM (SELECT ${RUTA} AS ruta, lead(${RUTA}) OVER (PARTITION BY visita ORDER BY "createdAt") AS sigue FROM "PageView" WHERE ${EN} AND visita IS NOT NULL) x WHERE ruta = '/' AND sigue IS DISTINCT FROM '/' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 9`, dias),
        sql<{ n: number }>(`SELECT count(DISTINCT vista)::int AS n FROM "Interaccion" WHERE ${desde} AND tipo = '3d' AND ruta = '/'`, dias),
    ]);
    return {
        portada: p?.n ?? 0, mediana: p?.m ?? null, tramos, medianas: Object.fromEntries(tramos.map((t) => [t.clave, t.m])), hondura: [[25, p?.a], [50, p?.b], [75, p?.c], [100, p?.d]].map(([q, n]) => ({ p: q!, n: n ?? 0 })),
        con3d: d3?.n ?? 0, piezas, historia, contacto: { ven: vio?.n ?? 0, abren: c?.abren ?? 0, escriben: c?.escriben ?? 0, envian: c?.envian ?? 0, copian: c?.copian ?? 0, mensajes: men?.n ?? 0 }, llegan, siguen,
    };
}

export interface Publicacion { fuente: string; nombre: string; ruta: string; desde: string; visitas: number; paginas: number; mediana: number | null; usaron: number; contacto: number }
/** Qué trajo cada enlace con marca (src/lib/enlace-publicado.ts): cuántos llegaron, cuánto se quedaron y si hicieron algo. Cuenta la visita entera. */
export async function datosPublicaciones(dias: number): Promise<Publicacion[]> {
    return sql<Publicacion>(`WITH v AS (SELECT ${VISITA} AS quien, ${RUTA} AS ruta, vista, segundos, tramos, "createdAt" AS cuando, substring(path from 'utm_source=([A-Za-z0-9._-]{1,40})') AS fuente, substring(path from 'utm_campaign=([A-Za-z0-9._-]{1,60})') AS nombre FROM "PageView" WHERE ${EN}),
        m AS (SELECT DISTINCT ON (quien) quien, fuente, coalesce(nombre, '') AS nombre, ruta FROM v WHERE fuente IS NOT NULL ORDER BY quien, cuando),
        t AS (SELECT v.quien, count(*)::int AS paginas, sum(v.segundos) AS s, bool_or(v.ruta = '/contacto' OR v.tramos ? 'contacto') AS contacto, bool_or(EXISTS (SELECT 1 FROM "Interaccion" i WHERE i.vista = v.vista AND i.tipo IN ('uso', 'juego'))) AS uso, min(v.cuando) AS cuando FROM v JOIN m USING (quien) GROUP BY 1)
        SELECT m.fuente, m.nombre, (array_agg(m.ruta ORDER BY t.cuando))[1] AS ruta, to_char(min(t.cuando), 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS desde, count(*)::int AS visitas, sum(t.paginas)::int AS paginas,
            percentile_cont(0.5) WITHIN GROUP (ORDER BY t.s)::float8 AS mediana, count(*) FILTER (WHERE t.uso)::int AS usaron, count(*) FILTER (WHERE t.contacto)::int AS contacto
        FROM m JOIN t USING (quien) GROUP BY 1, 2 ORDER BY 5 DESC, 4 DESC LIMIT 60`, dias);
}

export interface Punto { o: string; x: number | null; y: number | null; n: number; t: "toque" | "mudo" | "insiste" }
export interface Calor { rutas: Fila[]; puntos: Punto[]; tocados: Fila[]; dudas: Fila[]; vistas: number }
/** Los toques de una página en un tipo de equipo, juntos por elemento y por punto (en centésimas). */
export async function datosCalor(dias: number, ruta: string, equipo: string): Promise<Calor> {
    const en = `"createdAt" >= ${DESDE} AND tipo IN ('toque', 'mudo', 'insiste')`, aqui = `${en} AND ruta = $2 AND coalesce(equipo, 'computador') = $3`;
    const lista = (t: string) => sql<Fila>(`SELECT coalesce(min(etiqueta), objetivo) AS clave, count(*)::int AS n, objetivo AS extra FROM "Interaccion" WHERE ${aqui} AND tipo IN (${t}) GROUP BY objetivo ORDER BY 2 DESC, 1 LIMIT 12`, dias, ruta, equipo);
    const [rutas, puntos, tocados, dudas, [v]] = await Promise.all([
        sql<Fila>(`SELECT ruta AS clave, count(*)::int AS n FROM "Interaccion" WHERE ${en} GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 60`, dias),
        sql<Punto>(`SELECT objetivo AS o, round(x::numeric, 2)::float8 AS x, round(y::numeric, 2)::float8 AS y, tipo AS t, count(*)::int AS n FROM "Interaccion" WHERE ${aqui} GROUP BY 1, 2, 3, 4 ORDER BY 5 DESC LIMIT 2500`, dias, ruta, equipo),
        lista(`'toque'`), lista(`'mudo', 'insiste'`),
        sql<{ n: number }>(`SELECT count(*)::int AS n FROM "PageView" WHERE ${EN} AND ${RUTA} = $2 AND coalesce(equipo, 'computador') = $3`, dias, ruta, equipo),
    ]);
    return { rutas, puntos, tocados, dudas, vistas: v?.n ?? 0 };
}

export interface EnElSitio { ruta: string; ciudad: string | null; pais: string | null; equipo: string | null; desde: number; segundos: number }
/** Quién está ahora: páginas que dieron señales en los últimos 75 segundos (mientras alguien las mira avisan cada 30). */
export async function ahoraEnElSitio(): Promise<EnElSitio[]> {
    return sql<EnElSitio>(`SELECT ruta, ciudad, pais, equipo, desde, segundos FROM (SELECT DISTINCT ON (visita) ${RUTA} AS ruta, ciudad, country AS pais, equipo, extract(epoch FROM (now() AT TIME ZONE 'UTC') - "createdAt")::int AS desde, coalesce(segundos, 0) AS segundos, ultima
        FROM "PageView" WHERE ultima > (now() AT TIME ZONE 'UTC') - interval '75 seconds' AND ${PUBLICAS} ORDER BY visita, "createdAt" DESC) x ORDER BY ultima DESC LIMIT 20`);
}
