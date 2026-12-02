"use client";

import { useWatch, type Control, type FieldValues, type Path } from "react-hook-form";
import { SelectField, TextField } from "@/components/design-system/form";
import { SectionCard } from "@/components/design-system/card";
import { PRICE_RULE_OPTIONS } from "@/features/external-rental/hire-in-price";

type HireFields = { hireRule: string; hireShare: string; hireRate: string };

/** The supplier's usual hire-in price, filled in on each new hire-in from them. */
export function HireInDefaultFields<T extends FieldValues & HireFields>({
  control,
}: {
  control: Control<T>;
}) {
  const rule = useWatch({ control, name: "hireRule" as Path<T> }) as string;
  const chosen = PRICE_RULE_OPTIONS.find((option) => option.value === rule);

  return (
    <SectionCard title="Hire-in price">
      <p className="mb-4 text-sm text-muted-foreground">
        How you usually pay this supplier when you hire items from them. It is filled in on each
        new hire-in, and you can still change it there.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          control={control}
          name={"hireRule" as Path<T>}
          label="Usual price rule"
          placeholder="Not set"
          options={[{ value: "NONE", label: "Not set" }, ...PRICE_RULE_OPTIONS]}
          description={chosen?.hint}
        />
        {rule === "SHARE" ? (
          <TextField
            control={control}
            name={"hireShare" as Path<T>}
            label="Supplier's share (%)"
            type="number"
            placeholder="50"
            description="Of what the customer pays for the hired items."
          />
        ) : rule === "FIXED" || rule === "PER_DAY" ? (
          <TextField
            control={control}
            name={"hireRate" as Path<T>}
            label={rule === "PER_DAY" ? "Usual price per item per day" : "Usual price per item"}
            type="number"
            placeholder="0"
            description="Optional. Prices can differ per item on each hire-in."
          />
        ) : null}
      </div>
    </SectionCard>
  );
}
