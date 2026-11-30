"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  KeyRoundIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  UserIcon,
} from "lucide-react";
import { ROUTES } from "@/config/routes";
import { useAuth } from "@/hooks/use-auth";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { AppButton } from "@/components/design-system/button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { NotificationTopbarControl } from "@/features/notification";
import { cn } from "@/lib/utils";
import { CommandPalette, useCommandPaletteShortcut } from "./command-palette";
import { useQuickActions } from "./quick-actions";
import { useSidebar } from "./sidebar-context";

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** Quiet icon buttons that sit on the white top bar. */
const ICON_BUTTON = "text-muted-foreground hover:bg-muted hover:text-foreground";

/**
 * Topbar (UI revamp step 4): a light bar with one search button that opens
 * the Ctrl+K search window, the New menu, alerts, theme and the profile
 * menu. The business name lives in the sidebar, so it is not repeated here.
 */
export function Topbar() {
  const { openMobile, mobileOpen } = useSidebar();
  const { session, signOut } = useAuth();
  const quickActions = useQuickActions();
  const [searchOpen, setSearchOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  useCommandPaletteShortcut(openSearch);

  const userName = session?.user.name ?? "Guest";
  const userInitials = session?.user.name ? getInitials(session.user.name) : "G";

  return (
    <header className="z-[var(--z-sticky)] shrink-0 border-b border-border bg-background">
      <div className="flex h-14 items-center gap-2 px-3 md:px-4">
        <Button
          variant="ghost"
          size="icon"
          className={cn(ICON_BUTTON, "lg:hidden")}
          onClick={openMobile}
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
        >
          <MenuIcon className="size-4" aria-hidden="true" />
        </Button>

        {/* Looks like a search box; opens the search window. */}
        <button
          type="button"
          onClick={openSearch}
          aria-haspopup="dialog"
          aria-keyshortcuts="Control+K"
          className="hidden h-9 w-full max-w-md items-center gap-2 rounded-lg border border-input bg-muted/40 px-3 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:flex"
        >
          <SearchIcon className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">
            Search customers, orders, invoices…
          </span>
          <kbd className="hidden shrink-0 rounded border border-border bg-background px-1.5 py-0.5 font-sans text-xs md:inline">
            Ctrl K
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className={cn(ICON_BUTTON, "sm:hidden")}
            onClick={openSearch}
            aria-label="Search"
            aria-haspopup="dialog"
          >
            <SearchIcon className="size-4" aria-hidden="true" />
          </Button>

          {quickActions.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <AppButton
                    variant="default"
                    size="sm"
                    className="inline-flex size-8 shrink-0 p-0 sm:h-8 sm:w-auto sm:gap-1.5 sm:px-2.5"
                    leftIcon={<PlusIcon className="size-4" aria-hidden="true" />}
                    aria-label="Create new"
                  />
                }
              >
                <span className="hidden sm:inline">New</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {quickActions.map((action) => (
                  <DropdownMenuItem key={action.href} render={<Link href={action.href} />}>
                    <action.icon aria-hidden="true" />
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          <NotificationTopbarControl className={ICON_BUTTON} />

          <ThemeToggle className={ICON_BUTTON} />

          <Separator orientation="vertical" className="mx-1 hidden h-5 sm:block" />

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  className="gap-2 px-1.5 text-foreground hover:bg-muted sm:px-2"
                  aria-label="Open profile menu"
                />
              }
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                {userInitials}
              </span>
              <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">
                {userName}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm font-medium">{userName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {session?.user.email ?? "Not signed in"}
                  </p>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href={ROUTES.settingsProfile} />}>
                <UserIcon aria-hidden="true" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href={ROUTES.settings} />}>
                <SettingsIcon aria-hidden="true" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem render={<a href={ROUTES.changePassword} />}>
                <KeyRoundIcon aria-hidden="true" />
                Change password
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {session ? (
                <DropdownMenuItem
                  disabled={signingOut}
                  onClick={() => {
                    setSigningOut(true);
                    void signOut();
                  }}
                >
                  {signingOut ? "Signing out..." : "Sign out"}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem render={<Link href={ROUTES.login} />}>
                  Sign in
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
