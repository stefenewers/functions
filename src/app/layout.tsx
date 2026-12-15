import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "A day on the support desk: a simulation",
  description:
    "An unofficial simulation of a Product Engineer, Support shift at a health-data API company, built from Junction's public docs. All data is fake.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
