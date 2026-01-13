import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saptarishi Guide",
  description: "Conversational guide to ancient Hindu history and wisdom",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
