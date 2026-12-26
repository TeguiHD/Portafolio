import type { Metadata } from "next";
import { compartir } from "@/lib/seo/compartir";
import { leerPlan } from "@/lib/plan/ajustes.server";
import "@/components/tools/chile/chile.css";
import "@/modules/plan/plan.css";

export const dynamic = "force-dynamic";
const TITULO = "La IA lee tu CV frente a un aviso", DICE = "Dudas que deja tu CV, cambios de redacción sin inventar nada y las preguntas probables de la entrevista. Suscripción mensual que cancelas con un botón.";
/** Los buscadores solo lo ven cuando está abierto. */
export async function generateMetadata(): Promise<Metadata> {
    const abierto = (await leerPlan()).estado === "abierto";
    return { title: TITULO, description: DICE, robots: abierto ? undefined : { index: false, follow: false }, ...compartir({ titulo: TITULO, descripcion: DICE, ruta: "/plan", tarjeta: "herramienta-comparar-cv" }) };
}
export default function ZonaPlan({ children }: { children: React.ReactNode }) { return children; }
