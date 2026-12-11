"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { LogoNox } from "@/components/vitrine/Logo";
import { carteFontClasses } from "@/lib/carte-fonts";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

/** Messages Supabase (anglais, techniques) → phrases utiles en français. */
function messageErreur(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Email ou mot de passe incorrect.";
  if (m.includes("email not confirmed")) return "Confirmez d'abord votre adresse email (lien reçu par email).";
  if (m.includes("rate") || m.includes("too many")) return "Trop de tentatives. Patientez une minute avant de réessayer.";
  if (m.includes("fetch") || m.includes("network")) return "Connexion au serveur impossible. Vérifiez votre réseau.";
  return "Connexion impossible pour le moment. Réessayez.";
}

export default function LoginPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Déjà connecté : direction le tableau de bord.
  useEffect(() => {
    if (!isLoading && user) router.replace("/dashboard");
  }, [user, isLoading, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setError(messageErreur(error.message));
      setLoading(false);
      return;
    }
    router.replace("/dashboard");
  };

  return (
    <main className={`grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] ${carteFontClasses}`}>
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="NOX, retour au site" className="text-[26px] text-noir">
            <LogoNox />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition-colors hover:text-slate-900">
            <ArrowLeft className="size-4" aria-hidden="true" /> Retour au site
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.03em] text-slate-950">Connexion</h1>
          <p className="mt-2 text-[15px] font-medium text-slate-500">Accédez à l&apos;espace de gestion de votre établissement.</p>

          <form onSubmit={handleLogin} className="mt-10 space-y-5" noValidate>
            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
                placeholder="vous@etablissement.fr"
                required
                autoFocus
              />
            </Field>
            <Field label="Mot de passe" htmlFor="password">
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="pr-12"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                </button>
              </div>
            </Field>

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!email || !password}>
              Se connecter
            </Button>
          </form>
        </div>
      </div>

      {/* Panneau d'ambiance (grand écran) */}
      <div className="relative hidden overflow-hidden bg-noir lg:block">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-60 [background-image:radial-gradient(rgb(214_169_86/0.5)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_at_70%_20%,black,transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 size-[520px] rounded-full bg-[radial-gradient(closest-side,rgb(214_169_86/0.18),transparent)]"
        />
        <div className="relative flex h-full flex-col justify-between p-14">
          <LogoNox className="text-[64px] text-[#f3ede1]" />
          <div>
            <p className="max-w-md font-[family-name:var(--font-display)] text-[40px] font-medium leading-[1.1] text-[#f3ede1]">
              Un prix change, un vin est épuisé : la carte de vos clients suit dans la minute.
            </p>
            <p className="mt-5 max-w-sm text-[15px] font-medium text-stone-400">
              Les QR codes imprimés restent les mêmes. Seul le contenu change.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
