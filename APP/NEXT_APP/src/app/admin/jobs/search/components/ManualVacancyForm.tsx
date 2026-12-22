"use client";

import { FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { FilePlus2, Loader2 } from "lucide-react";
import { agregarOferta } from "../../acciones";
import { WORK_MODE_LABELS, type WorkMode } from "../../types";
import { BOTON, BOTON_SEC, CAMPO, ETIQUETA } from "../../estilos";

const INITIAL = { title: "", company: "", location: "", salary: "", url: "", workMode: "UNSPECIFIED", description: "" };

/** Formulario de vacante manual; va dentro del diálogo de la búsqueda, que pone el título. */
export function ManualVacancyForm({ onCreated, onCancel }: { onCreated: (id: string) => void; onCancel?: () => void }) {
    const [form, setForm] = useState(INITIAL);
    const [busy, setBusy] = useState(false);
    const id = useId();
    const largo = form.description.trim().length;

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (largo < 40) {
            toast.error("Pega la oferta completa: hacen falta al menos 40 caracteres");
            return;
        }

        setBusy(true);
        try {
            const r = await agregarOferta({ titulo: form.title, empresa: form.company, lugar: form.location, sueldo: form.salary, enlace: form.url.trim(), modalidad: form.workMode as WorkMode, texto: form.description });
            if ("error" in r) throw new Error(r.error);
            toast.success("Oferta agregada");
            setForm(INITIAL);
            onCreated(r.id);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "No se pudo agregar la oferta");
        } finally {
            setBusy(false);
        }
    }

    function updateField<K extends keyof typeof INITIAL>(key: K, value: string) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor={`${id}-titulo`} className={ETIQUETA}>Cargo</label>
                    <input
                        id={`${id}-titulo`}
                        type="text"
                        autoFocus
                        value={form.title}
                        onChange={(e) => updateField("title", e.target.value)}
                        placeholder="Desarrollador full stack"
                        required
                        minLength={3}
                        className={CAMPO}
                        disabled={busy}
                    />
                </div>
                <div>
                    <label htmlFor={`${id}-empresa`} className={ETIQUETA}>Empresa</label>
                    <input
                        id={`${id}-empresa`}
                        type="text"
                        value={form.company}
                        onChange={(e) => updateField("company", e.target.value)}
                        placeholder="Nombre de la empresa"
                        required
                        minLength={2}
                        className={CAMPO}
                        disabled={busy}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor={`${id}-lugar`} className={ETIQUETA}>Ubicación (opcional)</label>
                    <input id={`${id}-lugar`} type="text" value={form.location} onChange={(e) => updateField("location", e.target.value)} placeholder="Santiago, Chile" className={CAMPO} disabled={busy} />
                </div>
                <div>
                    <label htmlFor={`${id}-modo`} className={ETIQUETA}>Modalidad</label>
                    <select id={`${id}-modo`} value={form.workMode} onChange={(e) => updateField("workMode", e.target.value)} className={CAMPO} disabled={busy}>
                        {Object.entries(WORK_MODE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                </div>
                <div>
                    <label htmlFor={`${id}-sueldo`} className={ETIQUETA}>Sueldo, si lo dice</label>
                    <input id={`${id}-sueldo`} type="text" autoComplete="off" value={form.salary} onChange={(e) => updateField("salary", e.target.value)} placeholder="1.500.000 líquidos" maxLength={140} className={CAMPO} disabled={busy} />
                </div>
                <div>
                    <label htmlFor={`${id}-enlace`} className={ETIQUETA}>Enlace (opcional)</label>
                    <input id={`${id}-enlace`} type="url" inputMode="url" autoComplete="off" value={form.url} onChange={(e) => updateField("url", e.target.value)} placeholder="https://…" className={CAMPO} disabled={busy} />
                </div>
            </div>

            <div>
                <label htmlFor={`${id}-desc`} className={ETIQUETA}>Texto de la oferta</label>
                <textarea
                    id={`${id}-desc`}
                    value={form.description}
                    onChange={(e) => updateField("description", e.target.value)}
                    placeholder="Pega aquí la oferta completa, con sus requisitos"
                    rows={8}
                    required
                    aria-describedby={`${id}-cuenta`}
                    className={`${CAMPO} resize-y`}
                    disabled={busy}
                />
                <p id={`${id}-cuenta`} className={`mt-1.5 font-mono text-xs tabular-nums ${largo >= 40 ? "text-[var(--mut)]" : "text-amber-400"}`}>
                    {largo} de 40 caracteres como mínimo
                </p>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                {onCancel && (
                    <button type="button" onClick={onCancel} className={BOTON_SEC}>
                        Cancelar
                    </button>
                )}
                <button type="submit" disabled={busy} className={BOTON}>
                    {busy ? (
                        <>
                            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            Agregando…
                        </>
                    ) : (
                        <>
                            <FilePlus2 className="size-4" aria-hidden="true" />
                            Agregar oferta
                        </>
                    )}
                </button>
            </div>
        </form>
    );
}
