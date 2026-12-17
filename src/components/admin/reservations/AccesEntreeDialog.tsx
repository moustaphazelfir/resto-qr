"use client";

import { useCallback, useEffect, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Ban, Check, Copy, KeyRound, MessageCircle, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useFeedback } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";

interface Acces {
  acces_id: string;
  libelle: string;
  expire_le: string;
  revoque_le: string | null;
  derniere_connexion: string | null;
  cree_par_nom: string | null;
  created_at: string;
  gardiens: string[];
}

interface Cree {
  libelle: string;
  lien: string;
  pin: string;
}

const dateCourte = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function BoutonCopier({ texte, libelle }: { texte: string; libelle: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texte);
          setCopie(true);
          setTimeout(() => setCopie(false), 1800);
        } catch {
          // Presse-papiers refusé : le texte reste sélectionnable à l'écran.
        }
      }}
    >
      {copie ? <Check className="size-4" /> : <Copy className="size-4" />} {copie ? "Copié" : libelle}
    </Button>
  );
}

/**
 * Accès « entrée » pour les gardiens : lien secret + code PIN, sans compte.
 * Le PIN n'est affiché qu'à la création (seul un hachage est gardé en base).
 */
export function AccesEntreeDialog({ restaurantId, onClose }: { restaurantId: string; onClose: () => void }) {
  const { toast, confirm } = useFeedback();
  const [liste, setListe] = useState<Acces[] | null>(null);
  const [libelle, setLibelle] = useState("Gardien porte");
  const [creation, setCreation] = useState(false);
  const [cree, setCree] = useState<Cree | null>(null);
  const [chargeLe, setChargeLe] = useState(0); // heure du dernier chargement (pour « expiré »)

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc("lister_acces_entree", { p_restaurant_id: restaurantId });
    if (error) {
      toast(
        error.code === "PGRST202" ? "Exécutez d'abord la migration 00011 dans Supabase." : "Impossible de charger les accès.",
        "error",
      );
      setListe([]);
      return;
    }
    setListe((data ?? []) as Acces[]);
    setChargeLe(Date.now());
  }, [restaurantId, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial
    charger();
  }, [charger]);

  const creer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreation(true);
    const { data, error } = await supabase
      .rpc("creer_acces_entree", { p_restaurant_id: restaurantId, p_libelle: libelle.trim() })
      .single<{ acces_id: string; jeton: string; pin: string }>();
    setCreation(false);
    if (error || !data) {
      toast(error?.code === "22023" ? error.message : "L'accès n'a pas pu être créé.", "error");
      return;
    }
    setCree({ libelle: libelle.trim(), lien: `${window.location.origin}/entree/${data.jeton}`, pin: data.pin });
    charger();
  };

  const revoquer = async (a: Acces) => {
    const ok = await confirm({
      title: `Couper l'accès « ${a.libelle} » ?`,
      description: "Le lien ne fonctionnera plus et les gardiens connectés seront déconnectés immédiatement.",
      confirmLabel: "Couper l'accès",
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase.rpc("revoquer_acces_entree", { p_acces_id: a.acces_id });
    if (error) return toast("L'accès n'a pas pu être coupé.", "error");
    toast(`Accès « ${a.libelle} » coupé.`);
    charger();
  };

  const actif = (a: Acces) => !a.revoque_le && Date.parse(a.expire_le) > chargeLe;
  const whatsapp = (c: Cree) =>
    `https://wa.me/?text=${encodeURIComponent(
      `Accès entrée du Réveillon au NOX (${c.libelle}) :\n${c.lien}\n\nLe code à 6 chiffres te sera donné à part.`,
    )}`;

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title="Accès entrée (gardiens)"
      description="Un lien + un code PIN, sans compte à créer. Le gardien voit la liste, coche les arrivées et encaisse ; il ne voit ni les emails ni les téléphones."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Fermer
        </Button>
      }
    >
      {cree ? (
        <div className="space-y-5">
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-5">
            <p className="text-sm font-bold text-emerald-800">Accès « {cree.libelle} » créé</p>
            <div className="mt-4 grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
              <div className="mx-auto rounded-xl bg-white p-3 shadow-soft">
                <QRCodeCanvas value={cree.lien} size={148} level="M" marginSize={0} />
              </div>
              <div className="min-w-0 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Code PIN</p>
                  <p className="tabular text-4xl font-extrabold tracking-[0.25em] text-slate-950">{cree.pin}</p>
                  <p className="text-[13px] font-medium text-amber-800">Notez-le maintenant : il ne sera plus jamais affiché.</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Lien</p>
                  <p className="break-all rounded-lg bg-white px-3 py-2 text-[13px] text-slate-700 ring-1 ring-inset ring-line">{cree.lien}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <BoutonCopier texte={cree.lien} libelle="Copier le lien" />
                  <a href={whatsapp(cree)} target="_blank" rel="noopener noreferrer" className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-[13px] font-semibold text-slate-800 shadow-soft ring-1 ring-inset ring-line hover:bg-slate-50")}>
                    <MessageCircle className="size-4" /> Envoyer le lien par WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </div>
          <p className="text-sm text-slate-500">
            Par sécurité, envoyez le lien et le code <strong>séparément</strong> (le code de vive voix ou par SMS). Le gardien
            peut aussi scanner le QR code. L&apos;accès expire seul le 1er janvier à 8 h.
          </p>
          <Button variant="secondary" onClick={() => setCree(null)}>
            Retour aux accès
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <form onSubmit={creer} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field label="Nouvel accès" htmlFor="ae-libelle" className="flex-1" hint="Un nom pour le reconnaître (porte, caisse, vestiaire…).">
              <Input id="ae-libelle" value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={60} />
            </Field>
            <Button type="submit" loading={creation} disabled={!libelle.trim()} className="sm:mb-6">
              <Plus className="size-4" /> Créer le lien et le code
            </Button>
          </form>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-800">Accès existants</p>
            {liste === null ? (
              <p className="text-sm text-slate-500">Chargement…</p>
            ) : liste.length === 0 ? (
              <p className="rounded-xl bg-mist px-4 py-6 text-center text-sm text-slate-500">Aucun accès pour l&apos;instant.</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl ring-1 ring-inset ring-line">
                {liste.map((a) => (
                  <li key={a.acces_id} className={cn("flex flex-wrap items-center justify-between gap-3 px-4 py-3", !actif(a) && "opacity-60")}>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-semibold text-slate-900">
                        <KeyRound className="size-4 text-primary" aria-hidden="true" /> {a.libelle}
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-bold",
                            actif(a) ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500",
                          )}
                        >
                          {a.revoque_le ? "Coupé" : actif(a) ? "Actif" : "Expiré"}
                        </span>
                      </p>
                      <p className="text-[13px] text-slate-500">
                        Créé le {dateCourte(a.created_at)}
                        {a.cree_par_nom ? ` par ${a.cree_par_nom}` : ""} · expire le {dateCourte(a.expire_le)}
                      </p>
                      <p className="text-[13px] text-slate-500">
                        {a.gardiens.length ? `Utilisé par : ${a.gardiens.join(", ")}` : "Jamais utilisé"}
                        {a.derniere_connexion ? ` · dernière connexion ${dateCourte(a.derniere_connexion)}` : ""}
                      </p>
                    </div>
                    {actif(a) && (
                      <Button size="sm" variant="ghost" onClick={() => revoquer(a)}>
                        <Ban className="size-4" /> Couper
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[13px] text-slate-500">Lien perdu ou code oublié ? Coupez l&apos;accès et créez-en un nouveau.</p>
          </div>
        </div>
      )}
    </Dialog>
  );
}
