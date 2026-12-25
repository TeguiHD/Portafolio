-- Buscar sin tildes y con errores de tecleo. Las dos vienen con Postgres.
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Apuntes: lo que el dueño guarda (notas, enlaces y código). El texto de un reservado va cifrado.
CREATE TYPE "ApunteTipo" AS ENUM ('NOTA', 'ENLACE', 'CODIGO');
CREATE TABLE "Apunte" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tipo" "ApunteTipo" NOT NULL DEFAULT 'NOTA',
    "titulo" VARCHAR(160) NOT NULL DEFAULT '',
    "texto" TEXT NOT NULL DEFAULT '',
    "url" VARCHAR(2048),
    "etiquetas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "fijado" BOOLEAN NOT NULL DEFAULT false,
    "reservado" BOOLEAN NOT NULL DEFAULT false,
    "archivadoEn" TIMESTAMP(3),
    "clientId" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Apunte_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Apunte_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Apunte_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "QuotationClient"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "Apunte_userId_archivadoEn_fijado_updatedAt_idx" ON "Apunte"("userId", "archivadoEn", "fijado", "updatedAt");
CREATE INDEX "Apunte_clientId_idx" ON "Apunte"("clientId");

CREATE TABLE "ApunteVersion" (
    "id" TEXT NOT NULL,
    "apunteId" TEXT NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "texto" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ApunteVersion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ApunteVersion_apunteId_fkey" FOREIGN KEY ("apunteId") REFERENCES "Apunte"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ApunteVersion_apunteId_createdAt_idx" ON "ApunteVersion"("apunteId", "createdAt");

-- La auditoría se sella en orden. Lo anterior a esta migración queda sin número: nunca se selló.
ALTER TABLE "AuditLog" ADD COLUMN "orden" INTEGER, ADD COLUMN "actorHuella" TEXT;
CREATE UNIQUE INDEX "AuditLog_orden_key" ON "AuditLog"("orden");

-- Cuándo se confirmó por última vez la identidad en esta sesión.
ALTER TABLE "UserSession" ADD COLUMN "confirmadaEn" TIMESTAMP(3);

-- Un robot que pide /.env no es un incidente crítico: es ruido que tapaba lo que importa. Se conserva, pero como sondeo ya cerrado.
UPDATE "SecurityIncident" SET "severity" = 'LOW', "resolved" = true, "resolvedAt" = CURRENT_TIMESTAMP, "resolution" = 'Sondeo automático: el sitio respondió que no existe'
WHERE "type" = 'honeypot' AND "resolved" = false;
CREATE INDEX "SecurityIncident_type_createdAt_idx" ON "SecurityIncident"("type", "createdAt");
