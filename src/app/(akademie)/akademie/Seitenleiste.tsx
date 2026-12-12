"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Award,
  BookMarked,
  BookOpen,
  Bot,
  Boxes,
  FlaskConical,
  FolderKanban,
  Gamepad2,
  Gift,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  Library,
  LineChart,
  LogOut,
  Menu,
  Monitor,
  Newspaper,
  NotebookPen,
  NotebookText,
  Radar,
  Repeat,
  Route,
  Search,
  Settings,
  Users,
  Wand2,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";

import type { Navgruppe } from "@/lib/akademie/navigation";

import { Suche } from "./Suche";

const SYMBOLE: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  baum: GitBranch,
  pfad: Route,
  spiele: Gamepad2,
  zeugnis: Award,
  arbeitsbuch: NotebookText,
  prompts: Library,
  studio: Wand2,
  playground: FlaskConical,
  workflows: Workflow,
  projekte: FolderKanban,
  tools: Boxes,
  lexikon: BookOpen,
  updates: Newspaper,
  vorteile: Gift,
  tutor: Bot,
  notizen: NotebookPen,
  gemerkt: BookMarked,
  profil: LineChart,
  wiederholen: Repeat,
  suche: Search,
  geraet: Monitor,
  sitze: Users,
  einstellungen: Settings,
  radar: Radar,
};

/**
 * Die Seitenleiste.
 *
 * Auf breiten Bildschirmen steht sie fest; auf dem Telefon ist sie eine
 * Schublade hinter einem Knopf. Dieselbe Liste, dieselbe Reihenfolge — wer
 * am Rechner etwas gefunden hat, findet es unterwegs an derselben Stelle.
 */
export function Seitenleiste({
  gruppen,
  name,
  testhinweis,
  stufe = null,
}: {
  gruppen: Navgruppe[];
  name: string | null;
  testhinweis: boolean;
  /** Stufe und Erfahrung — oder null, wenn XP gerade nicht gezeigt werden. */
  stufe?: { nummer: number; name: string; xp: number; bis: number | null; anteil: number } | null;
}) {
  const pfad = usePathname();
  const [offen, setOffen] = useState(false);
  const [suchtGerade, setSuchtGerade] = useState(false);
  const ausloeser = useRef<HTMLElement | null>(null);

  // Strg oder ⌘ und K öffnet die Suche von überall; ein Schrägstrich auch,
  // solange niemand gerade in ein Feld schreibt.
  useEffect(() => {
    function taste(e: KeyboardEvent) {
      const ziel = e.target as HTMLElement | null;
      const schreibt = ziel?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(ziel?.tagName ?? "");
      if ((e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !schreibt && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        e.preventDefault();
        ausloeser.current = document.activeElement as HTMLElement | null;
        setOffen(false);
        setSuchtGerade(true);
      }
    }
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);

  function oeffneSuche(e: React.MouseEvent<HTMLElement>) {
    ausloeser.current = e.currentTarget;
    setOffen(false);
    setSuchtGerade(true);
  }
  function schliesseSuche() {
    setSuchtGerade(false);
    // Zurück dorthin, wo die Tastatur vorher stand.
    ausloeser.current?.focus();
  }

  const suchknopf = (
    <button
      type="button"
      onClick={oeffneSuche}
      className="mx-3 mt-4 flex items-center gap-2.5 rounded-lg border border-[#16263d] bg-[#0a121d] px-3 py-2 text-left text-[12.5px] text-[#7b8da5] transition-colors hover:border-[#2a3d5c] hover:text-[#8b9bb0]"
    >
      <Search size={14} />
      <span className="flex-1">Suchen</span>
      <kbd className="rounded border border-[#1a2840] px-1.5 py-0.5 font-mono text-[9.5px]">Strg K</kbd>
    </button>
  );

  const istAktiv = (href: string, genau?: boolean) =>
    genau ? pfad === href : pfad === href || pfad.startsWith(href + "/");

  const liste = (
    <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Academy">
      {gruppen.map((g) => (
        <div key={g.titel} className="mb-6 last:mb-0">
          <p className="px-3 mb-2 font-mono text-[9px] uppercase tracking-[0.22em] text-[#7b8da5]">
            {g.titel}
          </p>
          <ul className="space-y-0.5">
            {g.punkte.map((p) => {
              const Symbol = SYMBOLE[p.symbol] ?? LayoutDashboard;
              const aktiv = istAktiv(p.href, p.genau);
              return (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    onClick={() => setOffen(false)}
                    aria-current={aktiv ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition-colors ${
                      aktiv
                        ? "bg-[rgba(0,184,255,.08)] text-[#eaf6ff]"
                        : "text-[#8b9bb0] hover:bg-[rgba(255,255,255,.03)] hover:text-[#dce9f6]"
                    }`}
                  >
                    {aktiv && (
                      <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-[#00b8ff] shadow-[0_0_10px_rgba(0,184,255,.9)]" />
                    )}
                    <Symbol
                      size={15}
                      className={aktiv ? "text-[#00b8ff]" : "text-[#7b8da5] group-hover:text-[#8b9bb0]"}
                    />
                    <span className="truncate">{p.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const kopf = (
    <Link href="/akademie" className="flex items-center gap-2.5" onClick={() => setOffen(false)}>
      <GraduationCap size={19} className="text-[#00b8ff]" />
      <span className="text-[#f0f0f0] font-semibold tracking-tight">
        OKUN <span className="text-[#00b8ff]">Academy</span>
      </span>
    </Link>
  );

  const fuss = (
    <div className="border-t border-[#111e30] px-4 py-4">
      {stufe && (
        <Link href="/akademie/koennen" onClick={() => setOffen(false)} className="group mb-3 block">
          <span className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="truncate text-[11.5px] text-[#c9d4e4] group-hover:text-[#f0f0f0]">
              Stufe {stufe.nummer} · {stufe.name}
            </span>
            <span className="shrink-0 font-mono text-[10px] text-[#7b8da5]">
              {stufe.xp}
              {stufe.bis !== null ? ` / ${stufe.bis}` : ""} XP
            </span>
          </span>
          <span
            className="block h-1 overflow-hidden rounded-full bg-[#12203a]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stufe.anteil}
            aria-label="Fortschritt bis zur nächsten Stufe"
          >
            <span className="ak-fuellen block h-full rounded-full bg-[#00b8ff]" style={{ width: `${stufe.anteil}%` }} />
          </span>
        </Link>
      )}
      {testhinweis && (
        <p className="mb-3 rounded-md border border-[#3d2a0a] bg-[#1a1208] px-2.5 py-1.5 text-[10.5px] leading-snug text-[#f59e0b]">
          Testinhalt — noch nicht die endgültigen Kursmaterialien.
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="truncate text-xs text-[#8b9bb0]">{name ?? "Angemeldet"}</span>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-1.5 text-[11px] text-[#7b8da5] hover:text-[#c9d4e4] transition-colors"
        >
          <LogOut size={12} /> Abmelden
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Breit: fest am Rand. */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-30 w-[248px] flex-col border-r border-[#111e30] bg-[#060a10]">
        <div className="flex h-16 items-center border-b border-[#111e30] px-5">{kopf}</div>
        {suchknopf}
        {liste}
        {fuss}
      </aside>

      {/* Schmal: Leiste oben, Schublade dahinter. */}
      <header className="lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#111e30] bg-[#060a10]/95 px-4 backdrop-blur">
        {kopf}
        <button onClick={oeffneSuche} aria-label="Suchen" className="ml-auto rounded-lg p-2 text-[#8b9bb0] hover:text-[#f0f0f0]">
          <Search size={19} />
        </button>
        <button
          onClick={() => setOffen(true)}
          aria-label="Menü öffnen"
          aria-expanded={offen}
          className="rounded-lg p-2 text-[#8b9bb0] hover:text-[#f0f0f0]"
        >
          <Menu size={20} />
        </button>
      </header>
      {offen && (
        <div className="lg:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menü">
          <button
            aria-label="Menü schließen"
            className="absolute inset-0 bg-black/60"
            onClick={() => setOffen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-[#111e30] bg-[#060a10]">
            <div className="flex h-14 items-center justify-between border-b border-[#111e30] px-4">
              {kopf}
              <button
                onClick={() => setOffen(false)}
                aria-label="Menü schließen"
                className="rounded-lg p-2 text-[#8b9bb0] hover:text-[#f0f0f0]"
              >
                <X size={18} />
              </button>
            </div>
            {liste}
            {fuss}
          </div>
        </div>
      )}
      <Suche offen={suchtGerade} schliesse={schliesseSuche} />
    </>
  );
}
