import { NextResponse } from "next/server";
import { clavePublica, pushConfigurado } from "@/lib/push";

export const runtime = "nodejs";

export async function GET() {
  if (!pushConfigurado()) return NextResponse.json({ error: "Los avisos no están configurados." }, { status: 503 });
  return NextResponse.json({ publicKey: clavePublica() });
}
