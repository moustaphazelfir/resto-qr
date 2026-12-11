import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NOX — Bar lounge à Mâcon",
  description: "Bar lounge, tapas, braséro et brunch à Mâcon.",
};

import { AuthProvider } from "@/contexts/AuthContext";
import { SuiviNavigation } from "@/components/vitrine/navigation";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${plusJakartaSans.variable} font-sans antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-800 selection:bg-amber-100 selection:text-amber-950">
        <AuthProvider>
          <SuiviNavigation />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
