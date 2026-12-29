"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { mitgliedOderNull } from "@/lib/akademie/mitglied";
import {
  legeProjektAn,
  loescheProjekt,
  reicheProjektEin,
  speichereProjekt,
  zieheProjektZurueck,
} from "@/lib/akademie/projekte-dienst";
import { istFreigegeben } from "@/lib/akademie/zugriff";

const BASIS = "/akademie/projekte";

async function kreisOderNull() {
  const kreis = await mitgliedOderNull();
  return kreis && (await istFreigegeben("projekte_privat")) ? kreis : null;
}

export async function projektAnlegen(formData: FormData) {
  const kreis = await kreisOderNull();
  if (!kreis) return;
  const ergebnis = await legeProjektAn(kreis.userId, String(formData.get("titel") ?? ""));
  if ("fehler" in ergebnis) redirect(`${BASIS}?hinweis=${encodeURIComponent(ergebnis.fehler)}`);
  redirect(`${BASIS}/${ergebnis.id}`);
}

function inhaltAus(formData: FormData) {
  return {
    titel: formData.get("titel"),
    ausgangslage: formData.get("ausgangslage"),
    vorgehen: formData.get("vorgehen"),
    ergebnis: formData.get("ergebnis"),
    werkzeuge: formData.get("werkzeuge"),
    link: formData.get("link"),
  };
}

export async function projektSpeichern(formData: FormData) {
  const kreis = await kreisOderNull();
  const id = String(formData.get("id") ?? "");
  if (!kreis || !id) return;
  const ergebnis = await speichereProjekt(kreis.userId, id, inhaltAus(formData));
  revalidatePath(`${BASIS}/${id}`);
  redirect(`${BASIS}/${id}?${"fehler" in ergebnis ? `hinweis=${encodeURIComponent(ergebnis.fehler)}` : "gespeichert=1"}`);
}

/** Speichern und einreichen in einem Zug — eingereicht wird, was im Formular steht. */
export async function projektEinreichen(formData: FormData) {
  const kreis = await kreisOderNull();
  const id = String(formData.get("id") ?? "");
  if (!kreis || !id) return;
  if (!(await istFreigegeben("projekt_review"))) {
    redirect(`${BASIS}/${id}?hinweis=${encodeURIComponent("Die Bewertung von Projekten ist derzeit nicht geöffnet.")}`);
  }
  const gespeichert = await speichereProjekt(kreis.userId, id, inhaltAus(formData));
  if ("fehler" in gespeichert) redirect(`${BASIS}/${id}?hinweis=${encodeURIComponent(gespeichert.fehler)}`);
  const ergebnis = await reicheProjektEin(kreis.userId, id);
  revalidatePath(`${BASIS}/${id}`);
  if ("fehlt" in ergebnis) {
    redirect(`${BASIS}/${id}?hinweis=${encodeURIComponent(`Zum Einreichen fehlt noch: ${ergebnis.fehlt.join(", ")}.`)}`);
  }
  redirect(`${BASIS}/${id}?eingereicht=1`);
}

export async function projektZurueckziehen(formData: FormData) {
  const kreis = await kreisOderNull();
  const id = String(formData.get("id") ?? "");
  if (!kreis || !id) return;
  await zieheProjektZurueck(kreis.userId, id);
  revalidatePath(`${BASIS}/${id}`);
}

export async function projektLoeschen(formData: FormData) {
  const kreis = await kreisOderNull();
  const id = String(formData.get("id") ?? "");
  if (!kreis || !id) return;
  const weg = await loescheProjekt(kreis.userId, id);
  revalidatePath(BASIS);
  redirect(weg ? BASIS : `${BASIS}/${id}?hinweis=${encodeURIComponent("Ein eingereichtes Projekt lässt sich nicht löschen. Ziehen Sie es zuerst zurück.")}`);
}
