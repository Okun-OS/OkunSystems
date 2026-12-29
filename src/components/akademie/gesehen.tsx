"use client";

import { useEffect } from "react";

/**
 * Meldet, dass eine Seite wirklich angesehen wurde.
 *
 * Im Browser und nicht beim Erzeugen der Seite: Was der Server vorab lädt,
 * hat noch niemand gelesen.
 */
export function Gesehen({ melde }: { melde: () => Promise<void> }) {
  useEffect(() => {
    void melde();
  }, [melde]);
  return null;
}
