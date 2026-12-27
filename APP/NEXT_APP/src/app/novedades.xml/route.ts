import { NOVEDADES } from "@/lib/novedades";
import { atom } from "@/lib/novedades-atom";

export const dynamic = "force-static";
export const GET = () => new Response(atom(NOVEDADES), { headers: { "Content-Type": "application/atom+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
