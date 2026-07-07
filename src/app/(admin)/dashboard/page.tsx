"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, QrCode, Eye, ArrowRight, TrendingUp, Layers, BarChart3 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import Link from "next/link";

export default function DashboardPage() {
  const { profile, restaurantId } = useAuth();
  const [restaurant, setRestaurant] = useState<any>(null);
  const [stats, setStats] = useState({ menus: 0, categories: 0, items: 0, qrCodes: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  useEffect(() => {
    const fetchDashboard = async () => {
      if (!restaurantId) {
        setIsLoading(false);
        return;
      }
      if (!hasLoadedOnce) setIsLoading(true);

      const { data: resto } = await supabase.from("restaurants").select("*").eq("id", restaurantId).single();
      if (resto) setRestaurant(resto);

      const [menuRes, qrRes] = await Promise.all([
        supabase.from("menus").select("id, categories(id, items(id))").eq("restaurant_id", restaurantId),
        supabase.from("qr_codes").select("id").eq("restaurant_id", restaurantId)
      ]);

      let catCount = 0, itemCount = 0;
      if (menuRes.data) {
        menuRes.data.forEach((m: any) => {
          if (m.categories) {
            catCount += m.categories.length;
            m.categories.forEach((c: any) => { if (c.items) itemCount += c.items.length; });
          }
        });
      }

      setStats({
        menus: menuRes.data?.length || 0,
        categories: catCount,
        items: itemCount,
        qrCodes: qrRes.data?.length || 0
      });

      setIsLoading(false);
      setHasLoadedOnce(true);
    };
    fetchDashboard();
  }, [restaurantId]);

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="h-8 w-8 rounded-full border-4 border-slate-200 border-t-[#1062FE] animate-spin mb-4"></div>
      <div className="text-slate-500 font-medium">Chargement de votre espace...</div>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 ease-out pb-20">
      {/* Welcome Banner */}
      <div className="rounded-[1.5rem] bg-gradient-to-br from-[#1062FE]/5 via-blue-50 to-indigo-50/50 border border-blue-100/60 p-8">
        <h1 className="text-3xl font-extrabold text-slate-900 mb-2">
          Bonjour, {profile?.display_name || "Admin"} 👋
        </h1>
        <p className="text-slate-600 font-medium max-w-xl mb-6">
          Bienvenue sur le tableau de bord de <span className="font-bold text-slate-900">{restaurant?.name || "votre établissement"}</span>. Voici un résumé de votre activité.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/menus">
            <Button variant="primary">
              <BookOpen className="w-4 h-4 mr-2" /> Gérer mes cartes
            </Button>
          </Link>
          <Link href="/qrcodes">
            <Button variant="outline" className="bg-white">
              <QrCode className="w-4 h-4 mr-2" /> QR Codes
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Cartes", value: stats.menus, icon: BookOpen, color: "text-[#1062FE]", bg: "bg-blue-50" },
          { label: "Catégories", value: stats.categories, icon: Layers, color: "text-indigo-600", bg: "bg-indigo-50" },
          { label: "Plats / Boissons", value: stats.items, icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "QR Codes", value: stats.qrCodes, icon: QrCode, color: "text-amber-600", bg: "bg-amber-50" },
        ].map((stat) => (
          <Card key={stat.label} className="hover:shadow-none hover:scale-100 border-slate-200">
            <CardContent className="p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className={`h-10 w-10 rounded-xl ${stat.bg} flex items-center justify-center`}>
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-slate-900">{stat.value}</p>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-1">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid md:grid-cols-2 gap-5">
        <Link href="/menus" className="block group">
          <Card className="h-full hover:border-[#1062FE]/30 transition-all hover:shadow-lg hover:shadow-blue-500/5">
            <CardContent className="p-6 flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                <BookOpen className="h-6 w-6 text-[#1062FE]" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-bold text-slate-900 mb-1 group-hover:text-[#1062FE] transition-colors">Créer une nouvelle carte</h3>
                <p className="text-sm text-slate-500 font-medium">
                  Carte du Soir, Happy Hour, Brunch... créez autant de cartes que vous voulez.
                </p>
              </div>
              <ArrowRight className="h-5 w-5 text-slate-300 group-hover:text-[#1062FE] transition-colors shrink-0 mt-1" />
            </CardContent>
          </Card>
        </Link>
        <Link href="/qrcodes" className="block group">
          <Card className="h-full hover:border-[#1062FE]/30 transition-all hover:shadow-lg hover:shadow-blue-500/5">
            <CardContent className="p-6 flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                <QrCode className="h-6 w-6 text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-bold text-slate-900 mb-1 group-hover:text-[#1062FE] transition-colors">Générer un QR Code</h3>
                <p className="text-sm text-slate-500 font-medium">
                  Liez un QR code à l'une de vos cartes et imprimez-le pour vos tables.
                </p>
              </div>
              <ArrowRight className="h-5 w-5 text-slate-300 group-hover:text-[#1062FE] transition-colors shrink-0 mt-1" />
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
