"use client";

import { Check } from "lucide-react";

import { alsDauer, type Zeitziel } from "@/lib/akademie/lernen/workflow";

type Zeit = { aktiv: number; warten: number; gesamt: number };

/** Ein Zeitziel in Worten — so, wie es im Auftrag stehen würde. */
export function zieltext(ziel: Zeitziel): string {
  const teil = (ab: number | undefined, bis: number | undefined, was: string) => {
    if (ab !== undefined && bis !== undefined) return ab === bis ? `genau ${alsDauer(bis)} ${was}` : `${alsDauer(ab)} bis ${alsDauer(bis)} ${was}`;
    if (bis !== undefined) return `höchstens ${alsDauer(bis)} ${was}`;
    if (ab !== undefined) return `mindestens ${alsDauer(ab)} ${was}`;
    return null;
  };
  return [teil(ziel.gesamtAb, ziel.gesamtBis, "Durchlaufzeit"), teil(ziel.aktivAb, ziel.aktivBis, "Bearbeitung")].filter(Boolean).join(", davon ");
}

function Balken({ name, zeit, groesste, betont }: { name: string; zeit: Zeit; groesste: number; betont: boolean }) {
  const anteil = (n: number) => (groesste > 0 ? `${Math.max(n > 0 ? 0.8 : 0, (n / groesste) * 100)}%` : "0%");
  const wartet = zeit.gesamt > 0 ? Math.round((zeit.warten / zeit.gesamt) * 100) : 0;
  return (
    <div>
      <p className="mb-1 flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
        <span className={betont ? "font-semibold text-[#f0f0f0]" : "text-[#c9d4e4]"}>{name}</span>
        <span className="font-mono text-[11.5px] text-[#f0f0f0]">{alsDauer(zeit.gesamt)}</span>
        <span className="font-mono text-[10.5px] text-[#8a9bb0]">
          {alsDauer(zeit.warten)} Warten · {alsDauer(zeit.aktiv)} Bearbeitung{zeit.gesamt > 0 ? ` · ${wartet} % der Zeit liegt der Vorgang` : ""}
        </span>
      </p>
      <div className="flex h-[14px] w-full overflow-hidden rounded-full bg-[#101b2c]" aria-hidden>
        <span className="h-full bg-[#f5a524] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: anteil(zeit.warten) }} />
        <span className="h-full bg-[#3ddc97] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: anteil(zeit.aktiv) }} />
      </div>
    </div>
  );
}

/**
 * Die Zeit eines Prozesses, sichtbar gemacht.
 *
 * Zwei Farben, mehr nicht: wie lange der Vorgang liegt und wie lange jemand
 * daran arbeitet. Daneben, wenn es einen gibt, der Vergleichswert — beide im
 * selben Maßstab, damit der Unterschied nicht geschätzt werden muss.
 */
export function Zeitbild({
  eigene,
  name,
  vergleich,
  ziel,
  zielErreicht,
}: {
  eigene: Zeit | null;
  name: string;
  vergleich?: { titel: string; gesamt: number; aktiv: number };
  /** Nur mit Selbstkontrolle: das Ziel dieser Stufe in Worten. */
  ziel?: Zeitziel;
  zielErreicht?: boolean;
}) {
  const fest: Zeit | null = vergleich ? { gesamt: vergleich.gesamt, aktiv: vergleich.aktiv, warten: Math.max(0, vergleich.gesamt - vergleich.aktiv) } : null;
  const groesste = Math.max(eigene?.gesamt ?? 0, fest?.gesamt ?? 0);
  const gespart = eigene && fest ? fest.gesamt - eigene.gesamt : null;
  return (
    <section className="mt-4 rounded-xl border border-[#1a2840] bg-[#0c1520] p-5" aria-label="Zeit des Prozesses">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h4 className="text-[13px] font-semibold text-[#f0f0f0]">Durchlaufzeit</h4>
        <span className="flex items-center gap-3 font-mono text-[10px] text-[#8a9bb0]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#f5a524]" aria-hidden /> Warten
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#3ddc97]" aria-hidden /> Bearbeitung
          </span>
        </span>
      </div>
      <div className="space-y-3.5">
        {fest && vergleich && <Balken name={vergleich.titel} zeit={fest} groesste={groesste} betont={false} />}
        {eigene ? (
          <Balken name={name} zeit={eigene} groesste={groesste} betont />
        ) : (
          <p className="text-[12.5px] leading-relaxed text-[#8a9bb0]">Sobald dein Ablauf lauffähig ist, steht hier seine Zeit.</p>
        )}
      </div>
      {gespart !== null && gespart !== 0 && (
        <p className="mt-3 text-[12.5px] leading-relaxed text-[#c9d4e4]">
          {gespart > 0 ? `${alsDauer(gespart)} schneller als „${vergleich?.titel}“.` : `${alsDauer(-gespart)} langsamer als „${vergleich?.titel}“.`}
        </p>
      )}
      {ziel && (
        <p className={`mt-2 inline-flex items-center gap-1.5 text-[12.5px] ${zielErreicht ? "text-[#3ddc97]" : "text-[#8a9bb0]"}`}>
          {zielErreicht && <Check size={13} />} Ziel dieser Stufe: {zieltext(ziel)}
          {zielErreicht ? " — erreicht" : ""}
        </p>
      )}
      <p className="mt-2 text-[11px] text-[#7b8da5]">Die Zeiten sind Annahmen der Übung, keine Messung.</p>
    </section>
  );
}
