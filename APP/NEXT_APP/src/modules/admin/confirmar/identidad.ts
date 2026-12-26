"use client";

import { startAuthentication, type PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import { FALTA_IDENTIDAD, MINUTOS_IDENTIDAD } from "@/lib/identidad";

/**
 * Pide confirmar quién es, si hace falta, y responde si se pudo.
 *
 *     if (!(await pedirIdentidad("abrir un apunte reservado"))) return;
 *
 * Si se confirmó hace poco en esta sesión no pregunta nada. El servidor igual lo revisa en cada acción: esto es solo la ventana.
 */
export async function pedirIdentidad(para: string): Promise<boolean> {
    let estado: { hasta: string | null; llave: boolean; con: "codigo" | "clave" };
    try { const r = await fetch("/api/admin/identidad", { credentials: "include" }); if (!r.ok) throw new Error(); estado = await r.json(); } catch { estado = { hasta: null, llave: false, con: "codigo" }; }
    // Diez segundos de margen: que no venza entre la pregunta y la acción.
    if (estado.hasta && Date.parse(estado.hasta) - Date.now() > 10_000) return true;

    return new Promise((resolver) => {
        const crear = <K extends keyof HTMLElementTagNameMap>(e: K, p: Record<string, unknown> = {}, ...h: (Node | string)[]): HTMLElementTagNameMap[K] => { const x = document.createElement(e); Object.assign(x, p); x.append(...h); return x; };
        const id = `ad-id-${Math.random().toString(36).slice(2)}`;
        const conClave = estado.con === "clave";
        const campo = crear("input", conClave ? { id: `${id}-c`, name: "clave", type: "password", autocomplete: "current-password", maxLength: 1024, required: true, className: "ad-id-clave" }
            : { id: `${id}-c`, name: "codigo", inputMode: "numeric", autocomplete: "one-time-code", maxLength: 6, pattern: "\\d{6}", required: true, className: "ad-id-codigo" });
        const error = crear("p", { className: "ad-id-error" }); error.setAttribute("role", "alert");
        const no = crear("button", { type: "button", className: "ad-confirmar-no" }, "Cancelar"), si = crear("button", { type: "submit", className: "ad-confirmar-si" }, "Confirmar");
        const conLlave = crear("button", { type: "button", className: "ad-id-llave" }, "Usar mi llave de acceso");
        const hayLlave = estado.llave && typeof PublicKeyCredential !== "undefined";
        const forma = crear("form", { noValidate: true }, ...(hayLlave ? [conLlave, crear("p", { className: "ad-id-o" }, conClave ? "o con tu contraseña" : "o con tu app")] : []), crear("label", { htmlFor: campo.id }, conClave ? "Tu contraseña" : "Código de 6 dígitos"), campo, error, crear("div", {}, no, si));
        const dialogo = crear("dialog", { className: "ad-confirmar" }, crear("h2", { id: `${id}-t` }, "Confirma que eres tú"), crear("p", { id: `${id}-d` }, `Para ${para}. No se vuelve a pedir en ${MINUTOS_IDENTIDAD} minutos.`), forma);
        dialogo.setAttribute("aria-labelledby", `${id}-t`); dialogo.setAttribute("aria-describedby", `${id}-d`);

        let listo = false;
        const ocupado = (v: boolean) => { si.disabled = conLlave.disabled = v; dialogo.toggleAttribute("aria-busy", v); };
        const mandar = async (cuerpo: object) => {
            const r = await fetch("/api/admin/identidad", { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }), d = await r.json().catch(() => ({})) as { error?: string };
            if (r.ok) { listo = true; dialogo.close(); } else { error.textContent = d.error ?? "No se pudo confirmar. Prueba de nuevo."; campo.value = ""; campo.focus(); }
        };
        const intentar = async (que: () => Promise<void>) => { error.textContent = ""; ocupado(true); try { await que(); } catch (e) { if ((e as Error).name !== "NotAllowedError" && (e as Error).name !== "AbortError") error.textContent = "No se pudo confirmar. Revisa la conexión."; } finally { ocupado(false); } };
        forma.addEventListener("submit", (e) => { e.preventDefault(); if (conClave) { if (campo.value) void intentar(() => mandar({ clave: campo.value })); else campo.focus(); return; } if (!/^\d{6}$/.test(campo.value)) { error.textContent = "Son 6 dígitos."; campo.focus(); return; } void intentar(() => mandar({ codigo: campo.value })); });
        if (!conClave) campo.addEventListener("input", () => { campo.value = campo.value.replace(/\D/g, "").slice(0, 6); if (campo.value.length === 6 && !si.disabled) forma.requestSubmit(); });
        conLlave.addEventListener("click", () => void intentar(async () => {
            const r = await fetch("/api/admin/identidad", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" }), o = await r.json() as PublicKeyCredentialRequestOptionsJSON & { error?: string };
            if (!r.ok) { error.textContent = o.error ?? "La llave no está disponible ahora."; return; }
            await mandar({ llave: await startAuthentication({ optionsJSON: o }) });
        }));
        no.addEventListener("click", () => dialogo.close());
        dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });
        dialogo.addEventListener("close", () => { dialogo.remove(); resolver(listo); }, { once: true });
        document.body.append(dialogo); dialogo.showModal(); (hayLlave ? conLlave : campo).focus();
    });
}

/** Un `fetch` que, si el servidor pide confirmar la identidad, abre la ventana y lo intenta de nuevo. */
export async function fetchConIdentidad(para: string, url: string, init?: RequestInit): Promise<Response> {
    const r = await fetch(url, init); if (r.status !== 428) return r;
    const d = await r.clone().json().catch(() => null) as { codigo?: string } | null;
    return d?.codigo === FALTA_IDENTIDAD && await pedirIdentidad(para) ? fetch(url, init) : r;
}
