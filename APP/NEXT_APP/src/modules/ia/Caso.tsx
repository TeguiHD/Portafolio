"use client";

import type { SlugIA } from "@/lib/ia";
import { Lapiz } from "./lapiz/Lapiz";
import { Voz } from "./voz/Voz";

/** El caso en su página. */
export function Caso({ slug }: { slug: SlugIA }) {
    return slug === "voz" ? <Voz /> : <Lapiz />;
}
