"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useFeedback } from "@/components/ui/feedback";

const MIN_LENGTH = 8;

/** Messages Supabase Auth traduits (codes stables, pas le texte anglais). */
function messageErreur(code: string | undefined): string {
  switch (code) {
    case "same_password":
      return "Le nouveau mot de passe doit être différent de l'actuel.";
    case "weak_password":
      return "Mot de passe trop faible : mélangez lettres, chiffres et symboles.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Trop de tentatives. Patientez quelques minutes puis réessayez.";
    case "reauthentication_needed":
      return "Pour des raisons de sécurité, déconnectez-vous puis reconnectez-vous avant de réessayer.";
    default:
      return "Le mot de passe n'a pas pu être changé. Réessayez.";
  }
}

export function PasswordForm() {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const tooShort = next.length > 0 && next.length < MIN_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== next;
  const canSubmit = current.length > 0 && next.length >= MIN_LENGTH && confirm === next && !saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!canSubmit || !user?.email) return;
    setSaving(true);
    setCurrentError(null);

    // 1. On vérifie le mot de passe actuel : un ordinateur resté ouvert ne
    //    doit pas suffire pour s'approprier le compte.
    const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
    if (authError) {
      setSaving(false);
      if (authError.code === "invalid_credentials") {
        setCurrentError("Mot de passe actuel incorrect.");
      } else {
        toast(messageErreur(authError.code), "error");
      }
      return;
    }

    // 2. Changement effectif.
    const { error } = await supabase.auth.updateUser({ password: next });
    setSaving(false);
    if (error) {
      toast(messageErreur(error.code), "error");
      return;
    }

    setCurrent("");
    setNext("");
    setConfirm("");
    setSubmitted(false);
    toast("Mot de passe changé. Utilisez-le à votre prochaine connexion.");
  };

  const type = visible ? "text" : "password";

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* Aide les gestionnaires de mots de passe à associer le bon compte. */}
      <input type="email" name="username" autoComplete="username" value={user?.email ?? ""} readOnly hidden />

      <Field label="Mot de passe actuel" htmlFor="p-current" error={currentError}>
        <Input
          id="p-current"
          type={type}
          value={current}
          onChange={(e) => {
            setCurrent(e.target.value);
            setCurrentError(null);
          }}
          autoComplete="current-password"
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Nouveau mot de passe"
          htmlFor="p-next"
          hint={`${MIN_LENGTH} caractères minimum.`}
          error={tooShort && submitted ? `${MIN_LENGTH} caractères minimum.` : null}
        >
          <Input id="p-next" type={type} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={MIN_LENGTH} />
        </Field>
        <Field label="Confirmation" htmlFor="p-confirm" error={mismatch ? "Les deux mots de passe ne correspondent pas." : null}>
          <Input id="p-confirm" type={type} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-slate-500 transition-colors hover:text-slate-900"
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          {visible ? "Masquer les mots de passe" : "Afficher les mots de passe"}
        </button>
        <Button type="submit" variant="secondary" loading={saving} disabled={!canSubmit}>
          Changer le mot de passe
        </Button>
      </div>
    </form>
  );
}
