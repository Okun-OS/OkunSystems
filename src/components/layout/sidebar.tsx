"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Brain,
  BookOpen,
  Calendar,
  FileText,
  Settings,
  LogOut,
  Radar,
  ChevronDown,
  HeartHandshake,
  Building2,
  Hammer,
  GraduationCap,
} from "lucide-react";
import { OkunLogo } from "./okun-logo";
import { cn } from "@/lib/utils";
import { packageLabel } from "@/lib/packages";

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard", exact: true },
  { href: "/blueprint", icon: Brain, label: "OKUN Blueprint™" },
  /*
    Das Studio steht erst in der Leiste, wenn es etwas zu sehen gibt.

    Ein Punkt, der auf „noch nichts freigegeben" führt, ist kein Hinweis,
    sondern ein Versprechen, das die Seite nicht hält.
  */
  { href: "/portal/studio", icon: Building2, label: "Transformation Studio", nurMitStudio: true },
  /* Aus demselben Grund: Ohne freigegebenes Projekt gibt es nichts zu sehen. */
  { href: "/portal/projekt", icon: Hammer, label: "Umsetzung", nurMitProjekt: true },
  { href: "/portal/lernen", icon: BookOpen, label: "Lernen" },
  /*
    Die Academy steht nur hier, wenn ein Kurs gekauft wurde.

    Sie ist ein eigenes Produkt und kein Teil des Portals — ein Betriebskunde
    kann sie haben oder nicht.
  */
  { href: "/akademie", icon: GraduationCap, label: "OKUN Academy", nurMitAkademie: true },
  /* Ebenso das Radar zur Selbstanalyse: nur, wenn es gekauft oder vergeben wurde. */
  { href: "/radar/analysen", icon: Radar, label: "OKUN Radar", nurMitRadar: true },
  { href: "/termine", icon: Calendar, label: "Termine" },
  { href: "/portal/dokumente", icon: FileText, label: "Dokumente" },
  { href: "/okun-care", icon: HeartHandshake, label: "OKUN Care" },
  { href: "/portal/einstellungen", icon: Settings, label: "Einstellungen" },
];

interface SidebarProps {
  user: {
    name?: string | null;
    email?: string | null;
    companyName?: string | null;
    /** Das gebuchte Paket. Null, solange keines hinterlegt ist. */
    plan?: string | null;
  };
  /** Gibt es ein freigegebenes Haus? Sonst fehlt der Punkt. */
  studioOffen?: boolean;
  /** Gibt es ein für den Kunden freigegebenes Projekt? */
  projektOffen?: boolean;
  /** Wurde ein Academy-Kurs gekauft? */
  akademieOffen?: boolean;
  /** Gibt es einen Zugang zum Radar zur Selbstanalyse? */
  radarOffen?: boolean;
}

export function Sidebar({
  user,
  studioOffen = false,
  projektOffen = false,
  akademieOffen = false,
  radarOffen = false,
}: SidebarProps) {
  const pathname = usePathname();
  const paket = packageLabel(user.plan);

  return (
    <aside className="fixed left-0 top-0 h-full w-[240px] bg-[#060a10] border-r border-[#111e30] flex flex-col z-40">
      <div className="px-5 py-2 border-b border-[#111e30]">
        <OkunLogo size="sm" />
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3">
        {navItems
          .filter((item) => !item.nurMitStudio || studioOffen)
          .filter((item) => !item.nurMitProjekt || projektOffen)
          .filter((item) => !item.nurMitAkademie || akademieOffen)
          .filter((item) => !item.nurMitRadar || radarOffen)
          .map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg mb-0.5 text-sm font-medium transition-all duration-150",
                isActive
                  ? "bg-[rgba(0,184,255,0.12)] text-[#00b8ff]"
                  : "text-[#8899b4] hover:text-[#eef2f7] hover:bg-[#101c2e]"
              )}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#111e30]">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-[#0c1520] cursor-pointer group">
          <div className="w-8 h-8 rounded-full bg-[#00b8ff]/15 border border-[#00b8ff]/25 flex items-center justify-center flex-shrink-0">
            <span className="text-[#00b8ff] text-xs font-bold">
              {user.name?.charAt(0)?.toUpperCase() ?? "?"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[#eef2f7] text-xs font-medium truncate">{user.name}</p>
            <p className="text-[#8899b4] text-xs truncate">{user.companyName ?? user.email}</p>
          </div>
          <ChevronDown size={14} className="text-[#8899b4] flex-shrink-0" />
        </div>
        {/*
          Das gebuchte Paket war im ganzen Portal nirgends zu sehen. Wer nicht
          weiß, was er hat, versteht auch nicht, was ihm fehlt.
        */}
        {paket && (
          <p className="px-3 pt-2 text-[10px] uppercase tracking-[0.18em] text-[#5b6b7f]">
            {paket}
          </p>
        )}

        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg mt-1 text-[#8899b4] hover:text-red-400 hover:bg-[#101c2e] text-sm w-full transition-colors"
        >
          <LogOut size={15} />
          <span>Abmelden</span>
        </button>
      </div>
    </aside>
  );
}
