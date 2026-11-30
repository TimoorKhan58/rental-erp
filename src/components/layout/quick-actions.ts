"use client";

import { ClipboardPlusIcon, UserPlusIcon, WalletIcon, type LucideIcon } from "lucide-react";
import { ROUTES } from "@/config/routes";
import {
  canAccessWithPermissions,
  QUICK_ACTION_REQUIRED_ANY,
} from "@/constants/navigation-access";
import { useVisibleNavigation } from "./use-visible-navigation";

export type QuickAction = { label: string; href: string; icon: LucideIcon };

const QUICK_ACTION_LINKS: QuickAction[] = [
  { label: "New order", href: ROUTES.rentalOrdersNew, icon: ClipboardPlusIcon },
  { label: "New customer", href: ROUTES.customersNew, icon: UserPlusIcon },
  { label: "Receive a payment", href: ROUTES.paymentsNew, icon: WalletIcon },
];

/** The "New" shortcuts this person may use (top bar menu and Ctrl+K). */
export function useQuickActions(): QuickAction[] {
  const { permissions, ready } = useVisibleNavigation();
  return QUICK_ACTION_LINKS.filter(
    (action) =>
      !ready ||
      canAccessWithPermissions(
        QUICK_ACTION_REQUIRED_ANY[action.href],
        permissions,
      ),
  );
}
