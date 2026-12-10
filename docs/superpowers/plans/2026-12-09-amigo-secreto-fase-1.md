# Amigo secreto, fase 1: sorteo, enlaces, entrada, revelación, deseos y listas

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que un grupo de 3 a 40 personas haga su amigo secreto en nicoholas.dev: el servidor sortea, cada persona entra por su enlace, ve a quién le regala y deja sus deseos; todo se borra 30 días después del intercambio.

**Architecture:** La lógica vive en `src/lib/amigo-secreto/` (sorteo, validación, secretos, sesión, datos) y no depende de Next salvo `sesion.ts`. Las páginas de `/amigo-secreto` son componentes de servidor que leen la sesión de una cookie firmada; todo lo que cambia datos pasa por rutas de `/api/amigo-secreto` (no acciones de servidor: la página de crear queda guardada en Cloudflare y un identificador de acción viejo fallaría tras cada despliegue). Sin tabla de sesiones ni de canjes: el primer canje queda anotado en el participante.

**Tech Stack:** Next 16.4.6 (App Router, `src/proxy.ts`), React 19.3, TypeScript 6, Prisma 7 + PostgreSQL 15, Redis (`checkRateLimit`), Playwright (también para la lógica pura: el repositorio no tiene otro corredor de pruebas).

**Spec:** `docs/superpowers/specs/2026-12-09-amigo-secreto-design.md` (aprobado por el dueño el 09-12-2026). Este plan cubre su fase 1; el chat (fase 2) y el correo (fase 3) van en planes aparte.

## Global Constraints

- Carpeta de la app: `APP/NEXT_APP`. Antes de escribir código de Next, leer en `node_modules/next/dist/docs/01-app/03-api-reference/` los archivos `03-file-conventions/route.md`, `03-file-conventions/proxy.md`, `04-functions/cookies.md` y `04-functions/after.md` (lo pide `AGENTS.md`).
- Grupos de **3 a 40** personas; nombre del grupo hasta **60** caracteres; nombre de persona hasta **40**; deseos hasta **500**; monto opcional, entero entre **0 y 10.000.000**; fecha obligatoria, entre hoy y **366 días** más.
- Se borra a los **30 días** de la fecha del intercambio. **5 grupos nuevos por hora** por red (`claveUsoIp`).
- De los secretos se guarda solo la huella **SHA-256**. Estas tablas no guardan correos, teléfonos ni IP.
- Ni el organizador ni el panel pueden leer el sorteo: ninguna respuesta entrega `givesToId` de otra persona, y no hay vista de estas tablas en `/admin`.
- El secreto de un enlace viaja solo en el fragmento (`#`) y en el cuerpo de un POST; nunca en una ruta, en parámetros ni en `PageView`.
- `/amigo-secreto/**`: `noindex`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`. `/herramientas/amigo-secreto` es igual para todos (entra en la caché de Cloudflare): nada personal en su HTML.
- Nombres y deseos se muestran siempre como texto (nunca `dangerouslySetInnerHTML`).
- Interfaz: sin emojis como íconos, sin cajas de aviso, sin rótulos en mayúsculas, sin «·» ni «•»; marca «n.»; temas claro y oscuro; `prefers-reduced-motion` respetado. Seguir la skill modern-web-guidance en todo HTML/CSS/JS.
- Lo que empuja a sus vecinos no usa JetBrains Mono (llega tarde y mueve el diseño).
- Tareas pesadas de a una y en jaula: `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 -E NEXT_BUILD_CPUS=3 -- nice -n 15 taskset -c 0-3 node_modules/.bin/next build` (igual para `tsc --noEmit` y `eslint . --max-warnings 0`). Nunca `next dev`.
- Commits locales en `ui/portada`, uno por tarea, con la línea `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Sin push. Despliegue solo con permiso del dueño.
- La zona del grupo (tareas 7 y 8) no se dibuja hasta que el dueño elija una maqueta.

## Review Focus

1. **Exclusiones que dejan a alguien sin destino o hacen imposible el sorteo** (p. ej. tres personas y una pareja excluida): la respuesta dice qué nombre no tiene a quién regalar y no se crea nada. Prueba en la tarea 1.
2. **Dos personas con el mismo nombre** («Ana» y « ana »): se rechaza antes de sortear, diciendo cuál se repite. Prueba en la tarea 1.
3. **El enlace de un grupo ya borrado, o un secreto inventado**: la misma respuesta 404 en ambos casos, sin distinguir, y la página de entrada ofrece crear un grupo. Prueba en la tarea 4.
4. **Un participante que pide el grupo de otro, o el organizador que busca el sorteo**: 404 para el ajeno; la vista del organizador no trae ningún «a quién le regala». Prueba en la tarea 4.
5. **Nombres o deseos con HTML, saltos de línea o caracteres de control** (`<img onerror>`, `\u202E`): se guardan limpios y se ven como texto. Prueba en las tareas 1 y 8.

---

### Task 1: Sorteo y validación (lógica pura)

**Files:**
- Create: `src/lib/amigo-secreto/sorteo.ts`, `src/lib/amigo-secreto/validar.ts`
- Test: `tests/e2e/amigo-secreto-logica.spec.ts`

**Interfaces:**
- Produces:
  - `sortear(n: number, excluidos: ReadonlyArray<readonly [number, number]>): number[] | { sinDestino: number }`: `r[i]` es a quién le regala `i`. Permutación sin puntos fijos; una exclusión `[a, b]` vale en los dos sentidos. `sinDestino` es el índice de quien no tiene a nadie posible, o `-1` si el conjunto es imposible sin un culpable único.
  - `LIMITES = { minimo: 3, maximo: 40, grupo: 60, persona: 40, deseos: 500, monto: 10_000_000, diasFecha: 366, diasBorrado: 30 } as const`
  - `interface GrupoNuevo { nombre: string; fecha: string /* AAAA-MM-DD */; monto: number | null; nombres: string[]; exclusiones: [number, number][] }`
  - `validarGrupo(entrada: unknown, hoy: string): { ok: true; grupo: GrupoNuevo } | { ok: false; error: string; campo: "nombre" | "fecha" | "monto" | "nombres" | "exclusiones" }`
  - `limpiarTexto(texto: string, maximo: number, lineas?: boolean): string`: NFC, quita caracteres de control y de dirección (`\u0000-\u001F`, `\u007F`, `\u200B-\u200F`, `\u202A-\u202E`, `\u2066-\u2069`), junta espacios, recorta; con `lineas` conserva `\n` (sin líneas vacías, máximo 10).

- [ ] **Step 1: Pruebas que fallan**

```ts
test("sorteo: nadie se regala a sí mismo y es una permutación", () => {
    for (let k = 0; k < 500; k++) {
        const r = sortear(7, []) as number[];
        expect([...r].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
        r.forEach((j, i) => expect(j).not.toBe(i));
    }
});
test("sorteo: respeta las exclusiones en los dos sentidos", () => {
    for (let k = 0; k < 500; k++) {
        const r = sortear(5, [[0, 1], [2, 3]]) as number[];
        expect(r[0]).not.toBe(1); expect(r[1]).not.toBe(0); expect(r[2]).not.toBe(3); expect(r[3]).not.toBe(2);
    }
});
test("sorteo: reparte parejo (9 desarreglos de 4 personas en 9.000 sorteos)", () => {
    const cuenta = new Map<string, number>();
    for (let k = 0; k < 9000; k++) { const c = (sortear(4, []) as number[]).join(""); cuenta.set(c, (cuenta.get(c) ?? 0) + 1); }
    expect(cuenta.size).toBe(9);
    for (const n of cuenta.values()) { expect(n).toBeGreaterThan(850); expect(n).toBeLessThan(1150); }
});
test("sorteo: dice quién queda sin destino, o -1 si es imposible sin culpable", () => {
    expect(sortear(3, [[0, 1], [0, 2]])).toEqual({ sinDestino: 0 });
    expect(sortear(3, [[0, 1]])).toEqual({ sinDestino: -1 }); // 0 y 1 solo pueden regalarle a 2
    expect(sortear(40, [])).toHaveLength(40);
});
test("validar: límites, nombres repetidos y texto limpio", () => {
    const base = { nombre: " Oficina ", fecha: "2026-12-24", monto: 10000, nombres: ["Ana", "Benja", "Carla"], exclusiones: [] };
    expect(validarGrupo(base, "2026-12-09")).toEqual({ ok: true, grupo: { ...base, nombre: "Oficina" } });
    expect(validarGrupo({ ...base, nombres: ["Ana", " ana ", "Carla"] }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombres", error: expect.stringContaining("Ana") });
    expect(validarGrupo({ ...base, nombres: ["Ana", "Benja"] }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombres" });
    expect(validarGrupo({ ...base, nombres: Array.from({ length: 41 }, (_, i) => `P${i}`) }, "2026-12-09")).toMatchObject({ ok: false, campo: "nombres" });
    expect(validarGrupo({ ...base, fecha: "2026-12-08" }, "2026-12-09")).toMatchObject({ ok: false, campo: "fecha" });
    expect(validarGrupo({ ...base, fecha: "2027-12-11" }, "2026-12-09")).toMatchObject({ ok: false, campo: "fecha" });
    expect(validarGrupo({ ...base, monto: 1.5 }, "2026-12-09")).toMatchObject({ ok: false, campo: "monto" });
    expect(validarGrupo({ ...base, exclusiones: [[0, 0]] }, "2026-12-09")).toMatchObject({ ok: false, campo: "exclusiones" });
    expect(validarGrupo("hola", "2026-12-09")).toMatchObject({ ok: false });
    expect(limpiarTexto("  <b>Ana</b>\u202E \n  López ", 40)).toBe("<b>Ana</b> López");
    expect(limpiarTexto("libros\n\n\nmate\u0007", 500, true)).toBe("libros\nmate");
});
```

- [ ] **Step 2: Verlas fallar** — `node_modules/.bin/playwright test tests/e2e/amigo-secreto-logica.spec.ts --project=chromium --workers=1 --reporter=dot` con `PLAYWRIGHT_WEB_COMMAND=false`. Esperado: falla al importar.
- [ ] **Step 3: Implementar `sortear`** — hasta 200 intentos de `mezclar` (`src/lib/tools/claves.ts`) con rechazo, que reparte parejo; si no sale, vuelta atrás con candidatos mezclados (completa: si existe un sorteo, lo encuentra). Antes de todo, si alguien tiene cero destinos posibles, `{ sinDestino: i }`.
- [ ] **Step 4: Implementar `validarGrupo` y `limpiarTexto`** — los nombres se comparan sin mayúsculas ni tildes (`localeCompare` con `sensitivity: "base"`); las exclusiones se deduplican y se ordenan `[menor, mayor]`. Mensajes en español de Chile, en una frase, que digan qué corregir.
- [ ] **Step 5: Verde** — misma orden; esperado: 5 pasan.
- [x] **Step 6: Commit (pendiente del dueño)** — `feat(amigo-secreto): sorteo sin puntos fijos con exclusiones y validación del grupo`

### Task 2: Tablas

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261210120000_amigo_secreto/migration.sql`
- Test: `tests/e2e/amigo-secreto-logica.spec.ts`

**Interfaces:**
- Produces los modelos (y `prisma.secretSantaGroup`, `prisma.secretSantaMember`):

```prisma
model SecretSantaGroup {
  id          String              @id              // público y corto: 10 caracteres de «abcdefghjkmnpqrstuvwxyz23456789»
  name        String
  exchangeOn  DateTime            @db.Date
  budget      Int?
  adminHash   String              @unique          // SHA-256 (hex) del secreto de organizador
  deleteAfter DateTime
  createdAt   DateTime            @default(now())
  members     SecretSantaMember[]

  @@index([deleteAfter])
}

model SecretSantaMember {
  id         String           @id @default(cuid())
  groupId    String
  name       String
  position   Int                                   // orden en que se escribió
  secretHash String           @unique
  givesToId  String?
  wishes     String           @default("")
  openedAt   DateTime?                             // primer canje del enlace
  openedBy   String?                               // huella del navegador de ese canje
  group      SecretSantaGroup @relation(fields: [groupId], references: [id], onDelete: Cascade)

  @@index([groupId])
}
```

- [ ] **Step 1: Prueba que falla** — en la suite de lógica: la migración existe, crea las dos tablas con `ON DELETE CASCADE`, inserta la herramienta (`'tool_amigo_secreto', 'amigo-secreto', 'Amigo secreto'`, categoría `utility`, pública, activa, `sortOrder` 34, `ON CONFLICT ("slug") DO NOTHING`) y no nombra columnas de correo, teléfono ni IP (`/mail|phone|\bip\b/i` no aparece).
- [ ] **Step 2: Verla fallar.**
- [ ] **Step 3: Modelos y migración** — SQL a mano con el estilo de `20261122130000_herramientas_chile`; `prisma generate` y `prisma validate` sin errores.
- [ ] **Step 4: Verde y commit** — `feat(amigo-secreto): tablas del grupo y de los participantes`

### Task 3: Secretos y sesión

**Files:**
- Create: `src/lib/amigo-secreto/secretos.ts`, `src/lib/amigo-secreto/sesion.ts`
- Modify: `src/lib/secure-token.ts` (exportar `getSecretKey`)
- Test: `tests/e2e/amigo-secreto-logica.spec.ts`

**Interfaces:**
- Produces (`secretos.ts`, solo `node:crypto`):
  - `secretoNuevo(): string` (32 bytes al azar en base64url, 43 caracteres)
  - `secretoDeParticipante(secretoOrganizador: string, idParticipante: string): string` = HMAC-SHA256 con clave `secretoOrganizador` sobre `amigo:<id>`, en base64url
  - `huella(texto: string): string` (SHA-256 en hex)
  - `idGrupoNuevo(): string` (10 caracteres del alfabeto de la tarea 2, con `enteroSeguro`)
  - `enlace(origen: string, tipo: "o" | "p", secreto: string): string` = `<origen>/amigo-secreto/entrar#<tipo>.<secreto>`
  - `leerFragmento(texto: string): { tipo: "o" | "p"; secreto: string } | null` (exige `^[op]\.[A-Za-z0-9_-]{43}$`)
- Produces (`sesion.ts`):
  - `type Entrada = { g: string; m: string } | { g: string; o: string }` (participante: id; organizador: su secreto)
  - `interface SesionAmigo { nav: string; entradas: Entrada[] }` (`nav`: 16 bytes al azar en base64url, uno por navegador)
  - `firmar(s: SesionAmigo): string` y `verificar(valor: string | undefined): SesionAmigo | null`: `base64url(JSON) + "." + base64url(HMAC-SHA256(getSecretKey(), "amigo-secreto.v1." + cuerpo))`, comparación con `timingSafeEqual`
  - `conEntrada(s: SesionAmigo | null, e: Entrada): SesionAmigo`: crea `nav` si falta, reemplaza la entrada del mismo grupo y papel, deja las **12** más recientes
  - `leerSesion(): Promise<SesionAmigo | null>` y `guardarSesion(s: SesionAmigo): Promise<void>` con `cookies()`: **dos cookies con el mismo valor**, `as_pag` (`path: "/amigo-secreto"`) y `as_api` (`path: "/api/amigo-secreto"`), porque `cookies().set` guarda una sola por nombre; `httpOnly`, `secure` en producción, `sameSite: "lax"`, `maxAge` de 400 días

- [ ] **Step 1: Pruebas que fallan** — el secreto derivado es estable y distinto por participante; `leerFragmento("p." + secretoNuevo())` devuelve el tipo y rechaza `"x.abc"`, `""` y uno de 42 caracteres; `verificar(firmar(s))` devuelve `s`; un valor con un carácter cambiado, sin punto o `undefined` da `null`; `conEntrada` con 13 grupos deja 12 y conserva `nav`. Fijar `process.env.AUTH_SECRET = "prueba"` en la suite.
- [ ] **Step 2: Verlas fallar.**
- [ ] **Step 3: Implementar** — `firmar`, `verificar` y `conEntrada` no importan `next/headers` de forma estática en el mismo módulo que prueba Playwright: `leerSesion` y `guardarSesion` hacen `await import("next/headers")`.
- [ ] **Step 4: Verde y commit** — `feat(amigo-secreto): enlaces con secreto derivado y sesión firmada`

### Task 4: Datos y rutas de la API

**Files:**
- Create: `src/lib/amigo-secreto/datos.ts`
- Create: `src/app/api/amigo-secreto/grupos/route.ts` (POST), `src/app/api/amigo-secreto/entrar/route.ts` (POST), `src/app/api/amigo-secreto/grupos/[id]/route.ts` (GET y DELETE), `src/app/api/amigo-secreto/grupos/[id]/deseos/route.ts` (PUT), `src/app/api/amigo-secreto/salir/route.ts` (POST)
- Modify: `src/lib/limite-proxy.ts`, `tests/e2e/limite-proxy.spec.ts`
- Modify (fuera del repositorio): `~/Documentos/Paginas/portafolio-vm/prod-local.sh` (si `DATABASE_URL_PRUEBA` está definida, `arriba` la pasa al servidor como `DATABASE_URL`)
- Test: `tests/e2e/amigo-secreto.spec.ts` (todo el archivo se salta si falta `DATABASE_URL_PRUEBA`)

**Interfaces:**
- Consumes: tareas 1 a 3; `prisma` (`@/lib/prisma`), `checkRateLimit` (`@/lib/redis`), `ipCliente` (`@/lib/ip-cliente`), `claveUsoIp` (`@/lib/ip-uso`), `after` (`next/server`).
- Produces (`datos.ts`):
  - `crearGrupo(g: GrupoNuevo, permitir: () => Promise<boolean>): Promise<{ ok: true; id: string; secretoOrganizador: string; participantes: { nombre: string; fragmento: string }[] } | { ok: false; motivo: "imposible"; sinDestino: string | null } | { ok: false; motivo: "limite" }>` (la API entrega el fragmento `p.<secreto>` y la página arma el enlace con `location.origin`; `permitir` es el tope de grupos, que se consulta solo si el sorteo salió): sortea, crea grupo y participantes en una transacción, `deleteAfter` = fecha + 31 días (UTC)
  - `canjear(f: { tipo: "o" | "p"; secreto: string }, nav: string): Promise<{ grupo: string; entrada: Entrada } | null>`: busca por huella entre los grupos con `deleteAfter > now()`; si es participante y `openedAt` es nulo, anota `openedAt` y `openedBy = huella(nav)`
  - `interface VistaGrupo { id: string; nombre: string; fecha: string; monto: number | null; seBorra: string; personas: { nombre: string; abrio: boolean }[]; yo: { nombre: string; deseos: string; regalaA: { nombre: string; deseos: string }; abiertoAntes: string | null } | null; organizador: { enlaces: { nombre: string; fragmento: string }[] } | null }`
  - `vistaGrupo(s: SesionAmigo | null, id: string): Promise<VistaGrupo | null>`: `null` si la sesión no tiene ese grupo, si está vencido o si la entrada ya no corresponde; `abiertoAntes` es `openedAt` cuando `openedBy !== huella(s.nav)`
  - `misGrupos(s: SesionAmigo | null): Promise<{ id: string; nombre: string; fecha: string; papel: "organizador" | "participante"; como: string | null }[]>`
  - `guardarDeseos(s: SesionAmigo | null, id: string, deseos: string): Promise<boolean>`
  - `borrarGrupo(s: SesionAmigo | null, id: string): Promise<boolean>` (solo con entrada de organizador cuya huella coincide con `adminHash`)
  - `borrarVencidos(): Promise<number>`
- Produces (HTTP, todo JSON; los errores son `{ error: string, campo?: string }`):
  - `POST /api/amigo-secreto/grupos` → 201 `{ grupo, organizador, participantes }` y deja la sesión de organizador; 400 validación; 422 `{ error, sinDestino }`; 429 al sexto grupo de la hora (`amigo:crear:<claveUsoIp>`, 5 por 3.600 s). Llama a `borrarVencidos` dentro de `after()`.
  - `POST /api/amigo-secreto/entrar` `{ secreto: "p.…" }` → 200 `{ grupo }` y guarda la sesión; 404 `{ error: "Este enlace no sirve o el grupo ya se borró." }` igual para secreto mal formado, desconocido o vencido; 429 a los 30 canjes en 10 min por red. También llama a `borrarVencidos` en `after()`.
  - `GET /api/amigo-secreto/grupos/[id]` → 200 con la `VistaGrupo` de esta sesión; 404 si no es parte.
  - `PUT /api/amigo-secreto/grupos/[id]/deseos` `{ deseos }` → 204; 404 sin entrada de participante en ese grupo.
  - `DELETE /api/amigo-secreto/grupos/[id]` → 204 solo para el organizador; 404 para cualquier otro.
  - `POST /api/amigo-secreto/salir` `{ grupo }` → 204 y quita esa entrada de este navegador.
  - `reglaLimite("/api/amigo-secreto/…")` = `{ categoria: "api", cuenta: "amigo", limite: 240, ventanaMs: 60_000 }` (antes de la regla general de `/api/`).

- [ ] **Step 1: Base de prueba** — `podman run -d --rm --name pg-prueba --memory 300m -e POSTGRES_PASSWORD=prueba -e POSTGRES_DB=prueba -p 127.0.0.1:5499:5432 docker.io/library/postgres:15-alpine`, luego `DATABASE_URL=postgresql://postgres:prueba@127.0.0.1:5499/prueba node_modules/.bin/prisma db push`. Exportar `DATABASE_URL_PRUEBA` con esa URL para `prod-local.sh` y para Playwright.
- [ ] **Step 2: Pruebas que fallan** (con el `request` de Playwright y un contexto por persona; antes de cada prueba se borran del Redis de prueba las llaves que contienen `amigo:`, o el tope de 5 grupos por hora corta la suite):
  - crear con cinco nombres → 201, cinco enlaces con `#p.` y uno con `#o.`; la respuesta no contiene `givesTo` ni ningún id de participante;
  - canjear el enlace de Ana → 200; su `GET /api/amigo-secreto/grupos/<id>` trae `yo.nombre` «Ana», un `yo.regalaA.nombre` que no es Ana y `organizador: null`; un contexto sin sesión y uno con sesión de otro grupo reciben 404;
  - el organizador pide el mismo `GET`: `yo` es `null`, trae los cinco enlaces (iguales a los de la creación) y el JSON no contiene `regalaA` ni `givesTo`;
  - secreto inventado, secreto de 42 caracteres y secreto de un grupo borrado → el mismo 404 con el mismo cuerpo;
  - Ana guarda deseos con `<img src=x onerror=1>` → 204; Benja (otro contexto) no puede escribir en el grupo de Ana si no es parte (404);
  - un participante hace `DELETE` → 404 y el grupo sigue; el organizador → 204 y todos los enlaces dejan de servir;
  - el sexto `POST /grupos` de la hora → 429;
  - exclusiones imposibles → 422 con el nombre y cero filas nuevas;
  - `borrarVencidos` (grupo con `deleteAfter` en el pasado, puesto por SQL) lo elimina al crear otro grupo;
  - `reglaLimite("/api/amigo-secreto/entrar").cuenta` es `"amigo"` y el resto de `/api/` sigue en `"api"`.
- [ ] **Step 3: Verlas fallar** (404 de rutas que no existen).
- [ ] **Step 4: Implementar `datos.ts`** — ninguna función devuelve `givesToId`; `vistaGrupo` hace una sola consulta del grupo con sus participantes y arma la vista en memoria.
- [ ] **Step 5: Implementar las rutas** — cada una: límite, lectura del JSON con tope de 20 KB, sesión, llamada a `datos`, respuesta. `origen` sale de `NEXT_PUBLIC_SITE_URL` o de la cabecera `host` como ya lo hace el sitio (buscar `siteUrl` en `src/lib/seo`).
- [ ] **Step 6: Compilar, levantar y ver el verde** — compilación en jaula; `prod-local.sh arriba`; `prod-local.sh probar tests/e2e/amigo-secreto.spec.ts tests/e2e/limite-proxy.spec.ts`.
- [ ] **Step 7: Commit** — `feat(amigo-secreto): crear, entrar, deseos y borrado por la API`

### Task 5: Cabeceras de la zona privada

**Files:**
- Modify: `src/proxy.ts` (rama de `Cache-Control`, cerca de la línea 968), `public/sw.js:111`, `infra/cache-paginas/worker.test.mjs` (raíz del repositorio)
- Create: `src/app/amigo-secreto/layout.tsx`
- Test: `tests/e2e/amigo-secreto.spec.ts`

**Interfaces:**
- Produces: `/amigo-secreto/**` responde `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate` y `Referrer-Policy: no-referrer`; `layout.tsx` exporta `metadata` con `robots: { index: false, follow: false }` y `title: "Amigo secreto"`.

- [ ] **Step 1: Pruebas que fallan** — `GET /amigo-secreto` trae esas dos cabeceras y `<meta name="robots" content="noindex, nofollow">`; `/herramientas/amigo-secreto` sigue con `private, no-cache`; `public/sw.js` nombra `amigo-secreto` en su lista de exclusión; en `worker.test.mjs`, `/amigo-secreto`, `/amigo-secreto/entrar` y `/amigo-secreto/abc2345678` no se guardan y `/herramientas/amigo-secreto` sí; `/amigo-secreto` no aparece en `sitemap.xml`.
- [ ] **Step 2: Verlas fallar. Step 3: Implementar. Step 4: Verde** (`node --test infra/cache-paginas/worker.test.mjs` además de Playwright).
- [ ] **Step 5: Commit** — `feat(amigo-secreto): zona privada sin caché, sin índice y sin referente`

### Task 6: Página de crear en la mesa de dos lados

**Files:**
- Create: `src/app/herramientas/amigo-secreto/page.tsx`, `src/app/herramientas/amigo-secreto/layout.tsx` (copiar el de `aleatorio`)
- Modify: `src/lib/tool-registry.ts`, `src/lib/tool-count.ts` (34), `src/lib/seo/tools-copy.ts`, `src/lib/seo/tools-content.ts`, `src/lib/como-se-hizo-herramientas.ts`, `src/components/tools/ToolIcons.tsx`, `src/modules/landing/viva/siglas.ts`, `src/modules/escritorio/herramientas-app.ts`, `src/app/privacidad/page.tsx`
- Modify (pruebas que fijan 33): `tests/e2e/tools-return-visits.spec.ts`, `tests/e2e/herramientas-catalogo.spec.ts`, `tests/e2e/viva-portada.spec.ts`
- Test: `tests/e2e/amigo-secreto.spec.ts`

**Interfaces:**
- Consumes: `MesaDos`, `LadoCabecera`, `Accion`, `Campo`, `Estado` (`src/components/tools/mesa/MesaDos.tsx`), `ToolPageHeader`, `dondeSeProcesa`; `validarGrupo` y `LIMITES` (tarea 1) para validar antes de enviar; `POST /api/amigo-secreto/grupos` (tarea 4).
- Produces: registro `{ slug: "amigo-secreto", name: "Amigo secreto", ancho: "ancha", alias: "amigo invisible secret santa intercambio regalos navidad", description: "Sortea el amigo secreto de tu grupo: cada persona recibe su enlace y nadie más sabe a quién le tocó.", icon: "amigo-secreto", category: "utility", publicCategory: "generación", sortOrder: 34, relacionadas: ["aleatorio", "qr", "enlaces"], publicada: "<día del despliegue>", donde: "El sorteo se hace en el servidor; el grupo se borra 30 días después del intercambio" }`.
- `EJEMPLO_AMIGO = { nombre: "Amigo secreto de la oficina", monto: "10.000", nombres: "Ana\nBenjamín\nCarla\nDiego\nElisa" }`; la fecha nace vacía en el servidor y al montar se pone el próximo 24 de diciembre (la página se guarda en Cloudflare: nada que dependa del día en el HTML).

- [ ] **Step 1: Pruebas que fallan**
  - la página abre con el ejemplo: campos `#amigo-nombre`, `#amigo-fecha`, `#amigo-monto`, `#amigo-nombres` (uno por línea) y el estado «5 personas»; un `h1`; sin desborde a 390 px (comprobado elemento por elemento);
  - dos nombres iguales → el campo queda `aria-invalid="true"` y el mensaje nombra el repetido, sin llamar a la API;
  - «Sortear» → el lado del resultado lista cinco filas con «Enviar por WhatsApp» (`href` que empieza con `https://wa.me/?text=` y lleva el enlace codificado) y «Copiar», el enlace de organizador con la frase «Guárdalo: es la única forma de volver a esta lista» y «Ir al grupo» hacia `/amigo-secreto/<id>`;
  - el HTML servido no contiene ningún `#p.` ni `#o.`;
  - con un 429 simulado (`page.route`) se lee «Ya se crearon varios grupos desde esta red. Prueba en una hora.» en un `role="alert"`;
  - `seo-audit` dice «34 herramientas, 0 problemas»; el catálogo muestra 34; la sección de privacidad «Amigo secreto» dice qué se guarda y que se borra a los 30 días.
- [ ] **Step 2: Verlas fallar.**
- [ ] **Step 3: Registro de la herramienta** — en cada archivo, seguir la entrada de `aleatorio`. Ícono propio de trazo (un regalo con lazo), sin emoji. Guía y preguntas frecuentes: cómo se reparte, qué ve el organizador (no ve el sorteo), qué pasa si se pierde un enlace (el de organizador los vuelve a mostrar), cuándo se borra.
- [ ] **Step 4: La página** — entrada: nombre, fecha (`<input type="date">` con `min` y `max`), monto opcional, personas en un `<textarea>` con el conteo, y un `<details>` «Personas que no se pueden tocar» (dos `<select>` y «Agregar»; cada pareja con «Quitar»). Resultado antes de sortear: qué va a pasar, en tres frases. Mensaje de WhatsApp: `Hola <nombre>, este es tu enlace del amigo secreto «<grupo>». Ábrelo para ver a quién le regalas: <enlace>`.
- [ ] **Step 5: Verde, capturas a 1440 y 390 px en claro y oscuro revisadas, y commit** — `feat(herramientas): amigo secreto, crear el grupo y repartir los enlaces`

### Task 7: Entrar y «Mis amigos secretos» (espera la maqueta elegida)

**Files:**
- Create: `src/app/amigo-secreto/entrar/page.tsx`, `src/app/amigo-secreto/page.tsx`, `src/components/amigo-secreto/Entrar.tsx`, `src/components/amigo-secreto/amigo.css`
- Test: `tests/e2e/amigo-secreto.spec.ts`

**Interfaces:**
- Consumes: `leerFragmento` (tarea 3), `POST /api/amigo-secreto/entrar`, `leerSesion`, `misGrupos`.
- Produces: `Entrar` (cliente): lee `location.hash`, hace `history.replaceState(null, "", "/amigo-secreto/entrar")` **antes** del POST, y con el 200 va a `/amigo-secreto/<grupo>` con `router.replace`.

- [ ] **Step 1: Pruebas que fallan**
  - abrir un enlace real termina en `/amigo-secreto/<id>` y `page.url()` nunca vuelve a contener el secreto; «Atrás» no lo recupera;
  - ningún pedido (URL ni cabeceras, `Referer` incluido) lleva el secreto, salvo el cuerpo del POST a `/api/amigo-secreto/entrar`; el cuerpo enviado a `/api/analytics` no lo lleva;
  - enlace inventado → «Este enlace no sirve o el grupo ya se borró.» y un enlace «Crear un amigo secreto»; sin fragmento → lo mismo;
  - con dos grupos canjeados en el mismo navegador, `/amigo-secreto` lista los dos con su fecha y papel, y cada uno abre su grupo; sin sesión, invita a crear uno;
  - accesibilidad: un `h1` por página, el estado de carga con `role="status"`.
- [ ] **Step 2: Verlas fallar. Step 3: Implementar según la maqueta elegida. Step 4: Verde.**
- [ ] **Step 5: Commit** — `feat(amigo-secreto): entrada por enlace y lista de mis grupos`

### Task 8: El grupo: revelación, deseos, personas y organizador (espera la maqueta elegida)

**Files:**
- Create: `src/app/amigo-secreto/[grupo]/page.tsx`, `src/components/amigo-secreto/Revelacion.tsx`, `MisDeseos.tsx`, `Personas.tsx`, `PanelOrganizador.tsx`
- Modify: `src/components/amigo-secreto/amigo.css`
- Test: `tests/e2e/amigo-secreto.spec.ts`

**Interfaces:**
- Consumes: `vistaGrupo` y `VistaGrupo` (tarea 4); `PUT …/deseos`, `DELETE …/grupos/[id]`, `POST …/salir`.
- Produces: la página llama a `notFound()` cuando `vistaGrupo` da `null`.

- [ ] **Step 1: Pruebas que fallan**
  - Ana entra: ve «Te tocó regalarle a» y, tras «Abrir», el nombre de quien le tocó (el mismo en cada visita); con `prefers-reduced-motion: reduce` el nombre aparece sin animación;
  - quien le tocó a Ana escribe deseos en su propio navegador y Ana los ve al recargar, como texto: `<img src=x onerror=1>` se lee tal cual y no crea ningún `<img>`;
  - la lista «Personas» dice quién ya abrió su enlace y no dice quién le regala a quién;
  - aviso de apertura: el segundo navegador que canjea el enlace de Ana ve «Tu enlace también se abrió desde otro navegador, el <fecha>», y el primero también (revisión del 10-12) lo ve, ni al volver a entrar;
  - organizador: ve los cinco enlaces (los mismos que al crear), «Enviar por WhatsApp», «Copiar», «Soy yo» (abre ese enlace en este navegador, para cuando el organizador también juega) y «Borrar el grupo» (pide confirmar en un `<dialog>`); su HTML no contiene el nombre de quien le toca a nadie salvo, si también entró como participante, el suyo;
  - un visitante sin sesión y un participante de otro grupo reciben 404;
  - «Salir de este navegador» quita el grupo de «Mis amigos secretos»;
  - Lighthouse local: accesibilidad 100 en `/herramientas/amigo-secreto` y `/amigo-secreto/<id>`.
- [ ] **Step 2: Verlas fallar. Step 3: Implementar según la maqueta elegida** (colores y tipografías de `src/app/tokens.css`; nada de JetBrains Mono en lo que empuja a sus vecinos). **Step 4: Verde.**
- [ ] **Step 5: Capturas** a 1440 y 390 px, claro y oscuro, de participante y organizador, revisadas una por una.
- [ ] **Step 6: Commit** — `feat(amigo-secreto): el grupo con revelación, deseos y vista de organizador`

### Task 9: Cierre

- [ ] `tsc --noEmit`, `eslint . --max-warnings 0`, `tsx scripts/seo-audit.ts`, compilación, y las suites: `amigo-secreto*.spec.ts`, `limite-proxy`, `tools-return-visits`, `herramientas-catalogo`, `viva-portada`, `cuenta-herramientas`, `catalogo-datos`, `como-se-hizo`, `escritorio`, `seo-headings`, más `~/Documentos/Paginas/portafolio-vm/probar-mesa.sh`.
- [ ] Revisión independiente del cambio completo (un revisor que no haya escrito el código), con el foco de la sección Review Focus; arreglar lo importante.
- [ ] Apagar `pg-prueba` y `redis-prueba`.

## Pasos del despliegue (fuera del repositorio, con permiso del dueño)

1. `respaldo.sh`: agregar a `pg_dump` `--exclude-table-data='"SecretSanta"*'` y comprobar que el volcado restaura con las tablas vacías.
2. Cron diario de la VM: `docker compose exec -T db psql -U <usuario> -d <base> -c 'DELETE FROM "SecretSantaGroup" WHERE "deleteAfter" < NOW()'`.
3. `desplegar.sh` aplica la migración (`prisma migrate deploy`); después, pedir tres veces `/herramientas` y `/herramientas/amigo-secreto` por Cloudflare y medir con Lighthouse.
