"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/layout";
import { ROUTES } from "@/config/routes";
import { getSavedId } from "@/lib/api/saved-id";
import { newUuid } from "@/lib/utils/new-uuid";
import {
  useApproveExpense,
  useCreateExpense,
  usePayExpense,
  useSubmitExpense,
} from "../hooks";
import { ExpenseForm } from "../forms";
import { toCreateExpensePayload } from "../mappers";
import type { CreateExpenseFormValues } from "../schemas";

export function ExpenseCreatePage() {
  const router = useRouter();
  const createMutation = useCreateExpense();
  const submitMutation = useSubmitExpense();
  const approveMutation = useApproveExpense();
  const payMutation = usePayExpense();

  // One id (and one automatic number) for every try of this save, so the
  // server recognises a repeat.
  const attempt = useRef<{ id: string; autoNumber: string | null } | null>(null);
  // A double click lands before the buttons can switch themselves off.
  const saving = useRef(false);

  const save = async (
    values: CreateExpenseFormValues,
    afterwards?: (expenseId: string) => Promise<void>,
  ) => {
    if (saving.current) return;
    saving.current = true;
    attempt.current ??= { id: newUuid(), autoNumber: null };

    const payload = toCreateExpensePayload(values);
    if (!values.expenseNumber?.trim()) {
      attempt.current.autoNumber ??= payload.expenseNumber;
      payload.expenseNumber = attempt.current.autoNumber;
    }

    let expenseId: string;
    try {
      expenseId = (await createMutation.mutateAsync({ ...payload, id: attempt.current.id })).id;
    } catch (error) {
      const savedId = getSavedId(error);
      if (savedId === null) {
        // The automatic number may be the one thing in the way: pick a new one.
        if ((error as { status?: number }).status === 409) attempt.current.autoNumber = null;
        saving.current = false;
        throw error;
      }
      // Saved by an earlier try, and changed since: its message is already
      // shown, so open that expense.
      router.push(ROUTES.expenseDetail(savedId));
      return;
    }

    // It is saved, so from here always open it, whatever happens next.
    try {
      await afterwards?.(expenseId);
    } finally {
      router.push(ROUTES.expenseDetail(expenseId));
    }
  };

  const handleSubmit = (values: CreateExpenseFormValues) => save(values);

  // Owner shortcut: runs the four steps one after another. If one fails the
  // expense stays at the step it reached, and its page shows the next button.
  const handleSubmitAndPay = (values: CreateExpenseFormValues) =>
    save(values, async (expenseId) => {
      await submitMutation.mutateAsync(expenseId);
      await approveMutation.mutateAsync(expenseId);
      await payMutation.mutateAsync(expenseId);
    });

  const busy =
    createMutation.isPending ||
    submitMutation.isPending ||
    approveMutation.isPending ||
    payMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Add an expense"
        description="What was it for, how much, and paid from where."
        breadcrumbs={[
          { label: "Expenses", href: ROUTES.expenses },
          { label: "Add an expense" },
        ]}
      />

      <ExpenseForm
        mode="create"
        onSubmit={handleSubmit}
        onSubmitAndPay={handleSubmitAndPay}
        onCancel={() => router.push(ROUTES.expenses)}
        isSubmitting={busy}
      />
    </PageContainer>
  );
}
