"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, LayoutDashboard, LogOut, Menu, QrCode, Settings, Ticket, X } from "lucide-react";
import { LogoNox } from "@/components/vitrine/Logo";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";

const navItems = [
  { name: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
  { name: "Réservations", href: "/reservations", icon: Ticket },
  { name: "Cartes", href: "/menus", icon: BookOpen },
  { name: "QR codes", href: "/qrcodes", icon: QrCode },
  { name: "Paramètres", href: "/settings", icon: Settings },
];

function Wordmark() {
  return (
    <span className="flex items-baseline gap-2.5 text-[#f3ede1]">
      <LogoNox className="text-[26px]" />
      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-or/80">Gestion</span>
    </span>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const [isOpen, setIsOpen] = React.useState(false);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  const name = profile?.display_name || "Administrateur";
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const content = (
    <div className="flex h-full flex-col bg-noir px-4 pb-4 pt-6">
      <div className="mb-9 flex items-center justify-between px-2">
        <Link href="/dashboard" onClick={() => setIsOpen(false)} aria-label="NOX, tableau de bord">
          <Wordmark />
        </Link>
        <button
          onClick={() => setIsOpen(false)}
          className="rounded-lg p-2 text-stone-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Fermer le menu"
        >
          <X className="size-5" />
        </button>
      </div>

      <nav aria-label="Navigation principale" className="flex-1 space-y-1">
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setIsOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-semibold transition-colors duration-150",
                active
                  ? "bg-white/[0.08] text-[#f3ede1] shadow-[inset_0_0_0_1px_rgb(214_169_86/0.25)]"
                  : "text-stone-400 hover:bg-white/[0.05] hover:text-[#f3ede1]"
              )}
            >
              <item.icon
                className={cn("size-[18px]", active ? "text-or" : "text-stone-500 group-hover:text-stone-300")}
                strokeWidth={active ? 2.4 : 2}
              />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 flex items-center gap-3 rounded-2xl bg-white/[0.05] p-2.5 ring-1 ring-inset ring-white/[0.06]">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-b from-or-clair to-or text-xs font-bold text-noir">
          {initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-[#f3ede1]">{name}</span>
          <span className="block text-xs font-medium text-stone-400">
            {profile?.role === "owner" ? "Propriétaire" : "Administrateur"}
          </span>
        </span>
        <button
          onClick={handleSignOut}
          className="rounded-lg p-2 text-stone-400 transition-colors hover:bg-red-500/15 hover:text-red-300"
          aria-label="Se déconnecter"
          title="Se déconnecter"
        >
          <LogOut className="size-[18px]" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Barre supérieure mobile (< lg) */}
      <div className="sticky top-0 z-40 flex items-center justify-between bg-noir px-4 py-2.5 lg:hidden">
        <button
          onClick={() => setIsOpen(true)}
          className="-ml-2 rounded-lg p-2 text-stone-300 hover:bg-white/10"
          aria-label="Ouvrir le menu"
          aria-expanded={isOpen}
        >
          <Menu className="size-6" />
        </button>
        <Link href="/dashboard" aria-label="NOX, tableau de bord">
          <Wordmark />
        </Link>
        <span className="grid size-9 place-items-center rounded-full bg-gradient-to-b from-or-clair to-or text-xs font-bold text-noir">
          {initials}
        </span>
      </div>

      {/* Voile du tiroir mobile */}
      <div
        className={cn(
          "fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden",
          isOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[272px] transition-transform duration-300 ease-out",
          "lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          isOpen ? "translate-x-0 shadow-pop" : "-translate-x-full"
        )}
      >
        {content}
      </aside>
    </>
  );
}
