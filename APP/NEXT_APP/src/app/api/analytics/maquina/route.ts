import { NextResponse } from "next/server";
import { negarSin } from "@/lib/permiso-api";
import { maquinaAhora } from "@/services/muestras";

export const dynamic = "force-dynamic";
/** La máquina en vivo, para «Servidor». Solo el superadministrador. */
export async function GET() { return (await negarSin("security.view", true)) ?? NextResponse.json(await maquinaAhora()); }
