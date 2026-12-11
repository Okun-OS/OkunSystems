import {
  AlarmClockCheck,
  ArrowLeftRight,
  GitBranch,
  LifeBuoy,
  Send,
  Sparkles,
  Tags,
  UserCheck,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { AUSGAENGE, OHNE_WERT, OPERATORNAME, type Knoten, type Knotenart, type Szenario } from "@/lib/akademie/lernen/workflow";

/** Maße eines Schritts auf der Fläche. */
export const KB = 188;
export const KH = 84;

export const FARBE: Record<Knotenart, string> = {
  trigger: "#00b8ff",
  transform: "#8ad8ff",
  klassifikation: "#c9d4e4",
  ki: "#c9d4e4",
  bedingung: "#f5a524",
  aktion: "#3ddc97",
  freigabe: "#f5a524",
  fehler: "#ff6b6b",
};

export const SYMBOL: Record<Knotenart, LucideIcon> = {
  trigger: Zap,
  transform: ArrowLeftRight,
  klassifikation: Tags,
  ki: Sparkles,
  bedingung: GitBranch,
  aktion: Send,
  freigabe: UserCheck,
  fehler: LifeBuoy,
};

export { AlarmClockCheck };

export type Punkt = { x: number; y: number };

export function eingangspunkt(k: Knoten): Punkt {
  return { x: k.x, y: k.y + KH / 2 };
}

export function ausgangspunkt(k: Knoten, port: string): Punkt {
  const ports = AUSGAENGE[k.art];
  const i = Math.max(0, ports.indexOf(port));
  const y = ports.length <= 1 ? KH / 2 : i === 0 ? 26 : KH - 22;
  return { x: k.x + KB, y: k.y + y };
}

/** Die Kurve einer Verbindung — als Pfad und als Funktion für das Datenpaket. */
export function bahn(a: Punkt, b: Punkt): { d: string; punkt: (u: number) => Punkt } {
  const dx = Math.max(46, Math.abs(b.x - a.x) * 0.45);
  const p1 = { x: a.x + dx, y: a.y };
  const p2 = { x: b.x - dx, y: b.y };
  return {
    d: `M ${a.x} ${a.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${b.x} ${b.y}`,
    punkt: (u: number) => {
      const v = 1 - u;
      return {
        x: v * v * v * a.x + 3 * v * v * u * p1.x + 3 * v * u * u * p2.x + u * u * u * b.x,
        y: v * v * v * a.y + 3 * v * v * u * p1.y + 3 * v * u * u * p2.y + u * u * u * b.y,
      };
    },
  };
}

/** Was ein Schritt tut, in einer Zeile — steht auf der Karte unter dem Titel. */
export function kurzfassung(k: Knoten, szenario: Szenario): string {
  const feld = (key?: string) => szenario.felder.find((f) => f.key === key)?.label ?? key ?? "";
  if (k.art === "trigger") return "Hier beginnt der Ablauf";
  if (k.art === "transform") {
    const n = (k.zuordnungen ?? []).filter((z) => z.ziel.trim()).length;
    return n === 0 ? "Noch nichts zugeordnet" : `${n} ${n === 1 ? "Zuordnung" : "Zuordnungen"}`;
  }
  if (k.art === "klassifikation") return "Sortiert in eine Kategorie";
  if (k.art === "ki") {
    const t = (szenario.schritte ?? []).find((x) => x.key === k.schritt);
    if (!t) return "Noch kein Teilschritt gewählt";
    return `liefert ${t.liefert.map((f) => feld(f)).join(", ")}`;
  }
  if (k.art === "bedingung") {
    if (!k.feld || !k.operator) return "Prüft noch nichts";
    return `${feld(k.feld)} ${OPERATORNAME[k.operator]}${OHNE_WERT.includes(k.operator) ? "" : ` ${k.wert ?? ""}`}`;
  }
  if (k.art === "aktion") {
    const a = szenario.aktionen.find((x) => x.key === k.aktion);
    if (!a) return "Noch keine Aktion gewählt";
    // Heißt der Schritt wie seine Aktion, wäre die Zeile eine Wiederholung.
    return a.label === k.titel ? "simuliert — verschickt nichts" : a.label;
  }
  if (k.art === "freigabe") return k.wer ? `Entscheidet: ${k.wer}` : "Ein Mensch entscheidet";
  return "Jemand erfährt vom Fehler";
}

/** Ist Bewegung erwünscht? Gelesen im Moment des Klicks, nicht beim Zeichnen. */
export function bewegungErlaubt(element: Element | null): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return element?.closest("[data-bewegt]")?.getAttribute("data-bewegt") !== "0";
}
