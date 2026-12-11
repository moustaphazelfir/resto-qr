import * as React from "react";
import { Sidebar } from "@/components/admin/Sidebar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { FeedbackProvider } from "@/components/ui/feedback";
import { carteFontClasses } from "@/lib/carte-fonts";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <FeedbackProvider>
        <div className={`flex min-h-screen flex-col bg-mist lg:flex-row ${carteFontClasses}`}>
          <Sidebar />
          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-[1180px] px-4 pb-24 pt-6 sm:px-6 md:px-10 lg:pt-12">{children}</div>
          </main>
        </div>
      </FeedbackProvider>
    </ProtectedRoute>
  );
}
