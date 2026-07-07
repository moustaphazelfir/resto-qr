"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, BookOpen, MoreVertical, Trash2, Copy, Eye, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";

export default function MenusListPage() {
  const { restaurantId } = useAuth();
  const [menus, setMenus] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const fetchMenus = async () => {
    if (!restaurantId) {
      setIsLoading(false);
      return;
    }
    if (!hasLoadedOnce) setIsLoading(true);

    const { data } = await supabase
      .from("menus")
      .select("*, categories(count)")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });

    if (data) setMenus(data);
    setIsLoading(false);
    setHasLoadedOnce(true);
  };

  useEffect(() => {
    fetchMenus();
  }, [restaurantId]);

  const handleCreateMenu = async () => {
    if (!newTitle.trim()) return;
    if (!restaurantId) {
      alert("Votre compte n'est pas lié à un établissement. Veuillez rafraîchir la page.");
      return;
    }
    const { error } = await supabase.from("menus").insert([{
      restaurant_id: restaurantId,
      title: newTitle,
      status: "draft"
    }]);

    if (error) {
      console.error(error);
      alert("Erreur lors de la création de la carte: " + error.message);
      return;
    }

    setNewTitle("");
    setIsCreating(false);
    fetchMenus();
  };

  const handleDuplicate = async (menu: any) => {
    if (!restaurantId) return;
    // 1. Dupliquer le menu
    const { data: newMenu } = await supabase
      .from("menus")
      .insert([{ restaurant_id: restaurantId, title: `${menu.title} (Copie)`, status: "draft" }])
      .select()
      .single();

    if (newMenu) {
      // 2. Dupliquer les catégories
      const { data: cats } = await supabase
        .from("categories")
        .select("*, items(*, item_variants(*))")
        .eq("menu_id", menu.id);

      if (cats) {
        for (const cat of cats) {
          const { data: newCat } = await supabase
            .from("categories")
            .insert([{ menu_id: newMenu.id, name: cat.name, sort_order: cat.sort_order }])
            .select()
            .single();
          
          if (newCat && cat.items) {
            for (const item of cat.items) {
              const { data: newItem } = await supabase
                .from("items")
                .insert([{ category_id: newCat.id, name: item.name, description: item.description, sort_order: item.sort_order }])
                .select()
                .single();

              if (newItem && item.item_variants) {
                const variants = item.item_variants.map((v: any) => ({
                  item_id: newItem.id,
                  label: v.label,
                  price: v.price,
                  sort_order: v.sort_order,
                }));
                await supabase.from("item_variants").insert(variants);
              }
            }
          }
        }
      }
      fetchMenus();
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Supprimer cette carte et tout son contenu ? Cette action est irréversible.")) return;
    const previousMenus = [...menus];
    // Mise à jour optimiste
    setMenus(prev => prev.filter(m => m.id !== id));
    
    const { error } = await supabase.from("menus").delete().eq("id", id);
    if (error) {
      setMenus(previousMenus);
      alert("Erreur lors de la suppression de la carte: " + error.message);
    }
  };

  const handleToggleStatus = async (menu: any) => {
    const newStatus = menu.status === "published" ? "draft" : "published";
    const previousMenus = [...menus];
    // Mise à jour optimiste
    setMenus(prev => prev.map(m => m.id === menu.id ? { ...m, status: newStatus } : m));

    const { error } = await supabase.from("menus").update({ status: newStatus }).eq("id", menu.id);
    if (error) {
      setMenus(previousMenus);
      alert("Erreur lors du changement de statut: " + error.message);
    }
  };

  const statusBadge = (status: string) => {
    if (status === "published") return <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-green-100 text-green-700">Publiée</span>;
    if (status === "archived") return <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-slate-100 text-slate-500">Archivée</span>;
    return <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-700">Brouillon</span>;
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="h-8 w-8 rounded-full border-4 border-slate-200 border-t-[#1062FE] animate-spin mb-4"></div>
      <div className="text-slate-500 font-medium">Chargement de vos cartes...</div>
    </div>
  );

  return (
    <div className="max-w-5xl space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Mes Cartes</h1>
          <p className="text-sm text-slate-500 font-medium">Créez et gérez vos cartes de menu. Chaque carte peut être associée à un QR Code.</p>
        </div>
        <Button variant="primary" onClick={() => setIsCreating(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Nouvelle Carte
        </Button>
      </div>

      {isCreating && (
        <Card className="border-[#1062FE]/30 shadow-md shadow-blue-500/5">
          <CardContent className="p-5 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Nom de la carte (ex: Carte du Soir, Happy Hour...)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateMenu()}
              autoFocus
              className="flex-1 h-11 px-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1062FE]/20 focus:border-[#1062FE] transition-all"
            />
            <div className="flex gap-2">
              <Button variant="primary" onClick={handleCreateMenu}>Créer</Button>
              <Button variant="ghost" onClick={() => setIsCreating(false)}>Annuler</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {menus.length === 0 && !isCreating ? (
        <Card className="border-dashed border-2 border-slate-200 shadow-none">
          <CardContent className="flex flex-col items-center justify-center p-16 text-center">
            <div className="h-16 w-16 rounded-full bg-blue-50 flex items-center justify-center mb-4">
              <BookOpen className="h-8 w-8 text-[#1062FE]" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">Aucune carte</h3>
            <p className="text-slate-500 font-medium mb-6 max-w-sm">
              Commencez par créer votre première carte de menu.
            </p>
            <Button variant="primary" onClick={() => setIsCreating(true)}>Créer ma première carte</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {menus.map((menu) => (
            <Link key={menu.id} href={`/menus/${menu.id}`} className="block group">
              <Card className="h-full overflow-hidden border-slate-200 hover:border-[#1062FE]/30 transition-all hover:shadow-lg hover:shadow-blue-500/5">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-bold text-slate-900 truncate group-hover:text-[#1062FE] transition-colors">{menu.title}</h3>
                        {statusBadge(menu.status)}
                      </div>
                      <p className="text-xs text-slate-400 font-medium">
                        Créée le {new Date(menu.created_at).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-300 group-hover:text-[#1062FE] transition-colors shrink-0" />
                  </div>

                  <div className="flex items-center gap-3 mt-4 pt-4 border-t border-slate-100">
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleToggleStatus(menu); }}
                      className="text-xs font-semibold text-slate-500 hover:text-[#1062FE] flex items-center gap-1 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {menu.status === "published" ? "Dépublier" : "Publier"}
                    </button>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDuplicate(menu); }}
                      className="text-xs font-semibold text-slate-500 hover:text-[#1062FE] flex items-center gap-1 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Dupliquer
                    </button>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(menu.id); }}
                      className="text-xs font-semibold text-slate-500 hover:text-red-500 flex items-center gap-1 transition-colors ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Supprimer
                    </button>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
