"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

interface Profile {
  id: string;
  user_id: string;
  restaurant_id: string | null;
  display_name: string;
  role: string;
  avatar_url: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  restaurantId: string | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  restaurantId: null,
  isLoading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchOrCreateProfile = async (currentUser: User) => {
    // 1. Chercher le profil existant
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", currentUser.id)
      .limit(1)
      .maybeSingle();

    if (existingProfile) {
      if (!existingProfile.restaurant_id) {
        // Tenter de lier un restaurant si manquant (suite à un RLS bloqué auparavant)
        let restoId = null;
        const { data: existingRestos } = await supabase
          .from("restaurants")
          .select("id")
          .eq("user_id", currentUser.id)
          .limit(1);

        if (existingRestos && existingRestos.length > 0) {
          restoId = existingRestos[0].id;
        } else {
          const { data: newResto, error: restoErr } = await supabase
            .from("restaurants")
            .insert([{ user_id: currentUser.id, name: "Mon Établissement" }])
            .select()
            .single();
          
          if (restoErr) {
            console.error("Erreur de création de restaurant:", restoErr);
            alert("Erreur de création de restaurant (Avez-vous exécuté 00003_fix_policies.sql ?) : " + restoErr.message);
          }
          if (newResto) restoId = newResto.id;
        }

        if (restoId) {
          const { data: updatedProfile, error: profileErr } = await supabase
            .from("profiles")
            .update({ restaurant_id: restoId })
            .eq("id", existingProfile.id)
            .select()
            .single();
          
          if (profileErr) {
            console.error("Erreur mise à jour profil:", profileErr);
            alert("Erreur mise à jour profil : " + profileErr.message);
          }
          
          if (updatedProfile) {
            setProfile(updatedProfile);
            setRestaurantId(restoId);
            return;
          }
        }
      }
      
      setProfile(existingProfile);
      setRestaurantId(existingProfile.restaurant_id);
      return;
    }

    // 2. Pas de profil → Chercher si un restaurant existe pour ce user (migration depuis v1)
    let restoId = null;
    const { data: existingRestos } = await supabase
      .from("restaurants")
      .select("id")
      .eq("user_id", currentUser.id)
      .limit(1);

    if (existingRestos && existingRestos.length > 0) {
      restoId = existingRestos[0].id;
    } else {
      // 3. Créer un nouveau restaurant
      const { data: newResto } = await supabase
        .from("restaurants")
        .insert([{ user_id: currentUser.id, name: "Mon Établissement" }])
        .select()
        .single();
      if (newResto) restoId = newResto.id;
    }

    // 4. Créer le profil
    const displayName = currentUser.email?.split("@")[0] || "Administrateur";
    const { data: newProfile } = await supabase
      .from("profiles")
      .insert([{
        user_id: currentUser.id,
        restaurant_id: restoId,
        display_name: displayName.charAt(0).toUpperCase() + displayName.slice(1),
        role: "owner"
      }])
      .select()
      .single();

    if (newProfile) {
      setProfile(newProfile);
      setRestaurantId(newProfile.restaurant_id);
    }

    // 5. S'assurer qu'un menu par défaut existe
    if (restoId) {
      const { data: menus } = await supabase
        .from("menus")
        .select("id")
        .eq("restaurant_id", restoId)
        .limit(1);
      if (!menus || menus.length === 0) {
        await supabase.from("menus").insert([{
          restaurant_id: restoId,
          title: "Carte Principale",
          status: "published"
        }]);
      }
    }
  };

  const refreshProfile = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();
    if (data) {
      setProfile(data);
      setRestaurantId(data.restaurant_id);
    }
  };

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        await fetchOrCreateProfile(currentUser);
      }
      setIsLoading(false);
    };

    init();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        const currentUser = session?.user || null;
        setUser(currentUser);
        if (currentUser) {
          await fetchOrCreateProfile(currentUser);
        } else {
          setProfile(null);
          setRestaurantId(null);
        }
        setIsLoading(false);
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, restaurantId, isLoading, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
