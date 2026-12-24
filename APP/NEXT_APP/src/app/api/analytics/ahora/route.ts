import { NextResponse } from "next/server";
import { negarSin } from "@/lib/permiso-api";
import { ahoraEnElSitio } from "@/modules/admin/visitas/datos";

export const dynamic = "force-dynamic";
export async function GET() { return (await negarSin("analytics.view")) ?? NextResponse.json({ lista: await ahoraEnElSitio() }); }
