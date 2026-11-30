import type { Metadata } from "next";
import "./globals.css";
import { Preferences } from "@/components/Preferences";

export const metadata: Metadata = {
  title: "Гэрээ шалгагч",
  description: "Түрээсийн болон хөдөлмөрийн гэрээг AI-аар шинжилж, хуульч баталгаажуулна",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="mn" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="antialiased"><Preferences>{children}</Preferences></body>
    </html>
  );
}


