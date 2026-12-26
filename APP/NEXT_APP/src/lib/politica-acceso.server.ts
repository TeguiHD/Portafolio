import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Si las cuentas del panel están obligadas a usar la verificación en dos pasos. Lo decide el superadministrador en Seguridad;
 * mientras no lo cambie, es opcional. Es el único lugar que lo responde: todo lo que protege el panel pregunta aquí.
 */
const CLAVE = "acceso.dos-pasos", VALE_MS = 30_000;
// En globalThis: Next empaqueta este módulo por separado para las páginas y para la API, y cada copia tendría su propia memoria.
const memoria = globalThis as typeof globalThis & { __exigeDosPasos?: { exige: boolean; hasta: number } };

export async function exigeDosPasos(): Promise<boolean> {
    const guardada = memoria.__exigeDosPasos;
    if (guardada && guardada.hasta > Date.now()) return guardada.exige;
    const fila = await prisma.setting.findUnique({ where: { key: CLAVE }, select: { value: true } });
    const exige = (fila?.value as { exige?: unknown } | null)?.exige === true;
    memoria.__exigeDosPasos = { exige, hasta: Date.now() + VALE_MS };
    return exige;
}

/** ¿Esta cuenta tiene que activarlos antes de usar el panel? */
export const faltaDosPasos = async (activos: boolean | undefined): Promise<boolean> => activos !== true && (await exigeDosPasos());

export async function guardarExigeDosPasos(exige: boolean): Promise<void> {
    await prisma.setting.upsert({ where: { key: CLAVE }, create: { key: CLAVE, value: { exige } }, update: { value: { exige } } });
    memoria.__exigeDosPasos = { exige, hasta: Date.now() + VALE_MS };
}
