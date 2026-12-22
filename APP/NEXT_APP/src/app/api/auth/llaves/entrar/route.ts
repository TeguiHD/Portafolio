import { NextResponse } from "next/server";
import { opcionesEntrada } from "@/lib/llaves.server";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** El reto para entrar con una llave de acceso. No dice nada de las cuentas: vale igual para cualquiera que abra la página. */
export async function POST() {
    try {
        return NextResponse.json(await opcionesEntrada(), { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
        logger.warn("[llaves] Sin reto", { motivo: e instanceof Error ? e.name : "desconocido" });
        return NextResponse.json({ error: "Las llaves de acceso no están disponibles ahora. Entra con tu contraseña." }, { status: 503 });
    }
}
