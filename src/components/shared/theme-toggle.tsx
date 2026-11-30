"use client";

import { useSyncExternalStore } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { THEME_OPTIONS } from "@/config/theme";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const themeIcons = {
  light: SunIcon,
  dark: MoonIcon,
  system: MonitorIcon,
} as const;

const noSubscribe = () => () => {};

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  // The saved theme is only known in the browser. Until the page has loaded,
  // draw the same icon the server sent, or React reports a mismatch and
  // redraws the whole bar (UI revamp step 7).
  const loaded = useSyncExternalStore(noSubscribe, () => true, () => false);
  const activeTheme = loaded ? (theme ?? "system") : "system";
  const ActiveIcon =
    activeTheme === "system"
      ? themeIcons.system
      : resolvedTheme === "dark"
        ? themeIcons.dark
        : themeIcons.light;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={cn(className)}
            aria-label="Select theme"
          />
        }
      >
        <ActiveIcon className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {THEME_OPTIONS.map((option) => {
          const Icon = themeIcons[option.value];

          return (
            <DropdownMenuItem
              key={option.value}
              onClick={() => setTheme(option.value)}
              data-active={activeTheme === option.value}
            >
              <Icon />
              {option.label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
