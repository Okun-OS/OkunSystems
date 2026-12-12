import type { Db } from "@/lib/akademie/lernen/datenbank";

/** Was sql.js nach dem Laden bereitstellt — nur das, was das Labor braucht. */
export type Sqlite = { Database: new () => Db };

declare global {
  interface Window {
    initSqlJs?: (optionen: { locateFile: (datei: string) => string }) => Promise<Sqlite>;
  }
}

/** Wo die beiden Dateien von sql.js liegen: auf dem eigenen Server, unter `public`. Nichts kommt von fremden Hosts. */
export const SQLITE_PFAD = "/akademie/sqlite";

let laden: Promise<Sqlite> | null = null;

/**
 * Lädt SQLite einmal je Seite: das Skript von sql.js und die WebAssembly-Datei,
 * beide vom eigenen Server. Schlägt es fehl, darf der nächste Aufruf es erneut
 * versuchen.
 */
export function ladeSqlite(): Promise<Sqlite> {
  if (laden) return laden;
  laden = new Promise<Sqlite>((fertig, fehler) => {
    const starte = () => {
      if (!window.initSqlJs) return fehler(new Error("SQLite ließ sich nicht starten."));
      window.initSqlJs({ locateFile: (datei) => `${SQLITE_PFAD}/${datei}` }).then(fertig, fehler);
    };
    if (window.initSqlJs) return starte();
    const skript = document.createElement("script");
    skript.src = `${SQLITE_PFAD}/sql-wasm.js`;
    skript.async = true;
    skript.onload = starte;
    skript.onerror = () => fehler(new Error("Die Datei mit SQLite ließ sich nicht laden."));
    document.head.appendChild(skript);
  }).catch((e) => {
    laden = null;
    throw e;
  });
  return laden;
}
