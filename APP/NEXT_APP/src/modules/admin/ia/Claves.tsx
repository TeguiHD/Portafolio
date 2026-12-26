"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { claveMal, NOMBRE_PROVEEDOR, PROVEEDORES, type ProveedorIA } from "@/lib/ia-propia/modelos";
import { confirmar } from "@/modules/admin/confirmar/confirmar";
import { fetchConIdentidad } from "@/modules/admin/confirmar/identidad";
import { BOTON, BOTON_PELIGRO, BOTON_SEC, CAMPO, ENLACE, ETIQUETA, TITULO } from "@/app/admin/jobs/estilos";

type Guardada = { termina: string; desde: string } | null;
const DONDE: Record<ProveedorIA, { url: string; texto: string }> = {
    claude: { url: "https://platform.claude.com/settings/keys", texto: "Crear una en platform.claude.com" },
    openai: { url: "https://platform.openai.com/api-keys", texto: "Crear una en platform.openai.com" },
};
const fecha = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" });

export function Claves({ iniciales }: { iniciales: Record<ProveedorIA, Guardada> }) {
    return (
        <section aria-labelledby="claves">
            <h2 id="claves" className={`${TITULO} mb-2`}>Tus claves</h2>
            <ul className="ia-claves">{PROVEEDORES.map((p) => <Clave key={p} de={p} inicial={iniciales[p]} />)}</ul>
            <p className="mt-3 max-w-[62ch] text-sm text-[var(--mut)]">Se guardan cifradas y no se vuelven a mostrar. Pon también un límite de gasto en la cuenta de cada servicio: es un segundo seguro.</p>
        </section>
    );
}

function Clave({ de, inicial }: { de: ProveedorIA; inicial: Guardada }) {
    const id = useId(), router = useRouter(), campo = useRef<HTMLInputElement>(null), nombre = NOMBRE_PROVEEDOR[de];
    const [guardada, setGuardada] = useState(inicial), [abierta, setAbierta] = useState(false), [ocupado, setOcupado] = useState(false), [mal, setMal] = useState<string | null>(null), [prueba, setPrueba] = useState<{ bien: boolean; texto: string } | null>(null);

    const pedir = async (metodo: "PUT" | "DELETE" | "POST", cuerpo: object) => {
        const init = { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proveedor: de, ...cuerpo }) };
        const r = metodo === "POST" ? await fetch("/api/admin/ia/clave", init) : await fetchConIdentidad(metodo === "PUT" ? "guardar una clave" : "quitar una clave", "/api/admin/ia/clave", init);
        return { ok: r.ok, d: await r.json().catch(() => ({})) as { error?: string; bien?: boolean; modelo?: string; clave?: Guardada } };
    };
    const ocupar = async (f: () => Promise<void>) => { setOcupado(true); try { await f(); } catch { toast.error("No hay conexión con el servidor."); } finally { setOcupado(false); } };
    const probar = () => ocupar(async () => {
        setPrueba(null); const { d } = await pedir("POST", {});
        setPrueba(d.bien ? { bien: true, texto: `Funciona: respondió ${d.modelo}.` } : { bien: false, texto: d.error ?? "No se pudo probar." }); router.refresh();
    });
    const guardar = async (e: React.FormEvent) => {
        e.preventDefault();
        const clave = campo.current!.value.trim(), no = claveMal(de, clave); setMal(no); if (no) { campo.current!.focus(); return; }
        let quedo = false;
        await ocupar(async () => {
            const { ok, d } = await pedir("PUT", { clave });
            if (!ok) { setMal(d.error ?? "No se pudo guardar."); campo.current?.focus(); return; }
            setGuardada(d.clave ?? null); setAbierta(false); quedo = true;
        });
        if (quedo) await probar();
    };
    const quitar = async () => {
        if (!(await confirmar({ titulo: `¿Quitar la clave de ${nombre}?`, detalle: "El panel deja de usarla de inmediato. Si ya no la necesitas, anúlala también en la cuenta del servicio.", accion: "Quitar", peligro: true }))) return;
        await ocupar(async () => { const { ok, d } = await pedir("DELETE", {}); if (!ok) { toast.error(d.error ?? "No se pudo quitar."); return; } setGuardada(null); setPrueba(null); });
    };

    const conCampo = !guardada || abierta;
    return (
        <li aria-busy={ocupado}>
            <div className="ia-clave-datos">
                <h3>{nombre}</h3>
                <p>{guardada ? `Termina en ${guardada.termina}, guardada el ${fecha.format(new Date(guardada.desde))}.` : "Sin clave."}</p>
                <p role="status" data-bien={prueba?.bien}>{prueba?.texto}</p>
            </div>
            {conCampo ? (
                <form noValidate onSubmit={(e) => void guardar(e)}>
                    <label htmlFor={id} className={ETIQUETA}>Clave de {nombre}</label>
                    <div className="ia-clave-campo">
                        <input ref={campo} id={id} name="clave" type="password" required maxLength={400} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} data-1p-ignore data-lpignore="true" className={CAMPO} aria-invalid={!!mal} aria-describedby={mal ? `${id}-e` : undefined} onInput={() => setMal(null)} />
                        <button className={BOTON} disabled={ocupado}>Guardar</button>
                        {abierta && <button type="button" className={BOTON_SEC} onClick={() => { setAbierta(false); setMal(null); }}>Cancelar</button>}
                    </div>
                    {mal && <p id={`${id}-e`} className="ia-mal">{mal}</p>}
                    <a className={`${ENLACE} mt-2 text-sm`} href={DONDE[de].url} target="_blank" rel="noopener noreferrer">{DONDE[de].texto}</a>
                </form>
            ) : (
                <div className="ia-clave-botones">
                    <button type="button" className={BOTON_SEC} disabled={ocupado} onClick={() => void probar()}>Probar</button>
                    <button type="button" className={BOTON_SEC} disabled={ocupado} onClick={() => { setPrueba(null); setAbierta(true); }}>Cambiar</button>
                    <button type="button" className={BOTON_PELIGRO} disabled={ocupado} onClick={() => void quitar()}>Quitar</button>
                </div>
            )}
        </li>
    );
}
