import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PartPing — Urgent Industrial Spare Parts | Nagpur MIDC & MIHAN",
  description:
    "Two-sided urgent spare-parts marketplace connecting factories and repair shops across Nagpur MIDC and MIHAN.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
