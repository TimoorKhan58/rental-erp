-- What happened to an advance when its order was cancelled: refunded or kept as a fee.
ALTER TABLE "advances" ADD COLUMN "refundedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "keptAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "settledAt" TIMESTAMP(3);
