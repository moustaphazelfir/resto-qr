"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, GripVertical, Trash2, X, Edit2, Check, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import Link from "next/link";

export default function MenuEditorByIdPage() {
  const params = useParams();
  const router = useRouter();
  const menuId = params.menuId as string;
  const { restaurantId } = useAuth();

  const [menuTitle, setMenuTitle] = useState("");
  const [menuStatus, setMenuStatus] = useState("draft");
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  // Category State
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");

  // Item Modal State
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemVariants, setItemVariants] = useState([{ label: "Standard", price: "" }]);
  const [isSavingItem, setIsSavingItem] = useState(false);

  const fetchMenuData = async () => {
    if (!menuId) return;
    if (!hasLoadedOnce) setIsLoading(true);

    // Get menu info
    const { data: menu } = await supabase.from("menus").select("*").eq("id", menuId).single();
    if (menu) {
      setMenuTitle(menu.title);
      setMenuStatus(menu.status);
    }

    // Get categories with items and variants
    const { data: cats } = await supabase
      .from("categories")
      .select(`*, items (*, item_variants (*))`)
      .eq("menu_id", menuId)
      .order("sort_order", { ascending: true });

    if (cats) {
      cats.forEach(c => {
        if (c.items) {
          c.items.sort((a: any, b: any) => a.sort_order - b.sort_order);
          c.items.forEach((i: any) => {
            if (i.item_variants) i.item_variants.sort((a: any, b: any) => a.sort_order - b.sort_order);
          });
        }
      });
      setCategories(cats);
    }
    setIsLoading(false);
    setHasLoadedOnce(true);
  };

  useEffect(() => { fetchMenuData(); }, [menuId]);

  const toggleStatus = async () => {
    const newStatus = menuStatus === "published" ? "draft" : "published";
    const previousStatus = menuStatus;
    setMenuStatus(newStatus);
    
    const { error } = await supabase.from("menus").update({ status: newStatus }).eq("id", menuId);
    if (error) {
      setMenuStatus(previousStatus);
      alert("Erreur lors du changement de statut: " + error.message);
    }
  };

  // --- CATEGORIES ---
  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    await supabase.from("categories").insert([{ menu_id: menuId, name: newCategoryName, sort_order: categories.length }]);
    setNewCategoryName(""); setIsAddingCategory(false); fetchMenuData();
  };

  const startEditingCategory = (cat: any) => { setEditingCategoryId(cat.id); setEditingCategoryName(cat.name); };

  const saveCategoryName = async (id: string) => {
    if (!editingCategoryName.trim()) return;
    await supabase.from("categories").update({ name: editingCategoryName }).eq("id", id);
    setEditingCategoryId(null); fetchMenuData();
  };

  const handleDeleteCategory = async (id: string) => {
    if (!window.confirm("Supprimer cette catégorie et tous ses plats ?")) return;
    const previousCategories = [...categories];
    setCategories(prev => prev.filter(c => c.id !== id));
    
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) {
      setCategories(previousCategories);
      alert("Erreur lors de la suppression de la catégorie: " + error.message);
    }
  };

  const onDragEnd = async (result: DropResult) => {
    if (!result.destination) return;
    const src = result.source.index; const dst = result.destination.index;
    if (src === dst) return;
    const newCats = Array.from(categories);
    const [moved] = newCats.splice(src, 1);
    newCats.splice(dst, 0, moved);
    setCategories(newCats);
    const updates = newCats.map((cat, i) => ({ id: cat.id, menu_id: cat.menu_id, name: cat.name, sort_order: i }));
    await supabase.from("categories").upsert(updates);
  };

  // --- ITEMS ---
  const openItemModal = (categoryId: string, itemToEdit?: any) => {
    setSelectedCategoryId(categoryId);
    if (itemToEdit) {
      setEditItemId(itemToEdit.id);
      setItemName(itemToEdit.name);
      setItemDescription(itemToEdit.description || "");
      setItemVariants(itemToEdit.item_variants?.length > 0
        ? itemToEdit.item_variants.map((v: any) => ({ label: v.label, price: v.price.toString() }))
        : [{ label: "Standard", price: "" }]);
    } else {
      setEditItemId(null); setItemName(""); setItemDescription("");
      setItemVariants([{ label: "Standard", price: "" }]);
    }
    setIsItemModalOpen(true);
  };

  const closeItemModal = () => { setIsItemModalOpen(false); setSelectedCategoryId(null); setEditItemId(null); };
  const addVariantField = () => setItemVariants([...itemVariants, { label: "", price: "" }]);
  const updateVariant = (i: number, f: "label" | "price", v: string) => { const nv = [...itemVariants]; nv[i][f] = v; setItemVariants(nv); };
  const removeVariant = (i: number) => setItemVariants(itemVariants.filter((_, idx) => idx !== i));

  const handleSaveItem = async () => {
    if (!itemName.trim() || !selectedCategoryId || itemVariants.length === 0) return;
    setIsSavingItem(true);
    let currentItemId = editItemId;

    if (editItemId) {
      await supabase.from("items").update({ name: itemName, description: itemDescription }).eq("id", editItemId);
      await supabase.from("item_variants").delete().eq("item_id", editItemId);
    } else {
      const { data: newItem } = await supabase.from("items").insert([{ category_id: selectedCategoryId, name: itemName, description: itemDescription }]).select().single();
      if (newItem) currentItemId = newItem.id;
    }

    if (currentItemId) {
      const variants = itemVariants.map((v, idx) => ({
        item_id: currentItemId, label: v.label || "Standard",
        price: parseFloat(v.price.replace(",", ".")) || 0, sort_order: idx
      }));
      await supabase.from("item_variants").insert(variants);
      closeItemModal(); fetchMenuData();
    }
    setIsSavingItem(false);
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!window.confirm("Supprimer ce plat ?")) return;
    const previousCategories = [...categories];
    setCategories(prev => prev.map(c => ({
      ...c,
      items: c.items ? c.items.filter((i: any) => i.id !== itemId) : []
    })));

    const { error } = await supabase.from("items").delete().eq("id", itemId);
    if (error) {
      setCategories(previousCategories);
      alert("Erreur lors de la suppression du plat: " + error.message);
    }
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="h-8 w-8 rounded-full border-4 border-slate-200 border-t-[#1062FE] animate-spin mb-4"></div>
      <div className="text-slate-500 font-medium">Chargement de la carte...</div>
    </div>
  );

  return (
    <div className="max-w-4xl space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Page Header */}
      <div className="space-y-4">
        <Link href="/menus" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#1062FE] transition-colors">
          <ArrowLeft className="w-4 h-4" /> Retour aux cartes
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-extrabold text-slate-900">{menuTitle}</h1>
            <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${menuStatus === "published" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
              {menuStatus === "published" ? "Publiée" : "Brouillon"}
            </span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={toggleStatus}>
              {menuStatus === "published" ? <><EyeOff className="w-4 h-4 mr-2" />Dépublier</> : <><Eye className="w-4 h-4 mr-2" />Publier</>}
            </Button>
            <Button variant="primary" onClick={() => setIsAddingCategory(true)}>
              <Plus className="w-4 h-4 mr-2" /> Nouvelle Catégorie
            </Button>
          </div>
        </div>
      </div>

      {isAddingCategory && (
        <Card className="border-[#1062FE]/30 shadow-md shadow-blue-500/5">
          <CardContent className="p-4 flex flex-col sm:flex-row gap-3">
            <input type="text" placeholder="Nom de la catégorie (ex: Bières Pression)" value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddCategory()} autoFocus
              className="flex-1 h-10 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1062FE]/20 focus:border-[#1062FE]" />
            <div className="flex gap-2">
              <Button variant="primary" onClick={handleAddCategory}>Enregistrer</Button>
              <Button variant="ghost" onClick={() => setIsAddingCategory(false)}>Annuler</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {categories.length === 0 && !isAddingCategory ? (
        <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-[1.5rem]">
          <p className="text-slate-500 font-medium mb-4">Cette carte est vide.</p>
          <Button variant="outline" onClick={() => setIsAddingCategory(true)}>Créer la première catégorie</Button>
        </div>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="categories">
            {(provided) => (
              <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-6">
                {categories.map((cat, index) => (
                  <Draggable key={cat.id} draggableId={cat.id} index={index}>
                    {(provided, snapshot) => (
                      <div ref={provided.innerRef} {...provided.draggableProps}
                        className={snapshot.isDragging ? "opacity-90 scale-[1.02] shadow-2xl transition-transform" : ""}>
                        <Card className="overflow-hidden border border-slate-200 shadow-sm transition-all">
                          <div className="bg-slate-50/80 border-b border-slate-100 p-4 flex items-center justify-between group">
                            <div className="flex items-center gap-3 flex-1">
                              <div {...provided.dragHandleProps} className="p-1 hover:bg-slate-200 rounded text-slate-400 cursor-grab active:cursor-grabbing">
                                <GripVertical className="h-5 w-5" />
                              </div>
                              {editingCategoryId === cat.id ? (
                                <div className="flex items-center gap-2 flex-1 max-w-sm">
                                  <input type="text" value={editingCategoryName} onChange={(e) => setEditingCategoryName(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && saveCategoryName(cat.id)} autoFocus
                                    className="flex-1 h-8 px-2 rounded border border-[#1062FE] text-lg font-bold text-slate-900 focus:outline-none" />
                                  <button onClick={() => saveCategoryName(cat.id)} className="text-[#1062FE] hover:text-blue-700 bg-blue-50 p-1 rounded"><Check className="h-4 w-4" /></button>
                                  <button onClick={() => setEditingCategoryId(null)} className="text-slate-400 hover:text-slate-600 bg-slate-100 p-1 rounded"><X className="h-4 w-4" /></button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 cursor-pointer" onDoubleClick={() => startEditingCategory(cat)}>
                                  <h2 className="text-lg font-bold text-slate-900">{cat.name}</h2>
                                  <button onClick={() => startEditingCategory(cat)} className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-[#1062FE] transition-opacity"><Edit2 className="h-4 w-4" /></button>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <Button variant="ghost" size="sm" onClick={() => openItemModal(cat.id)} className="h-8 font-semibold text-[#1062FE]">+ Ajouter un plat</Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDeleteCategory(cat.id)} className="h-8 w-8 text-slate-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </div>
                          <CardContent className="p-0">
                            {(!cat.items || cat.items.length === 0) ? (
                              <div className="p-4 text-center text-sm font-medium text-slate-400 py-6 bg-white">Aucun plat. Cliquez sur "+ Ajouter un plat".</div>
                            ) : (
                              <div className="divide-y divide-slate-100">
                                {cat.items.map((item: any) => (
                                  <div key={item.id} className="p-4 bg-white flex justify-between group/item hover:bg-slate-50/50 transition-colors">
                                    <div className="flex-1 pr-4">
                                      <h3 className="font-bold text-slate-900">{item.name}</h3>
                                      {item.description && <p className="text-sm text-slate-500 mt-1">{item.description}</p>}
                                    </div>
                                    <div className="flex flex-col items-end min-w-[120px]">
                                      {item.item_variants?.map((v: any) => (
                                        <div key={v.id} className="flex justify-between w-full text-sm mb-1 last:mb-0">
                                          <span className="text-slate-500 font-medium mr-3">{v.label !== "Standard" ? v.label : ""}</span>
                                          <span className="font-bold text-slate-900">{v.price.toFixed(2)} €</span>
                                        </div>
                                      ))}
                                      <div className="flex gap-2 mt-2 opacity-0 group-hover/item:opacity-100 transition-opacity">
                                        <button onClick={() => openItemModal(cat.id, item)} className="text-xs text-[#1062FE] hover:underline font-semibold flex items-center"><Edit2 className="w-3 h-3 mr-1" /> Éditer</button>
                                        <button onClick={() => handleDeleteItem(item.id)} className="text-xs text-red-500 hover:underline font-semibold flex items-center"><Trash2 className="w-3 h-3 mr-1" /> Supprimer</button>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}

      {/* ITEM MODAL */}
      {isItemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in">
          <Card className="w-full max-w-lg shadow-2xl border-0">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h2 className="text-xl font-bold text-slate-900">{editItemId ? "Modifier le plat" : "Ajouter un plat"}</h2>
              <button onClick={closeItemModal} className="text-slate-400 hover:text-slate-600"><X className="w-6 h-6" /></button>
            </div>
            <CardContent className="p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Nom du plat</label>
                <input type="text" placeholder="Ex: Bière Blonde" value={itemName} onChange={e => setItemName(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#1062FE] focus:ring-1 focus:ring-[#1062FE]" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Description (Optionnel)</label>
                <textarea placeholder="Ingrédients, provenance..." value={itemDescription} onChange={e => setItemDescription(e.target.value)}
                  className="w-full p-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#1062FE] focus:ring-1 focus:ring-[#1062FE] min-h-[80px]" />
              </div>
              <div className="space-y-3 pt-2">
                <label className="text-sm font-semibold text-slate-700">Prix & Formats</label>
                {itemVariants.map((variant, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input type="text" placeholder="Ex: 25 cl, Pinte..." value={variant.label} onChange={e => updateVariant(idx, "label", e.target.value)}
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-200 text-sm focus:border-[#1062FE] focus:outline-none" />
                    <div className="relative w-28">
                      <input type="number" step="0.01" placeholder="0.00" value={variant.price} onChange={e => updateVariant(idx, "price", e.target.value)}
                        className="w-full h-10 pl-3 pr-6 rounded-lg border border-slate-200 text-sm focus:border-[#1062FE] focus:outline-none font-bold" />
                      <span className="absolute right-3 top-2.5 text-slate-400 font-medium">€</span>
                    </div>
                    {itemVariants.length > 1 && (<button onClick={() => removeVariant(idx)} className="p-2 text-slate-400 hover:text-red-500"><X className="w-4 h-4" /></button>)}
                  </div>
                ))}
                <button onClick={addVariantField} className="text-sm font-semibold text-[#1062FE] hover:underline flex items-center mt-2">
                  <Plus className="w-3 h-3 mr-1" /> Ajouter un format
                </button>
              </div>
            </CardContent>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3 bg-slate-50 rounded-b-[1.5rem]">
              <Button variant="ghost" onClick={closeItemModal}>Annuler</Button>
              <Button variant="primary" onClick={handleSaveItem} disabled={isSavingItem || !itemName.trim()}>
                {isSavingItem ? "Sauvegarde..." : "Enregistrer"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
