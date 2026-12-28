-- El documento exacto que firmó cada cliente. Solo se agrega: la propuesta puede cambiar después, lo firmado no.
-- CreateTable
CREATE TABLE "DocumentoFirmado" (
    "id" TEXT NOT NULL,
    "aprobacionId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "folio" TEXT NOT NULL,
    "huella" VARCHAR(64) NOT NULL,
    "html" TEXT NOT NULL,
    "firmadoEn" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentoFirmado_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DocumentoFirmado_huella" CHECK ("huella" = encode(sha256(convert_to("html", 'UTF8')), 'hex'))
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentoFirmado_aprobacionId_key" ON "DocumentoFirmado"("aprobacionId");

-- CreateIndex
CREATE INDEX "DocumentoFirmado_quotationId_firmadoEn_idx" ON "DocumentoFirmado"("quotationId", "firmadoEn");

-- Ni la cuenta dueña de la base lo cambia o lo borra sin quitar antes este candado.
CREATE FUNCTION firmado_solo_crece() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  RAISE EXCEPTION 'Lo firmado no se modifica ni se borra' USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE TRIGGER firmado_solo_crece_fila BEFORE UPDATE OR DELETE ON "DocumentoFirmado" FOR EACH ROW EXECUTE FUNCTION firmado_solo_crece();
CREATE TRIGGER firmado_solo_crece_tabla BEFORE TRUNCATE ON "DocumentoFirmado" FOR EACH STATEMENT EXECUTE FUNCTION firmado_solo_crece();
