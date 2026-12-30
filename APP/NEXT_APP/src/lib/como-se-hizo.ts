/**
 * «Cómo se hizo»: el estudio detrás de cada parte del sitio (trabajo 5, 24-11-2026).
 * Diseño: docs/superpowers/specs/2026-11-24-como-se-hizo-design.md
 *
 * Regla: nada inventado. Cada frase sale del código, de un diseño en docs/superpowers/specs/ o de una investigación con
 * fuentes (los parámetros chilenos: ~/Documentos/Paginas/investigaciones/parametros-remuneraciones-cl-2026-11.md).
 * Sin una prueba que lo cubra, no se dice que está probado. Las pruebas: tests/e2e/como-se-hizo.spec.ts.
 */
import { ESTUDIOS_HERRAMIENTAS } from "./como-se-hizo-herramientas";

export const RUTA_COMO_SE_HIZO = "/como-se-hizo";
/** El id de la sección en cada herramienta: la página general enlaza a /herramientas/<slug>#como-se-hizo. */
export const ANCLA_ESTUDIO = "como-se-hizo";

export interface Fuente {
    /** El título de la fuente, como lo publica quien la publica. */
    nombre: string;
    url: string;
}

export interface EstudioHerramienta {
    /** El problema que resuelve y para quién. */
    para: string;
    /** Fuentes primarias con su fecha de verificación y la competencia revisada, si un diseño la nombra. */
    reviso: string;
    /** Dónde corre, con qué método o biblioteca y una decisión con su porqué. */
    funciona: string;
    /** Qué revisan las pruebas automáticas, en concreto. */
    comprueba: string;
    fuentes: Fuente[];
}

export function estudioDe(slug: string): EstudioHerramienta | undefined {
    return ESTUDIOS_HERRAMIENTAS[slug];
}

/**
 * Las pruebas automáticas del sitio (tests/e2e) pasan de este número: se dice «más de», que sigue siendo cierto
 * cuando se agregan. La prueba pura cuenta las de verdad y falla si bajan de aquí.
 */
export const PRUEBAS_MINIMO = 2000;

/** Quién hace qué. La IA va como herramienta, no como autora. */
export const CON_IA = {
    resumen: "Soy ingeniero en informática y programo con IA (Claude). Qué problema vale la pena, qué límites tiene y qué se bota lo decido yo.",
    filas: [
        { nombre: "Lo mío", puntos: ["Elegir el problema y para quién es.", "Poner los límites: nada que espíe a otros, ninguna cifra sin fuente.", "Usarlo en mi teléfono y en mi computador, y devolver lo que no convence.", "Responder cuando falla."] },
        { nombre: "Lo que le pido a la IA", puntos: ["Código, pruebas y borradores.", "Opciones, con lo que cuesta cada una.", "Mediciones, y repetirlas si algo no calza."] },
    ],
} as const;

/** El método, en el orden en que se hace, con un caso real en cada paso. */
export const METODO: { paso: string; texto: string; enlace?: { texto: string; href: string } }[] = [
    { paso: "Medir antes de tocar", texto: "Así salió que el título de las herramientas quedaba en siete posiciones distintas." },
    { paso: "Mirar a los mejores", texto: "Para las herramientas fueron siete, de remove.bg a Bitwarden. En común tienen un ejemplo ya resuelto antes de tocar nada." },
    { paso: "Escribir la meta", texto: "Qué tiene que dar, escrito antes de medir. Lo que no llega no se ofrece, y se cuenta por qué.", enlace: { texto: "Ya pasó con cuatro ideas", href: "/decisiones#no-pasaron" } },
    { paso: "Probar en un navegador real", texto: `Más de ${PRUEBAS_MINIMO.toLocaleString("es-CL")} pruebas automáticas. Una abre la portada a seis anchos de celular y falla si algo queda cortado.` },
    { paso: "Anotar lo que falla", texto: "Cada falla queda con su fecha, su causa y qué cambió para que no se repita.", enlace: { texto: "Las de este sitio", href: "/fallas" } },
];
