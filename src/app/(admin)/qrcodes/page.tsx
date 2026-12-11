"use client";

import { useCallback, useEffect, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { AlertTriangle, Check, Copy, Download, ExternalLink, Plus, Printer, QrCode, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { dateFr } from "@/lib/format";
import { generateShortCode, publicMenuUrl } from "@/lib/qr";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { useFeedback } from "@/components/ui/feedback";
import { EmptyState, PageHeader, PageSkeleton, StatusBadge } from "@/components/ui/page";

interface MenuOption {
  id: string;
  title: string;
  status: string;
}
interface QrRow {
  id: string;
  label: string;
  short_code: string;
  menu_id: string;
  created_at: string;
  menus: { title: string; status: string } | null;
}

const fileSafe = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase() || "qr";

function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}

/** Chevalet de table prêt à imprimer (format 10 × 15 cm à 300 dpi environ). */
function buildPrintCard(qr: HTMLCanvasElement, restaurant: string, label: string): HTMLCanvasElement {
  const W = 1200;
  const H = 1800;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const font = getComputedStyle(document.body).fontFamily;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#020617";

  ctx.font = `800 92px ${font}`;
  ctx.fillText(restaurant, W / 2, 250, W - 160);
  ctx.font = `500 46px ${font}`;
  ctx.fillStyle = "#475569";
  ctx.fillText("Scannez pour voir la carte", W / 2, 340, W - 160);

  const size = 860;
  ctx.drawImage(qr, (W - size) / 2, 430, size, size);

  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(W / 2 - 60, 1400, 120, 4);
  ctx.font = `700 64px ${font}`;
  ctx.fillStyle = "#020617";
  ctx.fillText(label, W / 2, 1520, W - 160);
  ctx.font = `500 34px ${font}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Aucune application nécessaire", W / 2, 1600, W - 160);
  return c;
}

export default function QrCodesPage() {
  const { restaurantId } = useAuth();
  const { toast, confirm } = useFeedback();

  const [qrCodes, setQrCodes] = useState<QrRow[] | null>(null);
  const [menus, setMenus] = useState<MenuOption[]>([]);
  const [restaurantName, setRestaurantName] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [qrLabel, setQrLabel] = useState("");
  const [selectedMenuId, setSelectedMenuId] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    if (!restaurantId) return;
    const [qrRes, menuRes, restoRes] = await Promise.all([
      supabase
        .from("qr_codes")
        .select("id, label, short_code, menu_id, created_at, menus(title, status)")
        .eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false }),
      supabase.from("menus").select("id, title, status").eq("restaurant_id", restaurantId).order("title"),
      supabase.from("restaurants").select("name").eq("id", restaurantId).maybeSingle(),
    ]);
    if (qrRes.error) toast("Impossible de charger les QR codes.", "error");
    setQrCodes((qrRes.data ?? []) as unknown as QrRow[]);
    setMenus(menuRes.data ?? []);
    setRestaurantName(restoRes.data?.name ?? "");
  }, [restaurantId, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    const firstPublished = menus.find((m) => m.status === "published") ?? menus[0];
    setSelectedMenuId(firstPublished?.id ?? "");
    setQrLabel("");
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = qrLabel.trim();
    if (!label || !selectedMenuId || !restaurantId) return;
    setSaving(true);

    // Collision quasi impossible, mais on réessaie proprement si le code existe déjà.
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await supabase
        .from("qr_codes")
        .insert({
          restaurant_id: restaurantId,
          menu_id: selectedMenuId,
          label,
          short_code: generateShortCode(),
          active: true,
        })
        .select("id, label, short_code, menu_id, created_at, menus(title, status)")
        .single();
      if (!error && data) {
        setQrCodes((all) => [data as unknown as QrRow, ...(all ?? [])]);
        setCreateOpen(false);
        setSaving(false);
        toast(`QR code « ${label} » créé.`);
        return;
      }
      if (error?.code !== "23505") break;
    }
    setSaving(false);
    toast("Le QR code n'a pas été créé. Réessayez.", "error");
  };

  const handleDelete = async (qr: QrRow) => {
    const ok = await confirm({
      title: `Supprimer « ${qr.label} » ?`,
      description: "Si ce QR code est déjà imprimé, il ne mènera plus à aucune carte. Cette action est définitive.",
      confirmLabel: "Supprimer le QR code",
      danger: true,
    });
    if (!ok) return;
    const previous = qrCodes;
    setQrCodes((all) => all?.filter((q) => q.id !== qr.id) ?? null);
    const { error } = await supabase.from("qr_codes").delete().eq("id", qr.id);
    if (error) {
      setQrCodes(previous);
      toast("La suppression a échoué.", "error");
      return;
    }
    toast(`QR code « ${qr.label} » supprimé.`);
  };

  const hdCanvas = (qr: QrRow) => document.getElementById(`qr-hd-${qr.short_code}`) as HTMLCanvasElement | null;

  const downloadQr = (qr: QrRow) => {
    const canvas = hdCanvas(qr);
    if (canvas) downloadCanvas(canvas, `qr-${fileSafe(qr.label)}.png`);
  };

  const downloadCard = (qr: QrRow) => {
    const canvas = hdCanvas(qr);
    if (canvas) downloadCanvas(buildPrintCard(canvas, restaurantName || "Notre carte", qr.label), `chevalet-${fileSafe(qr.label)}.png`);
  };

  const copyLink = async (qr: QrRow) => {
    try {
      await navigator.clipboard.writeText(publicMenuUrl(qr.short_code));
      setCopied(qr.id);
      window.setTimeout(() => setCopied((c) => (c === qr.id ? null : c)), 1800);
    } catch {
      toast("Copie impossible : sélectionnez le lien à la main.", "error");
    }
  };

  if (qrCodes === null) return <PageSkeleton label="Chargement des QR codes" />;

  const selectedMenu = menus.find((m) => m.id === selectedMenuId);

  return (
    <>
      <PageHeader
        title="QR codes"
        description="Un QR code par emplacement : table, comptoir, terrasse. Téléchargez-le seul ou sur un chevalet prêt à imprimer."
        actions={
          <Button onClick={openCreate} disabled={menus.length === 0}>
            <Plus /> Nouveau QR code
          </Button>
        }
      />

      {qrCodes.length === 0 ? (
        <EmptyState
          icon={QrCode}
          title="Aucun QR code"
          description={
            menus.length === 0
              ? "Créez d'abord une carte : chaque QR code mène vers l'une d'elles."
              : "Créez un QR code et reliez-le à l'une de vos cartes."
          }
          action={
            menus.length > 0 && (
              <Button onClick={openCreate}>
                <Plus /> Créer un QR code
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {qrCodes.map((qr) => {
            const url = publicMenuUrl(qr.short_code);
            const offline = qr.menus?.status !== "published";
            return (
              <article key={qr.id} className="flex flex-col overflow-hidden rounded-[1.5rem] border border-line bg-white shadow-soft">
                <div className="relative grid place-items-center bg-mist px-6 pb-6 pt-8">
                  <div className="rounded-2xl bg-white p-3 shadow-soft ring-1 ring-line">
                    <QRCodeCanvas value={url} size={148} level="M" marginSize={0} />
                  </div>
                  <div className="hidden">
                    <QRCodeCanvas id={`qr-hd-${qr.short_code}`} value={url} size={1000} level="H" marginSize={4} />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDelete(qr)}
                    aria-label={`Supprimer ${qr.label}`}
                    className="absolute right-3 top-3 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 />
                  </Button>
                </div>

                <div className="flex flex-1 flex-col gap-4 p-5">
                  <div>
                    <h2 className="truncate text-[17px] font-bold tracking-tight text-slate-950">{qr.label}</h2>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] font-medium text-slate-500">
                      <span className="truncate">{qr.menus?.title ?? "Carte supprimée"}</span>
                      {qr.menus && <StatusBadge status={qr.menus.status} />}
                    </p>
                    {offline && (
                      <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[13px] font-medium text-amber-800">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                        La carte est hors ligne : ce QR code affiche « carte indisponible ».
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 rounded-xl bg-mist p-1 pl-3 ring-1 ring-inset ring-line">
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-600" title={url}>
                      {url.replace(/^https?:\/\//, "")}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => copyLink(qr)}
                      aria-label="Copier le lien"
                      title="Copier le lien"
                    >
                      {copied === qr.id ? <Check className="text-emerald-600" /> : <Copy />}
                    </Button>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Ouvrir la carte"
                      title="Ouvrir la carte"
                      className={buttonClasses("ghost", "icon-sm")}
                    >
                      <ExternalLink />
                    </a>
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="sm" onClick={() => downloadQr(qr)}>
                      <Download /> QR seul
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => downloadCard(qr)}>
                      <Printer /> Chevalet
                    </Button>
                  </div>
                  <p className="-mt-2 text-xs font-medium text-slate-400">Créé le {dateFr(qr.created_at)}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouveau QR code"
        description="Le lien est définitif : vous pourrez changer le contenu de la carte sans réimprimer."
        busy={saving}
        size="sm"
      >
        <form onSubmit={handleCreate} className="space-y-5">
          <Field label="Emplacement" htmlFor="qr-label">
            <Input
              id="qr-label"
              value={qrLabel}
              onChange={(e) => setQrLabel(e.target.value)}
              placeholder="Table 12, Comptoir, Terrasse…"
              maxLength={40}
              autoFocus
              required
            />
          </Field>
          <Field
            label="Carte affichée"
            htmlFor="qr-menu"
            hint={
              selectedMenu && selectedMenu.status !== "published"
                ? "Cette carte est en brouillon : mettez-la en ligne pour que le QR code fonctionne."
                : undefined
            }
          >
            <Select id="qr-menu" value={selectedMenuId} onChange={(e) => setSelectedMenuId(e.target.value)}>
              {menus.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                  {m.status === "published" ? "" : " (brouillon)"}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)} disabled={saving}>
              Annuler
            </Button>
            <Button type="submit" loading={saving} disabled={!qrLabel.trim()}>
              Créer le QR code
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
