import type { Metadata } from "next";
import "./globals.css";
import { Preferences } from "@/components/Preferences";
import { AuthSession } from "@/components/AuthSession";

export const metadata: Metadata = {
  title: "Lease Lens",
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
      <body className="antialiased"><Preferences><AuthSession url={process.env.SUPABASE_URL} publicKey={process.env.SUPABASE_PUBLISHABLE_KEY}>{children}</AuthSession></Preferences></body>
    </html>
  );
}


