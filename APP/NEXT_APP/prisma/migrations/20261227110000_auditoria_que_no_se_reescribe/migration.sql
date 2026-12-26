-- La auditoría solo crece. Un registro nuevo se puede sellar una vez (src/lib/auditoria.server.ts); ya sellado no se cambia ni se
-- borra, salvo soltar a la persona cuando se elimina su cuenta (la huella del sello queda). Lo cuida la base y no el código: así
-- vale también para una consulta que se colara por otro lado.
CREATE OR REPLACE FUNCTION auditoria_solo_crece() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Sin sellar: solo entran los campos del sello.
    IF OLD."orden" IS NULL AND to_jsonb(NEW) - ARRAY['orden','actorHuella','previousHash','currentHash'] = to_jsonb(OLD) - ARRAY['orden','actorHuella','previousHash','currentHash'] THEN RETURN NEW; END IF;
    IF NEW."userId" IS NULL AND to_jsonb(NEW) - 'userId' = to_jsonb(OLD) - 'userId' THEN RETURN NEW; END IF;
  END IF;
  RAISE EXCEPTION 'La auditoría no se modifica ni se borra' USING ERRCODE = 'insufficient_privilege';
END $$;
DROP TRIGGER IF EXISTS auditoria_solo_crece_fila ON "AuditLog";
CREATE TRIGGER auditoria_solo_crece_fila BEFORE UPDATE OR DELETE ON "AuditLog" FOR EACH ROW EXECUTE FUNCTION auditoria_solo_crece();
DROP TRIGGER IF EXISTS auditoria_solo_crece_tabla ON "AuditLog";
CREATE TRIGGER auditoria_solo_crece_tabla BEFORE TRUNCATE ON "AuditLog" FOR EACH STATEMENT EXECUTE FUNCTION auditoria_solo_crece();
