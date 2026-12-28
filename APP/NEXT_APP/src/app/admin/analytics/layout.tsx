import { Pestanas } from "@/modules/admin/components/Pestanas";
import { NoContarme } from "@/modules/admin/visitas/NoContarme";
import "@/modules/admin/visitas/visitas.css";

const SECCIONES = [
    { nombre: "Resumen", href: "/admin/analytics" }, { nombre: "Personas", href: "/admin/analytics/personas" }, { nombre: "Contenido", href: "/admin/analytics/contenido" },
    { nombre: "Publicaciones", href: "/admin/analytics/publicaciones" },
    { nombre: "Recorrido", href: "/admin/analytics/recorrido" }, { nombre: "Mapa de calor", href: "/admin/analytics/calor" },
];

export default function VisitasLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="max-w-[1180px]">
            <Pestanas etiqueta="Secciones de Visitas" secciones={SECCIONES} className="mb-8" />
            {children}
            <NoContarme />
        </div>
    );
}
