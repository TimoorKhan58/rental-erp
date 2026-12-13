import { createFinancialReportApplicationServices } from "@/modules/financial-report/infrastructure/factories/create-financial-report.services";
import { SEED_NOTIFICATION_TEMPLATES } from "../../../../prisma/seed-data";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { expect, it } from "vitest";
import { createSharedDeps } from "@/shared/infrastructure/di/shared-deps";
import { runInOrganization } from "@/shared/infrastructure/tenancy/organization-scope";
import { createBusiness } from "@/modules/platform/infrastructure/platform-businesses";
import { createRentalOrderApplicationServices } from "../infrastructure/factories/create-rental-order.services";
import { createDispatchApplicationServices } from "@/modules/dispatch/infrastructure/factories/create-dispatch.services";
import { createReturnApplicationServices } from "@/modules/return/infrastructure/factories/create-return.services";
import { createRentalInvoiceApplicationServices } from "@/modules/rental-invoice/infrastructure/factories/create-rental-invoice.services";
import { createPaymentApplicationServices } from "@/modules/payment/infrastructure/factories/create-payment.services";

it("reserves, dispatches, receives, inspects, invoices and settles a one-day rental", async () => {
  const admin = new Client({ connectionString: process.env.DATABASE_URL });
  const deps = createSharedDeps();
  const db = deps.prisma;
  const key = "journey-" + randomUUID().slice(0, 8);
  const email = key + "@rentcore.test";
  const roleId = randomUUID();
  let templates: string[] = [];
  let org: string | undefined;
  await admin.connect();
  try {
    await admin.query(
      "INSERT INTO roles (id,name) VALUES ($1,'owner') ON CONFLICT DO NOTHING",
      [roleId],
    );
    templates = (
      await db.notificationTemplate.createManyAndReturn({
        data: SEED_NOTIFICATION_TEMPLATES.map((t) => ({
          ...t,
          id: randomUUID(),
        })),
        skipDuplicates: true,
      })
    ).map((t) => t.id);
    const business = await createBusiness(db, {
      name: key,
      slug: key,
      currencyCode: "PKR",
      currencySymbol: "Rs",
      timezone: "Asia/Karachi",
      owner: { name: "Owner", email, temporaryPassword: randomUUID() },
    });
    org = business.id;
    const actor = business.ownerUserId;
    await runInOrganization(
      business.id,
      async () => {
        const orders = createRentalOrderApplicationServices(deps, actor);
        const dispatches = createDispatchApplicationServices(deps, actor);
        const returns = createReturnApplicationServices(deps, actor);
        const invoices = createRentalInvoiceApplicationServices(deps, actor);
        const payments = createPaymentApplicationServices(deps, actor);
        const { id: customerId } = await db.customer.create({
          data: {
            customerCode: "C1",
            name: "Wedding planner",
            phone: "03001234567",
            address: "Main Street",
          },
        });
        const { id: warehouseId } = await db.warehouse.create({
          data: { warehouseCode: "WH1", name: "Main warehouse" },
        });
        const { id: productId } = await db.product.create({
          data: {
            productCode: "CH1",
            name: "Chair",
            unit: "PCS",
            purchaseCost: 500,
            rentalPricePerDay: 100,
            isRentable: true,
          },
        });
        const stock = await db.inventory.create({
          data: { productId, warehouseId, quantityOnHand: 10 },
        });
        const inventory = () =>
          db.inventory.findUniqueOrThrow({ where: { id: stock.id } });
        const date = new Date(new Date().toISOString().slice(0, 10));
        const quantity = 4;
        const order = await orders.createRentalOrder.execute({
          customerId,
          warehouseId,
          startDate: date,
          endDate: date,
          items: [{ productId, quantity, dailyRate: 100 }],
        });
        const rentalOrderId = order.id,
          rentalOrderItemId = order.items[0].id;
        await orders.confirmRentalOrder.execute({ id: order.id });
        await orders.reserveRentalOrder.execute(
          { id: order.id },
          { items: [{ productId, quantity }] },
        );
        expect((await inventory()).reservedQuantity).toBe(4);
        const second = await orders.createRentalOrder.execute({
          customerId,
          warehouseId,
          startDate: date,
          endDate: date,
          items: [{ productId, quantity: 7, dailyRate: 100 }],
        });
        await orders.confirmRentalOrder.execute({ id: second.id });
        await expect(
          orders.reserveRentalOrder.execute(
            { id: second.id },
            { items: [{ productId, quantity: 7 }] },
          ),
        ).rejects.toMatchObject({
          details: { requestedQuantity: 7, bookableQuantity: 6 },
        });
        expect((await inventory()).reservedQuantity).toBe(4);
        const dispatch = await dispatches.createDispatch.execute({
          rentalOrderId,
          dispatchDate: date,
          deliveryMethod: "CUSTOMER_PICKUP",
          deliveryAddress: "Main warehouse",
          items: [{ productId, rentalOrderItemId, quantity }],
        });
        await dispatches.updateDispatch.execute(
          { id: dispatch.id },
          { markReady: true },
        );
        await dispatches.completeDispatch.execute({ id: dispatch.id });
        expect(await inventory()).toMatchObject({
          quantityOnHand: 6,
          reservedQuantity: 0,
        });
        const received = await returns.createReturn.execute({
          rentalOrderId,
          dispatchId: dispatch.id,
          returnDate: date,
          items: [
            {
              rentalOrderItemId,
              dispatchItemId: dispatch.items[0].id,
              quantity,
            },
          ],
        });
        const ref = { id: received.id };
        await returns.receiveReturn.execute(ref);
        await returns.inspectReturn.execute(ref, {
          items: [
            {
              rentalOrderItemId,
              goodQuantity: quantity,
              damagedQuantity: 0,
              lostQuantity: 0,
              missingQuantity: 0,
            },
          ],
        });
        await returns.completeReturn.execute(ref);
        expect(await inventory()).toMatchObject({
          quantityOnHand: 10,
          reservedQuantity: 0,
        });
        const bill = await invoices.generateRentalInvoiceFromOrder.execute({
          rentalOrderId,
        });
        expect(bill.grandTotal).toBe(400);
        await invoices.issueRentalInvoice.execute({ id: bill.id });
        const payment = await payments.createPayment.execute({
          rentalInvoiceId: bill.id,
          customerId,
          paymentDate: date,
          paymentMethod: "CASH",
          amount: 400,
        });
        await payments.postPayment.execute({ id: payment.id });
        await expect(
          payments.postPayment.execute({ id: payment.id }),
        ).rejects.toMatchObject({ details: { currentStatus: "POSTED" } });
        expect(
          await invoices.getRentalInvoiceById.execute({ id: bill.id }),
        ).toMatchObject({ balance: 0, paidAmount: 400, status: "PAID" });
        const financial = createFinancialReportApplicationServices(deps);
        expect(await financial.getProfitLoss.execute({})).toMatchObject({
          totalRevenue: 400,
          netProfit: 400,
        });
      },
      { userId: actor },
    );
  } finally {
    try {
      if (org) {
        for (const table of [
          "notification_recipients",
          "notifications",
          "audit_logs",
          "journal_entry_lines",
          "journal_entries",
          "payments",
          "rental_invoice_items",
          "rental_invoices",
          "return_inspection_items",
          "return_inspections",
          "dispatch_items",
          "dispatches",
          "inventory_transactions",
          "rental_order_items",
          "rental_orders",
          "inventory",
          "products",
          "warehouses",
          "customers",
          "document_sequences",
          "accounts",
          "units_of_measure",
          "expense_categories",
          "company_settings",
          "users",
        ]) {
          await admin.query(
            'DELETE FROM "' + table + '" WHERE "organizationId"=$1',
            [org],
          );
        }
        await admin.query('DELETE FROM "user" WHERE email=$1', [email]);
        await admin.query("DELETE FROM organizations WHERE id=$1", [org]);
      }
      await db.notificationTemplate.deleteMany({
        where: { id: { in: templates } },
      });
      await admin.query("DELETE FROM roles WHERE id=$1", [roleId]);
    } finally {
      await admin.end();
      await db.$disconnect();
    }
  }
});
