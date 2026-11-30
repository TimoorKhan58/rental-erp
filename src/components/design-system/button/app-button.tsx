"use client";

import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { Loader2Icon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

/**
 * AppButton — enterprise button with loading and icon composition.
 *
 * @example
 * <AppButton variant="default" leftIcon={<SearchIcon />}>Search</AppButton>
 * <AppButton loading>Saving...</AppButton>
 */
type AppButtonProps = ComponentProps<typeof Button> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
    leftIcon?: ReactNode;
    rightIcon?: ReactNode;
    loadingLabel?: string;
  };

export function AppButton({
  children,
  className,
  variant,
  size,
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  loadingLabel = "Loading",
  ...props
}: AppButtonProps) {
  const isDisabled = disabled || loading;
  const isIconOnly = Boolean(size?.startsWith("icon"));
  const ghostIconClass =
    // Ghost icon buttons need an explicit foreground so ⋯ menus stay
    // visible in both light and dark themes.
    isIconOnly && variant === "ghost" && "text-muted-foreground hover:text-foreground";

  const content = (
    <>
      {loading ? (
        <Loader2Icon className="animate-spin" aria-hidden="true" data-icon="inline-start" />
      ) : leftIcon ? (
        <span data-icon="inline-start">{leftIcon}</span>
      ) : null}
      {isIconOnly ? (
        !loading && !leftIcon ? children : null
      ) : (
        // Icons are display:block by default, so an icon written inside the
        // text (e.g. a sort arrow after a column name) used to drop onto its
        // own line. Keep such icons inline, with a small gap from the text.
        <span className="[&>svg]:inline-block [&>svg]:align-[-0.15em] [&>svg:not(:first-child)]:ml-1 [&>svg:not(:last-child)]:mr-1">
          {loading ? loadingLabel : children}
        </span>
      )}
      {!loading && rightIcon ? <span data-icon="inline-end">{rightIcon}</span> : null}
    </>
  );

  // A link drawn as a button (render={<Link … />}) stays a real link: same
  // look, but no button behaviour or role="button" from Base UI, which also
  // warned on every such use (QA-004).
  const { render, nativeButton, ...buttonProps } = props;

  if (isValidElement(render) && nativeButton === undefined) {
    const element = render as ReactElement<{ className?: string }>;

    return cloneElement(
      element,
      {
        "data-slot": "button",
        className: cn(
          buttonVariants({ variant, size }),
          ghostIconClass,
          className,
          element.props.className,
        ),
        "aria-busy": loading || undefined,
        "aria-disabled": isDisabled || undefined,
      } as Record<string, unknown>,
      content,
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={cn(ghostIconClass, className)}
      disabled={isDisabled}
      aria-busy={loading}
      aria-disabled={isDisabled}
      render={render}
      nativeButton={nativeButton}
      {...buttonProps}
    >
      {content}
    </Button>
  );
}

export { buttonVariants };
