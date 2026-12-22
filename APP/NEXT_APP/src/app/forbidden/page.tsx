import type { Metadata } from "next";
import { PaginaError } from "@/modules/errores/PaginaError";
import { anioDe } from "@/modules/temporadas/calendario";

export const metadata: Metadata = { title: "Sin permiso para entrar", robots: { index: false, follow: false } };

export default function SinPermiso() {
    return (
        <PaginaError anio={anioDe()} codigo="403" titulo="No tienes permiso para entrar aquí."
            texto="Tu cuenta no puede abrir esta parte. Si crees que debería, pídele acceso a quien administra el sitio."
            acciones={<>
                <a className="boton lleno" href="/">Volver al inicio</a>
                {/* <a> y no Link: la página de acceso necesita su propia política de permisos para las llaves. */}
                <a className="boton linea" href="/acceso">Entrar con otra cuenta</a>
            </>} />
    );
}
