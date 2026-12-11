"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, Copy, Globe, GlobeLock, Plus, QrCode, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { dateFr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { useFeedback } from "@/components/ui/feedback";
import { EmptyState, PageHeader, PageSkeleton, StatusBadge } from "@/components/ui/page";

interface MenuRow {
  id: string;
  title: string;
  status: "draft" | "published" | "archived";
  created_at: string;
  updated_at: string;
  categories: { id: string; items: { count: number }[] }[];
  qr_codes: { count: number }[];
}

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

export default function MenusListPage() {
  const { restaurantId } = useAuth();
  const { toast, confirm } = useFeedback();

  const [menus, setMenus] = useState<MenuRow[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);

  const fetchMenus = useCallback(async () => {
    if (!restaurantId) return;
    const { data, error } = await supabase
      .from("menus")
      .select("id, title, status, created_at, updated_at, categories(id, items(count)), qr_codes(count)")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });
    if (error) {
      toast("Impossible de charger les cartes. Vérifiez votre connexion.", "error");
      setMenus([]);
      return;
    }
    setMenus((data ?? []) as MenuRow[]);
  }, [restaurantId, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    fetchMenus();
  }, [fetchMenus]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || !restaurantId) return;
    setCreating(true);
    const { data, error } = await supabase
      .from("menus")
      .insert({ restaurant_id: restaurantId, title, status: "draft" })
      .select("id")
      .single();
    setCreating(false);
    if (error || !data) {
      toast("La carte n'a pas été créée. Réessayez.", "error");
      return;
    }
    setCreateOpen(false);
    setNewTitle("");
    toast(`« ${title} » créée en brouillon.`);
    fetchMenus();
  };

  const handleDuplicate = async (menu: MenuRow) => {
    setBusyId(menu.id);
    const { error } = await supabase.rpc("duplicate_menu", { p_menu_id: menu.id });
    setBusyId(null);
    if (error) {
      toast("La duplication a échoué. Aucune copie n'a été créée.", "error");
      return;
    }
    toast(`« ${menu.title} » dupliquée en brouillon.`);
    fetchMenus();
  };

  const handleToggleStatus = async (menu: MenuRow) => {
    const next = menu.status === "published" ? "draft" : "published";
    if (next === "draft" && menu.qr_codes[0]?.count) {
      const ok = await confirm({
        title: "Mettre cette carte hors ligne ?",
        description: `${pluriel(menu.qr_codes[0].count, "QR code imprimé mène", "QR codes imprimés mènent")} à cette carte. Vos clients verront une page « carte indisponible » jusqu'à sa remise en ligne.`,
        confirmLabel: "Mettre hors ligne",
        danger: true,
      });
      if (!ok) return;
    }
    const previous = menus;
    setMenus((all) => all?.map((m) => (m.id === menu.id ? { ...m, status: next } : m)) ?? null);
    const { error } = await supabase.from("menus").update({ status: next }).eq("id", menu.id);
    if (error) {
      setMenus(previous);
      toast("Le statut n'a pas pu être modifié.", "error");
      return;
    }
    toast(next === "published" ? `« ${menu.title} » est en ligne.` : `« ${menu.title} » est hors ligne.`);
  };

  const handleDelete = async (menu: MenuRow) => {
    const qr = menu.qr_codes[0]?.count ?? 0;
    const ok = await confirm({
      title: `Supprimer « ${menu.title} » ?`,
      description:
        "Catégories, articles et prix seront définitivement effacés." +
        (qr ? ` ${pluriel(qr, "QR code lié sera supprimé", "QR codes liés seront supprimés")} : ${qr > 1 ? "ils ne fonctionneront" : "il ne fonctionnera"} plus.` : ""),
      confirmLabel: "Supprimer la carte",
      danger: true,
    });
    if (!ok) return;
    const previous = menus;
    setMenus((all) => all?.filter((m) => m.id !== menu.id) ?? null);
    const { error } = await supabase.from("menus").delete().eq("id", menu.id);
    if (error) {
      setMenus(previous);
      toast("La suppression a échoué.", "error");
      return;
    }
    toast(`« ${menu.title} » supprimée.`);
  };

  if (menus === null) return <PageSkeleton label="Chargement des cartes" />;

  return (
    <>
      <PageHeader
        title="Cartes"
        description="Chaque carte peut être reliée à un ou plusieurs QR codes. Seules les cartes en ligne sont visibles par vos clients."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus /> Nouvelle carte
          </Button>
        }
      />

      {menus.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Aucune carte pour l'instant"
          description="Créez votre première carte : boissons, carte du soir, brunch…"
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> Créer une carte
            </Button>
          }
        />
      ) : (
        <ul className="overflow-hidden rounded-[1.5rem] border border-line bg-white shadow-soft">
          {menus.map((menu) => {
            const nbCats = menu.categories.length;
            const nbItems = menu.categories.reduce((s, c) => s + (c.items[0]?.count ?? 0), 0);
            const nbQr = menu.qr_codes[0]?.count ?? 0;
            const published = menu.status === "published";
            return (
              <li key={menu.id} className="group relative border-b border-line last:border-b-0">
                <div className="flex flex-col gap-4 px-5 py-5 transition-colors hover:bg-mist/70 sm:flex-row sm:items-center sm:px-6">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <span
                      className={`hidden size-11 shrink-0 place-items-center rounded-2xl sm:grid ${
                        published ? "bg-glacier text-primary" : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      <BookOpen className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          href={`/menus/${menu.id}`}
                          className="truncate text-[17px] font-bold tracking-tight text-slate-950 after:absolute after:inset-0 after:content-[''] group-hover:text-primary"
                        >
                          {menu.title}
                        </Link>
                        <StatusBadge status={menu.status} />
                      </div>
                      <p className="mt-1 text-[13px] font-medium text-slate-500">
                        {pluriel(nbCats, "catégorie", "catégories")} · {pluriel(nbItems, "article", "articles")}
                        {nbQr > 0 && (
                          <>
                            {" · "}
                            <span className="inline-flex items-center gap-1">
                              <QrCode className="size-3.5" /> {nbQr}
                            </span>
                          </>
                        )}
                        <span className="hidden md:inline"> · modifiée le {dateFr(menu.updated_at)}</span>
                      </p>
                    </div>
                  </div>

                  {/* Actions au-dessus du lien qui couvre la ligne */}
                  <div className="relative z-10 flex items-center gap-1 sm:opacity-70 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <Button variant="ghost" size="sm" onClick={() => handleToggleStatus(menu)}>
                      {published ? <GlobeLock /> : <Globe />}
                      {published ? "Mettre hors ligne" : "Mettre en ligne"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDuplicate(menu)}
                      loading={busyId === menu.id}
                      aria-label={`Dupliquer ${menu.title}`}
                      title="Dupliquer"
                    >
                      {busyId !== menu.id && <Copy />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDelete(menu)}
                      className="hover:bg-red-50 hover:text-red-600"
                      aria-label={`Supprimer ${menu.title}`}
                      title="Supprimer"
                    >
                      <Trash2 />
                    </Button>
                    <ChevronRight className="ml-1 hidden size-5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary sm:block" />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouvelle carte"
        description="Elle sera créée en brouillon : rien n'est visible par vos clients avant la mise en ligne."
        busy={creating}
      >
        <form onSubmit={handleCreate} className="space-y-5">
          <Field label="Nom de la carte" htmlFor="menu-title">
            <Input
              id="menu-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Carte des boissons, Carte du soir, Brunch…"
              maxLength={80}
              autoFocus
              required
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              Annuler
            </Button>
            <Button type="submit" loading={creating} disabled={!newTitle.trim()}>
              Créer la carte
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
