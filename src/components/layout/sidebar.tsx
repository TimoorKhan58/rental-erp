"use client";

import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { ROUTES } from "@/config/routes";
import { useBranding } from "@/features/branding/use-branding";
import { useSession } from "@/lib/auth/client";
import { SidebarBrand } from "@/features/branding/components/sidebar-brand";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { SidebarNav } from "./sidebar-nav";
import { useSidebar } from "./sidebar-context";

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function Sidebar() {
  const { branding } = useBranding();
  const dashboard = usePathname() === ROUTES.dashboard;
  const navy = dashboard && !branding.look.sidebarColor && !branding.assets.logoLight && !branding.assets.icon;
  const { collapsed, toggleCollapsed } = useSidebar();
  const { data: session } = useSession();
  const userName = session?.user.name ?? "Guest";
  const userEmail = session?.user.email ?? "";
  const userInitials = session?.user.name ? getInitials(session.user.name) : "G";

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "hidden h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-in-out lg:flex",
        navy && "dark [--sidebar:#0d2137] [--sidebar-foreground:#cfdae7] [--sidebar-border:#20374e] [--sidebar-accent:#163f4b] [--sidebar-accent-foreground:#64ebd0] [--sidebar-primary:#64ebd0]",
        collapsed ? "w-[4.25rem]" : "w-60",
      )}
    >
      <div
        className={cn(
          "flex h-14 items-center border-b border-sidebar-border px-3",
          collapsed ? "justify-center" : "justify-between gap-2",
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        {!collapsed && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggleCollapsed}
            aria-label="Collapse sidebar"
            className="shrink-0 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <PanelLeftCloseIcon className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center border-b border-sidebar-border py-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggleCollapsed}
            aria-label="Expand sidebar"
            className="text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <PanelLeftOpenIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-1 py-2">
        <SidebarNav collapsed={collapsed} />
      </div>

      {!collapsed && (
        <>
          <Separator className="bg-sidebar-border" />
          <div className="flex items-center gap-2.5 px-3 py-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-sidebar-foreground">{userName}</p>
              {userEmail ? (
                <p className="truncate text-xs text-sidebar-foreground/70">{userEmail}</p>
              ) : null}
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
