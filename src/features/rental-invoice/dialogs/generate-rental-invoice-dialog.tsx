"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { AppModal } from "@/components/design-system/modal";
import { AppForm } from "@/components/forms";
import { CurrencyField, SelectField, SwitchField } from "@/components/design-system/form";
import { AppButton } from "@/components/design-system/button";
import { LoadingState } from "@/components/feedback";
import { ROUTES } from "@/config/routes";
import { formatCurrency } from "@/lib/utils";
import { queryKeys } from "@/lib/query";
import { useRentalOrder } from "@/features/rental-order/hooks";
import { getReturns } from "@/features/return/services";
import { getProducts } from "@/features/product/services";
import {
  DEFAULT_GENERATE_INVOICE,
  generateInvoiceFormSchema,
  type GenerateInvoiceFormValues,
} from "../schemas/generate-invoice-charges-form.schema";
import { useGenerateRentalInvoiceFromOrder, useRentalInvoicePermissions } from "../hooks";
import { useBillNow } from "../hooks/use-bill-now";
import { generateRentalInvoiceFromOrder } from "../services/rental-invoice.service";
import { usePaymentPermissions } from "@/features/payment/hooks";
import { METHOD_LABELS } from "@/features/payment/mappers";
import { PAYMENT_METHODS } from "@/features/payment/types";
import { newUuid } from "@/lib/utils/new-uuid";
import { toast } from "sonner";
import { fetchAllPages } from "@/lib/api/fetch-all-pages";

function getExistingInvoiceId(error: unknown): string | null {
  const details = (error as { details?: { invoiceId?: unknown } } | null)?.details;
  return typeof details?.invoiceId === "string" ? details.invoiceId : null;
}

type GenerateRentalInvoiceDialogProps = {
  rentalOrderId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function GenerateRentalInvoiceDialog({
  rentalOrderId,
  open,
  onOpenChange,
}: GenerateRentalInvoiceDialogProps) {
  const router = useRouter();
  const generateInvoice = useGenerateRentalInvoiceFromOrder();
  const billNow = useBillNow();
  const { canIssue } = useRentalInvoicePermissions();
  const { canCreate: canTakePayment, canPost: canPostPayment } = usePaymentPermissions();
  const [finishing, setFinishing] = useState(false);
  // One payment id per open window, so a repeat save cannot pay twice.
  const paymentId = useRef(newUuid());
  // A double click lands before the button can switch itself off.
  const saving = useRef(false);
  const orderQuery = useRentalOrder(open ? rentalOrderId : "");
  const returnsQuery = useQuery({
    queryKey: queryKeys.returns.list({
      rentalOrderId,
      pageSize: 100,
      status: "COMPLETED",
    }),
    queryFn: () =>
      getReturns({
        rentalOrderId,
        pageSize: 100,
        status: "COMPLETED",
      }),
    enabled: open && Boolean(rentalOrderId),
  });
  const productsQuery = useQuery({
    queryKey: queryKeys.products.list({ pageSize: 100, isActive: true }),
    queryFn: () => fetchAllPages(getProducts, { isActive: true }),
    enabled: open,
    staleTime: 5 * 60_000,
  });

  const conditionCharges = useMemo(() => {
    const order = orderQuery.data;
    if (!order) {
      return [];
    }

    const productNameById = new Map(
      (productsQuery.data?.items ?? []).map((product) => [product.id, product.name]),
    );
    const actualPriceById = new Map(
      (productsQuery.data?.items ?? []).map((product) => [
        product.id,
        product.replacementCost == null ? null : Number(product.replacementCost),
      ]),
    );

    const damageChargeById = new Map(
      (productsQuery.data?.items ?? []).map((product) => [
        product.id,
        product.damageCharge == null ? null : Number(product.damageCharge),
      ]),
    );

    const damagedByItem = new Map<string, number>();
    const lostByItem = new Map<string, number>();
    const missingByItem = new Map<string, number>();

    for (const returnRecord of returnsQuery.data?.items ?? []) {
      for (const item of returnRecord.items) {
        damagedByItem.set(
          item.rentalOrderItemId,
          (damagedByItem.get(item.rentalOrderItemId) ?? 0) + item.damagedQuantity,
        );
        lostByItem.set(
          item.rentalOrderItemId,
          (lostByItem.get(item.rentalOrderItemId) ?? 0) + item.lostQuantity,
        );
        missingByItem.set(
          item.rentalOrderItemId,
          (missingByItem.get(item.rentalOrderItemId) ?? 0) + (item.missingQuantity ?? 0),
        );
      }
    }

    return order.items
      .map((item) => {
        const damagedQuantity = damagedByItem.get(item.id) ?? 0;
        const lostQuantity = lostByItem.get(item.id) ?? 0;
        const missingQuantity = missingByItem.get(item.id) ?? 0;
        const actualPrice = actualPriceById.get(item.productId) ?? null;
        const defaultPrice = actualPrice ?? 0;

        return {
          rentalOrderItemId: item.id,
          productName: productNameById.get(item.productId) ?? item.productId,
          damagedQuantity,
          lostQuantity,
          missingQuantity,
          damageUnitPrice: damageChargeById.get(item.productId) ?? defaultPrice,
          lossUnitPrice: defaultPrice,
          actualPrice,
        };
      })
      .filter(
        (item) =>
          item.damagedQuantity > 0 || item.lostQuantity > 0 || item.missingQuantity > 0,
      );
  }, [orderQuery.data, productsQuery.data, returnsQuery.data]);

  const form = useForm<GenerateInvoiceFormValues>({
    resolver: zodResolver(generateInvoiceFormSchema),
    defaultValues: DEFAULT_GENERATE_INVOICE,
  });

  useEffect(() => {
    if (!open) {
      return;
    }

    form.reset({
      ...DEFAULT_GENERATE_INVOICE,
      issueNow: canIssue,
      conditionCharges,
    });
  }, [open, conditionCharges, form, canIssue]);

  const issueNow = form.watch("issueNow");
  const payNow = form.watch("payNow");

  const handleSubmit = async (values: GenerateInvoiceFormValues) => {
    if (saving.current) {
      return;
    }
    saving.current = true;

    const charges = {
      rentalOrderId,
      deliveryCharges: values.deliveryCharges,
      labourCharges: values.labourCharges,
      taxAmount: values.taxAmount,
      conditionChargeOverrides: values.conditionCharges.map((item) => ({
        rentalOrderItemId: item.rentalOrderItemId,
        damageUnitPrice: item.damagedQuantity > 0 ? item.damageUnitPrice : undefined,
        lossUnitPrice: item.lostQuantity > 0 ? item.lossUnitPrice : undefined,
      })),
    };

    // Make, send and take the payment in one save (quick flows); the invoice
    // page opens at the end, with its print buttons.
    if (values.issueNow && canIssue) {
      setFinishing(true);
      let invoiceId: string | null = null;
      try {
        const invoice = await generateRentalInvoiceFromOrder(charges);
        invoiceId = invoice.id;
        await billNow(invoice, {
          issue: true,
          pay: canTakePayment ? values.payNow : "NONE",
          method: values.payMethod,
          amount: values.payAmount,
          paymentId: paymentId.current,
          canPost: canPostPayment,
        });
      } catch (error) {
        // Already made (perhaps by an earlier try): open that invoice.
        invoiceId = getExistingInvoiceId(error);
        toast.error(error instanceof Error ? error.message : "The invoice could not be made.");
      } finally {
        saving.current = false;
        setFinishing(false);
      }
      if (invoiceId !== null) {
        onOpenChange(false);
        router.push(ROUTES.rentalInvoiceDetail(invoiceId));
      }
      return;
    }

    try {
      await generateInvoice.mutateAsync({
        rentalOrderId,
        deliveryCharges: values.deliveryCharges,
        labourCharges: values.labourCharges,
        taxAmount: values.taxAmount,
        conditionChargeOverrides: values.conditionCharges.map((item) => ({
          rentalOrderItemId: item.rentalOrderItemId,
          damageUnitPrice:
            item.damagedQuantity > 0 ? item.damageUnitPrice : undefined,
          lossUnitPrice: item.lostQuantity > 0 ? item.lossUnitPrice : undefined,
        })),
      });
    } catch (error) {
      // The order already has an invoice (perhaps from an earlier try whose
      // reply was lost): its message is shown, so open that invoice.
      const invoiceId = getExistingInvoiceId(error);
      if (invoiceId === null) {
        throw error;
      }
      router.push(ROUTES.rentalInvoiceDetail(invoiceId));
    } finally {
      saving.current = false;
    }
    onOpenChange(false);
  };

  const isLoading =
    open &&
    (orderQuery.isLoading || returnsQuery.isLoading || productsQuery.isLoading);

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      title="Generate customer invoice"
      description="Makes the customer's invoice for this finished order. A broken item uses its 'Charge if broken' price (or its replacement price if none is set); a lost item uses its replacement price. You can change either here. Missing items from completed returns are listed with no charge until converted to loss."
      size="lg"
    >
      {isLoading ? (
        <LoadingState label="Loading bill charges..." />
      ) : (
        <AppForm form={form} onSubmit={handleSubmit} className="space-y-4">
          {form.watch("conditionCharges").length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm font-medium">Damage / loss / missing</p>
              {form.watch("conditionCharges").map((item, index) => (
                <div
                  key={item.rentalOrderItemId}
                  className="space-y-3 rounded-lg border border-border/60 p-4"
                >
                  <p className="text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    Actual / replacement price:{" "}
                    {item.actualPrice == null
                      ? "Not set on product"
                      : formatCurrency(item.actualPrice)}
                  </p>

                  {item.damagedQuantity > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                      <p className="text-sm text-muted-foreground">
                        Damage ×{item.damagedQuantity} — charged on bill
                      </p>
                      <CurrencyField
                        control={form.control}
                        name={`conditionCharges.${index}.damageUnitPrice`}
                        label="Damage unit price"
                      />
                    </div>
                  ) : null}

                  {item.lostQuantity > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                      <p className="text-sm text-muted-foreground">
                        Loss ×{item.lostQuantity} — charged on bill
                      </p>
                      <CurrencyField
                        control={form.control}
                        name={`conditionCharges.${index}.lossUnitPrice`}
                        label="Loss unit price"
                      />
                    </div>
                  ) : null}

                  {item.missingQuantity > 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Missing ×{item.missingQuantity} — no charge now. Customer must return
                      these. If not returned, convert to loss and charge actual price.
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No damage, loss, or missing items on completed returns. Only rental and
              optional extras will be billed.
            </p>
          )}

          <p className="text-sm text-muted-foreground">
            Optional extras — leave at 0 to skip that line.
          </p>

          <CurrencyField
            control={form.control}
            name="deliveryCharges"
            label="Delivery charges (optional)"
          />
          <CurrencyField
            control={form.control}
            name="labourCharges"
            label="Labour charge (optional)"
          />
          <CurrencyField
            control={form.control}
            name="taxAmount"
            label="Tax (optional)"
          />

          {canIssue ? (
            <div className="space-y-3 rounded-lg border border-border/60 p-4">
              <SwitchField
                control={form.control}
                name="issueNow"
                label="Send invoice now"
                description="Issues it straight away. Turn off to keep a draft you can still change."
              />
              {issueNow && canTakePayment ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectField
                    control={form.control}
                    name="payNow"
                    label="Payment now"
                    options={[
                      { value: "NONE", label: "No payment now" },
                      { value: "FULL", label: "Paid in full" },
                      { value: "PART", label: "Paid part" },
                    ]}
                  />
                  {payNow !== "NONE" ? (
                    <SelectField
                      control={form.control}
                      name="payMethod"
                      label="Paid by"
                      options={PAYMENT_METHODS.map((method) => ({
                        value: method,
                        label: METHOD_LABELS[method],
                      }))}
                    />
                  ) : null}
                  {payNow === "PART" ? (
                    <CurrencyField control={form.control} name="payAmount" label="Amount paid" />
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </AppButton>
            <AppButton type="submit" loading={generateInvoice.isPending || finishing}>
              {!issueNow
                ? "Save as draft"
                : payNow === "NONE"
                  ? "Make and send invoice"
                  : "Send and record payment"}
            </AppButton>
          </div>
        </AppForm>
      )}
    </AppModal>
  );
}
