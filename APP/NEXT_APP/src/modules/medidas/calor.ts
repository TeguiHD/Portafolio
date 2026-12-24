/**
 * Dónde se tocó, dicho de un modo que sirva después: el elemento (un selector que vuelve a encontrarlo) y el punto dentro de
 * él, de 0 a 1. El píxel no serviría: la portada tiene escenas fijas y cada pantalla parte el texto distinto.
 */
export const RESPONDE = "a[href],button,summary,label,input,select,textarea,canvas,video,[role=button],[role=tab],[role=option],[role=slider],[contenteditable=true],[tabindex]:not([tabindex='-1']),[data-maqueta]";

/** Los `id` que genera React cambian en cada carga: no sirven para volver a encontrar nada. */
const ID = /^[A-Za-z][\w-]{0,60}$/, DE_REACT = /^(_r_|radix-|react-)/;

export function selectorDe(el: Element): string | null {
    const pasos: string[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
        if (e.id && ID.test(e.id) && !DE_REACT.test(e.id)) return [`#${e.id}`, ...pasos].join(">");
        const nombre = e.localName;
        if (nombre === "body" || nombre === "main") return [nombre, ...pasos].join(">");
        if (!/^[a-z][a-z0-9-]*$/.test(nombre) || pasos.length >= 14) return null;
        let n = 1;
        for (let h = e.previousElementSibling; h; h = h.previousElementSibling) if (h.localName === nombre) n++;
        pasos.unshift(`${nombre}:nth-of-type(${n})`);
    }
    return null;
}

const tres = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;
/** El punto de la pantalla, relativo a la caja del elemento. */
export function puntoEn(el: Element, x: number, y: number): { x: number; y: number } | null {
    const b = el.getBoundingClientRect();
    return b.width > 0 && b.height > 0 ? { x: tres((x - b.left) / b.width), y: tres((y - b.top) / b.height) } : null;
}

/** El nombre de lo que se tocó: lo que diría un lector de pantalla. */
export function nombreDe(el: Element): string {
    const t = el.getAttribute("aria-label") ?? (el as HTMLElement).innerText ?? el.getAttribute("title") ?? el.querySelector("img[alt]")?.getAttribute("alt") ?? "";
    return t.replace(/\s+/g, " ").trim().slice(0, 60);
}
