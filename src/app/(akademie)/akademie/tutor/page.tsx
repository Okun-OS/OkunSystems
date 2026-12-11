import { redirect } from "next/navigation";
import { Bot } from "lucide-react";

import { db } from "@/lib/db";
import { alsMitglied } from "@/lib/akademie/mitglied";
import { tutorbudget, tutorverlauf } from "@/lib/akademie/tutor-dienst";
import { darfLektion, istFreigegeben } from "@/lib/akademie/zugriff";

import { tutorFragen, tutorVerlaufLoeschen } from "./aktionen";
import { Tutor } from "./Tutor";

export const dynamic = "force-dynamic";

/**
 * Der Tutor.
 *
 * Er antwortet aus dem Kurs und belegt, was er sagt. Jede Antwort kostet
 * einen Aufruf bei einem KI-Dienst — darum die Grenze je Tag, und darum
 * steht hier offen, wohin die Frage geht.
 */
export default async function TutorSeite({ searchParams }: { searchParams: Promise<{ lektion?: string }> }) {
  const kreis = await alsMitglied("/akademie/tutor");
  if (!(await istFreigegeben("ki_tutor"))) redirect("/akademie");

  const { lektion: lektionId } = await searchParams;
  const [verlauf, budget, lektion] = await Promise.all([
    tutorverlauf(kreis.userId),
    tutorbudget(kreis.userId),
    lektionId && (await darfLektion(kreis.userId, lektionId))
      ? db.learningLesson.findUnique({ where: { id: lektionId }, select: { id: true, title: true } })
      : Promise.resolve(null),
  ]);

  return (
    <div className="max-w-[760px]">
      <div className="mb-2 flex items-center gap-2.5">
        <Bot size={18} className="text-[#00b8ff]" />
        <h1 className="text-2xl font-bold text-[#f0f0f0]">AI Tutor</h1>
      </div>
      <p className="mb-6 text-[12.5px] leading-relaxed text-[#7b8da5]">
        Ihre Frage und die passenden Kursstellen werden zur Beantwortung an einen KI-Dienst (Anthropic) übermittelt.
        Schreiben Sie nichts hinein, was Ihren Betrieb nicht verlassen darf — keine Namen, keine Kundendaten. Der
        Verlauf ist nur für Sie sichtbar und lässt sich jederzeit löschen.
      </p>
      <Tutor
        verlauf={verlauf}
        restAmAnfang={budget.rest}
        grenze={budget.grenze}
        lektion={lektion ? { id: lektion.id, titel: lektion.title } : null}
        fragen={tutorFragen}
        loeschen={tutorVerlaufLoeschen}
      />
    </div>
  );
}
