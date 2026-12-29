/**
 * Die Grenze zwischen Kundenportal und Academy.
 *
 * Beide benutzen dieselben Tabellen für Kapitel und Lektionen. Im Portal
 * gibt eine Zuweisung an den Betrieb den Zugang, in der Academy eine
 * Berechtigung nach dem Kauf. Was zu einem Academy-Produkt gehört, darf im
 * Portal weder automatisch freigegeben noch zur Freigabe angeboten werden —
 * sonst wäre der Kurs, den jemand bezahlt, für andere eine Dreingabe.
 *
 * Ein Filter für Prisma: Lernbereiche, an denen kein Academy-Produkt hängt.
 */
export const OHNE_ACADEMY = { akademieProdukte: { none: {} } } as const;
