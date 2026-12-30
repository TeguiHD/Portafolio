[English](README.md)

# devnico.cl

Sitio de **Nicoholas Lopetegui**, desarrollador full stack e ingeniero en informática en Chile. Este repositorio tiene el
código completo: el sitio público y la plataforma privada que lo acompaña (panel, portal de clientes, cotizaciones y
finanzas).

Lo hice con IA: uso Claude para programar, escribir las pruebas y redactar. Yo decido qué se hace, lo uso, lo corrijo cuando
está mal y respondo por lo que falle. Más en [Cómo se hizo](https://devnico.cl/como-se-hizo#ia).

## Compruébalo

[Lo que ha fallado aquí](https://devnico.cl/fallas), con la causa y el arreglo de cada falla. Y tres cosas que puedes revisar sin creerme:

```bash
curl -sI https://devnico.cl | grep -i content-security-policy   # qué programas pueden correr
dig +short TXT _dmarc.devnico.cl                                # qué pasa con un correo falso
curl https://devnico.cl/.well-known/security.txt                # a quién avisar de una falla
```

## Qué hay en el sitio

- **[Servicios](https://devnico.cl/servicios):** desarrollo web a medida, en Chile y a distancia. Tiendas en línea,
  sistemas internos e intranets, y herramientas web y automatizaciones, cada uno con su caso real (por ejemplo, la
  tienda en línea de [FloresDyD](https://floresdyd.cl)).
- **[Herramientas](https://devnico.cl/herramientas):** gratuitas, en español y sin registro; casi todas
  funcionan enteras en el navegador. Van de un generador de códigos QR a calculadoras chilenas de sueldo líquido,
  boleta de honorarios, UF y UTM, y un validador de RUT.
- **[Índice de la Web Chilena](https://devnico.cl/indice-web-chilena):** los sitios de 761 instituciones públicas y
  universidades de Chile, medidos en siete dimensiones: velocidad, buscadores, IA, seguridad, correo, privacidad y
  directorios. Datos abiertos (CC BY 4.0) y [metodología pública](https://devnico.cl/indice-web-chilena/metodologia).
- **[Juegos](https://devnico.cl/juegos):** varios chilenos (rayuela, dudo, taca-taca y volantines en 3D, carioca y guerra de
  agua). Se juegan contra el bot, de a dos en el mismo equipo o con amigos por enlace. En Turno de noche se arreglan
  las fallas de un servidor desde la consola.
- **[IA en el navegador](https://devnico.cl/ia):** voz a texto, escribir en el aire, tararear una melodía, dar relieve a una
  foto, recortar cualquier objeto y un títere que copia los movimientos frente a la cámara. Los modelos corren en el equipo de quien visita. Lo único que sale es el dibujo de
  escribir en el aire, para que lo lea un modelo más grande.
- **[Investigación](https://devnico.cl/investigacion):** cosas que se desarman en vez de solo leerse: un PLC con su
  pantalla, un modelo chico que se entrena a la vista, cuánto acierta una IA cuando dice estar segura y lo que entrega
  un navegador sin preguntar, cada una con sus fuentes.
- **[Cómo se hizo](https://devnico.cl/como-se-hizo):** el método detrás de cada parte (medir, revisar a los mejores,
  decidir por escrito y comprobar con pruebas) y el estudio de cada herramienta.
- **[Blog](https://devnico.cl/blog)** y **[Sobre mí](https://devnico.cl/sobre-mi)**.

Contacto: contacto@devnico.cl o el formulario de [devnico.cl](https://devnico.cl/#contacto).
LinkedIn: [nicoholas-lopetegui](https://www.linkedin.com/in/nicoholas-lopetegui/).

## Cómo está hecho

- **Probado en un navegador real.** Las pruebas de [`tests/e2e`](APP/NEXT_APP/tests/e2e) cubren las cuentas de las herramientas, las
  reglas de cada juego, la accesibilidad a 320 px, los buscadores, las cabeceras de seguridad y el panel.
- **Seguridad por capas.** Política de contenido con una clave nueva en cada pedido, Argon2id, doble factor y permisos que se
  revisan en el servidor. Un control en Redis puntúa las amenazas y aplica respuestas que se pueden deshacer; lo irreversible
  espera a una persona, y todo queda en un registro que solo crece.
- **Privacidad.** Casi ninguna herramienta manda lo que escribes. De cada visita se guarda una huella de la IP con clave y, por
  30 días, la IP sin su última parte. Las excepciones están en [Privacidad](https://devnico.cl/privacidad).
- **Dependencias.** Un solo `pnpm-lock.yaml`, `pnpm audit` antes de cada versión y Dependabot. Los flujos de CodeQL, Trivy y
  Gitleaks están en [`.github/workflows`](.github/workflows), en pausa por ahora.

## Con qué

| Parte | Tecnología |
| --- | --- |
| Aplicación | Next.js 16 (App Router), React 19, TypeScript |
| Datos | PostgreSQL con Prisma 7, Redis (AOF, `noeviction`) |
| Interfaz | Tailwind CSS 4 y CSS escrito a mano en las herramientas |
| Acceso | Auth.js v5, Argon2id, doble factor, roles |
| Pruebas | Playwright |
| Publicación | Docker Compose detrás de Cloudflare |

## Dónde está cada cosa

```text
APP/NEXT_APP/
  src/app/        rutas y páginas
  src/modules/    portada, herramientas, juegos, casos de IA, escritorio, finanzas, CV, cotizaciones
  src/lib/        acceso, datos, seguridad, reglas chilenas de sueldo e impuestos
  prisma/         esquema y migraciones
  tests/e2e/      Playwright
DOCKER/           Docker Compose
infra/            Workers de Cloudflare: avisos de contacto, caché, copia sin conexión, salas de juego
```

## Correrlo en tu equipo

Pide Node.js 24.15 o posterior y pnpm 10.34.9 o posterior.

```bash
cd APP/NEXT_APP
cp .env.example .env        # base de datos, Redis y claves de acceso
pnpm install
pnpm prisma migrate deploy
pnpm build && pnpm start
pnpm test:e2e               # contra el servidor encendido
```

## Licencia

El código tiene [licencia MIT](LICENSE). Los textos, las imágenes y el diseño son míos, salvo lo que se indica como ajeno.
