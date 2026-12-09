import Link from "next/link";
import { ChevronRightIcon, ShoppingCartIcon } from "lucide-react";
import { ROUTES } from "@/config/routes";

/**
 * A small event tent, drawn in the theme's colours so it follows light and
 * dark mode. Decoration only: hidden from screen readers and on small screens.
 */
function TentIllustration() {
  return (
    <svg
      viewBox="0 0 320 110"
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none h-24 w-auto text-primary"
    >
      {/* ground */}
      <ellipse cx="160" cy="102" rx="150" ry="6" className="fill-primary/10" />
      {/* back tent */}
      <path d="M150 52 L200 14 L250 52 Z" className="fill-card stroke-primary/40" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="152" y="52" width="96" height="46" className="fill-card stroke-primary/30" strokeWidth="1.5" />
      {/* front tent */}
      <path d="M60 58 L120 16 L180 58 Z" className="fill-card stroke-primary/50" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M120 16 L120 58" className="stroke-primary/25" strokeWidth="1" />
      <rect x="62" y="58" width="116" height="42" className="fill-card stroke-primary/40" strokeWidth="1.5" />
      {/* drapes */}
      <path d="M62 58 Q76 72 90 58 Q104 72 120 58 Q134 72 148 58 Q162 72 178 58" className="fill-none stroke-primary/40" strokeWidth="1.5" />
      <path d="M152 52 Q168 64 184 52 Q200 64 216 52 Q232 64 248 52" className="fill-none stroke-primary/30" strokeWidth="1.5" />
      {/* string lights */}
      {[72, 88, 104, 120, 136, 152, 168].map((x) => (
        <circle key={x} cx={x} cy={64} r="1.8" className="fill-warning" />
      ))}
      {/* tables */}
      <rect x="82" y="82" width="22" height="3" rx="1" className="fill-primary/30" />
      <rect x="136" y="82" width="22" height="3" rx="1" className="fill-primary/30" />
      <rect x="186" y="80" width="22" height="3" rx="1" className="fill-primary/25" />
      {/* plants */}
      <path d="M30 100 Q26 80 18 72 M30 100 Q32 78 40 66 M30 100 Q30 84 30 74" className="fill-none stroke-success/60" strokeWidth="2" strokeLinecap="round" />
      <path d="M290 100 Q286 82 278 74 M290 100 Q292 80 300 70 M290 100 Q290 86 290 76" className="fill-none stroke-success/60" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Header of the New order page: trail back to Orders, icon, title and a tent. */
export function NewOrderHeader() {
  return (
    <header className="relative mb-5 overflow-hidden">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1 text-[length:var(--text-caption)] text-muted-foreground">
          <li>
            <Link
              href={ROUTES.rentalOrders}
              className="rounded-sm text-primary transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Orders
            </Link>
          </li>
          <li className="flex items-center gap-1">
            <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground/50" aria-hidden="true" />
            <span className="font-medium text-foreground" aria-current="page">
              New order
            </span>
          </li>
        </ol>
      </nav>

      <div className="mt-2 flex items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <ShoppingCartIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="font-heading text-[length:var(--text-h1)] font-semibold leading-[var(--leading-tight)] tracking-tight text-foreground">
            New order
          </h1>
          <p className="measure-prose text-[length:var(--text-body)] leading-[var(--leading-normal)] text-muted-foreground">
            Pick the customer, the dates and the items. The total updates as you go.
          </p>
        </div>
        <div className="hidden shrink-0 md:block">
          <TentIllustration />
        </div>
      </div>
    </header>
  );
}
