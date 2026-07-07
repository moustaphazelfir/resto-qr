import * as React from "react";
import { Sidebar } from "@/components/admin/Sidebar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute>
      <div className="flex min-h-screen flex-col lg:flex-row bg-slate-50">
        <Sidebar />
        <main className="flex-1 w-full flex flex-col h-screen overflow-y-auto">
          <div className="p-4 md:p-8 xl:p-12 w-full max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}
