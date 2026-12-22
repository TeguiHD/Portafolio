-- Con qué llave de acceso se abrió cada sesión: al quitar la llave se cierran las suyas. Sin clave foránea, porque la
-- sesión sigue en el historial aunque la llave ya no exista.
ALTER TABLE "UserSession" ADD COLUMN "passkeyId" TEXT;
CREATE INDEX "UserSession_passkeyId_idx" ON "UserSession"("passkeyId");
