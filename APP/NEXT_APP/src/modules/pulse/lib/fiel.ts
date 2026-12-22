const cifras = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(/[.,]/g, "")).sort().join("|");
/** Lo que no se toca al traducir: códigos (CVE-2026-1234), siglas (CISA) y nombres con mayúsculas por dentro (OpenAI). */
const nombres = (t: string) => t.match(/\b(?:CVE-\d{4}-\d{4,}|v\d[\w.]*|[A-Za-z]*[a-z][A-Z]\w*|[A-Z][A-Z\d]{2,}|[A-Z]\d[\w-]*)\b/g) ?? [];
/** Siglas que sí tienen forma propia en castellano. */
const CON_VERSION = new Set(["AI", "US", "EU", "UK", "USA", "UN", "NEW", "THE", "AND", "FOR"]);

/** ¿La traducción dice lo mismo? Mismas cifras y nombres, largo parecido, y sin etiquetas ni enlaces agregados. */
export function fiel(original: string, traducido: string): boolean {
    const a = original.trim(), b = traducido.trim(), razon = b.length / Math.max(1, a.length);
    return b.length > 2 && b !== a && razon > 0.5 && razon < 2.1 && !/[<>{}]|https?:|```/.test(b) && cifras(a) === cifras(b)
        && nombres(a).every((n) => CON_VERSION.has(n) || b.includes(n));
}

/** Mayúscula inicial (salvo que el original parta en minúscula: «pg_yaap») y sin punto final. */
export function pulir(original: string, traducido: string): string {
    const t = traducido.trim().replace(/(?<!\.)\.$/, "");
    return /^[a-z]/.test(original) ? t : t.replace(/^([¿¡«"“]*)(\p{Ll})/u, (_, s: string, l: string) => s + l.toUpperCase());
}
