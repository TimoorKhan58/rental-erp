-- Where the customer can pay: shown on invoices and in the WhatsApp message.
-- One optional free-text field, so bank, JazzCash and Easypaisa all fit.
ALTER TABLE "company_settings" ADD COLUMN "bankDetails" TEXT;
