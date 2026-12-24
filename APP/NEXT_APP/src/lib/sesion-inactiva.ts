/**
 * Cuánto dura una sesión sin que nadie la use. El token vale 7 días como mucho, pero si pasa un día completo sin una
 * sola petición, la sesión se cierra: un equipo olvidado con el panel abierto no queda abierto toda la semana.
 */
export const HORAS_SIN_USO = 24;

/** Desde cuándo tiene que haberse usado una sesión para seguir valiendo. */
export const usadaDesde = (ahora = Date.now()) => new Date(ahora - HORAS_SIN_USO * 3_600_000);

/** Lo que cumple una sesión que todavía vale (para el `where` de UserSession). */
export const sesionVigente = (ahora = Date.now()) => ({ isActive: true, expiresAt: { gt: new Date(ahora) }, lastActivity: { gt: usadaDesde(ahora) } });

/** Las abiertas que ya no valen: vencidas o sin uso. Se cierran al entrar de nuevo. */
export const sesionCaduca = (ahora = Date.now()) => ({ isActive: true, OR: [{ expiresAt: { lte: new Date(ahora) } }, { lastActivity: { lte: usadaDesde(ahora) } }] });
