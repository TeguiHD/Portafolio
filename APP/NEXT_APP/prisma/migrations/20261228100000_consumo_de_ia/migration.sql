-- Lo que gastó cada día la IA con las claves del dueño. Solo cuentas: ni lo que se preguntó ni lo que respondió.
CREATE TABLE "IaConsumo" (
    "id" TEXT NOT NULL,
    "dia" DATE NOT NULL,
    "proveedor" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "uso" TEXT NOT NULL,
    "consultas" INTEGER NOT NULL DEFAULT 0,
    "entrada" INTEGER NOT NULL DEFAULT 0,
    "cache" INTEGER NOT NULL DEFAULT 0,
    "salida" INTEGER NOT NULL DEFAULT 0,
    "costo" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IaConsumo_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "IaConsumo_dia_proveedor_modelo_uso_key" ON "IaConsumo"("dia", "proveedor", "modelo", "uso");
CREATE INDEX "IaConsumo_dia_idx" ON "IaConsumo"("dia");
