"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Copy, FileText, ListChecks, Loader2, Sparkles } from "lucide-react";
import { useCopiar } from "@/lib/tools/copiar";
import type { LecturaIA } from "@/services/empleos/analisis";
import type { CvParaCalce } from "@/lib/empleos/calce";
import type { Cambio } from "@/lib/empleos/cambios";
import { BOTON, BOTON_SEC, ENLACE, TITULO } from "../estilos";
import { avisoQuitadas } from "@/lib/empleos/consejo";
import { adaptarCv, pedirLectura, seguirOferta } from "../acciones";

const CAMPO_TEXTO: Record<Cambio["campo"], string> = { titulo: "Título", resumen: "Resumen", descripcion: "Descripción", logros: "Logros" };
const dondeEsta = (c: Cambio, cv: CvParaCalce) => {
    const n = Number(c.donde.slice(1)), de = c.donde.startsWith("e") ? cv.experiencias[n]?.empresa : c.donde.startsWith("p") ? cv.proyectos[n]?.nombre : null;
    return de ? `${CAMPO_TEXTO[c.campo]} de ${de}` : CAMPO_TEXTO[c.campo];
};

/** La opinión de la IA sobre la oferta y los cambios al CV, que se aceptan uno por uno. */
export function Lectura({ vacancyId, cvId, analisisId, inicial, cv, enSeguimiento }: { vacancyId: string; cvId: string; analisisId: string | null; inicial: LecturaIA | null; cv: CvParaCalce; enSeguimiento: boolean }) {
    const router = useRouter(), id = useId(), { copiado, copiar } = useCopiar();
    const [lectura, setLectura] = useState(inicial), [analisis, setAnalisis] = useState(analisisId);
    const [elegidos, setElegidos] = useState<string[]>(() => inicial?.cambios.map((c) => c.id) ?? []);
    const [ocupado, setOcupado] = useState<"lectura" | "cv" | "seguir" | null>(null);
    const [nuevo, setNuevo] = useState<{ cvId: string; nombre: string; adaptacionId: string } | null>(null);

    async function correr<T extends object>(que: NonNullable<typeof ocupado>, accion: () => Promise<T | { error: string }>): Promise<T | null> {
        setOcupado(que);
        try {
            const r = await accion();
            if ("error" in r) { toast.error(r.error as string); return null; }
            return r as T;
        } catch { toast.error("No hubo respuesta. Revisa tu conexión y vuelve a intentarlo."); return null; } finally { setOcupado(null); }
    }
    const pedir = async () => {
        const r = await correr("lectura", () => pedirLectura(vacancyId, cvId));
        if (r) { setLectura(r.lectura); setAnalisis(r.analisisId); setElegidos(r.lectura.cambios.map((c) => c.id)); setNuevo(null); }
    };
    const adaptar = async () => { const r = analisis && (await correr("cv", () => adaptarCv(analisis, elegidos))); if (r) { setNuevo(r); toast.success("CV adaptado creado"); } };
    const seguir = async () => { const r = await correr("seguir", () => seguirOferta(vacancyId, nuevo?.cvId ?? cvId, nuevo?.adaptacionId)); if (r) { toast.success(r.repetida ? "Ya estaba en seguimiento" : "Quedó en seguimiento"); router.push("/admin/jobs/pipeline"); } };
    const giro = <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />;

    return (
        <section aria-labelledby={`${id}-t`} aria-busy={ocupado === "lectura"} className="space-y-8">
            <div>
                <h3 id={`${id}-t`} className={`${TITULO} mb-2`}>Lectura crítica</h3>
                <div className="border-t border-[var(--linea)] pt-4">
                    {lectura ? <p className="m-0 max-w-[68ch] text-lg leading-relaxed text-[var(--txt)]">{lectura.veredicto}</p>
                        : <p className="m-0 max-w-[68ch] text-[var(--mut)]">La IA lee la oferta como quien te va a entrevistar: qué te van a objetar, qué preguntar y cómo redactar mejor lo que ya hiciste. No recibe tu nombre, correo ni teléfono.</p>}
                    <button type="button" onClick={pedir} disabled={ocupado !== null} className={`${lectura ? BOTON_SEC : BOTON} mt-4`}>
                        {ocupado === "lectura" ? <>{giro}Leyendo la oferta, tarda unos 20 segundos…</> : <><Sparkles className="size-4" aria-hidden="true" />{lectura ? "Leer de nuevo" : "Pedir lectura crítica"}</>}
                    </button>
                </div>
            </div>

            {lectura && (
                <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
                    {lectura.dudas.length > 0 && <Bloque t="Lo que te van a objetar">{lectura.dudas.map((d) => <li key={d.que} className="border-b border-[var(--linea)] py-3"><b className="font-semibold text-[var(--txt)]">{d.que}</b><span className="mt-0.5 block text-[var(--mut)]">{d.porque}</span></li>)}</Bloque>}
                    {lectura.prepara.length > 0 && <Bloque t="Prepara estas respuestas">{lectura.prepara.map((d) => <li key={d.pregunta} className="border-b border-[var(--linea)] py-3"><b className="font-semibold text-[var(--txt)]">{d.pregunta}</b><span className="mt-0.5 block text-[var(--mut)]">{d.como}</span></li>)}</Bloque>}
                    {lectura.preguntas.length > 0 && <Bloque t="Pregúntales tú">{lectura.preguntas.map((d) => <li key={d} className="border-b border-[var(--linea)] py-3 text-[var(--txt)]">{d}</li>)}</Bloque>}
                    {lectura.mensaje && (
                        <div>
                            <h4 className="m-0 mb-1 font-semibold text-[var(--txt)]">Mensaje para postular</h4>
                            <p className="m-0 border-t border-[var(--linea)] py-3 text-sm leading-relaxed whitespace-pre-line text-[var(--txt)]">{lectura.mensaje}</p>
                            <button type="button" onClick={() => void copiar(lectura.mensaje)} className={BOTON_SEC}>{copiado ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}{copiado ? "Copiado" : "Copiar mensaje"}</button>
                            <p className="mt-2 text-xs text-[var(--mut)]">Léelo antes de mandarlo: puede exagerar algo que tu CV no dice.</p>
                        </div>
                    )}
                </div>
            )}

            {lectura && (
                <div>
                    <h3 className={`${TITULO} mb-2`}>Cambios para tu CV</h3>
                    {lectura.cambios.length === 0 ? <p className="border-t border-[var(--linea)] py-4 text-[var(--mut)]">No hay cambios honestos que proponer con lo que tu CV dice hoy.</p> : (
                        <ul className="border-t border-[var(--linea)]">
                            {lectura.cambios.map((c) => (
                                <li key={c.id} className="border-b border-[var(--linea)] py-4">
                                    <label className="flex min-h-9 cursor-pointer items-center gap-3 font-semibold text-[var(--txt)]">
                                        <input type="checkbox" checked={elegidos.includes(c.id)} onChange={(e) => setElegidos((x) => (e.target.checked ? [...x, c.id] : x.filter((y) => y !== c.id)))} className="size-4 accent-[var(--acento)]" />{dondeEsta(c, cv)}
                                    </label>
                                    {c.porque && <p className="m-0 mt-1 pl-7 text-sm text-[var(--mut)]">{c.porque}</p>}
                                    <dl className="mt-3 grid gap-x-8 gap-y-3 pl-7 text-sm md:grid-cols-2">
                                        <div><dt className="text-[var(--mut)]">Hoy</dt><dd className="m-0 mt-1 leading-relaxed whitespace-pre-line text-[var(--mut)]">{c.antes || "Vacío"}</dd></div>
                                        <div><dt className="text-[var(--mut)]">Propuesta</dt><dd className="m-0 mt-1 leading-relaxed whitespace-pre-line text-[var(--txt)]">{c.despues}</dd></div>
                                    </dl>
                                </li>
                            ))}
                        </ul>
                    )}
                    {lectura.descartados.length > 0 && <p className="mt-3 max-w-[72ch] text-sm text-[var(--mut)]">{lectura.descartados.length === 1 ? "Se descartó un cambio" : `Se descartaron ${lectura.descartados.length} cambios`} porque decía{lectura.descartados.length === 1 ? "" : "n"} algo que tu CV no respalda: {lectura.descartados.map((d) => d.motivo).join("; ")}.</p>}
                    {lectura.quitadas ? <p className="mt-3 max-w-[72ch] text-sm text-[var(--mut)]">{avisoQuitadas(lectura.quitadas)}</p> : null}
                </div>
            )}

            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--linea)] pt-5">
                {lectura && lectura.cambios.length > 0 && !nuevo && <button type="button" onClick={adaptar} disabled={ocupado !== null || elegidos.length === 0} className={BOTON}>{ocupado === "cv" ? <>{giro}Creando el CV…</> : <><FileText className="size-4" aria-hidden="true" />Crear CV adaptado con {elegidos.length} {elegidos.length === 1 ? "cambio" : "cambios"}</>}</button>}
                {nuevo && <p role="status" className="m-0 text-sm text-[var(--txt)]">Quedó como <Link href={`/admin/cv-editor?versionId=${nuevo.cvId}`} className={`${ENLACE} underline`}>{nuevo.nombre}</Link>.</p>}
                {!enSeguimiento || nuevo ? <button type="button" onClick={seguir} disabled={ocupado !== null} className={nuevo ? BOTON : BOTON_SEC}>{ocupado === "seguir" ? <>{giro}Guardando…</> : <><ListChecks className="size-4" aria-hidden="true" />Pasar a seguimiento</>}</button>
                    : <Link href="/admin/jobs/pipeline" className={BOTON_SEC}><ListChecks className="size-4" aria-hidden="true" />Ver en seguimiento</Link>}
            </div>
        </section>
    );
}

function Bloque({ t, children }: { t: string; children: React.ReactNode }) {
    return <div><h4 className="m-0 mb-1 font-semibold text-[var(--txt)]">{t}</h4><ul className="border-t border-[var(--linea)] text-sm">{children}</ul></div>;
}
