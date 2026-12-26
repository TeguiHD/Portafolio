-- El plan pagado: cuentas sin datos personales, su suscripción en Mercado Pago, los cobros y cuánto se usó.
-- CreateTable
CREATE TABLE "PlanCuenta" (
    "id" TEXT NOT NULL,
    "claveHuella" VARCHAR(64) NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vistaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanCuenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanSesion" (
    "huella" VARCHAR(64) NOT NULL,
    "cuentaId" TEXT NOT NULL,
    "venceEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanSesion_pkey" PRIMARY KEY ("huella")
);

-- CreateTable
CREATE TABLE "PlanSuscripcion" (
    "id" TEXT NOT NULL,
    "cuentaId" TEXT NOT NULL,
    "mpId" VARCHAR(80),
    "estado" VARCHAR(12) NOT NULL DEFAULT 'pendiente',
    "monto" INTEGER NOT NULL,
    "prueba" BOOLEAN NOT NULL DEFAULT false,
    "condiciones" VARCHAR(20) NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revisadaEn" TIMESTAMP(3),
    "proximoCobro" TIMESTAMP(3),
    "canceladaEn" TIMESTAMP(3),

    CONSTRAINT "PlanSuscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanPago" (
    "id" VARCHAR(40) NOT NULL,
    "suscripcionId" TEXT,
    "monto" INTEGER NOT NULL,
    "estado" VARCHAR(12) NOT NULL,
    "prueba" BOOLEAN NOT NULL DEFAULT false,
    "fecha" TIMESTAMP(3) NOT NULL,
    "devueltoEn" TIMESTAMP(3),

    CONSTRAINT "PlanPago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanUso" (
    "cuentaId" TEXT NOT NULL,
    "mes" DATE NOT NULL,
    "lecturas" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlanUso_pkey" PRIMARY KEY ("cuentaId","mes")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlanCuenta_claveHuella_key" ON "PlanCuenta"("claveHuella");

-- CreateIndex
CREATE INDEX "PlanCuenta_vistaEn_idx" ON "PlanCuenta"("vistaEn");

-- CreateIndex
CREATE INDEX "PlanSesion_cuentaId_idx" ON "PlanSesion"("cuentaId");

-- CreateIndex
CREATE INDEX "PlanSesion_venceEn_idx" ON "PlanSesion"("venceEn");

-- CreateIndex
CREATE UNIQUE INDEX "PlanSuscripcion_mpId_key" ON "PlanSuscripcion"("mpId");

-- CreateIndex
CREATE INDEX "PlanSuscripcion_cuentaId_creadaEn_idx" ON "PlanSuscripcion"("cuentaId", "creadaEn");

-- CreateIndex
CREATE INDEX "PlanSuscripcion_estado_idx" ON "PlanSuscripcion"("estado");

-- CreateIndex
CREATE INDEX "PlanPago_suscripcionId_fecha_idx" ON "PlanPago"("suscripcionId", "fecha");

-- CreateIndex
CREATE INDEX "PlanPago_fecha_idx" ON "PlanPago"("fecha");

-- AddForeignKey
ALTER TABLE "PlanSesion" ADD CONSTRAINT "PlanSesion_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "PlanCuenta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanSuscripcion" ADD CONSTRAINT "PlanSuscripcion_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "PlanCuenta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanPago" ADD CONSTRAINT "PlanPago_suscripcionId_fkey" FOREIGN KEY ("suscripcionId") REFERENCES "PlanSuscripcion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanUso" ADD CONSTRAINT "PlanUso_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "PlanCuenta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

