"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login");
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 rounded-full border-4 border-slate-200 border-t-[#1062FE] animate-spin"></div>
          <p className="text-sm font-semibold text-slate-500 animate-pulse">Chargement sécurisé...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // En cours de redirection
  }

  return <>{children}</>;
}
