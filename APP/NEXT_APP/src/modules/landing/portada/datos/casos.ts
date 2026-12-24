import { TOOL_COUNT } from "@/lib/tool-count";

// Alcance documentado en /sobre-mi; las métricas comerciales requieren
// fuente, periodo y autorización antes de publicarse.
export const casos = [
  {
    id: "floresdyd",
    title: "FloresDyD",
    category: "E-commerce a medida",
    description: "De un emprendimiento sin presencia digital a una tienda con identidad propia, compras online y gestión de entregas.",
    details: "Identidad visual, pagos, acceso con Google y carrito persistente para clientes y visitantes.",
    evidence: "Sitio público",
    href: "https://floresdyd.cl",
    cta: "Visitar tienda",
    external: true,
    image: "/images/projects/floresdyd.webp",
    imageAlt: "Portada real de la tienda Flores D&D con un arreglo floral.",
    visualLabel: "Captura del sitio",
    fondo: "linear-gradient(135deg,#3f1d2e,#7c2d12)",
    // Portada «Materia viva»: nombre y tipo cortos, y las capturas reales que arma la materia.
    corto: "FloresDyD",
    tipo: "Tienda en línea a medida",
    direccion: "floresdyd.cl",
    recreado: false,
    vistas: [{ nombre: "Portada", escritorio: "/images/projects/viva/py-flores-portada-escritorio.jpg", celular: "/images/projects/viva/py-flores-portada-celular.jpg" }, { nombre: "Catálogo", escritorio: "/images/projects/viva/py-flores-catalogo-escritorio.jpg", celular: "/images/projects/viva/py-flores-catalogo-celular.jpg" }, { nombre: "Producto", escritorio: "/images/projects/viva/py-flores-producto-escritorio.jpg", celular: "/images/projects/viva/py-flores-producto-celular.jpg" }],
  },
  {
    id: "otec",
    title: "Intranet y aula virtual OTEC",
    category: "Gestión de capacitación",
    description: "Una plataforma interna para organizar cursos, estudiantes y actividades de un organismo técnico de capacitación.",
    details: "Intranet, aula virtual y emisión de certificados de cursos y actividades.",
    evidence: "Sistema privado · alcance documentado",
    href: "/sobre-mi",
    cta: "Conocer el proyecto",
    external: false,
    image: "/images/projects/viva/py-otec-cursos-escritorio.jpg",
    imageAlt: "Recreación de la intranet, con datos inventados: el calendario de cursos y los participantes de uno.",
    visualLabel: "Recreación con datos inventados",
    fondo: "linear-gradient(135deg,#0f2a3a,#134e4a)",
    // Sistema privado: sus pantallas no se publican. Estas lo recrean con datos inventados (scripts/recreaciones.mjs) y el pie lo dice.
    corto: "Intranet OTEC",
    tipo: "Sistema privado: estas pantallas lo recrean con datos inventados",
    direccion: "intranet · acceso privado",
    recreado: true,
    vistas: [{ nombre: "Cursos", escritorio: "/images/projects/viva/py-otec-cursos-escritorio.jpg", celular: "/images/projects/viva/py-otec-cursos-celular.jpg" }, { nombre: "Aula virtual", escritorio: "/images/projects/viva/py-otec-aula-escritorio.jpg", celular: "/images/projects/viva/py-otec-aula-celular.jpg" }, { nombre: "Certificados", escritorio: "/images/projects/viva/py-otec-certificados-escritorio.jpg", celular: "/images/projects/viva/py-otec-certificados-celular.jpg" }],
  },
  {
    id: "herramientas",
    title: "Herramientas de uso diario",
    category: "Producto propio",
    description: "Utilidades para resolver tareas de desarrollo y diseño: imágenes, códigos QR, datos y más.",
    details: `${TOOL_COUNT} herramientas disponibles. Abre una, prueba tus propios datos y comprueba el resultado.`,
    evidence: "Demo interactiva disponible",
    href: "/herramientas",
    cta: "Probar herramientas",
    external: false,
    image: "/images/projects/herramientas.webp",
    imageAlt: "Interfaz real del catálogo de herramientas, con las destacadas arriba.",
    visualLabel: "Captura del producto",
    fondo: "linear-gradient(135deg,#1e1b4b,#0f172a)",
    corto: "Herramientas",
    tipo: "Producto propio",
    direccion: "devnico.cl/herramientas",
    recreado: false,
    // Capturas del diseño de noviembre de 2026 (catálogo con destacadas). Nombres nuevos para que ningún caché sirva las anteriores.
    vistas: [{ nombre: "Catálogo", escritorio: "/images/projects/viva/py-herramientas-catalogo-escritorio.jpg", celular: "/images/projects/viva/py-herramientas-catalogo-celular.jpg" }, { nombre: "Código QR", escritorio: "/images/projects/viva/py-herramientas-qr-escritorio.jpg", celular: "/images/projects/viva/py-herramientas-qr-celular.jpg" }, { nombre: "Contraseñas", escritorio: "/images/projects/viva/py-herramientas-claves-escritorio.jpg", celular: "/images/projects/viva/py-herramientas-claves-celular.jpg" }],
  },
] as const;

export type Caso = (typeof casos)[number];
