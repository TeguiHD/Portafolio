import "server-only";
import { readFile } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { HUECO, sumar, type Caso, type Hueco, type Que } from "@/lib/caidas";
import { leerReinicios } from "@/lib/estado-servidor";

const DIA = 86_400_000;
const comoCaso = (c: { id: string; pieza: string; que: string; inicio: Date; ultima: Date; veces: number; mal: number | null; vuelve: number | null; cerradaEn: Date | null }): Caso & { id: string } =>
    ({ id: c.id, pieza: c.pieza, que: c.que as Que, inicio: c.inicio, ultima: c.ultima, veces: c.veces, mal: c.mal, vuelve: c.vuelve, cerrada: c.cerradaEn !== null });

/** Pasa a la base lo que el servidor anotó solo, y los ratos en que no hubo nadie midiendo. Repetirla no duplica nada. */
async function ponerAlDia(): Promise<void> {
    const reinicios = leerReinicios(await readFile(process.env.ESTADO_REINICIOS || "/estado/reinicios.json", "utf8").catch(() => null)), desde = new Date(Date.now() - 30 * DIA);
    const huecos = await prisma.$queryRaw<Hueco[]>`SELECT a AS desde, b AS hasta FROM (SELECT lag(momento) OVER (ORDER BY momento) AS a, momento AS b FROM "MuestraServidor" WHERE momento > ${desde}) t WHERE b - a > make_interval(secs => ${HUECO / 1000})`;
    if (!reinicios.length && !huecos.length) return;
    const primera = Math.min(...reinicios.map((r) => r.fecha.getTime()), ...huecos.map((h) => h.desde.getTime()));
    const casos = (await prisma.caida.findMany({ where: { ultima: { gte: new Date(primera - DIA) } } })).map(comoCaso), { nuevos, cambiados } = sumar(casos, reinicios, huecos);
    if (nuevos.length) await prisma.caida.createMany({ data: nuevos.map(({ pieza, que, inicio, ultima, veces, mal, vuelve }) => ({ pieza: pieza.slice(0, 80), que, inicio, ultima, veces, mal, vuelve })), skipDuplicates: true });
    for (const c of cambiados) await prisma.caida.updateMany({ where: { id: c.id, cerradaEn: null }, data: { que: c.que, ultima: c.ultima, veces: c.veces, mal: c.mal, vuelve: c.vuelve } });
}

/** Las que todavía no tienen causa anotada, la más nueva primero. */
export async function caidasAbiertas() {
    await ponerAlDia();
    return (await prisma.caida.findMany({ where: { cerradaEn: null }, orderBy: { inicio: "desc" }, take: 50 })).map(comoCaso);
}
/** Las ya revisadas: qué fue y qué se cambió. */
export const caidasRevisadas = () => prisma.caida.findMany({ where: { cerradaEn: { not: null } }, orderBy: { inicio: "desc" }, take: 30 });

/** Devuelve false si ya no existe o alguien la cerró antes. */
export async function cerrarCaida(id: string, nota: { causa: string; prevencion: string }, usuario: string): Promise<boolean> {
    return (await prisma.caida.updateMany({ where: { id, cerradaEn: null }, data: { ...nota, cerradaEn: new Date(), cerradaPor: usuario } })).count === 1;
}
