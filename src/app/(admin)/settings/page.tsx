"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useFeedback } from "@/components/ui/feedback";
import { PageHeader, PageSkeleton } from "@/components/ui/page";
import { PasswordForm } from "@/components/admin/PasswordForm";

interface FormState {
  name: string;
  address: string;
  phone: string;
  tagline: string;
  displayName: string;
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-line py-8 first:border-t-0 first:pt-0 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12">
      <div>
        <h2 className="text-base font-bold text-slate-950">{title}</h2>
        <p className="mt-1 text-sm font-medium text-slate-500">{description}</p>
      </div>
      <div className="space-y-5 rounded-[1.5rem] border border-line bg-white p-6 shadow-soft">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { restaurantId, profile, refreshProfile } = useAuth();
  const { toast } = useFeedback();
  const [initial, setInitial] = useState<FormState | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [themeConfig, setThemeConfig] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!restaurantId || !profile) return;
    const { data } = await supabase
      .from("restaurants")
      .select("name, address, phone, theme_config")
      .eq("id", restaurantId)
      .maybeSingle();
    const theme = (data?.theme_config ?? {}) as Record<string, unknown>;
    const state: FormState = {
      name: data?.name ?? "",
      address: data?.address ?? "",
      phone: data?.phone ?? "",
      tagline: typeof theme.tagline === "string" ? theme.tagline : "",
      displayName: profile.display_name ?? "",
    };
    setThemeConfig(theme);
    setInitial(state);
    setForm(state);
  }, [restaurantId, profile]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    load();
  }, [load]);

  if (!form || !initial) return <PageSkeleton label="Chargement des paramètres" />;

  const dirty = (Object.keys(form) as (keyof FormState)[]).some((k) => form[k] !== initial[k]);
  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurantId || !profile || !form.name.trim()) return;
    setSaving(true);

    const tagline = form.tagline.trim();
    const nextTheme = { ...themeConfig };
    if (tagline) nextTheme.tagline = tagline;
    else delete nextTheme.tagline;

    const [restoRes, profileRes] = await Promise.all([
      supabase
        .from("restaurants")
        .update({
          name: form.name.trim(),
          address: form.address.trim() || null,
          phone: form.phone.trim() || null,
          theme_config: nextTheme,
        })
        .eq("id", restaurantId),
      form.displayName !== initial.displayName
        ? supabase.from("profiles").update({ display_name: form.displayName.trim() || "Administrateur" }).eq("id", profile.id)
        : Promise.resolve({ error: null }),
    ]);
    setSaving(false);

    if (restoRes.error || profileRes.error) {
      toast("Les modifications n'ont pas toutes été enregistrées. Réessayez.", "error");
      return;
    }
    setThemeConfig(nextTheme);
    setInitial(form);
    if (form.displayName !== initial.displayName) refreshProfile();
    toast("Modifications enregistrées.");
  };

  return (
    <div className="max-w-5xl">
      <PageHeader title="Paramètres" description="Ces informations apparaissent en tête de vos cartes publiques." />

      <form id="settings-form" onSubmit={handleSave}>
        <Section title="Établissement" description="Affiché en haut de chaque carte consultée par vos clients.">
          <Field label="Nom" htmlFor="s-name" error={!form.name.trim() ? "Le nom est obligatoire." : null}>
            <Input id="s-name" value={form.name} onChange={set("name")} maxLength={60} required />
          </Field>
          <Field label="Signature" htmlFor="s-tagline" optional hint="Une courte ligne sous le nom, par exemple « Bar lounge, tapas et brunch ».">
            <Input id="s-tagline" value={form.tagline} onChange={set("tagline")} maxLength={60} placeholder="Bar lounge, tapas et brunch" />
          </Field>
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
            <Field label="Adresse" htmlFor="s-address" optional>
              <Input id="s-address" value={form.address} onChange={set("address")} maxLength={120} placeholder="24 rue des Essards, 71000 Mâcon" autoComplete="street-address" />
            </Field>
            <Field label="Téléphone" htmlFor="s-phone" optional>
              <Input id="s-phone" type="tel" value={form.phone} onChange={set("phone")} maxLength={20} placeholder="03 85 00 00 00" autoComplete="tel" />
            </Field>
          </div>
        </Section>

        <Section title="Mon profil" description="Visible uniquement dans cet espace d'administration.">
          <Field label="Nom affiché" htmlFor="s-display">
            <Input id="s-display" value={form.displayName} onChange={set("displayName")} maxLength={40} autoComplete="name" />
          </Field>
        </Section>
      </form>

      <Section title="Mot de passe" description="Celui que vous utilisez pour vous connecter à cet espace.">
        <PasswordForm />
      </Section>

      <div className="sticky bottom-4 z-10 mt-2 flex justify-end lg:bottom-6">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white/90 p-2 pl-4 shadow-lift backdrop-blur">
          <span className="text-sm font-medium text-slate-500">
            {dirty ? "Modifications non enregistrées" : "Tout est enregistré"}
          </span>
          <Button type="button" variant="ghost" disabled={!dirty || saving} onClick={() => setForm(initial)}>
            Annuler
          </Button>
          <Button type="submit" form="settings-form" loading={saving} disabled={!dirty || !form.name.trim()}>
            Enregistrer
          </Button>
        </div>
      </div>
    </div>
  );
}
