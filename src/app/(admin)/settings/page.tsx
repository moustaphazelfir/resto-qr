"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Save, Building2, User } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export default function SettingsPage() {
  const { restaurantId, profile, refreshProfile } = useAuth();
  const [restaurantName, setRestaurantName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      if (!restaurantId || !profile) {
        setIsLoading(false);
        return;
      }
      if (!hasLoadedOnce) setIsLoading(true);

      const { data: resto } = await supabase.from("restaurants").select("*").eq("id", restaurantId).single();
      if (resto) {
        setRestaurantName(resto.name || "");
        setAddress(resto.address || "");
        setPhone(resto.phone || "");
      }
      setDisplayName(profile.display_name || "");
      setIsLoading(false);
      setHasLoadedOnce(true);
    };
    fetchSettings();
  }, [restaurantId, profile]);

  const handleSave = async () => {
    setIsSaving(true);
    setSaved(false);

    await supabase.from("restaurants").update({
      name: restaurantName, address, phone
    }).eq("id", restaurantId);

    if (profile) {
      await supabase.from("profiles").update({
        display_name: displayName
      }).eq("id", profile.id);
      await refreshProfile();
    }

    setIsSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="h-8 w-8 rounded-full border-4 border-slate-200 border-t-[#1062FE] animate-spin mb-4"></div>
      <div className="text-slate-500 font-medium">Chargement des paramètres...</div>
    </div>
  );

  return (
    <div className="max-w-2xl space-y-8 animate-in fade-in duration-500 pb-20">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Paramètres</h1>
        <p className="text-sm text-slate-500 font-medium">Modifiez les informations de votre établissement et de votre profil.</p>
      </div>

      {/* Restaurant Info */}
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-[#1062FE]" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Établissement</h2>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">Nom de l'établissement</label>
            <input type="text" value={restaurantName} onChange={e => setRestaurantName(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#1062FE] focus:ring-1 focus:ring-[#1062FE]" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">Adresse</label>
            <input type="text" value={address} onChange={e => setAddress(e.target.value)} placeholder="12 Rue de la Paix, 75002 Paris"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#1062FE] focus:ring-1 focus:ring-[#1062FE]" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">Téléphone</label>
            <input type="text" value={phone} onChange={e => setPhone(e.target.value)} placeholder="01 23 45 67 89"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#1062FE] focus:ring-1 focus:ring-[#1062FE]" />
          </div>
        </CardContent>
      </Card>

      {/* Profile */}
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center">
              <User className="w-5 h-5 text-[#1062FE]" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Mon Profil</h2>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">Nom affiché</label>
            <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Jean Dupont"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#1062FE] focus:ring-1 focus:ring-[#1062FE]" />
            <p className="text-xs text-slate-400">Ce nom sera affiché dans la barre latérale.</p>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-4">
        <Button variant="primary" onClick={handleSave} disabled={isSaving}>
          <Save className="w-4 h-4 mr-2" />
          {isSaving ? "Sauvegarde..." : "Enregistrer les modifications"}
        </Button>
        {saved && <span className="text-sm font-semibold text-green-600 animate-in fade-in">✓ Sauvegardé !</span>}
      </div>
    </div>
  );
}
