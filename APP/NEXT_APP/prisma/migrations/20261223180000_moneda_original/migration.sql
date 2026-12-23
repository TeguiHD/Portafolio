-- Un movimiento en otra moneda se guarda en la de su cuenta (23-12-2026): el monto original ya tenía columna, le faltaba decir en qué moneda.
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "originalCurrency" TEXT;
