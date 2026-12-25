-- El chat del amigo secreto: una conversación por regalo, entre quien regala y quien lo recibe. La conversación se
-- reconoce por quien regala, y `n` cuenta sus mensajes desde 1. Todo se borra con el grupo.
CREATE TABLE "SecretSantaMessage" (
    "giverId" TEXT NOT NULL,
    "n" INTEGER NOT NULL,
    "fromGiver" BOOLEAN NOT NULL,
    "text" VARCHAR(500) NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SecretSantaMessage_pkey" PRIMARY KEY ("giverId", "n"),
    CONSTRAINT "SecretSantaMessage_giverId_fkey" FOREIGN KEY ("giverId") REFERENCES "SecretSantaMember"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- De cada persona: hasta dónde leyó cada una de sus dos conversaciones y cuál tiene en silencio.
ALTER TABLE "SecretSantaMember"
    ADD COLUMN "readAsGiver" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "readAsReceiver" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "mutedAsGiver" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "mutedAsReceiver" BOOLEAN NOT NULL DEFAULT false;
