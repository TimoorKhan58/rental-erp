import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { APPLICATION } from "@/constants/application";
import { AppProviders } from "@/providers";
import { BrandingBoot } from "@/features/branding/branding-boot";
import { cn } from "@/lib/utils";
import "./globals.css";
import "@/styles/tokens.css";

const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
  preload: true,
  adjustFontFallback: true,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: APPLICATION.name,
    template: `%s · ${APPLICATION.shortName}`,
  },
  description: "Enterprise rental management system for multi-market operations",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full antialiased", hankenGrotesk.variable)}
    >
      <body className="min-h-full flex flex-col font-sans">
        <AppProviders>
          <BrandingBoot>{children}</BrandingBoot>
        </AppProviders>
      </body>
    </html>
  );
}
