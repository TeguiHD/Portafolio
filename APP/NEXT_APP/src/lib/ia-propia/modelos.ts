/**
 * Los modelos de pago que el panel puede usar con las claves del dueño, y cuánto cuestan. Sin red ni base: lo usan el
 * servidor, la página de ajustes y las pruebas.
 *
 * Precios en dólares por millón de fichas (tokens), leídos el 26-12-2026 en
 * platform.claude.com/docs/en/about-claude/pricing y developers.openai.com/api/docs/pricing.
 */
export const PROVEEDORES = ["claude", "openai"] as const;
export type ProveedorIA = (typeof PROVEEDORES)[number];
export const NIVELES = ["economico", "equilibrado", "mejor"] as const;
export type NivelIA = (typeof NIVELES)[number];
/** Para qué se puede gastar. Lo que usa el público (el radar, las herramientas) no está aquí: sigue en la IA gratis. */
export const USOS = ["cv", "empleos", "propuestas", "finanzas", "boletas", "plan"] as const;
export type UsoIA = (typeof USOS)[number];

export const NOMBRE_PROVEEDOR: Record<ProveedorIA, string> = { claude: "Claude", openai: "ChatGPT" };
export const NOMBRE_NIVEL: Record<NivelIA, string> = { economico: "Económico", equilibrado: "Equilibrado", mejor: "El mejor" };
export const NOMBRE_USO: Record<UsoIA, string> = { cv: "Editor de CV", empleos: "Postulaciones", propuestas: "Propuestas", finanzas: "Finanzas", boletas: "Leer boletas", plan: "Plan pagado" };

export interface Modelo { id: string; nombre: string; entrada: number; cache: number; salida: number }
export const MODELOS: Record<ProveedorIA, Record<NivelIA, Modelo>> = {
    claude: {
        economico: { id: "claude-haiku-5-5", nombre: "Haiku 5.5", entrada: 0.1, cache: 0.01, salida: 0.5 },
        equilibrado: { id: "claude-sonnet-5-6", nombre: "Sonnet 5.6", entrada: 2, cache: 0.1, salida: 10 },
        mejor: { id: "claude-opus-5-6", nombre: "Opus 5.6", entrada: 4, cache: 0.2, salida: 20 },
    },
    openai: {
        economico: { id: "gpt-6-luna", nombre: "GPT-6 Luna", entrada: 0.1, cache: 0.01, salida: 0.5 },
        equilibrado: { id: "gpt-6.2-sol", nombre: "GPT-6.2 Sol", entrada: 2, cache: 0.1, salida: 10 },
        mejor: { id: "gpt-6.3-astra", nombre: "GPT-6.3 Astra", entrada: 8, cache: 0.4, salida: 40 },
    },
};

/** `entrada` son las fichas nuevas; las que salieron de la memoria del proveedor van en `cache`. */
export interface Consumo { entrada: number; cache: number; salida: number }

/** Lo que costó, en millonésimas de dólar: el precio por millón de fichas es justo eso por ficha. */
export const costoMicro = (m: Modelo, c: Consumo) => Math.ceil(c.entrada * m.entrada + c.cache * m.cache + c.salida * m.salida);

/** Lo que piensa el modelo antes de responder también se paga y cuenta en el máximo: se le deja este espacio aparte. */
export const HOLGURA = 3000;
/** Lo más que podría costar una consulta. Tres letras por ficha es pesimista en español; una imagen, a lo más 5.000 fichas. */
export const peorCaso = (m: Modelo, letras: number, imagenes: number, maximo: number) =>
    costoMicro(m, { entrada: Math.ceil(letras / 3) + imagenes * 5000, cache: 0, salida: maximo + HOLGURA });

export interface AjustesIA { primero: ProveedorIA; nivel: NivelIA; topeDia: number; topeMes: number; usos: UsoIA[] }
/** Topes en dólares. Con esto, lo más que se puede gastar en un mes son 5 dólares. */
export const AJUSTES_BASE: AjustesIA = { primero: "claude", nivel: "economico", topeDia: 0.5, topeMes: 5, usos: [...USOS] };

export type RazonNo = "tope-dia" | "tope-mes" | null;
/** Lo que quien paga el plan puede gastar del tope: el resto queda siempre para el panel. */
export const PARTE_PLAN = 0.5;
/** ¿Cabe una consulta que podría costar `peor`? Se decide antes de llamar: el tope no se pasa ni por una. */
export function cabe(a: AjustesIA, gastado: { dia: number; mes: number }, peor: number, parte = 1): RazonNo {
    if (gastado.dia + peor > a.topeDia * parte * 1e6) return "tope-dia";
    if (gastado.mes + peor > a.topeMes * parte * 1e6) return "tope-mes";
    return null;
}

/** Una consulta típica del panel: unas 3.000 fichas de entrada y 900 de salida. */
export const tipica = (m: Modelo) => costoMicro(m, { entrada: 3000, cache: 0, salida: 900 });

/** Por qué una clave pegada no puede ser de ese servicio, o null si tiene la forma que corresponde. */
export function claveMal(p: ProveedorIA, clave: string): string | null {
    if (!clave) return "Pega la clave.";
    const deClaude = clave.startsWith("sk-ant-");
    if (p === "claude" && !deClaude) return clave.startsWith("sk-") ? "Esa parece la clave de ChatGPT. La de Claude empieza con sk-ant-." : "La clave de Claude empieza con sk-ant-.";
    if (p === "openai" && deClaude) return "Esa es la clave de Claude. Va en el otro lugar.";
    if (p === "openai" && !clave.startsWith("sk-")) return "La clave de ChatGPT empieza con sk-.";
    return /^[A-Za-z0-9_-]{20,400}$/.test(clave) ? null : "La clave está incompleta o trae algo de más. Cópiala de nuevo.";
}

/** «US$ 0,0008». Con dos cifras que digan algo, por chico que sea. */
export function dolares(micro: number): string {
    const v = micro / 1e6;
    return `US$ ${v.toLocaleString("es-CL", v === 0 || v >= 0.1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumSignificantDigits: 2 })}`;
}
