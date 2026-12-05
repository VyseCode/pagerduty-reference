import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PagerDuty Reference · Incident Operations",
  description: "A local, synthetic PagerDuty-inspired incident response workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
