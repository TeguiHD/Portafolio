-- Las categorías del sistema no tienen dueño (userId nulo) y el índice único (userId, name, type) no compara nulos: cada
-- vez que corría la semilla se creaban de nuevo. Lo que apunte a una repetida pasa a la más antigua, se borran las
-- repetidas y un índice parcial impide que vuelva a pasar. Donde no hay repetidas solo se crea el índice.
CREATE TEMP TABLE "_repetidas" AS
SELECT id, queda FROM (
    SELECT id, first_value(id) OVER (PARTITION BY name, type ORDER BY "createdAt", id) AS queda
    FROM "FinanceCategory" WHERE "userId" IS NULL
) t WHERE id <> queda;

UPDATE "Transaction" x SET "categoryId" = r.queda FROM "_repetidas" r WHERE x."categoryId" = r.id;
UPDATE "RecurringPayment" x SET "categoryId" = r.queda FROM "_repetidas" r WHERE x."categoryId" = r.id;
UPDATE "CategoryFeedback" x SET "correctCategoryId" = r.queda FROM "_repetidas" r WHERE x."correctCategoryId" = r.id;
UPDATE "CategoryFeedback" x SET "predictedCategoryId" = r.queda FROM "_repetidas" r WHERE x."predictedCategoryId" = r.id;
UPDATE "FinanceCategory" x SET "parentId" = r.queda FROM "_repetidas" r WHERE x."parentId" = r.id;
UPDATE "Budget" x SET "categoryId" = r.queda FROM "_repetidas" r WHERE x."categoryId" = r.id;

DELETE FROM "FinanceCategory" x USING "_repetidas" r WHERE x.id = r.id;
DROP TABLE "_repetidas";

CREATE UNIQUE INDEX "FinanceCategory_sistema_name_type_key" ON "FinanceCategory" ("name", "type") WHERE "userId" IS NULL;
