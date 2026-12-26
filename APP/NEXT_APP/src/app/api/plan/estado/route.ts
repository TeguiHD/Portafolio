import { bien } from "@/lib/plan/http";
import { planVisible } from "@/lib/plan/ajustes.server";

export const dynamic = "force-dynamic";
/** Si hay plan que ofrecer. Lo pregunta «Comparar tu CV», y solo cuando alguien ya pegó lo suyo. */
export async function GET() { const p = await planVisible(); return bien({ abierto: !!p }); }
