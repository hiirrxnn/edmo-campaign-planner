import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// The font files come from npm and are served from our own build, so no request goes to a font host.
const sora = localFont({
  src: "../../node_modules/@fontsource-variable/sora/files/sora-latin-wght-normal.woff2",
  weight: "100 800",
  variable: "--font-sora",
});
const figtree = localFont({
  src: "../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2",
  weight: "300 900",
  variable: "--font-figtree",
});

export const metadata: Metadata = {
  title: { default: "EDMO 360 Campaign Planner", template: "%s | Campaign Planner" },
  description: "Turn an event brief into approved, ready-to-launch campaigns.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sora.variable} ${figtree.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
