/**
 * Los juegos del menú de la barra y cuántos hay en total. Va aparte de juegos.ts porque la barra está en todas las páginas:
 * importar el registro mandaría al navegador las reglas y los créditos de todos. Una prueba revisa que coincida con él.
 */
export const MENU_JUEGOS = [
    { slug: "taca-taca", nombre: "Taca-taca" },
    { slug: "guerra-de-agua", nombre: "Guerra de agua" },
    { slug: "pool", nombre: "Pool" },
    { slug: "rayuela", nombre: "Rayuela" },
    { slug: "dudo", nombre: "Dudo" },
    { slug: "carioca", nombre: "Carioca" },
    { slug: "se-corto-la-luz", nombre: "Se cortó la luz" },
    { slug: "garabato", nombre: "Garabato" },
    { slug: "bachillerato", nombre: "Bachillerato" },
    { slug: "batalla-naval", nombre: "Batalla naval" },
] as const;
export const TOTAL_JUEGOS = 28;
