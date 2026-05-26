import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "English Verb Memorizer",
  description: "Website penghafalan kosa kata verb bahasa Inggris",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
