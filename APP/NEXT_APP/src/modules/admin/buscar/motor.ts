import "server-only";
import { Prisma, type Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { TIPOS, sinTildes, tipoDicho, type Consulta, type Tipo } from "./consulta";
import { trozoCon } from "./resaltar";

/** Lo que devuelve el buscador del panel. El detalle y el trozo son para reconocerlo en la lista, no para leerlo entero. */
export interface Hallazgo { tipo: Tipo; id: string; nombre: string; detalle?: string; /** Dónde calzó, si no fue en el nombre. */ trozo?: string; fecha: string | null; monto: number | null; href: string }
export interface Encontrado {
    hallazgos: Hallazgo[];
    /** Cuántos hay de cada tipo, aunque no se devuelvan todos. */
    cuenta: Partial<Record<Tipo, number>>;
    /** «parecido»: nada calzó tal cual y estos se le parecen («nacetti» por «naceti»). «alguna»: nada tiene todas las palabras, estos tienen una. */
    como: "tal-cual" | "parecido" | "alguna";
}

/** Con qué permiso se ve cada tipo: el mismo de su sección. */
const PERMISO: Record<Tipo, string> = {
    apunte: "notes.own", cliente: "quotations.view", propuesta: "quotations.view", contrato: "crm.contracts.view", oportunidad: "crm.pipeline.view", pago: "crm.payments.view",
    gasto: "crm.expenses.view", mensaje: "contact.manage", postulacion: "jobs.applications.view", oferta: "jobs.vacancies.view", movimiento: "finance.transactions.view",
};
export const tiposDe = (permisos: ReadonlySet<string>) => (Object.keys(TIPOS) as Tipo[]).filter((t) => permisos.has(PERMISO[t]));

const { sql, join, empty } = Prisma;
/** El texto de una propuesta o un contrato, sin su HTML. Los cuantificadores parten perezosos: en Postgres el primero manda. */
const sinHtml = (c: Prisma.Sql) => sql`replace(regexp_replace(regexp_replace(regexp_replace(coalesce(${c}, ''), '<style.*?</style>|<script.*?</script>', ' ', 'gi'), '<[^>]*>', ' ', 'g'), '&([a-zA-Z])(acute|tilde|uml);', '\\1', 'g'), '&nbsp;', ' ')`;
/** Hasta noviembre de 2026 los mensajes se guardaban escapados (ver texto-contacto.ts). */
const legible = (c: Prisma.Sql) => sql`replace(replace(replace(replace(replace(replace(coalesce(${c}, ''), '&#x2F;', '/'), '&#x27;', ''''), '&quot;', '"'), '&gt;', '>'), '&lt;', '<'), '&amp;', '&')`;
const digitos = (c: Prisma.Sql) => sql`regexp_replace(coalesce(${c}, ''), '\\D', '', 'g')`;

/** Una consulta por tipo, todas con las mismas columnas. `suyo` ya trae la condición de dueño. */
function fuente(t: Tipo, userId: string, todo: boolean): Prisma.Sql {
    // El superadmin ve los clientes y propuestas de todos, igual que en Propuestas; lo demás es siempre lo propio.
    const dueno = (c: Prisma.Sql) => (todo ? sql`true` : sql`${c} = ${userId}`);
    switch (t) {
        case "apunte": return sql`SELECT 'apunte' tipo, a.id, coalesce(nullif(a.titulo, ''), CASE WHEN NOT a.reservado THEN nullif(split_part(left(a.texto, 300), E'\n', 1), '') END, a.url, 'Apunte sin título') nombre, concat_ws(' ', a.url, array_to_string(a.etiquetas, ' '), c.name) extra, CASE WHEN a.reservado THEN '' ELSE a.texto END cuerpo, a."updatedAt" fecha, NULL::float8 monto, concat_ws(', ', CASE WHEN a.reservado THEN 'Reservado' END, c.name, nullif('#' || array_to_string(a.etiquetas, ' #'), '#')) detalle, NULL otro, a.etiquetas FROM "Apunte" a LEFT JOIN "QuotationClient" c ON c.id = a."clientId" WHERE a."userId" = ${userId}`;
        case "cliente": return sql`SELECT 'cliente', c.id, c.name, concat_ws(' ', c.company, c."contactName", c."contactEmail", c.email, c.rut, replace(c.rut, '.', ''), c."contactPhone", ${digitos(sql`c."contactPhone"`)}, c.slug), concat_ws(' ', c."workType", c.address, c.notes), c."createdAt", NULL::float8, concat_ws(', ', CASE WHEN c.company <> c.name THEN c.company END, c."contactName"), CASE WHEN c."userId" = ${userId} THEN 'mio' END, NULL::text[] FROM "QuotationClient" c WHERE ${dueno(sql`c."userId"`)}`;
        case "propuesta": return sql`SELECT 'propuesta', q.id, q.folio || ', ' || q."projectName", concat_ws(' ', q."clientName", q."clientEmail"), concat_ws(' ', (SELECT string_agg(v #>> '{}', ' ') FROM jsonb_path_query(q.items, 'strict $.** ? (@.type() == "string")') v), q."paymentTerms", q.timeline, q.notes, ${sinHtml(sql`q."htmlContent"`)}), q."createdAt", q.total, q."clientName", q."clientId", NULL::text[] FROM "Quotation" q WHERE NOT q."isDeleted" AND ${dueno(sql`q."userId"`)}`;
        case "contrato": return sql`SELECT 'contrato', k.id, k."contractNumber" || ', ' || k.title, c.name, concat_ws(' ', k.description, k.terms, ${sinHtml(sql`k."htmlContent"`)}), k."createdAt", k."totalAmount", c.name, NULL, NULL::text[] FROM "Contract" k JOIN "QuotationClient" c ON c.id = k."clientId" WHERE NOT k."isDeleted" AND k."userId" = ${userId}`;
        case "oportunidad": return sql`SELECT 'oportunidad', d.id, d.title, c.name, concat_ws(' ', d.description, d.notes), d."createdAt", d."estimatedValue", c.name, NULL, NULL::text[] FROM "Deal" d JOIN "QuotationClient" c ON c.id = d."clientId" WHERE NOT d."isDeleted" AND d."userId" = ${userId}`;
        case "pago": return sql`SELECT 'pago', p.id, CASE WHEN p.status = 'PAID' THEN 'Pago de ' ELSE 'Cuota por cobrar de ' END || q."clientName", concat_ws(' ', q.folio, q."projectName", p.reference), p.notes, CASE WHEN p.status = 'PAID' THEN p."paidAt" ELSE coalesce(p."dueDate", p."paidAt") END, p.amount, concat_ws(', ', q.folio, q."projectName"), q."clientId", NULL::text[] FROM "QuotationPayment" p JOIN "Quotation" q ON q.id = p."quotationId" WHERE NOT q."isDeleted" AND q."userId" = ${userId}`;
        case "gasto": return sql`SELECT 'gasto', g.id, g.description, c.name, g.notes, g."expenseDate", g.amount, c.name, NULL, NULL::text[] FROM "ClientExpense" g JOIN "QuotationClient" c ON c.id = g."clientId" WHERE NOT g."isDeleted" AND g."userId" = ${userId}`;
        case "mensaje": return sql`SELECT 'mensaje', m.id, 'Mensaje de ' || coalesce(nullif(${legible(sql`m.name`)}, ''), ${legible(sql`m.email`)}), ${legible(sql`m.email`)}, concat_ws(' ', ${legible(sql`m.message`)}, ${legible(sql`m.response`)}), m."createdAt", NULL::float8, ${legible(sql`m.email`)}, ${legible(sql`m.email`)}, NULL::text[] FROM "ContactMessage" m WHERE NOT m."isSpam"`;
        case "postulacion": return sql`SELECT 'postulacion', a.id, coalesce(nullif(a."roleTitle", ''), v.title), coalesce(nullif(a.company, ''), v.company), concat_ws(' ', a.notes, a."nextStep"), a."lastStatusAt", a."offerNet"::float8, coalesce(nullif(a.company, ''), v.company), NULL, NULL::text[] FROM "JobApplication" a JOIN "JobVacancy" v ON v.id = a."vacancyId" WHERE a."userId" = ${userId}`;
        case "oferta": return sql`SELECT 'oferta', v.id, v.title, concat_ws(' ', v.company, v.location), v.description, coalesce(v."postedAt", v."createdAt"), CASE WHEN coalesce(v."salaryCurrency", 'CLP') = 'CLP' THEN coalesce(v."salaryMax", v."salaryMin") END, concat_ws(', ', v.company, v.location), NULL, NULL::text[] FROM "JobVacancy" v WHERE v."isActive" AND v."userId" = ${userId}`;
        case "movimiento": return sql`SELECT 'movimiento', t.id, coalesce(nullif(t.description, ''), nullif(t.merchant, ''), 'Movimiento'), concat_ws(' ', t.merchant, g.name, f.name, t."documentNumber"), t.notes, t."transactionDate", t.amount, concat_ws(', ', g.name, f.name), NULL, NULL::text[] FROM "Transaction" t JOIN "FinanceAccount" f ON f.id = t."accountId" LEFT JOIN "FinanceCategory" g ON g.id = t."categoryId" WHERE NOT t."isDeleted" AND t."userId" = ${userId}`;
    }
}

/** Una fecha guardada a medianoche UTC es un día sin hora; el resto se pasa a la hora de Chile. */
const DIA = sql`CASE WHEN fecha::time = '00:00' THEN fecha::date ELSE (fecha AT TIME ZONE 'UTC' AT TIME ZONE 'America/Santiago')::date END`;

/** «76.543.210-9» y «39.750» se buscan sin los puntos: el RUT y los montos se comparan así. */
const limpiar = (p: string) => (/^\d{1,3}(\.\d{3})+(-[\dk])?$/.test(p) ? p.replace(/\./g, "") : p);

interface Fila { tipo: Tipo; id: string; nombre: string; detalle: string; trozo: string | null; fecha: Date | null; monto: number | null; otro: string | null; total: number; nivel: 0 | 1 | 2 }

/**
 * Busca en todo lo del panel que esa persona puede ver. Todas las palabras tienen que aparecer, en cualquier orden y sin importar
 * tildes; si nada calza tal cual, ofrece lo que se parece y, si tampoco, lo que tiene al menos una. No arma expresiones regulares con lo escrito.
 */
export async function buscar({ userId, role, permisos, consulta: q, porTipo = 4 }: { userId: string; role: Role; permisos: ReadonlySet<string>; consulta: Consulta; porTipo?: number }): Promise<Encontrado> {
    let tipos = tiposDe(permisos); if (q.tipos.length) tipos = tipos.filter((t) => q.tipos.includes(t));
    // Solo los apuntes llevan etiquetas.
    if (q.etiquetas.length) tipos = tipos.filter((t) => t === "apunte");
    const palabras = q.palabras.map(limpiar), sinNada = !palabras.length && !q.etiquetas.length && !q.desde && !q.tipos.length && q.min === undefined && q.max === undefined;
    if (!tipos.length || sinNada) return { hallazgos: [], cuenta: {}, como: "tal-cual" };

    // Por palabra: qué tan bien calza. Vale más al comienzo del nombre que en medio del texto; 0 es que no está.
    const puntos = palabras.map((p) => {
        // «naceti contrato»: el nombre de un tipo, en singular, también calza con las cosas de ese tipo.
        const n = /^\d{3,12}$/.test(p) ? Number(p) : null, suTipo = tipoDicho(p);
        return sql`CASE WHEN strpos(nn, ${p}) = 1 THEN 9 WHEN strpos(' ' || nn, ${` ${p}`}) > 0 THEN 7 WHEN strpos(nn, ${p}) > 0 THEN 5 ${n === null ? empty : sql`WHEN round(monto) = ${n}::float8 THEN 5`} WHEN strpos(' ' || ne, ${` ${p}`}) > 0 THEN 4 WHEN strpos(ne, ${p}) > 0 THEN 3 ${suTipo ? sql`WHEN tipo = ${suTipo} THEN 2` : empty} WHEN strpos(nc, ${p}) > 0 THEN 1 ELSE 0 END`;
    });
    const seParece = palabras.map((p) => (p.length >= 4 && !p.includes(" ") && !/\d/.test(p) ? sql`word_similarity(${p}, nn || ' ' || ne) >= 0.6` : sql`false`));
    const exacto = puntos.length ? join(puntos.map((x) => sql`(${x}) > 0`), " AND ") : sql`true`;
    const parecido = puntos.length ? join(puntos.map((x, i) => sql`((${x}) > 0 OR ${seParece[i]!})`), " AND ") : sql`true`;
    // 0: están todas. 1: están o se parecen todas. 2: está alguna. Se muestra solo el mejor nivel que haya.
    // De las cortas («or», «de») no se busca una sola: están en casi todo.
    const largas = puntos.filter((_, i) => palabras[i]!.length > 2), alguna = puntos.length > 1 && largas.length ? join(largas.map((x) => sql`(${x}) > 0`), " OR ") : sql`false`;
    const filtros = [
        ...(q.desde ? [sql`(${DIA}) BETWEEN ${q.desde}::date AND ${q.hasta ?? q.desde}::date`] : []),
        ...(q.min !== undefined ? [sql`monto >= ${q.min}::float8`] : []), ...(q.max !== undefined ? [sql`monto <= ${q.max}::float8`] : []),
        ...(q.etiquetas.length ? [sql`etiquetas @> ${q.etiquetas}::text[]`] : []),
    ];
    const larga = [...palabras].sort((a, b) => b.length - a.length)[0] ?? "";

    const filas = await prisma.$queryRaw<Fila[]>`
        WITH todo(tipo, id, nombre, extra, cuerpo, fecha, monto, detalle, otro, etiquetas) AS (${join(tipos.map((t) => fuente(t, userId, role === "SUPERADMIN")), " UNION ALL ")}),
        listo AS MATERIALIZED (SELECT *, lower(unaccent(nombre)) nn, lower(unaccent(coalesce(extra, ''))) ne, lower(unaccent(coalesce(cuerpo, ''))) nc FROM todo ${filtros.length ? sql`WHERE ${join(filtros, " AND ")}` : empty}),
        calzan AS (SELECT *, CASE WHEN ${exacto} THEN 0 WHEN ${parecido} THEN 1 ELSE 2 END AS nivel, ${puntos.length ? join(puntos.map((x) => sql`(${x})`), " + ") : sql`0`} AS puntos FROM listo WHERE (${parecido}) OR (${alguna})),
        orden AS (SELECT *, count(*) OVER (PARTITION BY tipo)::int AS total, row_number() OVER (PARTITION BY tipo ORDER BY puntos DESC, fecha DESC NULLS LAST) AS n FROM calzan WHERE nivel = (SELECT min(nivel) FROM calzan))
        SELECT tipo, id, left(nombre, 200) nombre, detalle, CASE WHEN ${larga} <> '' AND strpos(nn, ${larga}) = 0 AND strpos(nc, ${larga}) > 0 THEN substring(cuerpo FROM greatest(1, strpos(nc, ${larga}) - 90) FOR 260) END trozo, fecha, monto, otro, total, nivel
        FROM orden WHERE n <= ${porTipo} ORDER BY puntos DESC, fecha DESC NULLS LAST`;

    const cuenta: Partial<Record<Tipo, number>> = {}; for (const f of filas) cuenta[f.tipo] = f.total;
    return {
        cuenta, como: (["tal-cual", "parecido", "alguna"] as const)[filas[0]?.nivel ?? 0],
        hallazgos: filas.map((f) => ({ tipo: f.tipo, id: f.id, nombre: f.nombre, detalle: f.detalle || undefined, trozo: f.trozo ? trozoCon(f.trozo, larga) : undefined, fecha: f.fecha?.toISOString() ?? null, monto: f.monto, href: direccion(f) })),
    };
}

function direccion({ tipo, id, otro, nombre }: Pick<Fila, "tipo" | "id" | "otro" | "nombre">): string {
    const ver = `?ver=${encodeURIComponent(id)}`;
    switch (tipo) {
        case "apunte": return `/admin/apuntes${ver}`;
        case "cliente": return otro === "mio" ? `/admin/clientes/${id}` : `/admin/cotizaciones/${id}`;
        // Sin cliente asignado, la propuesta vive en la lista general.
        case "propuesta": return otro ? `/admin/cotizaciones/${otro}${ver}` : "/admin/cotizaciones";
        case "contrato": return `/admin/gestion-comercial/contratos${ver}`;
        case "oportunidad": return `/admin/gestion-comercial/pipeline${ver}`;
        case "pago": return `/admin/gestion-comercial/pagos${ver}`;
        case "gasto": return `/admin/gestion-comercial/gastos${ver}`;
        case "mensaje": return `/admin/contact?q=${encodeURIComponent(otro ?? "")}`;
        case "postulacion": return `/admin/jobs/pipeline${ver}`;
        case "oferta": return `/admin/jobs/analysis?vacancyId=${encodeURIComponent(id)}`;
        case "movimiento": return `/admin/finance/transactions?q=${encodeURIComponent(sinTildes(nombre) === "movimiento" ? "" : nombre.slice(0, 80))}`;
    }
}
