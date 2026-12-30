import type { Editor } from "@/lib/tools/word/motor";

/** Lo que la interfaz necesita saber del documento donde está el cursor: se lee del motor después de cada cambio. */
export interface Mirada {
    negrita: boolean; cursiva: boolean; subrayado: boolean; tachado: boolean; letra: string | null; tamano: number | null; color: string | null; marca: string | null;
    alinea: string | null; renglones: number | null; lista: string | null; estilo: string | null; estilos: { id: string; name: string }[];
    enTabla: boolean; unir: boolean; separar: boolean; imagen: string | null; enlace: string | null; marcado: boolean; deshacer: boolean; rehacer: boolean; hoja: number; hojas: number; /** Trae una tabla o un dibujo más ancho que la pantalla. */ ancha: boolean;
}
export const VACIA: Mirada = {
    negrita: false, cursiva: false, subrayado: false, tachado: false, letra: "Arial", tamano: 11, color: "auto", marca: "none", alinea: "left", renglones: 1, lista: null, estilo: "Normal", estilos: [{ id: "Normal", name: "Normal" }],
    enTabla: false, unir: false, separar: false, imagen: null, enlace: null, marcado: false, deshacer: false, rehacer: false, hoja: 1, hojas: 1, ancha: false,
};

export function mirar(e: Editor): Mirada {
    const m = e.model, l = m.runFormatting, p = m.paragraphFormatting, tabla = m.tableContext;
    return {
        negrita: l.bold === true, cursiva: l.italic === true, subrayado: l.underline === true, tachado: !!l.strikethrough && l.strikethrough !== "none", letra: l.fontFamily, tamano: l.fontSize, color: l.color, marca: l.highlight,
        alinea: p.alignmentSide, renglones: p.lineRule === "auto" ? p.lineSpacing : null, lista: m.listFormatting, estilo: m.paragraphStyle, estilos: m.paragraphStyles.filter((s) => !s.error),
        enTabla: !!tabla, unir: !!tabla && !!m.mergeCellsContext, separar: !!tabla && m.canSplitCell === true, imagen: m.selectedImage ? m.selectedImage.alt ?? "" : null, enlace: m.hyperlink?.link.target ?? null, marcado: m.range[0] !== m.range[1],
        deshacer: e.session.history.length > 0, rehacer: e.session.future.length > 0, hoja: e.caretPageIndex + 1, hojas: e.layout.pages.length, ancha: (e.layout.pages[0]?.width ?? 0) * e.zoom > (e.pages.parentElement?.clientWidth ?? Infinity) + 2,
    };
}
