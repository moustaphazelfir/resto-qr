"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Globe,
  GlobeLock,
  GripVertical,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { parsePrix, prixFr } from "@/lib/format";
import { publicMenuUrl } from "@/lib/qr";
import { toCarteCategories, type RawCategory } from "@/lib/carte";
import { cn } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useFeedback } from "@/components/ui/feedback";
import { EmptyState, PageHeader, PageSkeleton, StatusBadge } from "@/components/ui/page";
import { CartePreview } from "@/components/admin/CartePreview";
import type { Restaurant } from "@/app/m/[shortCode]/types";

/* -------------------------------------------------------------------------- */

interface Variant {
  id: string;
  label: string;
  price: number;
  sort_order: number;
}
interface Item {
  id: string;
  name: string;
  description: string | null;
  is_available: boolean;
  sort_order: number;
  item_variants: Variant[];
}
interface Category {
  id: string;
  menu_id: string;
  name: string;
  sort_order: number;
  items: Item[];
}
interface Menu {
  id: string;
  title: string;
  status: "draft" | "published" | "archived";
}
interface VariantDraft {
  key: number;
  label: string;
  price: string;
}

const byOrder = (a: { sort_order: number | null }, b: { sort_order: number | null }) =>
  (a.sort_order ?? 0) - (b.sort_order ?? 0);

const isSilentLabel = (label: string) => !label.trim() || label.trim().toLowerCase() === "standard";

/* -------------------------------------------------------------------------- */

export default function MenuEditorPage() {
  const { menuId } = useParams<{ menuId: string }>();
  const { restaurantId } = useAuth();
  const { toast, confirm } = useFeedback();

  const [menu, setMenu] = useState<Menu | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant>({ name: null, address: null, phone: null });
  const [shortCode, setShortCode] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "missing">("loading");

  // Catégories
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");

  // Fenêtre article
  const [itemDialog, setItemDialog] = useState<{ categoryId: string; item: Item | null } | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [itemErrors, setItemErrors] = useState<{ name?: string; prices?: string }>({});
  const [savingItem, setSavingItem] = useState(false);
  const variantKey = useRef(0);

  const [previewOpen, setPreviewOpen] = useState(false);

  /* ------------------------------ Chargement ------------------------------ */

  const fetchMenuData = useCallback(async () => {
    if (!menuId || !restaurantId) return;
    const [menuRes, catsRes, restoRes, qrRes] = await Promise.all([
      supabase.from("menus").select("id, title, status").eq("id", menuId).maybeSingle(),
      supabase
        .from("categories")
        .select(
          "id, menu_id, name, sort_order, items (id, name, description, is_available, sort_order, item_variants (id, label, price, sort_order))"
        )
        .eq("menu_id", menuId),
      supabase.from("restaurants").select("name, address, phone, theme_config").eq("id", restaurantId).maybeSingle(),
      supabase
        .from("qr_codes")
        .select("short_code")
        .eq("menu_id", menuId)
        .eq("active", true)
        .order("created_at")
        .limit(1),
    ]);

    if (!menuRes.data) {
      setLoadState("missing");
      return;
    }
    setMenu(menuRes.data as Menu);
    setShortCode(qrRes.data?.[0]?.short_code ?? null);
    if (restoRes.data) {
      const r = restoRes.data;
      setRestaurant({
        name: r.name,
        address: r.address,
        phone: r.phone,
        tagline: (r.theme_config as { tagline?: string } | null)?.tagline ?? null,
      });
    }
    setCategories(
      ((catsRes.data ?? []) as Category[]).sort(byOrder).map((c) => ({
        ...c,
        items: [...(c.items ?? [])].sort(byOrder).map((i) => ({
          ...i,
          is_available: i.is_available !== false,
          item_variants: [...(i.item_variants ?? [])].sort(byOrder).map((v) => ({ ...v, price: Number(v.price) })),
        })),
      }))
    );
    setLoadState("ready");
  }, [menuId, restaurantId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    fetchMenuData();
  }, [fetchMenuData]);

  const preview = useMemo(
    () => toCarteCategories(categories as unknown as RawCategory[]),
    [categories]
  );
  const itemCount = categories.reduce((n, c) => n + c.items.length, 0);

  /* -------------------------------- Statut -------------------------------- */

  const toggleStatus = async () => {
    if (!menu) return;
    const next = menu.status === "published" ? "draft" : "published";
    if (next === "draft" && shortCode) {
      const ok = await confirm({
        title: "Mettre cette carte hors ligne ?",
        description: "Les QR codes liés afficheront « carte indisponible » jusqu'à sa remise en ligne.",
        confirmLabel: "Mettre hors ligne",
        danger: true,
      });
      if (!ok) return;
    }
    setMenu({ ...menu, status: next });
    const { error } = await supabase.from("menus").update({ status: next }).eq("id", menu.id);
    if (error) {
      setMenu(menu);
      toast("Le statut n'a pas pu être modifié.", "error");
      return;
    }
    toast(next === "published" ? "Carte en ligne. Vos clients la voient dans la minute." : "Carte hors ligne.");
  };

  /* ------------------------------ Catégories ------------------------------ */

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCategoryName.trim();
    if (!name) return;
    const { data, error } = await supabase
      .from("categories")
      .insert({ menu_id: menuId, name, sort_order: categories.length })
      .select("id, menu_id, name, sort_order")
      .single();
    if (error || !data) {
      toast("La catégorie n'a pas été ajoutée.", "error");
      return;
    }
    setCategories((all) => [...all, { ...(data as Omit<Category, "items">), items: [] }]);
    setNewCategoryName("");
    setAddingCategory(false);
    toast(`Catégorie « ${name} » ajoutée.`);
  };

  const startRename = (cat: Category) => {
    setEditingCategoryId(cat.id);
    setEditingCategoryName(cat.name);
  };

  const saveRename = async (cat: Category) => {
    const name = editingCategoryName.trim();
    setEditingCategoryId(null);
    if (!name || name === cat.name) return;
    setCategories((all) => all.map((c) => (c.id === cat.id ? { ...c, name } : c)));
    const { error } = await supabase.from("categories").update({ name }).eq("id", cat.id);
    if (error) {
      setCategories((all) => all.map((c) => (c.id === cat.id ? { ...c, name: cat.name } : c)));
      toast("Le nouveau nom n'a pas été enregistré.", "error");
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    const ok = await confirm({
      title: `Supprimer « ${cat.name} » ?`,
      description:
        cat.items.length > 0
          ? `Ses ${cat.items.length} article${cat.items.length > 1 ? "s" : ""} et leurs prix seront supprimés définitivement.`
          : "Cette catégorie est vide.",
      confirmLabel: "Supprimer la catégorie",
      danger: true,
    });
    if (!ok) return;
    const previous = categories;
    setCategories((all) => all.filter((c) => c.id !== cat.id));
    const { error } = await supabase.from("categories").delete().eq("id", cat.id);
    if (error) {
      setCategories(previous);
      toast("La suppression a échoué.", "error");
      return;
    }
    toast(`Catégorie « ${cat.name} » supprimée.`);
  };

  const onDragEnd = async (result: DropResult) => {
    if (!result.destination || result.source.index === result.destination.index) return;
    const previous = categories;
    const next = [...categories];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    setCategories(next.map((c, i) => ({ ...c, sort_order: i })));
    const { error } = await supabase.rpc("reorder_categories", {
      p_menu_id: menuId,
      p_ids: next.map((c) => c.id),
    });
    if (error) {
      setCategories(previous);
      toast("Le nouvel ordre n'a pas été enregistré.", "error");
    }
  };

  /* -------------------------------- Articles ------------------------------- */

  const newVariant = (label = "", price = ""): VariantDraft => ({ key: ++variantKey.current, label, price });

  const openItemDialog = (categoryId: string, item: Item | null = null) => {
    setItemDialog({ categoryId, item });
    setItemErrors({});
    setItemName(item?.name ?? "");
    setItemDescription(item?.description ?? "");
    setVariants(
      item && item.item_variants.length > 0
        ? item.item_variants.map((v) =>
            newVariant(isSilentLabel(v.label) ? "" : v.label, v.price.toFixed(2).replace(".", ","))
          )
        : [newVariant()]
    );
  };

  const updateVariant = (key: number, field: "label" | "price", value: string) =>
    setVariants((all) => all.map((v) => (v.key === key ? { ...v, [field]: value } : v)));

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemDialog) return;

    const errors: typeof itemErrors = {};
    if (!itemName.trim()) errors.name = "Donnez un nom à l'article.";
    const parsed = variants.map((v) => ({ label: v.label.trim(), price: parsePrix(v.price) }));
    if (parsed.some((v) => v.price === null)) errors.prices = "Chaque format doit avoir un prix valide, par exemple 3,50.";
    else if (parsed.length > 1 && parsed.some((v) => !v.label))
      errors.prices = "Avec plusieurs prix, nommez chaque format (25 cl, 50 cl, Bouteille…).";
    setItemErrors(errors);
    if (errors.name || errors.prices) return;

    setSavingItem(true);
    const { error } = await supabase.rpc("save_item", {
      p_item_id: itemDialog.item?.id ?? null,
      p_category_id: itemDialog.categoryId,
      p_name: itemName.trim(),
      p_description: itemDescription.trim(),
      p_variants: parsed.map((v) => ({ label: v.label || "Standard", price: v.price })),
    });
    setSavingItem(false);

    if (error) {
      toast("L'article n'a pas été enregistré. Rien n'a été modifié.", "error");
      return;
    }
    toast(itemDialog.item ? `« ${itemName.trim()} » mis à jour.` : `« ${itemName.trim()} » ajouté.`);
    setItemDialog(null);
    fetchMenuData();
  };

  const handleDeleteItem = async (item: Item) => {
    const ok = await confirm({
      title: `Supprimer « ${item.name} » ?`,
      description: "L'article et tous ses prix seront retirés de la carte.",
      confirmLabel: "Supprimer l'article",
      danger: true,
    });
    if (!ok) return;
    const previous = categories;
    setCategories((all) => all.map((c) => ({ ...c, items: c.items.filter((i) => i.id !== item.id) })));
    const { error } = await supabase.from("items").delete().eq("id", item.id);
    if (error) {
      setCategories(previous);
      toast("La suppression a échoué.", "error");
      return;
    }
    toast(`« ${item.name} » supprimé.`);
  };

  const toggleAvailability = async (item: Item) => {
    const next = !item.is_available;
    const apply = (value: boolean) =>
      setCategories((all) =>
        all.map((c) => ({ ...c, items: c.items.map((i) => (i.id === item.id ? { ...i, is_available: value } : i)) }))
      );
    apply(next);
    const { error } = await supabase.from("items").update({ is_available: next }).eq("id", item.id);
    if (error) {
      apply(!next);
      toast("La disponibilité n'a pas été modifiée.", "error");
      return;
    }
    toast(next ? `« ${item.name} » de nouveau disponible.` : `« ${item.name} » affiché comme épuisé.`);
  };

  /* --------------------------------- Rendu --------------------------------- */

  if (loadState === "loading") return <PageSkeleton label="Chargement de la carte" />;
  if (loadState === "missing" || !menu)
    return (
      <EmptyState
        icon={X}
        title="Carte introuvable"
        description="Elle a peut-être été supprimée, ou elle appartient à un autre établissement."
        action={
          <Link href="/menus" className={buttonClasses("secondary")}>
            <ArrowLeft /> Retour aux cartes
          </Link>
        }
      />
    );

  const published = menu.status === "published";

  return (
    <>
      <PageHeader
        back={
          <Link
            href="/menus"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-4" /> Cartes
          </Link>
        }
        title={menu.title}
        meta={<StatusBadge status={menu.status} />}
        description={`${categories.length} catégorie${categories.length > 1 ? "s" : ""}, ${itemCount} article${itemCount > 1 ? "s" : ""}. Les modifications sont enregistrées immédiatement.`}
        actions={
          <>
            <Button variant="secondary" className="xl:hidden" onClick={() => setPreviewOpen(true)}>
              <Smartphone /> Aperçu
            </Button>
            {published && shortCode && (
              <a
                href={publicMenuUrl(shortCode)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses("secondary")}
              >
                <ExternalLink /> Voir en ligne
              </a>
            )}
            <Button variant={published ? "secondary" : "primary"} onClick={toggleStatus}>
              {published ? <GlobeLock /> : <Globe />}
              {published ? "Mettre hors ligne" : "Mettre en ligne"}
            </Button>
          </>
        }
      />

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* ------------------------------ Édition ------------------------------ */}
        <div className="min-w-0 space-y-5">
          {categories.length === 0 && !addingCategory ? (
            <EmptyState
              icon={Plus}
              title="Cette carte est vide"
              description="Commencez par une catégorie, par exemple « Bières pression » ou « Cocktails »."
              action={
                <Button onClick={() => setAddingCategory(true)}>
                  <Plus /> Ajouter une catégorie
                </Button>
              }
            />
          ) : (
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="categories">
                {(dropProvided) => (
                  <div ref={dropProvided.innerRef} {...dropProvided.droppableProps} className="space-y-5">
                    {categories.map((cat, index) => (
                      <Draggable key={cat.id} draggableId={cat.id} index={index}>
                        {(provided, snapshot) => (
                          <section
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            aria-label={cat.name}
                            className={cn(
                              "overflow-hidden rounded-[1.5rem] border bg-white transition-shadow",
                              snapshot.isDragging ? "border-primary/40 shadow-pop" : "border-line shadow-soft"
                            )}
                          >
                            {/* En-tête de catégorie */}
                            <div className="group/cat flex items-center gap-2 border-b border-line py-3 pl-2 pr-3 sm:pl-3">
                              <span
                                {...provided.dragHandleProps}
                                aria-label={`Déplacer ${cat.name}`}
                                className="cursor-grab rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing"
                              >
                                <GripVertical className="size-5" />
                              </span>

                              {editingCategoryId === cat.id ? (
                                <form
                                  className="flex flex-1 items-center gap-2"
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    saveRename(cat);
                                  }}
                                >
                                  <Input
                                    value={editingCategoryName}
                                    onChange={(e) => setEditingCategoryName(e.target.value)}
                                    onKeyDown={(e) => e.key === "Escape" && setEditingCategoryId(null)}
                                    aria-label="Nom de la catégorie"
                                    className="h-9 max-w-sm text-base font-bold"
                                    autoFocus
                                  />
                                  <Button type="submit" size="icon-sm" aria-label="Enregistrer le nom">
                                    <Check />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => setEditingCategoryId(null)}
                                    aria-label="Annuler"
                                  >
                                    <X />
                                  </Button>
                                </form>
                              ) : (
                                <div className="flex min-w-0 flex-1 items-center gap-1">
                                  <h2
                                    className="cursor-text truncate text-[17px] font-bold tracking-tight text-slate-950"
                                    onDoubleClick={() => startRename(cat)}
                                    title="Double-cliquez pour renommer"
                                  >
                                    {cat.name}
                                  </h2>
                                  <span className="ml-1 text-sm font-semibold text-slate-400 tabular">
                                    {cat.items.length}
                                  </span>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => startRename(cat)}
                                    aria-label={`Renommer ${cat.name}`}
                                    className="text-slate-400 opacity-0 focus-visible:opacity-100 group-hover/cat:opacity-100"
                                  >
                                    <Pencil />
                                  </Button>
                                </div>
                              )}

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openItemDialog(cat.id)}
                                className="text-primary hover:bg-primary-soft hover:text-primary"
                              >
                                <Plus /> <span className="hidden sm:inline">Ajouter un article</span>
                                <span className="sm:hidden">Article</span>
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => handleDeleteCategory(cat)}
                                aria-label={`Supprimer la catégorie ${cat.name}`}
                                className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 />
                              </Button>
                            </div>

                            {/* Articles */}
                            {cat.items.length === 0 ? (
                              <button
                                type="button"
                                onClick={() => openItemDialog(cat.id)}
                                className="flex w-full items-center justify-center gap-2 py-8 text-sm font-semibold text-slate-400 transition-colors hover:bg-mist hover:text-primary"
                              >
                                <Plus className="size-4" /> Ajouter le premier article
                              </button>
                            ) : (
                              <ul className="divide-y divide-line">
                                {cat.items.map((item) => (
                                  <li
                                    key={item.id}
                                    className="group/item flex gap-4 px-4 py-3.5 transition-colors hover:bg-mist/70 sm:px-5"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => openItemDialog(cat.id, item)}
                                      className="min-w-0 flex-1 text-left"
                                    >
                                      <span className="flex items-center gap-2">
                                        <span
                                          className={cn(
                                            "truncate font-semibold",
                                            item.is_available ? "text-slate-900" : "text-slate-400 line-through decoration-slate-300"
                                          )}
                                        >
                                          {item.name}
                                        </span>
                                        {!item.is_available && (
                                          <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                                            Épuisé
                                          </span>
                                        )}
                                      </span>
                                      {item.description && (
                                        <span className="mt-0.5 line-clamp-1 block text-sm font-medium text-slate-500">
                                          {item.description}
                                        </span>
                                      )}
                                    </button>

                                    <div className="flex shrink-0 flex-col items-end justify-center gap-1">
                                      {item.item_variants.map((v) => (
                                        <span key={v.id} className="flex items-baseline gap-2 whitespace-nowrap text-sm">
                                          {!isSilentLabel(v.label) && (
                                            <span className="font-medium text-slate-500">{v.label}</span>
                                          )}
                                          <span className="font-bold text-slate-950 tabular">{prixFr(v.price)}</span>
                                        </span>
                                      ))}
                                    </div>

                                    <div className="flex shrink-0 items-center gap-0.5 self-center sm:opacity-0 sm:transition-opacity sm:focus-within:opacity-100 sm:group-hover/item:opacity-100">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => toggleAvailability(item)}
                                        aria-pressed={!item.is_available}
                                        className="hidden text-slate-500 md:inline-flex"
                                      >
                                        {item.is_available ? "Épuisé" : "Disponible"}
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => openItemDialog(cat.id, item)}
                                        aria-label={`Modifier ${item.name}`}
                                        className="text-slate-400"
                                      >
                                        <Pencil />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => handleDeleteItem(item)}
                                        aria-label={`Supprimer ${item.name}`}
                                        className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                                      >
                                        <Trash2 />
                                      </Button>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </section>
                        )}
                      </Draggable>
                    ))}
                    {dropProvided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          )}

          {/* Ajout de catégorie : en ligne, en bas de liste */}
          {addingCategory ? (
            <form
              onSubmit={handleAddCategory}
              className="flex flex-col gap-2 rounded-[1.5rem] border border-primary/30 bg-white p-3 shadow-lift sm:flex-row"
            >
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setAddingCategory(false)}
                placeholder="Nom de la catégorie, ex. Bières pression"
                aria-label="Nom de la nouvelle catégorie"
                maxLength={60}
                autoFocus
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={!newCategoryName.trim()}>
                  Ajouter
                </Button>
                <Button type="button" variant="ghost" onClick={() => setAddingCategory(false)}>
                  Annuler
                </Button>
              </div>
            </form>
          ) : (
            categories.length > 0 && (
              <button
                type="button"
                onClick={() => setAddingCategory(true)}
                className="flex w-full items-center justify-center gap-2 rounded-[1.5rem] border border-dashed border-slate-300 py-4 text-sm font-semibold text-slate-500 transition-colors hover:border-primary/50 hover:bg-white hover:text-primary"
              >
                <Plus className="size-4" /> Nouvelle catégorie
              </button>
            )
          )}
        </div>

        {/* ------------------------- Aperçu en direct ------------------------- */}
        <aside className="hidden xl:block" aria-label="Aperçu client">
          <div className="sticky top-10">
            <p className="mb-4 text-center text-[13px] font-semibold text-slate-500">
              Ce que voient vos clients
              {!published && <span className="block font-medium text-amber-600">Brouillon : pas encore en ligne</span>}
            </p>
            <CartePreview titreCarte={menu.title} restaurant={restaurant} categories={preview} />
          </div>
        </aside>
      </div>

      {/* Aperçu sur petits écrans */}
      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} title="Aperçu client" size="sm">
        <CartePreview titreCarte={menu.title} restaurant={restaurant} categories={preview} className="scale-95" />
      </Dialog>

      {/* Fenêtre article */}
      <Dialog
        open={itemDialog !== null}
        onClose={() => setItemDialog(null)}
        title={itemDialog?.item ? "Modifier l'article" : "Nouvel article"}
        description={categories.find((c) => c.id === itemDialog?.categoryId)?.name}
        busy={savingItem}
      >
        <form onSubmit={handleSaveItem} className="space-y-5" noValidate>
          <Field label="Nom" htmlFor="item-name" error={itemErrors.name}>
            <Input
              id="item-name"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Chiroubles, Mojito, Blonde…"
              maxLength={80}
              aria-invalid={!!itemErrors.name}
              autoFocus
            />
          </Field>

          <Field
            label="Description"
            htmlFor="item-desc"
            optional
            hint="Cépage, origine, ingrédients… Une ligne suffit."
          >
            <Textarea
              id="item-desc"
              value={itemDescription}
              onChange={(e) => setItemDescription(e.target.value)}
              placeholder="Gamay, cru du Beaujolais, fruité et élégant"
              maxLength={240}
              rows={2}
            />
          </Field>

          <fieldset className="space-y-2.5">
            <legend className="mb-1.5 text-sm font-semibold text-slate-800">Prix</legend>
            <p className="-mt-1 mb-2 text-[13px] text-slate-500">
              Un seul prix : laissez le format vide. Plusieurs formats : verre, bouteille, 25 cl, 50 cl…
            </p>
            {variants.map((v, idx) => (
              <div key={v.key} className="flex items-center gap-2">
                <Input
                  value={v.label}
                  onChange={(e) => updateVariant(v.key, "label", e.target.value)}
                  placeholder={variants.length > 1 ? "Format" : "Format (facultatif)"}
                  aria-label={`Format ${idx + 1}`}
                  maxLength={30}
                  className="flex-1"
                />
                <div className="relative w-32 shrink-0">
                  <Input
                    value={v.price}
                    onChange={(e) => updateVariant(v.key, "price", e.target.value)}
                    inputMode="decimal"
                    placeholder="0,00"
                    aria-label={`Prix ${idx + 1} en euros`}
                    aria-invalid={!!itemErrors.prices && parsePrix(v.price) === null}
                    className="pr-8 text-right font-bold tabular"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                    €
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setVariants((all) => all.filter((x) => x.key !== v.key))}
                  disabled={variants.length === 1}
                  aria-label={`Retirer le format ${idx + 1}`}
                  className="text-slate-400 hover:text-red-600 disabled:opacity-0"
                >
                  <X />
                </Button>
              </div>
            ))}
            {itemErrors.prices && (
              <p role="alert" className="text-[13px] font-medium text-red-600">
                {itemErrors.prices}
              </p>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setVariants((all) => [...all, newVariant()])}
              className="-ml-2 text-primary hover:bg-primary-soft hover:text-primary"
            >
              <Plus /> Ajouter un format
            </Button>
          </fieldset>

          <div className="-mx-6 -mb-6 flex flex-col-reverse gap-2 border-t border-line bg-mist px-6 py-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setItemDialog(null)} disabled={savingItem}>
              Annuler
            </Button>
            <Button type="submit" loading={savingItem}>
              {itemDialog?.item ? "Enregistrer" : "Ajouter l'article"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
