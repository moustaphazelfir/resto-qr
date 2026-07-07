"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, BookOpen, QrCode, Settings, Menu, X, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";

const navItems = [
  { name: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
  { name: "Mes Cartes", href: "/menus", icon: BookOpen },
  { name: "QR Codes", href: "/qrcodes", icon: QrCode },
  { name: "Paramètres", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const [isOpen, setIsOpen] = React.useState(false);

  React.useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
  };

  const initials = profile?.display_name
    ? profile.display_name.substring(0, 2).toUpperCase()
    : "AD";

  const SidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 p-5">
      {/* Brand + Close */}
      <div className="flex items-center justify-between mb-8">
        <Link href="/dashboard" className="flex items-center gap-2.5 group">
          <div className="h-9 w-9 rounded-xl bg-[#1062FE] flex items-center justify-center shadow-lg shadow-blue-500/30 group-hover:shadow-blue-500/50 transition-shadow">
            <span className="text-white font-extrabold text-sm">RQ</span>
          </div>
          <span className="text-xl font-extrabold tracking-tight text-white">Resto<span className="text-[#1062FE]">QR</span></span>
        </Link>
        <button onClick={() => setIsOpen(false)} className="lg:hidden p-2 text-slate-500 hover:text-white rounded-lg">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Profile Card */}
      <div className="mb-8 p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/50">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#1062FE] to-indigo-500 flex items-center justify-center shrink-0 shadow-md">
            <span className="text-white font-bold text-sm">{initials}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white truncate">{profile?.display_name || "Admin"}</p>
            <p className="text-xs text-slate-500 font-medium">{profile?.role === "owner" ? "Propriétaire" : "Administrateur"}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="space-y-1.5 flex-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 active:scale-[0.98]",
                isActive
                  ? "bg-[#1062FE] text-white shadow-lg shadow-blue-600/25"
                  : "text-slate-400 hover:text-white hover:bg-slate-900"
              )}
            >
              <item.icon className={cn("h-5 w-5", isActive ? "text-white" : "text-slate-500")} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="mt-auto pt-4 border-t border-slate-800/50">
        <button
          onClick={handleSignOut}
          className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-semibold text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all"
        >
          <LogOut className="h-5 w-5" />
          Déconnexion
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Topbar */}
      <div className="lg:hidden sticky top-0 z-40 flex items-center justify-between bg-slate-950 border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => setIsOpen(true)} className="p-2 -ml-2 text-slate-400 hover:text-white rounded-lg">
            <Menu className="h-6 w-6" />
          </button>
          <span className="font-extrabold text-lg text-white">Resto<span className="text-[#1062FE]">QR</span></span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#1062FE] to-indigo-500 flex items-center justify-center">
            <span className="text-white font-bold text-xs">{initials}</span>
          </div>
        </div>
      </div>

      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-out lg:translate-x-0 lg:static lg:inset-0",
          isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        )}
      >
        {SidebarContent}
      </aside>
    </>
  );
}
