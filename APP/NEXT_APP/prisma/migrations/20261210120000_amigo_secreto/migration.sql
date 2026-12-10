-- Amigo secreto (fase 1): el grupo y sus participantes. De los secretos de los enlaces se guarda solo la huella SHA-256;
-- no hay datos de contacto ni de red. Al borrar el grupo se va todo lo suyo.
CREATE TABLE "SecretSantaGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "exchangeOn" DATE NOT NULL,
    "budget" INTEGER,
    "adminHash" TEXT NOT NULL,
    "deleteAfter" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SecretSantaGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SecretSantaMember" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "secretHash" TEXT NOT NULL,
    "givesToId" TEXT,
    "wishes" TEXT NOT NULL DEFAULT '',
    "openedAt" TIMESTAMP(3),
    "openedBy" TEXT,
    "alsoOpenedAt" TIMESTAMP(3),

    CONSTRAINT "SecretSantaMember_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SecretSantaGroup_adminHash_key" ON "SecretSantaGroup"("adminHash");
CREATE INDEX "SecretSantaGroup_deleteAfter_idx" ON "SecretSantaGroup"("deleteAfter");
CREATE UNIQUE INDEX "SecretSantaMember_secretHash_key" ON "SecretSantaMember"("secretHash");
CREATE INDEX "SecretSantaMember_groupId_idx" ON "SecretSantaMember"("groupId");

ALTER TABLE "SecretSantaMember" ADD CONSTRAINT "SecretSantaMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SecretSantaGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- La herramienta en el catálogo, pública y activa como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_amigo_secreto', 'amigo-secreto', 'Amigo secreto', 'Sortea el amigo secreto de tu grupo: cada persona recibe su enlace y nadie más sabe a quién le tocó.', 'amigo-secreto', 'utility', true, true, 34, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
