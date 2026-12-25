import { escribirCsv } from "@/lib/csv";

/** Las respuestas de quien participa en un estudio: quedan en su navegador y las puede bajar en CSV. Nada de esto llega al sitio. */
export function leerGuardadas<T>(clave: string, sirve: (x: unknown) => x is T): T[] {
    try { const r: unknown = JSON.parse(localStorage.getItem(clave) ?? "[]"); return Array.isArray(r) ? r.filter(sirve) : []; } catch { return []; }
}
export function guardar(clave: string, r: readonly unknown[], tope: number) {
    try { localStorage.setItem(clave, JSON.stringify(r.slice(-tope))); } catch { /* sin espacio o en privado: la sesión sigue igual */ }
}
export function olvidar(clave: string) { try { localStorage.removeItem(clave); } catch { /* da igual */ } }

export function bajarCsv(nombre: string, filas: string[][]) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([escribirCsv(filas)], { type: "text/csv;charset=utf-8" }));
    a.download = nombre; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/** Un decimal con coma, como lo lee una planilla en español. */
export const decimal = (n: number) => String(n).replace(".", ",");
