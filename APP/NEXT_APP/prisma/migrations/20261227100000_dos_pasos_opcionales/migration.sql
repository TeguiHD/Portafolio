-- Con qué se abrió cada sesión: 'clave', 'dos_pasos' o 'llave'. Según eso dura más o menos y pide confirmar.
ALTER TABLE "UserSession" ADD COLUMN "ingreso" TEXT NOT NULL DEFAULT 'clave';
-- Las que ya estaban abiertas: con llave, o con dos pasos si la cuenta los tenía (hasta hoy eran obligatorios para usar el panel).
UPDATE "UserSession" SET "ingreso" = 'llave' WHERE "passkeyId" IS NOT NULL;
UPDATE "UserSession" s SET "ingreso" = 'dos_pasos' FROM "User" u WHERE u."id" = s."userId" AND u."mfaEnabled" AND s."passkeyId" IS NULL;
-- Contadores del limitador viejo, que ya no se usa (ahora todos viven en Redis y vencen solos).
DELETE FROM "RateLimitEntry";
