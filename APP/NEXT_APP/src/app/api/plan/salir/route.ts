import { salir } from "@/lib/plan/cuentas.server";
import { bien } from "@/lib/plan/http";

export const dynamic = "force-dynamic";
export async function POST() { await salir(); return bien(); }
