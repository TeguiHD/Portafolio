/** Estilos del perfil (tokens del tema: valen en claro y oscuro). */
export const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--acento)]";
export const BTN_PRI = `inline-flex items-center justify-center gap-2 min-h-10 max-sm:min-h-11 px-4 rounded-lg bg-[var(--acento)] text-[var(--acento-tinta)] text-sm font-semibold transition-opacity duration-150 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed motion-reduce:transition-none ${FOCO}`;
export const BTN_SEC = `inline-flex items-center justify-center gap-2 min-h-10 max-sm:min-h-11 px-4 rounded-lg border border-[var(--linea-2)] text-[var(--txt)] text-sm font-medium transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--txt)_4%,transparent)] disabled:opacity-50 disabled:cursor-not-allowed motion-reduce:transition-none ${FOCO}`;
export const BTN_ICONO = `grid place-items-center size-10 max-sm:size-11 shrink-0 rounded-lg text-[var(--mut)] transition-colors duration-150 hover:text-[var(--txt)] hover:bg-[color-mix(in_srgb,var(--txt)_6%,transparent)] disabled:opacity-50 motion-reduce:transition-none ${FOCO}`;
export const CAMPO = "w-full min-h-10 max-sm:min-h-11 px-3 rounded-lg bg-[var(--fondo-2)] border border-[var(--linea-2)] text-[var(--txt)] text-sm placeholder:text-[var(--mut)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--acento)]";
export const CAMPO_CODIGO = "w-full min-h-12 px-3 rounded-lg bg-[var(--fondo-2)] border border-[var(--linea-2)] text-[var(--txt)] text-center text-2xl font-mono tracking-[0.5em] placeholder:text-[var(--mut)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--acento)]";
export const OJO = `absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-[var(--mut)] transition-colors duration-150 hover:text-[var(--txt)] motion-reduce:transition-none ${FOCO}`;
export const ETIQUETA = "block mb-1.5 text-sm font-medium text-[var(--txt)]";
/** Bloque con título, sin caja: una línea arriba y aire (las reglas del panel dejan borde y fondo para tablas y gráficos). */
export const BLOQUE = "border-t border-[var(--linea)] pt-6";
export const TITULO_BLOQUE = "text-base font-semibold text-[var(--txt)]";
export const SECCION = "flex items-center gap-2 text-[15px] font-semibold text-[var(--mut)]";
export const CUENTA = "rounded-full bg-[color-mix(in_srgb,var(--txt)_8%,transparent)] px-2 py-0.5 text-xs font-medium tabular-nums text-[var(--mut)]";
export const GIRO = "animate-spin motion-reduce:animate-none";
