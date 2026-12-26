"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Key, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { largoMinimo } from "@/lib/auth/nivel";
import { CampoClave, Fallo, motivo, pedir } from "./campos";
import { BLOQUE, BTN_PRI, BTN_SEC, GIRO, TITULO_BLOQUE } from "./estilos";

/** Cambiar la contraseña. El largo es lo que más protege: no se piden símbolos ni mayúsculas (NIST SP 800-63B-4). */
export function Clave({ ultimo, dosPasos }: { ultimo: ReactNode; dosPasos: boolean }) {
    const id = useId(), minimo = largoMinimo(dosPasos);
    const [abierto, setAbierto] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [largo, setLargo] = useState(0);
    const cerrar = () => { setAbierto(false); setError(""); setLargo(0); };

    const enviar = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget), t = (k: string) => String(d.get(k) ?? "");
        if (t("nueva") !== t("repetir")) { setError("Las dos claves nuevas no son iguales."); return; }
        setError(""); setOcupado(true);
        try {
            await pedir("/api/profile", "PUT", { currentPassword: t("actual"), newPassword: t("nueva"), confirmPassword: t("repetir") });
            toast.success("Contraseña cambiada. Se cerraron tus otras sesiones."); cerrar();
        } catch (f) { setError(motivo(f)); } finally { setOcupado(false); }
    };

    return (
        <section aria-labelledby={`${id}-t`} className={`${BLOQUE} min-w-0 space-y-4`}>
            <h2 id={`${id}-t`} className={TITULO_BLOQUE}>Contraseña</h2>
            {abierto ? (
                <form onSubmit={enviar} className="space-y-4">
                    <CampoClave etiqueta="Contraseña actual" name="actual" autoComplete="current-password" enfocar />
                    <CampoClave etiqueta="Contraseña nueva" name="nueva" autoComplete="new-password" minimo={minimo} alEscribir={(v) => setLargo(v.length)}
                        nota={largo === 0 ? `Al menos ${minimo} caracteres. Cuatro o cinco palabras sin relación entre sí sirven.` : largo < minimo ? `Faltan ${minimo - largo}.` : "Largo suficiente."} />
                    <CampoClave etiqueta="Repite la contraseña nueva" name="repetir" autoComplete="new-password" />
                    {error ? <Fallo>{error}</Fallo> : null}
                    <div className="flex flex-wrap gap-2">
                        <button type="submit" disabled={ocupado} aria-busy={ocupado} className={BTN_PRI}>{ocupado ? <Loader2 size={16} className={GIRO} aria-hidden="true" /> : null}Cambiar contraseña</button>
                        <button type="button" className={BTN_SEC} onClick={cerrar}>Cancelar</button>
                    </div>
                </form>
            ) : (
                <>
                    <p className="text-sm text-[var(--mut)]">{ultimo}</p>
                    <button type="button" className={BTN_SEC} onClick={() => setAbierto(true)}><Key size={16} aria-hidden="true" />Cambiar contraseña</button>
                </>
            )}
        </section>
    );
}
