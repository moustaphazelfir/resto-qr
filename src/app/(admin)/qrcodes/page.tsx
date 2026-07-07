"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { QrCode, Plus, Download, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { QRCodeCanvas } from "qrcode.react";

export default function QrCodesPage() {
  const { restaurantId } = useAuth();
  const [qrCodes, setQrCodes] = useState<any[]>([]);
  const [menus, setMenus] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [qrLabel, setQrLabel] = useState("");
  const [selectedMenuId, setSelectedMenuId] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const fetchData = async () => {
    if (!restaurantId) {
      setIsLoading(false);
      return;
    }
    if (!hasLoadedOnce) setIsLoading(true);

    const [qrRes, menuRes] = await Promise.all([
      supabase.from("qr_codes").select("*, menus(title)").eq("restaurant_id", restaurantId).order("created_at", { ascending: false }),
      supabase.from("menus").select("id, title, status").eq("restaurant_id", restaurantId).order("title")
    ]);

    if (qrRes.data) setQrCodes(qrRes.data);
    if (menuRes.data) {
      setMenus(menuRes.data);
      if (menuRes.data.length > 0 && !selectedMenuId) setSelectedMenuId(menuRes.data[0].id);
    }
    setIsLoading(false);
    setHasLoadedOnce(true);
  };

  useEffect(() => { fetchData(); }, [restaurantId]);

  const handleCreate = async () => {
    if (!qrLabel.trim() || !selectedMenuId || !restaurantId) return;
    setIsSaving(true);
    const shortCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const { data } = await supabase.from("qr_codes").insert([{
      restaurant_id: restaurantId, menu_id: selectedMenuId,
      label: qrLabel, short_code: shortCode, active: true
    }]).select("*, menus(title)").single();

    if (data) { setQrCodes([data, ...qrCodes]); setIsModalOpen(false); setQrLabel(""); }
    setIsSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Supprimer ce QR Code ?")) return;
    await supabase.from("qr_codes").delete().eq("id", id);
    setQrCodes(qrCodes.filter(q => q.id !== id));
  };

  const downloadQr = (shortCode: string, label: string) => {
    const canvas = document.getElementById(`qr-hd-${shortCode}`) as HTMLCanvasElement;
    if (canvas) {
      const url = canvas.toDataURL("image/png").replace("image/png", "image/octet-stream");
      const a = document.createElement("a");
      a.href = url; a.download = `QR_${label.replace(/\s+/g, "_")}.png`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }
  };

  const publicBase = process.env.NEXT_PUBLIC_BASE_URL 
    ? `${process.env.NEXT_PUBLIC_BASE_URL}/m/` 
    : (typeof window !== 'undefined' ? `${window.location.origin}/m/` : '/m/');

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="h-8 w-8 rounded-full border-4 border-slate-200 border-t-[#1062FE] animate-spin mb-4"></div>
      <div className="text-slate-500 font-medium">Chargement des QR Codes...</div>
    </div>
  );

  return (
    <div className="max-w-5xl space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">QR Codes</h1>
          <p className="text-sm text-slate-500 font-medium">Générez des QR codes liés à vos cartes. Téléchargez-les et imprimez-les pour vos tables.</p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Nouveau QR Code
        </Button>
      </div>

      {qrCodes.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200 shadow-none">
          <CardContent className="flex flex-col items-center justify-center p-16 text-center">
            <div className="h-16 w-16 rounded-full bg-blue-50 flex items-center justify-center mb-4">
              <QrCode className="h-8 w-8 text-[#1062FE]" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">Aucun QR Code</h3>
            <p className="text-slate-500 font-medium mb-6 max-w-sm">Créez un QR code pour le relier à l'une de vos cartes.</p>
            <Button variant="primary" onClick={() => setIsModalOpen(true)}>Créer mon premier QR Code</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {qrCodes.map((qr) => (
            <Card key={qr.id} className="overflow-hidden hover:shadow-lg transition-shadow border-slate-200">
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">{qr.label}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Carte : <span className="font-semibold text-slate-600">{qr.menus?.title || "—"}</span></p>
                    <p className="text-xs text-slate-400 mt-0.5">Créé le {new Date(qr.created_at).toLocaleDateString('fr-FR')}</p>
                  </div>
                  <button onClick={() => handleDelete(qr.id)} className="text-slate-400 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
                </div>
                <div className="flex items-center justify-center bg-white p-4 rounded-xl border border-slate-100 mb-4">
                  <div className="hidden"><QRCodeCanvas id={`qr-hd-${qr.short_code}`} value={`${publicBase}${qr.short_code}`} size={1000} level="H" includeMargin /></div>
                  <QRCodeCanvas value={`${publicBase}${qr.short_code}`} size={120} level="M" className="rounded-lg" />
                </div>
                <Button variant="outline" className="w-full font-semibold" onClick={() => downloadQr(qr.short_code, qr.label)}>
                  <Download className="w-4 h-4 mr-2" /> Télécharger PNG
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in">
          <Card className="w-full max-w-sm shadow-2xl border-0">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h2 className="text-xl font-bold text-slate-900">Nouveau QR Code</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-6 h-6" /></button>
            </div>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Nom / Emplacement</label>
                <input type="text" placeholder="Ex: Table 12, Comptoir, Terrasse..." value={qrLabel}
                  onChange={e => setQrLabel(e.target.value)} onKeyDown={e => e.key === "Enter" && handleCreate()} autoFocus
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#1062FE] focus:ring-1 focus:ring-[#1062FE]" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Carte associée</label>
                <select value={selectedMenuId} onChange={e => setSelectedMenuId(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#1062FE] focus:ring-1 focus:ring-[#1062FE] bg-white">
                  {menus.map(m => <option key={m.id} value={m.id}>{m.title} {m.status === "published" ? "✅" : "(Brouillon)"}</option>)}
                </select>
              </div>
            </CardContent>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3 bg-slate-50 rounded-b-[1.5rem]">
              <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Annuler</Button>
              <Button variant="primary" onClick={handleCreate} disabled={isSaving || !qrLabel.trim()}>
                {isSaving ? "Création..." : "Générer"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
