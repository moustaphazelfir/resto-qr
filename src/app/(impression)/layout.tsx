import * as React from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { FeedbackProvider } from "@/components/ui/feedback";

export const metadata: Metadata = { robots: { index: false } };

/** Pages à imprimer de la console : même protection, sans barre latérale. */
export default function ImpressionLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <FeedbackProvider>{children}</FeedbackProvider>
    </ProtectedRoute>
  );
}
