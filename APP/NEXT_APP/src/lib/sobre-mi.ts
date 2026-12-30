/**
 * Lo que la página «Sobre mí» y el currículum en PDF (scripts/curriculum.mjs) dicen igual. Todo lo confirmó el titular; el detalle de
 * cada origen está al comienzo de src/app/sobre-mi/page.tsx. Al cambiar algo aquí hay que volver a armar el PDF.
 */
export const STACK = [
    { name: "Next.js", category: "Frontend" },
    { name: "React", category: "Frontend" },
    { name: "TypeScript", category: "Frontend" },
    { name: "Node.js", category: "Backend" },
    { name: "Python", category: "Backend" },
    { name: "PostgreSQL", category: "Base de datos" },
    { name: "Laravel", category: "Backend" },
    { name: "Docker", category: "DevOps" },
    { name: "n8n", category: "Automatización" },
    { name: "GSAP", category: "Animación" },
    { name: "Prisma", category: "ORM" },
    { name: "FastAPI", category: "Backend" },
    { name: "Power BI", category: "BI" },
];

// Los años de la carrera y de la práctica los corrigió el titular el 24-12-2026 y calzan con su CV (carrera desde 2021; práctica de
// enero a junio de 2025): antes venían de una plantilla que decía 2019 y 2021. Lo de 2023 y 2024 lo aprendió en la carrera, y así lo dice.
export const TRAYECTORIA = [
    { year: "2021", event: "Inicio de la carrera de Ingeniería en Informática" },
    { year: "2023", event: "Automatización de procesos, dentro de la carrera" },
    { year: "2024", event: "Machine learning y pipelines de datos, dentro de la carrera" },
    { year: "2025", event: "Práctica profesional en el SLEP Santa Rosa, de enero a junio" },
    { year: "2025", event: "Coinventor en una solicitud de patente presentada en Sudáfrica" },
    { year: "2026", event: "Plataformas académicas y docencia de IA generativa en la UBO" },
];

export const CURRICULUM = {
    ruta: "/nicoholas-lopetegui-cv.pdf",
    nombre: "Nicoholas Lopetegui",
    oficio: "Ingeniero en informática y desarrollador full stack",
    donde: "Chile, y a distancia",
    enlaces: [
        { t: "contacto@devnico.cl", u: "mailto:contacto@devnico.cl" },
        { t: "devnico.cl", u: "https://devnico.cl" },
        { t: "github.com/TeguiHD", u: "https://github.com/TeguiHD" },
        { t: "linkedin.com/in/nicoholas-lopetegui", u: "https://www.linkedin.com/in/nicoholas-lopetegui/" },
    ],
    trabajo: [
        { que: "Técnico de gestión y plataformas académicas", donde: "Universidad Bernardo O’Higgins", cuando: "Desde junio de 2026", l: [
            "Aulas Moodle de pregrado, postgrado y educación continua, y las del Departamento de Sostenibilidad, en colaboración con la Universidad de Chile.",
            "Plataformas para la postulación de docentes premium y la incorporación académica, y automatizaciones para el trabajo diario.",
            "Con SapIA, un analizador de pitch y páginas para los docentes que postulan a fondos de desarrollo.",
        ] },
        { que: "Docente de IA generativa", donde: "Diplomado en Inteligencia Artificial Generativa Aplicada, UBO", cuando: "2026", l: [
            "Módulos 3, «¿Cómo optimizar tareas con IA?», y 4, «Creación de propuestas de soluciones innovadoras con IA».",
        ] },
        { que: "Práctica profesional", donde: "SLEP Santa Rosa", cuando: "Enero a junio de 2025", l: [] },
    ],
    proyectos: [
        { que: "FloresDyD", u: "https://floresdyd.cl", dice: "Identidad visual y tienda en Laravel: pago en línea, despachos con dedicatoria, acceso con Google y un carrito que se guarda sin cuenta." },
        { que: "NACETI", u: "https://naceti.cl", dice: "Sitio sobre menopausia y trabajo, con panel propio en Laravel y Filament y un asistente de IA que propone cambios que decide quien escribe." },
        { que: "Intranet y aula virtual para una OTEC", u: "https://devnico.cl/servicios/sistemas-internos", dice: "Cursos, estudiantes, certificados y pagos en un solo lugar. Es privado; las pantallas del enlace lo recrean con datos inventados." },
        { que: "devnico.cl", u: "https://devnico.cl/como-se-hizo", dice: "Herramientas, juegos, estudios con datos abiertos y modelos de IA que corren en el navegador. Cada parte cuenta cómo se hizo y qué no resultó." },
    ],
    ademas: [
        "Ingeniería en Informática, carrera iniciada en 2021.",
        "Coinventor de la solicitud de patente ZA 2025/10601, presentada en Sudáfrica por la UBO y UNECON. Todavía no es una patente concedida.",
    ],
} as const;
