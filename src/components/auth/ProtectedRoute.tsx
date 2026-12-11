"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

/**
 * Garde côté navigateur : confort d'usage uniquement. La vraie protection des
 * données est assurée par les policies RLS de Supabase (migration 00007).
 */
export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading, profileError, refreshProfile } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) router.replace("/login");
  }, [user, isLoading, router]);

  if (isLoading || !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-mist" role="status" aria-label="Chargement">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (profileError) {
    return (
      <div className="grid min-h-screen place-items-center bg-mist p-6">
        <div className="max-w-sm text-center">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-red-50 text-red-600">
            <AlertTriangle className="size-6" />
          </div>
          <p className="font-semibold text-slate-900">{profileError}</p>
          <Button className="mt-5" variant="secondary" onClick={() => refreshProfile()}>
            Réessayer
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
