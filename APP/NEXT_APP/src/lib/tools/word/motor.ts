/**
 * El motor de «Editar Word»: el de «Documents», de HeyPuter/everything (MIT), armado por scripts/word/armar.mjs y publicado por
 * scripts/modelos-ia.mjs. Se pide recién al abrir un documento. Aquí van solo los tipos de lo que usa la interfaz.
 */
export const BASE_WORD = "/ia/documentos/word-29453ae/";
/** El motor y lo que importa: al partir, al pegar y al hacer el PDF. `word-logica.spec` lo compara con el paquete. */
export const PIEZAS_WORD = ["motor.js", "p-DKILEZ2S.js", "p-T37HRCUC.js", "p-LZW3MEXL.js", "p-SZD2XNTX.js", "p-F3XYUW7M.js"];

export type Alineacion = "left" | "center" | "right" | "both";
export interface Letra {
    bold: boolean | null; italic: boolean | null; underline: boolean | null; strikethrough: string | null;
    fontFamily: string | null; fontSize: number | null; color: string | null; highlight: string | null;
}
export interface Hoja { width: number; height: number; orientation: "portrait" | "landscape"; top: number; right: number; bottom: number; left: number }
export interface Calce { start: number; end: number }
export interface Modelo {
    text: string; range: [number, number]; paragraphs: { id: string }[];
    runFormatting: Letra; paragraphFormatting: { alignmentSide: string | null; lineSpacing: number | null; lineRule: string | null };
    paragraphStyle: string | null; paragraphStyles: { id: string; name: string; error?: string }[];
    listFormatting: string | null; tableContext: { rowIndex: number } | null; selectedImage: { id: string; alt?: string } | null;
    hyperlink: { start: number; end: number; link: { target?: string } } | null;
    mergeCellsContext: unknown; canSplitCell: boolean; pageSettings: Hoja; sectionPageSettings: Hoja;
    findMatches(texto: string, opciones?: { matchCase?: boolean; wholeWord?: boolean }): Calce[];
    select(desde: number, hasta?: number): void;
}
export interface Editor {
    model: Modelo; zoom: number; readOnly: boolean; caretPageIndex: number; input: HTMLTextAreaElement; pages: HTMLElement; canvases: HTMLCanvasElement[];
    session: { history: unknown[]; future: unknown[] }; layout: { pages: { width: number; height: number }[] };
    focus(): void; undo(): void; redo(): void; destroy(): void; revealCaret(): void; exportText(): string; exportAsync(paquete: Paquete): Promise<Blob>;
    toggleBold(): void; toggleItalic(): void; toggleUnderline(): void; setRunFormat(p: Partial<Record<keyof Letra, unknown>>): void; setFontSize(n: number): void;
    clearDirectTextFormatting(): boolean; setParagraphStyle(id: string): void; setParagraphAlignment(a: Alineacion): void;
    setParagraphLineSpacing(v: { lineSpacing: number; lineRule: "auto" }): boolean; toggleList(k: "bullet" | "number"): void; changeListLevel(d: number): void;
    insertTable(filas: number, columnas: number): boolean; insertTableRow(): void; insertTableColumn(): void; deleteTablePart(k: "table" | "row" | "column"): void;
    mergeCells(): void; splitCell(): void; insertPageBreak(): void; insertImageFile(f: File, opciones?: { alt?: string }): Promise<boolean>; setImageProperties(p: { alt?: string }): boolean;
    setHyperlink(destino: string, texto?: string, o?: { appearance?: boolean }): void; removeHyperlink(): void;
    setPageSettings(p: Partial<Hoja>): boolean; setZoom(v: number): void; setView(v: { kind: "web"; width: number } | null): boolean; setAccessible(v: boolean): void;
    setFindHighlights(c: Calce[]): void; selectMatch(c: Calce): void; replaceMatches(q: string, t: string, o: { matchCase?: boolean }, todas: boolean): number;
    copy(e: ClipboardEvent, cortar: boolean): void; pasteData(texto: string, html?: string): void; printSheets(): (HTMLCanvasElement | null)[];
}
export interface Paquete {
    readOnly?: boolean; previewIssues?: string[]; paragraphs: unknown[]; pageSettings: Hoja; numbering: unknown; styles: { definitions?: Record<string, unknown> }; tables: unknown;
    pageStories: unknown; comments: unknown; trackRevisions: boolean; assets: Record<string, unknown>; drawingLayouts: unknown; missingPictureFonts?: string[];
}
interface OpcionesEditor {
    onChange(): void; onSelection(): void; onSave(): void; onError(e: Error): void; onNotice(m: string): void; onLink(): void; onLinkClick(r: Calce): void; onOpenLink(destino: string): void;
    onContextMenu(x: { event: { clientX: number; clientY: number } }): void; preparePicture(f: File): Promise<File>;
    correctTyping(antes: string, tecla: string, x: { list: boolean }): { back: number; text: string; list?: "bullet" | "number" } | null;
}
interface Motor {
    CanvasEditor: new (lugar: HTMLElement, o: Record<string, unknown>) => Editor;
    openCanvasDocument(b: Blob, o?: { beforeLayout?(p: Paquete): void }): Promise<{ pkg: Paquete; images: Map<string, ImageBitmap>; measure?: unknown }>;
    /** Un documento nuevo, en hoja carta. */
    blanco(): Blob; registerRevisionAuthors(p: unknown[]): void;
    HIGHLIGHTS: Record<string, string | null>; exportarPdf(e: Editor, titulo: string): Promise<Blob>; leer(b: Blob): Promise<Paquete>; prepareCanvasFont(nombre: string): Promise<void>;
    letras(p: Paquete): { nombre: string; largo: number; esta: boolean }[];
}

let pedido: Promise<Motor> | undefined;
/**
 * Trae el motor una sola vez. Si falla (se cortó la red), el próximo intento lo vuelve a pedir. Primero baja los archivos y
 * recién después los importa: un `import()` que falla queda anotado en Firefox, y ahí no se repite hasta recargar la página.
 */
export function traerMotor(): Promise<Motor> {
    const traer = async () => {
        await Promise.all(PIEZAS_WORD.map(async (p) => { const r = await fetch(BASE_WORD + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); await r.arrayBuffer(); }));
        return import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${BASE_WORD}motor.js`) as Promise<Motor>;
    };
    return (pedido ??= traer().catch((e) => { pedido = undefined; throw e; }));
}

export interface Abierto { editor: Editor; paquete: Paquete; /** Letras que pide el documento y no están: se ve con otra parecida. */ ausentes: string[] }

/** Abre un documento dentro de `lugar`. El motor pone y quita ahí sus páginas: React no toca ese elemento. */
export async function abrir(lugar: HTMLElement, blob: Blob, etiqueta: string, o: OpcionesEditor): Promise<Abierto> {
    const m = await traerMotor();
    const { pkg, images, measure } = await m.openCanvasDocument(blob, { beforeLayout: (p) => m.registerRevisionAuthors(p.paragraphs) });
    const editor = new m.CanvasEditor(lugar, {
        paragraphs: pkg.paragraphs, pageSettings: pkg.pageSettings, numbering: pkg.numbering, styles: pkg.styles, tables: pkg.tables, pageStories: pkg.pageStories, comments: pkg.comments,
        trackChanges: pkg.trackRevisions, assets: pkg.assets, drawingLayouts: pkg.drawingLayouts, images, measure, readOnly: !!pkg.readOnly, inputLabel: etiqueta, ...o,
    });
    // El motor nombra su campo en inglés y no trae dónde cambiarlo.
    editor.input.setAttribute("aria-label", etiqueta); editor.input.setAttribute("lang", "es");
    return { editor, paquete: pkg, ausentes: m.letras(pkg).filter((l) => !l.esta).map((l) => l.nombre) };
}

/** Un documento nuevo en hoja carta, la de Chile, y en Arial: está en casi todos los equipos y Word lo abre igual. */
export async function enBlanco(): Promise<Blob> { return (await traerMotor()).blanco(); }

/** ¿Lo que se va a entregar se abre y dice lo mismo que lo que está en pantalla? Se revisa antes de soltar un archivo. */
export async function esFiel(blob: Blob, texto: string): Promise<boolean> {
    try {
        const suyos = (await (await traerMotor()).leer(blob)).paragraphs as { runs: { text: string }[] }[];
        return suyos.map((p) => p.runs.map((r) => r.text).join("")).join("\n") === texto;
    } catch { return false; }
}

/** El archivo, revisado: se vuelve a abrir y tiene que decir lo mismo que la pantalla. Si no, no se entrega. */
export async function armar(a: Abierto, revisar = esFiel): Promise<Blob> {
    // El texto se lee antes de armarlo: lo que se siga escribiendo mientras tanto no va en este archivo.
    const texto = a.editor.exportText(), b = await a.editor.exportAsync(a.paquete);
    if (!a.paquete.readOnly && !(await revisar(b, texto))) throw new Error("revisión");
    return b;
}

export async function aPdf(e: Editor, titulo: string): Promise<Blob> { return (await traerMotor()).exportarPdf(e, titulo); }
/** Deja lista una letra antes de usarla: el motor mide con ella. */
export async function prepararLetra(nombre: string): Promise<void> { await (await traerMotor()).prepareCanvasFont(nombre); }
