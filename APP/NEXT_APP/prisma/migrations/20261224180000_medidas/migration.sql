-- Medidas del sitio (qué se mira y se toca) y de la máquina (historia de su carga).
ALTER TABLE "PageView"
  ADD COLUMN "vista" TEXT,
  ADD COLUMN "visita" TEXT,
  ADD COLUMN "region" TEXT,
  ADD COLUMN "ciudad" TEXT,
  ADD COLUMN "red" TEXT,
  ADD COLUMN "ipCorta" TEXT,
  ADD COLUMN "equipo" TEXT,
  ADD COLUMN "navegador" TEXT,
  ADD COLUMN "sistema" TEXT,
  ADD COLUMN "ancho" INTEGER,
  ADD COLUMN "vuelve" BOOLEAN,
  ADD COLUMN "robot" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "segundos" INTEGER,
  ADD COLUMN "hondura" INTEGER,
  ADD COLUMN "tramos" JSONB,
  ADD COLUMN "ultima" TIMESTAMP(3);
CREATE UNIQUE INDEX "PageView_vista_key" ON "PageView"("vista");
CREATE INDEX "PageView_visita_idx" ON "PageView"("visita");

-- Las visitas de antes que ya se sabe que eran robots (el navegador lo dice) dejan de contar.
UPDATE "PageView" SET "robot" = true
WHERE "userAgent" ~* '(bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|playwright|puppeteer|selenium|curl|wget|python-|httpclient|preview)';

CREATE TABLE "Interaccion" (
  "id" TEXT NOT NULL,
  "vista" TEXT NOT NULL,
  "ruta" TEXT NOT NULL,
  "tipo" TEXT NOT NULL,
  "objetivo" TEXT NOT NULL,
  "etiqueta" TEXT,
  "x" DOUBLE PRECISION,
  "y" DOUBLE PRECISION,
  "equipo" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Interaccion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Interaccion_createdAt_idx" ON "Interaccion"("createdAt");
CREATE INDEX "Interaccion_ruta_tipo_createdAt_idx" ON "Interaccion"("ruta", "tipo", "createdAt");
CREATE INDEX "Interaccion_tipo_createdAt_idx" ON "Interaccion"("tipo", "createdAt");
CREATE INDEX "Interaccion_vista_idx" ON "Interaccion"("vista");

CREATE TABLE "MuestraServidor" (
  "momento" TIMESTAMP(3) NOT NULL,
  "cpu" DOUBLE PRECISION NOT NULL,
  "cpuMax" DOUBLE PRECISION NOT NULL,
  "memoria" DOUBLE PRECISION NOT NULL,
  "disco" DOUBLE PRECISION NOT NULL,
  "esperaCpu" DOUBLE PRECISION NOT NULL,
  "esperaMem" DOUBLE PRECISION NOT NULL,
  "esperaDisco" DOUBLE PRECISION NOT NULL,
  "sitio" DOUBLE PRECISION NOT NULL,
  "baseMs" DOUBLE PRECISION,
  CONSTRAINT "MuestraServidor_pkey" PRIMARY KEY ("momento")
);
