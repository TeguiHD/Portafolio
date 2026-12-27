-- Las caídas del servidor y lo que se aprendió de cada una: abiertas hasta anotar la causa y qué se cambió.
-- CreateTable
CREATE TABLE "Caida" (
    "id" TEXT NOT NULL,
    "pieza" VARCHAR(80) NOT NULL,
    "que" VARCHAR(30) NOT NULL,
    "inicio" TIMESTAMP(3) NOT NULL,
    "ultima" TIMESTAMP(3) NOT NULL,
    "veces" INTEGER NOT NULL DEFAULT 1,
    "mal" INTEGER,
    "vuelve" INTEGER,
    "causa" TEXT,
    "prevencion" TEXT,
    "cerradaEn" TIMESTAMP(3),
    "cerradaPor" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Caida_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Caida_pieza_inicio_key" ON "Caida"("pieza", "inicio");

-- CreateIndex
CREATE INDEX "Caida_cerradaEn_inicio_idx" ON "Caida"("cerradaEn", "inicio");
