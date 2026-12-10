import type { Metadata } from "next";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";

/** La zona privada del amigo secreto: lo que se ve aquí es de una persona, así que no va a buscadores. */
export const metadata: Metadata = {
    title: "Amigo secreto",
    robots: { index: false, follow: false },
};

export default function ZonaAmigoSecreto({ children }: { children: React.ReactNode }) {
    return <Esqueleto>{children}</Esqueleto>;
}
