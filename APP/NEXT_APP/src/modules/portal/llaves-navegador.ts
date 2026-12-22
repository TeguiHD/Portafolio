import { browserSupportsWebAuthnAutofill, startAuthentication, type AuthenticationResponseJSON, type PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";

/** Lo que el navegador hace con las llaves de acceso: pedir una para entrar y avisarle al gestor cuáles ya no sirven. */
const ES_BASE64URL = /^[A-Za-z0-9_-]+$/;
const valida = (x: string | null): x is string => !!x && x.length % 4 !== 1 && ES_BASE64URL.test(x);

/** Métodos nuevos de PublicKeyCredential (Signal API): Chrome y Safari los tienen, Firefox todavía no. */
interface Avisos {
    signalAllAcceptedCredentials?(o: { rpId: string; userId: string; allAcceptedCredentialIds: string[] }): Promise<void>;
    signalUnknownCredential?(o: { rpId: string; credentialId: string }): Promise<void>;
}
const avisos = (): Avisos => (typeof PublicKeyCredential === "undefined" ? {} : PublicKeyCredential as unknown as Avisos);

export async function avisarLlaves(rpId: string, userId: string | null, ids: string[]): Promise<void> {
    if (!valida(userId) || !ids.every(valida)) return;
    try { await avisos().signalAllAcceptedCredentials?.({ rpId, userId, allAcceptedCredentialIds: ids }); }
    catch (e) { console.warn("El gestor de llaves no recibió el aviso.", e); }
}
export async function avisarLlaveDesconocida(rpId: string, credentialId: string): Promise<void> {
    if (!valida(credentialId)) return;
    try { await avisos().signalUnknownCredential?.({ rpId, credentialId }); }
    catch (e) { console.warn("El gestor de llaves no recibió el aviso.", e); }
}

export const ofreceEnElCampo = () => browserSupportsWebAuthnAutofill().catch(() => false);

/** `enCampo`: no abre nada; la llave aparece entre las sugerencias del correo y la promesa espera hasta que la elijan. */
export async function pedirLlave(enCampo: boolean): Promise<{ respuesta: AuthenticationResponseJSON; rpId: string }> {
    const r = await fetch("/api/auth/llaves/entrar", { method: "POST" });
    if (!r.ok) throw new Error("sin reto");
    const opciones = await r.json() as PublicKeyCredentialRequestOptionsJSON;
    return { respuesta: await startAuthentication({ optionsJSON: opciones, useBrowserAutofill: enCampo }), rpId: opciones.rpId ?? "" };
}
