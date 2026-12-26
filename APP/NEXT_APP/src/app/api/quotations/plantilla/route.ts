import { NextResponse } from "next/server";
import { conPermiso } from "@/lib/permiso-api";
import { readSecret } from "@/lib/read-secret";
import { completarPlantilla, type DatosEmisor } from "@/modules/quotations/templates/propuesta-html";

/** La plantilla de propuesta con el RUT, el teléfono y la firma de quien cotiza, que viven en un secreto del servidor. */
export async function GET() {
    const s = await conPermiso("quotations.create");
    if (s instanceof NextResponse) return s;
    let datos: DatosEmisor = {};
    try { datos = JSON.parse(readSecret("datos-propuesta", "DATOS_PROPUESTA")) as DatosEmisor; } catch { /* sin el archivo, la plantilla sale con los corchetes por completar */ }
    return NextResponse.json({ html: completarPlantilla(datos) }, { headers: { "Cache-Control": "no-store" } });
}
