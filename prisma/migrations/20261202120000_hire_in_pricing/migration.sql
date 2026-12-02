-- Hire-in price rules: a supplier's usual rule, and how each hire-in was priced.
ALTER TABLE "suppliers" ADD COLUMN "hireInDefault" JSONB;
ALTER TABLE "external_rental_agreements" ADD COLUMN "pricing" JSONB;
