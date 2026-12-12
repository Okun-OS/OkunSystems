import { zerlegeText, type Stueck } from "@/lib/akademie/text";

function Zeile({ stuecke }: { stuecke: Stueck[] }) {
  return (
    <>
      {stuecke.map((s, i) => {
        if (s.art === "fett") return <strong key={i} className="font-semibold text-[#f0f0f0]">{s.text}</strong>;
        if (s.art === "kursiv") return <em key={i}>{s.text}</em>;
        if (s.art === "code")
          return (
            <code key={i} className="rounded bg-[#101c2e] px-1.5 py-0.5 font-mono text-[0.88em] text-[#8ad8ff]">
              {s.text}
            </code>
          );
        if (s.art === "link")
          return (
            <a
              key={i}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#00b8ff] underline decoration-[#00b8ff]/40 underline-offset-2 hover:decoration-[#00b8ff]"
            >
              {s.text}
            </a>
          );
        return <span key={i}>{s.text}</span>;
      })}
    </>
  );
}

/**
 * Der Text einer Lektion, gesetzt zum Lesen.
 *
 * Schmale Zeilen, großzügiger Abstand: Eine Textlektion wird gelesen, nicht
 * überflogen — sie bekommt dieselbe Sorgfalt wie ein Video.
 */
export function Textinhalt({ text }: { text: string }) {
  const bloecke = zerlegeText(text);
  return (
    <div className="max-w-[68ch] text-[15px] leading-[1.75] text-[#c9d4e4]">
      {bloecke.map((b, i) => {
        if (b.art === "ueberschrift") {
          const klasse =
            b.stufe === 1
              ? "text-xl font-bold text-[#f0f0f0] mt-8 mb-3 first:mt-0"
              : b.stufe === 2
                ? "text-base font-semibold text-[#f0f0f0] mt-7 mb-2.5 first:mt-0"
                : "text-sm font-semibold text-[#dce9f6] mt-6 mb-2 first:mt-0";
          return b.stufe === 1 ? (
            <h2 key={i} className={klasse}><Zeile stuecke={b.stuecke} /></h2>
          ) : b.stufe === 2 ? (
            <h3 key={i} className={klasse}><Zeile stuecke={b.stuecke} /></h3>
          ) : (
            <h4 key={i} className={klasse}><Zeile stuecke={b.stuecke} /></h4>
          );
        }
        if (b.art === "liste") {
          const Liste = b.geordnet ? "ol" : "ul";
          return (
            <Liste
              key={i}
              className={`my-4 space-y-1.5 pl-5 ${b.geordnet ? "list-decimal" : "list-disc"} marker:text-[#7b8da5]`}
            >
              {b.punkte.map((p, k) => (
                <li key={k}><Zeile stuecke={p} /></li>
              ))}
            </Liste>
          );
        }
        if (b.art === "zitat") {
          return (
            <blockquote key={i} className="my-5 border-l-2 border-[#00b8ff]/50 pl-4 text-[#a8b5c6]">
              <Zeile stuecke={b.stuecke} />
            </blockquote>
          );
        }
        if (b.art === "code") {
          return (
            <pre
              key={i}
              className="my-5 overflow-x-auto rounded-lg border border-[#1a2840] bg-[#080c14] p-4 font-mono text-[12.5px] leading-relaxed text-[#c9d4e4]"
            >
              {b.text}
            </pre>
          );
        }
        return (
          <p key={i} className="my-4 first:mt-0">
            <Zeile stuecke={b.stuecke} />
          </p>
        );
      })}
    </div>
  );
}
