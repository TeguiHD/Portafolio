import { Pestanas } from "@/modules/admin/components/Pestanas";

const SECCIONES = [
    { href: "/admin/jobs", nombre: "Resumen" },
    { href: "/admin/jobs/portales", nombre: "Buscar" },
    { href: "/admin/jobs/search", nombre: "Guardadas" },
    { href: "/admin/jobs/analysis", nombre: "Análisis" },
    { href: "/admin/jobs/pipeline", nombre: "Seguimiento" },
    { href: "/admin/jobs/sueldos", nombre: "Sueldos" },
    { href: "/admin/jobs/empresas", nombre: "Empresas" },
    { href: "/admin/jobs/aprender", nombre: "Aprender" },
];

export function JobsSubNav() {
    return <Pestanas etiqueta="Secciones de postulaciones" secciones={SECCIONES} />;
}
