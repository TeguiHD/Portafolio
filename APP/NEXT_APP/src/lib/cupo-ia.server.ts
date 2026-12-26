import "server-only";
import { checkRateLimit } from "@/lib/redis";

/** La cuota de IA es una sola para todo el sitio: cada persona tiene su parte por día y por sección, para que nadie se la acabe. */
const POR_DIA = 60;
export const SIN_CUPO_IA = `Llegaste a las ${POR_DIA} consultas de hoy con la IA. Mañana se renuevan.`;
export const cupoIa = (userId: string, seccion: string) => checkRateLimit(`ia:${seccion}:${userId}`, POR_DIA, 24 * 60 * 60);
