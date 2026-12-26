/** Un POST a la API del plan, con la ruta entera para poder buscarla en el código. Nunca lanza: sin conexión también es una respuesta que se puede mostrar. */
export async function pedir<T extends object>(ruta: `/api/plan/${string}`, cuerpo: object = {}): Promise<{ ok: true; d: T } | { ok: false; error: string; campo?: string; estado: number }> {
    try {
        const r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }), d = await r.json().catch(() => null) as (T & { error?: string; campo?: string }) | null;
        return r.ok && d ? { ok: true, d } : { ok: false, error: d?.error ?? "Algo falló. Vuelve a intentarlo.", campo: d?.campo, estado: r.status };
    } catch { return { ok: false, error: "No hay conexión. Revisa tu internet y vuelve a intentarlo.", estado: 0 }; }
}
/** Lo que alguien pegó en «Comparar tu CV» viaja en esta pestaña y se borra al llegar. */
export const TRASPASO = "plan-traspaso";
