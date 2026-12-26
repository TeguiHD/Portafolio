"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Download, Loader2, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { copiarTexto } from "@/lib/tools/copiar";
import { CampoClave, CampoCodigo, Fallo, motivo, pedir } from "./campos";
import { BLOQUE, BTN_PRI, BTN_SEC, GIRO, TITULO_BLOQUE } from "./estilos";

type Que = "activar" | "cambiar" | "quitar";
interface Alta { qrCodeURI: string; manualEntryKey: string; recoveryCodes: string[] }

/** A qué sección iba cuando el panel pidió activar los dos pasos. */
const RETORNO = "admin-mfa-return-to";
const retorno = () => { const r = sessionStorage.getItem(RETORNO); return r?.startsWith("/admin") && r !== "/admin/profile" ? r : null; };

/** Verificación en dos pasos: opcional, salvo que el superadministrador la exija. Sirve cualquier app que lea el QR. */
export function DosPasos({ activos, exigidos }: { activos: boolean; exigidos: boolean }) {
    const id = useId(), router = useRouter();
    const [que, setQue] = useState<Que | null>(null), [alta, setAlta] = useState<Alta | null>(null), [codigos, setCodigos] = useState<string[] | null>(null);
    const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
    const cerrar = () => { setQue(null); setAlta(null); setError(""); };

    const enviar = (tarea: (d: FormData) => Promise<void>) => async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault(); const d = new FormData(e.currentTarget);
        setError(""); setOcupado(true);
        try { await tarea(d); } catch (f) { setError(motivo(f)); } finally { setOcupado(false); }
    };
    const comprobar = enviar(async (d) => {
        const cuerpo = { clave: String(d.get("clave") ?? ""), codigo: String(d.get("codigo") ?? "").replace(/\s/g, "") };
        if (que !== "quitar") { setAlta(await pedir<Alta>("/api/auth/mfa/setup", "POST", cuerpo)); return; }
        await pedir("/api/auth/mfa/setup", "DELETE", cuerpo);
        toast.success("Verificación en dos pasos desactivada"); cerrar(); router.refresh();
    });
    const verificar = enviar(async (d) => {
        await pedir("/api/auth/mfa/verify", "POST", { codigo: String(d.get("codigo") ?? "").replace(/\s/g, "") });
        setCodigos(alta!.recoveryCodes); setAlta(null); setQue(null);
    });
    const terminar = () => {
        const r = retorno(); sessionStorage.removeItem(RETORNO); setCodigos(null);
        if (r) router.push(r);
        router.refresh();
    };

    return (
        <section aria-labelledby={`${id}-t`} className={`${BLOQUE} min-w-0 space-y-4`} data-dos-pasos={activos ? "activos" : "no"}>
            <h2 id={`${id}-t`} className={TITULO_BLOQUE}>Verificación en dos pasos</h2>
            {codigos ? <Recuperacion codigos={codigos} alTerminar={terminar} />
                : alta ? (
                    <form onSubmit={verificar} className="space-y-4">
                        <p className="text-sm text-[var(--mut)]">Abre tu app, agrega una cuenta y escanea este código. En Microsoft Authenticator elige «Otra cuenta».</p>
                        <Qr uri={alta.qrCodeURI} />
                        <details className="text-sm text-[var(--mut)]">
                            <summary className="min-h-10 cursor-pointer content-center">No puedo escanearlo</summary>
                            <p className="mb-2">Agrega la cuenta a mano con esta clave:</p>
                            <p className="rounded-lg bg-[var(--fondo-2)] px-3 py-2 font-mono break-all text-[var(--txt)]">{alta.manualEntryKey}</p>
                            <Copiar texto={alta.manualEntryKey}>Copiar la clave</Copiar>
                        </details>
                        <CampoCodigo key="alta" etiqueta="Código de 6 dígitos que muestra la app" />
                        {error ? <Fallo>{error}</Fallo> : null}
                        <Botones ocupado={ocupado} alCancelar={cerrar}>{activos ? "Cambiar de app" : "Activar"}</Botones>
                    </form>
                ) : que ? (
                    <form onSubmit={comprobar} className="space-y-4">
                        <p className="text-sm text-[var(--mut)]">{que === "activar" ? "Confirma primero que eres tú." : que === "cambiar" ? "La app de ahora sigue sirviendo hasta que la nueva funcione." : "Para entrar bastará con tu contraseña, que debe tener al menos 15 caracteres. Tus sesiones durarán un día."}</p>
                        <CampoClave etiqueta="Tu contraseña" name="clave" autoComplete="current-password" enfocar />
                        {activos ? <CampoCodigo etiqueta="Código de la app, o uno de recuperación" recuperacion /> : null}
                        {error ? <Fallo>{error}</Fallo> : null}
                        <Botones ocupado={ocupado} alCancelar={cerrar}>{que === "quitar" ? "Desactivar" : "Continuar"}</Botones>
                    </form>
                ) : activos ? (
                    <>
                        <p className="flex items-start gap-2 text-sm text-[var(--mut)]"><ShieldCheck size={18} className="shrink-0 text-[var(--exito)]" aria-hidden="true" />Activa. Al entrar con tu contraseña se pide también el código de tu app.</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" className={BTN_SEC} onClick={() => setQue("cambiar")}>Cambiar de app</button>
                            {exigidos ? null : <button type="button" className={BTN_SEC} onClick={() => setQue("quitar")}>Desactivar</button>}
                        </div>
                        {exigidos ? <p className="text-sm text-[var(--mut)]">El panel la exige, así que no se puede desactivar.</p> : null}
                    </>
                ) : (
                    <>
                        <p className="text-sm text-[var(--mut)]">{exigidos ? "El panel la exige: actívala para seguir." : "Es opcional. Si alguien consigue tu contraseña, igual no puede entrar."} Funciona con Google Authenticator, Microsoft Authenticator y las demás apps de códigos.</p>
                        <button type="button" className={exigidos ? BTN_PRI : BTN_SEC} onClick={() => setQue("activar")}>Activar</button>
                    </>
                )}
        </section>
    );
}

const Botones = ({ ocupado, alCancelar, children }: { ocupado: boolean; alCancelar: () => void; children: string }) => (
    <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={ocupado} aria-busy={ocupado} className={BTN_PRI}>{ocupado ? <Loader2 size={16} className={GIRO} aria-hidden="true" /> : null}{children}</button>
        <button type="button" className={BTN_SEC} onClick={alCancelar}>Cancelar</button>
    </div>
);

function Copiar({ texto, children }: { texto: string; children: string }) {
    const [como, setComo] = useState<"ok" | "fallo" | null>(null);
    const copiar = async () => { setComo((await copiarTexto(texto)) ? "ok" : "fallo"); setTimeout(() => setComo(null), 2500); };
    return <button type="button" className={`${BTN_SEC} mt-2`} onClick={copiar}>{como === "ok" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}<span aria-live="polite">{como === "ok" ? "Copiado" : como === "fallo" ? "No se pudo copiar" : children}</span></button>;
}

function Recuperacion({ codigos, alTerminar }: { codigos: string[]; alTerminar: () => void }) {
    const bajar = () => {
        const url = URL.createObjectURL(new Blob([`Códigos de recuperación del panel. Cada uno sirve una vez.\n\n${codigos.join("\n")}\n`], { type: "text/plain" }));
        const a = document.createElement("a"); a.href = url; a.download = "codigos-de-recuperacion.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return (
        <div className="space-y-4">
            <p role="status" className="text-sm text-[var(--txt)]">Listo, ya está activa. Guarda estos códigos: cada uno sirve una vez, para entrar si pierdes el teléfono. No se vuelven a mostrar.</p>
            <ul aria-label="Códigos de recuperación" className="grid grid-cols-2 gap-2 border-y border-[var(--linea)] py-3">{codigos.map((c) => <li key={c} className="text-center font-mono text-sm text-[var(--txt)]">{c}</li>)}</ul>
            <div className="flex flex-wrap items-end gap-2">
                <Copiar texto={codigos.join("\n")}>Copiar</Copiar>
                <button type="button" className={BTN_SEC} onClick={bajar}><Download size={16} aria-hidden="true" />Descargar</button>
                <button type="button" className={BTN_PRI} onClick={alTerminar}>Ya los guardé</button>
            </div>
        </div>
    );
}

/** Oscuro sobre blanco en los dos temas: así lo leen las cámaras. */
function Qr({ uri }: { uri: string }) {
    const [src, setSrc] = useState<string | null>(null), [fallo, setFallo] = useState(false);
    useEffect(() => {
        let vigente = true;
        QRCode.toDataURL(uri, { width: 384, margin: 2, color: { dark: "#111111", light: "#ffffff" } }).then((d) => { if (vigente) setSrc(d); }, () => { if (vigente) setFallo(true); });
        return () => { vigente = false; };
    }, [uri]);
    if (fallo) return <Fallo>No se pudo dibujar el código. Usa la clave de «No puedo escanearlo».</Fallo>;
    return <div className="mx-auto size-54 rounded-xl bg-white p-3">{src ? <img src={src} width={192} height={192} alt="Código QR para agregar la cuenta a tu app" /> : null}</div>;
}
