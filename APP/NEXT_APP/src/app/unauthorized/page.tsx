import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { PaginaError } from "@/modules/errores/PaginaError";
import { anioDe } from "@/modules/temporadas/calendario";

export const metadata: Metadata = { title: "Sin permiso para entrar", robots: { index: false, follow: false } };

/** Con la sesión abierta, pero en una parte del panel que esa cuenta no puede ver. */
export default async function SinPermisoEnElPanel() {
    const quien = (await auth())?.user;
    return (
        <PaginaError anio={anioDe()} codigo="403" titulo="Tu cuenta no abre esta parte."
            texto={`${quien ? `Entraste como ${quien.name || quien.email}. ` : ""}Si crees que deberías verla, pídele acceso a quien administra el sitio.`}
            acciones={<>
                {/* <a> y no Link: el panel necesita su propia política de permisos para las llaves de acceso. */}
                <a className="boton lleno" href="/admin/landing">Ir a mi panel</a>
                <a className="boton linea" href="/">Volver al inicio</a>
            </>} />
    );
}
