"use client";

import {
  createContext,
  useContext,
  useId,
  type ReactNode,
} from "react";
import {
  Controller,
  FormProvider,
  useFormContext,
  type Control,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type AppFormProps<TFieldValues extends FieldValues> = {
  form: UseFormReturn<TFieldValues>;
  onSubmit: (values: TFieldValues) => void | Promise<void>;
  children: ReactNode;
  className?: string;
  id?: string;
};

export function AppForm<TFieldValues extends FieldValues>({
  form,
  onSubmit,
  children,
  className,
  id,
}: AppFormProps<TFieldValues>) {
  return (
    <FormProvider {...form}>
      <form
        id={id}
        className={className}
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        {children}
      </form>
    </FormProvider>
  );
}

type FormFieldContextValue = {
  id: string;
  name: string;
  error?: string;
  descriptionId?: string;
  messageId?: string;
};

const FormFieldContext = createContext<FormFieldContextValue | null>(null);

type FormFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> = {
  control: Control<TFieldValues>;
  name: TName;
  label?: ReactNode;
  description?: ReactNode;
  className?: string;
  /**
   * The id the input itself uses. The label points at this id so screen
   * readers and clicks on the label reach the field. Defaults to a generated id.
   */
  controlId?: string;
  render: (
    field: ControllerRenderProps<TFieldValues, TName>,
    control: FormControlProps,
  ) => ReactNode;
};

/** What a field's input needs so its label, hint and error are announced. */
export type FormControlProps = {
  id: string;
  /** Id of the visible label, for buttons that need aria-labelledby. */
  labelId?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
};

export function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  control,
  name,
  label,
  description,
  className,
  controlId,
  render,
}: FormFieldProps<TFieldValues, TName>) {
  const generatedId = useId();
  const id = controlId ?? generatedId;
  const labelId = label ? `${generatedId}-label` : undefined;
  const descriptionId = description ? `${generatedId}-description` : undefined;
  const messageId = `${generatedId}-message`;

  return (
    <Controller
      control={control}
      name={name}
      render={(controllerProps) => {
        const error = controllerProps.fieldState.error?.message;
        const describedBy =
          [descriptionId, error ? messageId : undefined].filter(Boolean).join(" ") || undefined;
        const controlProps: FormControlProps = {
          id,
          labelId,
          "aria-describedby": describedBy,
          "aria-invalid": error ? true : undefined,
        };

        return (
          <FormFieldContext.Provider
            value={{ id, name: String(name), error, descriptionId, messageId }}
          >
            <div className={cn("space-y-2", className)}>
              {label ? (
                <Label id={labelId} htmlFor={id} className={error ? "text-destructive" : undefined}>
                  {label}
                </Label>
              ) : null}
              {render(controllerProps.field, controlProps)}
              {description ? (
                <p id={descriptionId} className="text-xs text-muted-foreground">
                  {description}
                </p>
              ) : null}
              {error ? (
                <p id={messageId} className="text-xs text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
          </FormFieldContext.Provider>
        );
      }}
    />
  );
}

export function useFormField(): FormFieldContextValue {
  const context = useContext(FormFieldContext);

  if (!context) {
    throw new Error("useFormField must be used within a FormField.");
  }

  return context;
}

export function useAppFormContext<TFieldValues extends FieldValues>() {
  return useFormContext<TFieldValues>();
}
