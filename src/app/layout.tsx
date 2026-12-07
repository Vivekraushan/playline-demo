import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Playline — Sports & Games",
  description: "A real-time sports and games interface demo.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
