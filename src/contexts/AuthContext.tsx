"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export interface Profile {
  id: string;
  user_id: string;
  restaurant_id: string | null;
  display_name: string;
  role: "owner" | "admin" | string;
  avatar_url: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  restaurantId: string | null;
  isLoading: boolean;
  /** Message lisible si le profil n'a pas pu être chargé. */
  profileError: string | null;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  restaurantId: null,
  isLoading: true,
  profileError: null,
  signOut: async () => {},
  refreshProfile: async () => {},
});

/**
 * Le rattachement compte → établissement est fait côté base, de façon
 * atomique, par la fonction `ensure_my_restaurant` (migration 00007).
 * Le navigateur ne peut plus écrire `profiles.restaurant_id` lui-même.
 */
async function loadProfile(): Promise<{ profile: Profile | null; error: string | null }> {
  const { data, error } = await supabase.rpc("ensure_my_restaurant");
  if (error) {
    console.error("ensure_my_restaurant:", error);
    return { profile: null, error: "Impossible de charger votre établissement. Réessayez dans un instant." };
  }
  return { profile: data as Profile, error: null };
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const user = session?.user ?? null;

  const refreshProfile = useCallback(async () => {
    const { profile, error } = await loadProfile();
    setProfile(profile);
    setProfileError(error);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let currentUserId: string | null = null;

    // onAuthStateChange émet INITIAL_SESSION au montage : inutile d'appeler
    // getSession() en plus (cela déclenchait deux onboardings concurrents).
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (cancelled) return;
      setSession(nextSession);
      const nextUserId = nextSession?.user.id ?? null;

      if (!nextUserId) {
        currentUserId = null;
        setProfile(null);
        setProfileError(null);
        setIsLoading(false);
        return;
      }

      // Rafraîchissement de jeton : même utilisateur, rien à recharger.
      if (nextUserId === currentUserId) return;
      currentUserId = nextUserId;

      // Ne jamais attendre un appel Supabase DANS ce callback (verrou interne
      // de supabase-js) : on le diffère au tick suivant.
      setTimeout(async () => {
        const { profile, error } = await loadProfile();
        if (cancelled || currentUserId !== nextUserId) return;
        setProfile(profile);
        setProfileError(error);
        setIsLoading(false);
      }, 0);
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        restaurantId: profile?.restaurant_id ?? null,
        isLoading,
        profileError,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
