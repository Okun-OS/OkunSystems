import { redirect } from "next/navigation";
import { FlaskConical } from "lucide-react";

import { meinPrompt } from "@/lib/akademie/bibliothek-dienst";
import { kiBudget } from "@/lib/akademie/ki-budget";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { istFreigegeben } from "@/lib/akademie/zugriff";

import { promptAnlegen } from "../bibliothek-aktionen";
import { playgroundAusfuehren } from "../tutor/aktionen";
import { Playground } from "./Playground";

export const dynamic = "force-dynamic";

/**
 * Der Playground: einen Auftrag ausprobieren, ohne die Academy zu verlassen.
 *
 * Jeder Lauf kostet einen Aufruf bei einem KI-Dienst. Darum die Grenze je
 * Tag — der Playground ist zum Ausprobieren da, nicht als Ersatz für ein
 * eigenes Konto bei einem Anbieter.
 */
export default async function PlaygroundSeite({ searchParams }: { searchParams: Promise<{ prompt?: string }> }) {
  const kreis = await alsMitglied("/akademie/playground");
  if (!(await istFreigegeben("playground"))) redirect("/akademie");

  const { prompt: promptId } = await searchParams;
  const [budget, eigener] = await Promise.all([
    kiBudget(kreis.userId, "playground"),
    promptId ? meinPrompt(kreis.userId, promptId) : Promise.resolve(null),
  ]);

  return (
    <div className="max-w-[980px]">
      <div className="mb-2 flex items-center gap-2.5">
        <FlaskConical size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">AI Playground</h1>
      </div>
      <p className="mb-6 max-w-[720px] text-[12.5px] leading-relaxed text-[#7b8da5]">
        Ihr Auftrag wird zur Ausführung an einen KI-Dienst (Anthropic) übermittelt und hier nicht gespeichert.
        Schreiben Sie nichts hinein, was Ihren Betrieb nicht verlassen darf — keine Namen, keine Kundendaten, keine
        Zugangsdaten.
      </p>
      <Playground
        anfang={eigener?.versionen[0]?.text ?? ""}
        restAmAnfang={budget.rest}
        grenze={budget.grenze}
        ausfuehren={playgroundAusfuehren}
        speichern={promptAnlegen}
      />
    </div>
  );
}
