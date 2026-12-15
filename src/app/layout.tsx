import type { Metadata } from "next";
import { ReownProvider } from "@/components/reown-provider";
import "./globals.css";
import "./payments.css";

export const metadata: Metadata = {
  title: "Playline — Sports & Games",
  description: "A real-time sports and games interface demo.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><ReownProvider>{children}</ReownProvider></body>
    </html>
  );
}
