-- Una sola página de pago abierta por cuenta: dos pestañas a la vez no dejan dos suscripciones que se puedan pagar.
-- (Prisma no describe índices parciales en el esquema: vive solo aquí.)
CREATE UNIQUE INDEX "PlanSuscripcion_una_pendiente" ON "PlanSuscripcion"("cuentaId") WHERE "estado" = 'pendiente';
