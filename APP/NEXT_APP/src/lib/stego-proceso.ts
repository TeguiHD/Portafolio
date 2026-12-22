import { decodeMessage, encodeMessage, pixelesCambiados, planoDeBits, type PlanoBits, type RgbaBuffer } from "./stego-lsb";

export type StegoRequest = { op: "encode"; blob: Blob; message: string } | { op: "decode"; blob: Blob };
export type StegoResponse =
    | { ok: true; op: "encode"; blob: Blob; cambiados: number; antes: PlanoBits; despues: PlanoBits }
    | { ok: true; op: "decode"; message: string; messageBytes: number; plano: PlanoBits }
    | { ok: false; error: string; plano?: PlanoBits };

/** Lo que hacen por igual el Web Worker y el respaldo del hilo principal: `aPng` deja los píxeles en el lienzo y lo exporta. */
export async function procesarStego(req: StegoRequest, image: RgbaBuffer, aPng: (pixeles: Uint8ClampedArray<ArrayBuffer>) => Promise<Blob | null>): Promise<StegoResponse> {
    if (req.op === "decode") {
        const result = decodeMessage(image), plano = planoDeBits(image);
        return "error" in result ? { ok: false, error: result.error, plano } : { ok: true, op: "decode", ...result, plano };
    }
    const encoded = encodeMessage(image, req.message);
    if (!(encoded instanceof Uint8ClampedArray)) return { ok: false, error: encoded.error };
    const datos = { cambiados: pixelesCambiados(image.data, encoded), antes: planoDeBits(image), despues: planoDeBits({ ...image, data: encoded }) };
    const blob = await aPng(encoded);
    return blob ? { ok: true, op: "encode", blob, ...datos } : { ok: false, error: "No se pudo generar el PNG" };
}
