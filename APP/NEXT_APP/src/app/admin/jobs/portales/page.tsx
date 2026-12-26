import { Suspense } from "react";
import { ExternalLink, Search } from "lucide-react";
import { requirePagePermission } from "@/lib/page-security";
import { prisma } from "@/lib/prisma";
import { calcular } from "@/lib/empleos/calce";
import { nombreHabilidad } from "@/lib/empleos/habilidades";
import { desdeChile } from "@/lib/empleos/oferta";
import { PORTALES, POR_ENLACE, relevancia, type OfertaWeb } from "@/lib/empleos/portales";
import { queBuscar } from "@/lib/empleos/que-buscar";
import { escribirSueldo } from "@/lib/empleos/sueldo-oferta";
import { aCalce, cargarCv } from "@/services/empleos/analisis";
import { buscarOfertas } from "@/services/empleos/buscar";
import { baseSueldo, comparar } from "@/services/empleos/datos";
import { BOTON, BOTON_ICONO, CAMPO, CHIP, ENLACE, ETIQUETA } from "../estilos";
import { Encabezado, hace, Liquido, TextoDecision, yaEsLiquido } from "../components/Piezas";
import { ScoreBadge } from "../components/ScoreBadge";
import { WORK_MODE_LABELS } from "../types";
import { Guardar } from "./Guardar";
import { Estado } from "@/modules/admin/armazon/Estado";

export const dynamic = "force-dynamic";

const ORDEN = { calce: "Las que más calzan", sueldo: "Las que más pagan", postulantes: "Con menos postulantes", nuevas: "Las más nuevas" } as const;
type Orden = keyof typeof ORDEN;
type Parametros = { q?: string; donde?: string; orden?: string; sueldo?: string; chile?: string };
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function PortalesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const s = await requirePagePermission("jobs.vacancies.view");
    const crudos = await searchParams, p: Parametros = Object.fromEntries(Object.entries(crudos).map(([k, v]) => [k, uno(v)]));
    const q = (p.q ?? "").trim().slice(0, 80), orden: Orden = p.orden && Object.hasOwn(ORDEN, p.orden) ? (p.orden as Orden) : "calce";
    const donde = p.donde === "chile" || p.donde === "mundo" ? p.donde : "todo";
    return (
        <div className="space-y-8">
            <Encabezado titulo="Buscar ofertas">Busca en {Object.values(PORTALES).length} portales a la vez y ordena por lo que calza con tu CV principal. A los portales solo les llega la palabra que buscas.</Encabezado>
            <form method="get" role="search" className="grid gap-4 border-y border-[var(--linea)] py-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] lg:items-end">
                <div>
                    <label htmlFor="q" className={ETIQUETA}>Cargo o tecnología</label>
                    <input id="q" name="q" type="search" defaultValue={q} required minLength={2} maxLength={80} placeholder="desarrollador full stack" enterKeyHint="search" className={CAMPO} />
                </div>
                <div>
                    <label htmlFor="donde" className={ETIQUETA}>Dónde</label>
                    <select id="donde" name="donde" defaultValue={donde} className={CAMPO}>
                        <option value="todo">Chile y el mundo</option><option value="chile">Chile y Latinoamérica</option><option value="mundo">Remoto en el mundo</option>
                    </select>
                </div>
                <div>
                    <label htmlFor="orden" className={ETIQUETA}>Primero</label>
                    <select id="orden" name="orden" defaultValue={orden} className={CAMPO}>{Object.entries(ORDEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                </div>
                <button type="submit" className={BOTON}><Search className="size-4" aria-hidden="true" />Buscar</button>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm sm:col-span-2 lg:col-span-4">
                    <label className="inline-flex min-h-9 items-center gap-2"><input type="checkbox" name="sueldo" value="1" defaultChecked={p.sueldo === "1"} className="size-4 accent-[var(--acento)]" />Solo las que dicen cuánto pagan</label>
                    <label className="inline-flex min-h-9 items-center gap-2"><input type="checkbox" name="chile" value="1" defaultChecked={p.chile === "1"} className="size-4 accent-[var(--acento)]" />Ocultar las que no aceptan gente de Chile</label>
                </div>
            </form>
            {q.length >= 2 ? (
                <Suspense key={JSON.stringify([q, donde, orden, p.sueldo, p.chile])} fallback={<p role="status" className="py-6 text-[var(--mut)]">Buscando en los portales…</p>}>
                    <Resultados userId={s.user.id} q={q} donde={donde} orden={orden} conSueldo={p.sueldo === "1"} soloChile={p.chile === "1"} />
                </Suspense>
            ) : (
                <Suspense fallback={null}><Sugeridas userId={s.user.id} /></Suspense>
            )}
            <section aria-labelledby="por-enlace" className="border-t border-[var(--linea)] pt-6">
                <h3 id="por-enlace" className="text-lg font-semibold text-[var(--txt)]">{q ? `Busca «${q}» también en` : "También puedes buscar en"}</h3>
                <p className="mt-1 max-w-[68ch] text-sm text-[var(--mut)]">Estos portales no aceptan que un programa busque por ti. Se abren con tu búsqueda; cuando una oferta te interese, copia su enlace e <a href="/admin/jobs/search?importar=1" className={`${ENLACE} underline`}>impórtala aquí</a>. Desde el teléfono basta con Compartir y elegir Panel.</p>
                <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
                    {POR_ENLACE.map((x) => <li key={x.nombre}><a href={x.busqueda(q || "desarrollador")} target="_blank" rel="noopener noreferrer" className={`${ENLACE} inline-flex min-h-10 items-center gap-1.5`}>{x.nombre}<ExternalLink className="size-3.5" aria-hidden="true" /><span className="sr-only"> (otra pestaña)</span></a></li>)}
                </ul>
            </section>
        </div>
    );
}

/** Con qué partir, según el CV principal. */
async function Sugeridas({ userId }: { userId: string }) {
    const cv = await cargarCv(userId), lista = cv ? queBuscar(aCalce(cv)) : [];
    if (!lista.length) return <p className="text-[var(--mut)]">Escribe un cargo o una tecnología para empezar.</p>;
    return (
        <div>
            <p className="text-[var(--mut)]">Según tu CV principal, puedes partir por:</p>
            <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">{lista.map((t) => <li key={t}><a className={`${ENLACE} inline-flex min-h-10 items-center underline`} href={`?q=${encodeURIComponent(t)}`}>{t}</a></li>)}</ul>
        </div>
    );
}

const TOPE = 60;
async function Resultados({ userId, q, donde, orden, conSueldo, soloChile }: { userId: string; q: string; donde: "todo" | "chile" | "mundo"; orden: Orden; conSueldo: boolean; soloChile: boolean }) {
    const [{ ofertas, fallaron }, cv, base, mias] = await Promise.all([
        buscarOfertas(q, donde), cargarCv(userId), baseSueldo(userId),
        prisma.jobVacancy.findMany({ where: { userId, sourceExternalId: { not: null } }, select: { id: true, source: true, sourceExternalId: true } }),
    ]);
    const guardadas = new Map(mias.map((v) => [`${v.source}|${v.sourceExternalId}`, v.id])), perfil = cv ? aCalce(cv) : null;
    const filas = ofertas.map((o) => {
        const presencial = o.modalidad === "ONSITE" || o.modalidad === "HYBRID";
        const c = perfil ? calcular(perfil, { titulo: o.titulo, texto: o.texto, ubicaciones: o.ubicaciones, presencial, tieneSueldo: !!o.sueldo, postulantes: o.postulantes, publicada: o.publicada ? new Date(o.publicada) : null }) : null;
        return { o, c, sueldo: comparar(o.sueldo, esChilena(o), base), chile: desdeChile(o.ubicaciones, o.texto, presencial).puede, enTitulo: relevancia(q, o) === 2 };
    }).filter((f) => (!conSueldo || f.o.sueldo) && (!soloChile || f.chile !== false));
    const valor = { calce: (f: (typeof filas)[number]) => f.c?.puntaje ?? 0, sueldo: (f: (typeof filas)[number]) => f.sueldo?.liquido.max ?? -1, postulantes: (f: (typeof filas)[number]) => (f.o.postulantes === null ? -1e9 : -f.o.postulantes), nuevas: (f: (typeof filas)[number]) => Date.parse(f.o.publicada ?? "2000-01-01") }[orden];
    // Por calce: al final las que no convienen, y antes de ellas las que solo nombran lo buscado en el texto.
    const lejos = (f: (typeof filas)[number]) => (f.c?.decision === "pasa" ? 2 : f.enTitulo ? 0 : 1);
    filas.sort((a, b) => (orden === "calce" ? lejos(a) - lejos(b) : 0) || valor(b) - valor(a));
    return (
        <div>
            <p role="status" className="mb-3 text-sm text-[var(--mut)]">
                {filas.length === 0 ? "Ninguna oferta coincide." : `${filas.length} ${filas.length === 1 ? "oferta" : "ofertas"}${filas.length > TOPE ? `, se muestran las primeras ${TOPE}` : ""}.`}
                {fallaron.length > 0 && ` No respondió ${fallaron.join(" ni ")}.`}
                {!perfil && <> Crea tu CV en <a href="/admin/cv-editor" className={`${ENLACE} underline`}>Currículum</a> para ver cuánto calzan.</>}
            </p>
            <ul className="border-t border-[var(--linea)]">
                {filas.slice(0, TOPE).map(({ o, c, sueldo, chile }, i) => (
                    <li key={`${o.portal}|${o.externo}`} className={`grid gap-x-6 gap-y-3 border-b border-[var(--linea)] py-5 md:grid-cols-[minmax(0,1fr)_auto] ${i > 5 ? "[content-visibility:auto] [contain-intrinsic-size:auto_180px]" : ""}`}>
                        <div className="flex min-w-0 flex-col gap-1.5">
                            <h3 className="m-0 text-base font-semibold leading-snug text-[var(--txt)]">{o.titulo}</h3>
                            <p className="m-0 text-sm text-[var(--mut)]">{o.empresa}{o.empresaPais && o.empresaPais !== "CL" ? ` (${o.empresaPais})` : ""}</p>
                            {o.sueldo && <p className="m-0 text-sm text-[var(--txt)]">{escribirSueldo(o.sueldo)}{sueldo && <span className="block text-[var(--mut)] sm:ml-2 sm:inline">{!yaEsLiquido(o.sueldo) && "≈ "}<Liquido c={sueldo} soloCambio={yaEsLiquido(o.sueldo)} /></span>}</p>}
                            {c && c.exigencias.length > 0 && (
                                <p className="m-0 text-sm text-[var(--mut)]"><TextoDecision decision={c.decision} />{c.faltan.length > 0 && <>. Te falta {c.faltan.slice(0, 4).map(nombreHabilidad).join(", ")}{c.faltan.length > 4 ? ` y ${c.faltan.length - 4} más` : ""}</>}</p>
                            )}
                            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                                <li className={CHIP}>{PORTALES[o.portal].nombre}</li>
                                {o.modalidad !== "UNSPECIFIED" && <li className={CHIP}>{WORK_MODE_LABELS[o.modalidad]}</li>}
                                {chile === false && <li><Estado tono="atencion">No acepta gente de Chile</Estado></li>}
                                {o.postulantes !== null && <li className={CHIP}>{o.postulantes.toLocaleString("es-CL")} postulantes</li>}
                                {o.publicada && <li className={CHIP}>{hace(o.publicada)}</li>}
                                {o.resumida && <li className={CHIP}>Solo el resumen: guárdala para leerla entera</li>}
                            </ul>
                        </div>
                        <div className="flex items-center gap-2 md:flex-col md:items-end">
                            {c && c.exigencias.length > 0 && <ScoreBadge score={c.puntaje} size="md" />}
                            <div className="ml-auto flex gap-2">
                                <Guardar portal={o.portal} externo={o.externo} busqueda={q} guardada={guardadas.get(`${o.portal}|${o.externo}`) ?? null} titulo={o.titulo} />
                                <a href={o.enlace} target="_blank" rel="noopener noreferrer" aria-label={`Ver ${o.titulo} en ${PORTALES[o.portal].nombre} (otra pestaña)`} className={BOTON_ICONO}><ExternalLink className="size-4" aria-hidden="true" /></a>
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Empresa chilena, o cargo en Chile: se compara como contrato. El resto suele pagar como contratista. */
const esChilena = (o: OfertaWeb) => o.empresaPais === "CL" || o.ubicaciones.includes("Chile");
