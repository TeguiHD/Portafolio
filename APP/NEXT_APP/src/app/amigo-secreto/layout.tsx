import type { Metadata } from "next";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { compartir } from "@/lib/seo/compartir";

/** La zona privada del amigo secreto: lo que se ve aquí es de una persona, así que no va a buscadores. */
export const metadata: Metadata = {
    title: "Amigo secreto",
    robots: { index: false, follow: false },
    ...compartir({ titulo: "Te invitaron a un amigo secreto", descripcion: "Entra para ver a quién le regalas. Sin cuenta ni correo.", ruta: "/amigo-secreto", tarjeta: "amigo-secreto" }),
};

export default function ZonaAmigoSecreto({ children }: { children: React.ReactNode }) {
    return <Esqueleto>{children}</Esqueleto>;
}
