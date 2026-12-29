/**
 * Unit-Tests der Rechen- und Template-Kerne.
 * Ausführen mit: npx tsx tests/unit.ts
 */
import assert from "node:assert/strict";
import {
  SLOTS,
  WECHSEL_SPERRE_TAGE,
  PULS_FRIST_MS,
  CODE_VERSUCHE,
  pruefeAufnahme,
  naechsterTauschAb,
  pruefeWiedergabe,
  laeuftNoch,
  erzeugeCode,
  hashe,
  pruefeCode,
  wasserzeichen,
  teilungsverdacht,
  type Geraet,
} from "../src/lib/akademie/zugang";
import {
  FREIGABEN,
  abgeschalteteAus,
  istAktiv as freigabeAktiv,
  fehlendeVoraussetzungen,
  haengtDaran,
  standardVon,
} from "../src/lib/akademie/freigaben";
import { TAGESGRENZE, budgetstand } from "../src/lib/akademie/ki-budget";
import { zerlegeText, zerlegeZeile } from "../src/lib/akademie/text";
import { alsText, offene, platzhalterIn, setzeEin } from "../src/lib/akademie/vorlage";
import {
  ABRUF_GRENZE,
  abrufErlaubt,
  fehltZurVeroeffentlichung,
  filtere,
  fuerSuche,
  kategorienVon,
  leseDaten,
  leseTags,
  liste as datenListe,
  markenFuer,
  rahmenfelder,
  vollstaendigkeit,
  zeichen as datenZeichen,
  zeilen as datenZeilen,
  zweckeVon,
  type Karte,
} from "../src/lib/akademie/bibliothek";
import { alsWerkzeug } from "../src/lib/akademie/werkzeug";
import { leseNachFeldern, vergibKennungen, zahl as feldZahl, zeilen as feldZeilen } from "../src/lib/akademie/felder";
import { BESCHREIBUNG } from "../src/lib/akademie/bibliothek";
import { abschnitteAus, arbeitsbuchHtml, bereinigeAntworten, fortschritt as buchFortschritt, leseAntworten } from "../src/lib/akademie/arbeitsbuch";
import { MINDESTENS, bereinige as bereinigeProjekt, darfBearbeiten, darfLoeschen, fehltZumEinreichen, portfolioHtml } from "../src/lib/akademie/projekte";
import { baumstand, ebenen, gueltigeKanten, leseVoraussetzungen, ordneAn, schliesstKreis, type Knoten } from "../src/lib/akademie/kompetenzbaum";
import { HOECHSTENS_AUF_EINMAL, anstehend, auszeichnungen, errungenschaften, leseGefeiert, type Lage } from "../src/lib/akademie/errungenschaften";
import { alsAnteil, bereinigeEinstufung, inWochen, lernpfad, profil as kompetenzprofil } from "../src/lib/akademie/profil";
import { ausschnitt, enthaeltAlle, fundstelle, hebeHervor, ordne, varianten, zerlegeAnfrage } from "../src/lib/akademie/suche";
import { AUFFAELLIG_AB_FACH, AUFFAELLIG_MINDESTENS, LADEN_MAX_FACH, LADEN_MINDESTENS, auffaelligGeladen, bereich, groesseAus, gueltigkeitSekunden, ladegrenzeErreicht, ladungen, tagVon } from "../src/lib/akademie/medien";
import { Ueberlastet, nochFrei, schlange, vergissDrossel } from "../src/lib/akademie/drossel";
import { personalisiere, stempeltext } from "../src/lib/akademie/exemplar";
import { PDFDocument } from "pdf-lib";
import { FEHLVERSUCHE_MAX, FENSTER_MS, gesperrtBis, kontoSchluessel, netzSchluessel, wartezeit } from "../src/lib/anmeldung";
import { ERINNERUNG_BIS_TAGE, NEU_JE_TAG, PAUSEN, SITZUNG_MAX, naechsterStand, sitzung, sollErinnern, verteilung, type Kandidat, type Stand } from "../src/lib/akademie/wiederholung";
import { baueTutoranfrage, bewertePassage, fragewoerter, genannteQuellen, leseQuellen, quellenFuer, stuecke, waehlePassagen, type Passage } from "../src/lib/akademie/tutor";
import {
  SPIELE,
  geheWeg,
  laengsteAbfolge,
  leseSpiel,
  loesungFuer,
  mische,
  spielFehlt,
  spielkarte,
  trefferquote,
  werteAus,
  zeigtLoesung,
} from "../src/lib/akademie/spiele";
import {
  aktivesKapitel,
  alsVtt,
  formatGroesse,
  formatZeit,
  kapitelAlsText,
  kapitelAusJson,
  leseKapitel,
  leseUntertitel,
  leseZeit,
  segmente,
  sichereAdresse,
  transkript,
} from "../src/lib/akademie/lektion";
import { gilt, bekommtUpdates, updatesBis } from "../src/lib/akademie/berechtigung";
import {
  ARTEN,
  PUNKTE_MAX,
  VERSUCHE_JE_TAG,
  ABSTAND_MS,
  darfVersuchen,
  istArt,
  istBestanden,
  lesePunkte,
  leseRueckmeldung,
  rundenFuer,
  stufeVon,
  stufenFortschritt,
  xpAus,
} from "../src/lib/akademie/aufgaben";
import { naechsteRunde } from "../src/lib/akademie/uebung";
import {
  aufwandJeSchritt,
  dickstesEnde,
  engpassPunkte,
  leseEingabe,
  leseEngpass,
  PUNKTE_WAHL,
} from "../src/lib/akademie/aufgaben";
import {
  SPERRE_STUNDEN,
  bestanden as pruefungBestanden,
  darfAntreten,
  note,
  zertifikatsnummer,
} from "../src/lib/akademie/pruefung";
import {
  roundCents,
  multiplyQuantity,
  applyDiscountBp,
  vatFromNet,
  parseAmountToCents,
  parseQuantityToMilli,
  parseVatRateToBp,
} from "../src/lib/money";
import {
  renderTemplate,
  extractPlaceholders,
  escapeHtml,
} from "../src/lib/documents/template-engine";
import { renderPlaceholders } from "../src/lib/closing/scripts";
import { pruefeAlle, pruefeErklaerung } from "../src/lib/closing/erklaerungen";
import {
  normalizeStatus,
  canTransition,
  forwardPath,
  allowedTransitions,
} from "../src/lib/closing/state-machine";
import {
  validateMasterData,
  MASTER_DATA_FIELDS,
  REGISTERED_LEGAL_FORMS,
  type ResolvedRequirement,
} from "../src/lib/closing/master-data";
import { calculateInvoiceTotals } from "../src/lib/invoicing/calc";
import {
  berlinAusEingabe,
  berlinStundeVon,
  berlinTagesgrenzen,
  berlinWochentagVon,
  berlinZeitpunkt,
  formatiereBerlin,
} from "../src/lib/zeit";
import { canAccessAdminPath, homeFor } from "../src/lib/closing/role-access";
import {
  angebotAufDerBuehne,
  kannGezeigtWerden,
  knopfBeschriftung,
} from "../src/lib/closing/angebot-sicht";
import { sha256Canonical } from "../src/lib/documents/hash";
import {
  aggregateSignals,
  aggregateSolutionRefs,
  matchSolutions,
} from "../src/lib/blueprint/recommendation-engine";
import type {
  EvaluatedQuestion,
  SolutionInput,
} from "../src/lib/blueprint/types";
import {
  analyseFlow,
  analyseSystems,
  evaluatePillar3,
  minutesPerMonth,
  selectFlows,
  summariseFlows,
  summariseTasks,
  type FlowRecord,
  type SystemRecord,
  type TaskRecord,
} from "../src/lib/blueprint/pillar3-engine";
import {
  DURATION_BANDS,
  FREQUENCY_BANDS,
  MAX_TASKS,
  PURPOSES,
  STATIONS,
  TASK_CATALOG,
  flowByKey,
} from "../src/lib/blueprint/pillar3-catalog";
import { careKontakt, mailtoLink, whatsappLink } from "../src/lib/care/kontakt";
import { careArtLabel, istCareArt } from "../src/lib/care/katalog";
import {
  leseKosten,
  istBindung,
  istZufriedenheit,
  MAX_KOSTEN_PRO_MONAT,
} from "../src/lib/blueprint/pillar3-catalog";
import { summiereKosten } from "../src/lib/blueprint/pillar3-engine";
import { anweisung, lage, type Kontext } from "../src/lib/vorbereitung/kontext";
import {
  fuehrtZurBesprechung,
  hatVideoraum,
  terminart,
  terminartLabel,
  waehlbareArten,
  STANDARD_ART,
} from "../src/lib/termine/arten";
import { leseHinweise, leseBeistand } from "../src/lib/termine/beistand";
import { gegenueber, darfOhneKunden } from "../src/lib/termine/gegenueber";
import { WERKZEUGE } from "../src/lib/vorbereitung/werkzeuge";
import {
  legeSchabloneAn,
  ersparnis,
  workforceImPaket,
  WORKFORCE_ZWECKE,
  type Programm,
} from "../src/lib/grundlagen/schablone";
import {
  auftragsPosten,
  istMeilensteinZustand,
  projektFortschritt,
  projektStatus,
  zustandLabel,
  type AuftragsPosten,
} from "../src/lib/projekt/auftrag";
import {
  baueCheckliste,
  fortschritt,
  naechsterSchritt,
  ONBOARDING_SCHRITTE,
  type OnboardingStand,
} from "../src/lib/onboarding/checkliste";

let passed = 0;
/** Tests, die auf etwas warten müssen. Sie laufen am Ende, der Reihe nach. */
const wartende: (() => Promise<void>)[] = [];
function testAsync(name: string, fn: () => Promise<void>) {
  wartende.push(async () => {
    try {
      await fn();
      passed++;
      console.log(`  ✓ ${name}`);
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(err);
      process.exitCode = 1;
    }
  });
}
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log("\nmoney");
test("roundCents rundet kaufmännisch, auch negativ", () => {
  assert.equal(roundCents(0.5), 1);
  assert.equal(roundCents(1.4999), 1);
  assert.equal(roundCents(-0.5), -1);
  assert.equal(roundCents(2.5), 3);
});
test("multiplyQuantity ist frei von Floating-Point-Drift", () => {
  // 0,1 × 3 × 1000 Cent → klassischer Float-Fehlerfall
  assert.equal(multiplyQuantity(1000, 300), 300);
  assert.equal(multiplyQuantity(3333, 3000), 9999);
  assert.equal(multiplyQuantity(12345, 1500), 18518); // 123,45 × 1,5 = 185,175 → 185,18
});
test("vatFromNet rechnet in Basispunkten", () => {
  assert.equal(vatFromNet(100000, 1900), 19000);
  assert.equal(vatFromNet(999, 1900), 190); // 1,8981 → 1,90
  assert.equal(vatFromNet(100000, 700), 7000);
});
test("applyDiscountBp", () => {
  assert.equal(applyDiscountBp(100000, 1000), 90000);
  assert.equal(applyDiscountBp(999, 1000), 899);
  assert.throws(() => applyDiscountBp(1000, 20000));
});
test("parseAmountToCents akzeptiert deutsche und englische Schreibweise", () => {
  assert.equal(parseAmountToCents("1.234,56"), 123456);
  assert.equal(parseAmountToCents("1234.56"), 123456);
  assert.equal(parseAmountToCents("1234"), 123400);
  assert.equal(parseAmountToCents("12,5"), 1250);
  assert.equal(parseAmountToCents("0,005"), 1); // aufrunden auf 1 Cent
  assert.equal(parseAmountToCents("-49,99"), -4999);
  assert.equal(parseAmountToCents("abc"), null);
  assert.equal(parseAmountToCents(""), null);
});
test("parseQuantityToMilli", () => {
  assert.equal(parseQuantityToMilli("1,5"), 1500);
  assert.equal(parseQuantityToMilli("2"), 2000);
  assert.equal(parseQuantityToMilli("0,125"), 125);
  assert.equal(parseQuantityToMilli("x"), null);
});
test("parseVatRateToBp", () => {
  assert.equal(parseVatRateToBp("19"), 1900);
  assert.equal(parseVatRateToBp("7,5"), 750);
  assert.equal(parseVatRateToBp("0"), 0);
  assert.equal(parseVatRateToBp("120"), null);
});

console.log("\ninvoice calculation");
test("Summen werden serverseitig exakt berechnet", () => {
  const result = calculateInvoiceTotals({
    vatMode: "standard",
    defaultVatRateBp: 1900,
    items: [
      { description: "Paket", quantityMilli: 1000, unitPriceCents: 1250000, vatRateBp: 1900, discountBp: 0 },
      { description: "Workshop", quantityMilli: 2500, unitPriceCents: 48000, vatRateBp: 1900, discountBp: 0 },
      { description: "Care", quantityMilli: 12000, unitPriceCents: 29900, vatRateBp: 700, discountBp: 0 },
    ],
  });
  assert.equal(result.items[0].netAmountCents, 1250000);
  assert.equal(result.items[1].netAmountCents, 120000); // 480,00 × 2,5
  assert.equal(result.items[2].netAmountCents, 358800); // 299,00 × 12
  assert.equal(result.netTotalCents, 1250000 + 120000 + 358800);
  assert.equal(result.items[0].vatAmountCents, 237500);
  assert.equal(result.items[2].vatAmountCents, 25116);
  assert.equal(
    result.vatTotalCents,
    result.items.reduce((sum, i) => sum + i.vatAmountCents, 0)
  );
  assert.equal(result.grossTotalCents, result.netTotalCents + result.vatTotalCents);
  assert.equal(result.vatBreakdown.length, 2);
});
test("beliebig viele Positionen – genau eine bleibt genau eine", () => {
  const one = calculateInvoiceTotals({
    vatMode: "standard",
    defaultVatRateBp: 1900,
    items: [{ description: "A", quantityMilli: 1000, unitPriceCents: 100, vatRateBp: 1900, discountBp: 0 }],
  });
  assert.equal(one.items.length, 1);
  const ten = calculateInvoiceTotals({
    vatMode: "standard",
    defaultVatRateBp: 1900,
    items: Array.from({ length: 10 }, (_, i) => ({
      description: `Pos ${i + 1}`,
      quantityMilli: 1000,
      unitPriceCents: 1000,
      vatRateBp: 1900,
      discountBp: 0,
    })),
  });
  assert.equal(ten.items.length, 10);
  assert.equal(ten.netTotalCents, 10000);
  assert.equal(ten.items[9].position, 10);
});
test("reverse_charge erzeugt keinen Steuerbetrag", () => {
  const result = calculateInvoiceTotals({
    vatMode: "reverse_charge",
    defaultVatRateBp: 1900,
    items: [{ description: "A", quantityMilli: 1000, unitPriceCents: 100000, vatRateBp: 1900, discountBp: 0 }],
  });
  assert.equal(result.vatTotalCents, 0);
  assert.equal(result.grossTotalCents, 100000);
});
test("leere Positionen werden abgewiesen", () => {
  assert.throws(() =>
    calculateInvoiceTotals({ vatMode: "standard", defaultVatRateBp: 1900, items: [] })
  );
});

console.log("\ntemplate engine");
test("einfache Platzhalter werden escaped", () => {
  const out = renderTemplate("Hallo {{customer.name}}", {
    customer: { name: '<script>alert("x")</script>' },
  });
  assert.equal(out, "Hallo &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
});
test("{{#each}} erzeugt echte Wiederholung", () => {
  const out = renderTemplate(
    "{{#each invoice.items}}<tr><td>{{@number}}</td><td>{{description}}</td><td>{{net}}</td></tr>{{/each}}",
    { invoice: { items: [{ description: "A", net: "1,00" }, { description: "B", net: "2,00" }] } }
  );
  assert.equal(
    out,
    "<tr><td>1</td><td>A</td><td>1,00</td></tr><tr><td>2</td><td>B</td><td>2,00</td></tr>"
  );
});
test("{{#each}} sieht den äußeren Kontext", () => {
  const out = renderTemplate("{{#each items}}{{currency}}{{amount}} {{/each}}", {
    currency: "€",
    items: [{ amount: "1" }, { amount: "2" }],
  });
  assert.equal(out, "€1 €2 ");
});
test("{{#if}}/{{else}}", () => {
  const tpl = "{{#if customer.vatId}}USt-IdNr.: {{customer.vatId}}{{else}}—{{/if}}";
  assert.equal(renderTemplate(tpl, { customer: { vatId: "DE123" } }), "USt-IdNr.: DE123");
  assert.equal(renderTemplate(tpl, { customer: { vatId: null } }), "—");
});
test("dreifache Klammern rendern rohes HTML", () => {
  assert.equal(renderTemplate("{{{block}}}", { block: "<b>x</b>" }), "<b>x</b>");
});
test("fehlende Platzhalter werden gemeldet, nicht geraten", () => {
  const missing: string[] = [];
  const out = renderTemplate("{{a}}|{{b.c}}", { a: "x" }, { collectMissing: missing, missingValue: "—" });
  assert.equal(out, "x|—");
  assert.deepEqual(missing, ["b.c"]);
});
test("extractPlaceholders findet alle Pfade", () => {
  const found = extractPlaceholders(
    "{{invoice.number}}{{#each invoice.items}}{{description}}{{/each}}{{#if x}}{{y}}{{/if}}"
  );
  assert.ok(found.includes("invoice.number"));
  assert.ok(found.includes("invoice.items"));
  assert.ok(found.includes("y"));
});
test("escapeHtml", () => {
  assert.equal(escapeHtml("a&b<c>"), "a&amp;b&lt;c&gt;");
});

console.log("\nclosing scripts");
test("Script-Platzhalter werden mit echten Vertragsdaten gefüllt", () => {
  const { text, unresolved } = renderPlaceholders(
    "Sie haben sich für {{package_name}} zu einer einmaligen Investition von {{one_time_price_net}} € netto entschieden.",
    { package_name: "OKUN Foundation", one_time_price_net: "12.500,00" }
  );
  assert.equal(
    text,
    "Sie haben sich für OKUN Foundation zu einer einmaligen Investition von 12.500,00 € netto entschieden."
  );
  assert.deepEqual(unresolved, []);
});
test("fehlende Script-Platzhalter bleiben sichtbar stehen", () => {
  const { text, unresolved } = renderPlaceholders("{{package_name}} / {{minimum_term}}", {
    package_name: "OKUN Operations",
  });
  assert.equal(text, "OKUN Operations / {{minimum_term}}");
  assert.deepEqual(unresolved, ["minimum_term"]);
});

console.log("\nstate machine");
test("Legacy-Status werden normalisiert", () => {
  assert.equal(normalizeStatus("in_progress"), "closing_in_progress");
  assert.equal(normalizeStatus("consent_given"), "consents_confirmed");
  assert.equal(normalizeStatus("verloren"), "lost");
  assert.equal(normalizeStatus(null), "lead");
});
test("nur erlaubte Übergänge", () => {
  assert.ok(canTransition("consent_pending", "consents_confirmed"));
  assert.ok(!canTransition("lead", "paid"));
  assert.ok(!canTransition("consents_confirmed", "customer_activated"));
  assert.ok(canTransition("payment_pending", "paid"));
  assert.ok(canTransition("paid", "customer_activated"));
});
test("lost/cancelled sind aus laufenden Status erreichbar", () => {
  assert.ok(allowedTransitions("offer_presented").includes("lost"));
  assert.ok(allowedTransitions("offer_presented").includes("cancelled"));
  assert.ok(!allowedTransitions("customer_activated").includes("lost"));
});
test("forwardPath findet mehrstufige Wege", () => {
  assert.deepEqual(forwardPath("offer_presented", "consent_pending"), [
    "agreement_reached",
    "consent_pending",
  ]);
  assert.deepEqual(forwardPath("paid", "paid"), []);
  assert.equal(forwardPath("customer_activated", "lead"), null);
});

console.log("\nmaster data");
const requirements: ResolvedRequirement[] = MASTER_DATA_FIELDS.map((f, i) => ({
  ...f,
  isRequired: f.defaultRequired,
  legalForms: f.defaultLegalForms,
  isActive: true,
  displayOrder: i,
}));
test("GmbH benötigt Registerangaben", () => {
  const result = validateMasterData(
    {
      name: "Muster GmbH",
      legalForm: "gmbh",
      street: "Hauptstr.",
      houseNumber: "1",
      postalCode: "10115",
      city: "Berlin",
      country: "Deutschland",
      contactFirstName: "Max",
      contactLastName: "Muster",
      contactPosition: "Geschäftsführer",
      contactEmail: "max@muster.de",
    },
    requirements
  );
  assert.equal(result.complete, false);
  assert.deepEqual(
    result.missing.map((m) => m.key).sort(),
    ["registerCourt", "registerNumber"]
  );
});
test("eine Rechtsform als Etikett statt als Schlüssel fällt auf", () => {
  /*
    Im Katalog steht `gmbh`, angezeigt wird „GmbH". Landet das Etikett im
    Feld, greift keine rechtsformabhängige Regel mehr: Registergericht und
    -nummer werden stillschweigend nicht verlangt, und der Vertrag entsteht
    ohne sie. Dieser Test hält fest, dass das kein Zufall sein darf.
  */
  const basis = {
    name: "Muster GmbH",
    street: "Hauptstr.",
    houseNumber: "1",
    postalCode: "10115",
    city: "Berlin",
    country: "Deutschland",
    contactFirstName: "Max",
    contactLastName: "Muster",
    contactPosition: "Geschäftsführer",
    contactEmail: "max@muster.de",
  };

  const mitSchluessel = validateMasterData({ ...basis, legalForm: "gmbh" }, requirements);
  assert.deepEqual(mitSchluessel.missing.map((m) => m.key).sort(), [
    "registerCourt",
    "registerNumber",
  ]);

  const mitEtikett = validateMasterData({ ...basis, legalForm: "GmbH" }, requirements);
  assert.equal(
    mitEtikett.missing.length,
    0,
    "ein Etikett im Feld lässt die Registerangaben durchrutschen"
  );
  assert.ok(
    !REGISTERED_LEGAL_FORMS.includes("GmbH"),
    "der Katalog kennt nur Schlüssel in Kleinschreibung"
  );
});

test("Einzelunternehmen benötigt keine Registerangaben", () => {
  const result = validateMasterData(
    {
      name: "Max Muster",
      legalForm: "einzelunternehmen",
      street: "Hauptstr.",
      houseNumber: "1",
      postalCode: "10115",
      city: "Berlin",
      country: "Deutschland",
      contactFirstName: "Max",
      contactLastName: "Muster",
      contactPosition: "Inhaber",
      contactEmail: "max@muster.de",
    },
    requirements
  );
  assert.equal(result.complete, true, JSON.stringify(result.missing));
});
test("abweichende Rechnungsanschrift wird nur dann eingefordert", () => {
  const base = {
    name: "Muster GmbH",
    legalForm: "gmbh",
    street: "Hauptstr.",
    houseNumber: "1",
    postalCode: "10115",
    city: "Berlin",
    country: "Deutschland",
    registerCourt: "AG Berlin",
    registerNumber: "HRB 1",
    contactFirstName: "Max",
    contactLastName: "Muster",
    contactPosition: "GF",
    contactEmail: "max@muster.de",
  };
  assert.equal(validateMasterData(base, requirements).complete, true);
  const withBilling = validateMasterData({ ...base, billingDiffers: true }, requirements);
  assert.equal(withBilling.complete, false);
  assert.ok(withBilling.missing.some((m) => m.key === "billingStreet"));
});
test("USt-IdNr. ist nicht pauschal Pflicht", () => {
  assert.ok(REGISTERED_LEGAL_FORMS.includes("gmbh"));
  assert.ok(!REGISTERED_LEGAL_FORMS.includes("gbr"));
  const vatField = MASTER_DATA_FIELDS.find((f) => f.key === "vatId");
  assert.equal(vatField?.defaultRequired, false);
});

console.log("\nRollen-Zugriff");
test("CLOSER erreicht ausschließlich den Sales-Bereich", () => {
  assert.ok(canAccessAdminPath("CLOSER", "/admin/sales"));
  assert.ok(canAccessAdminPath("CLOSER", "/admin/sales/leads/abc"));
  assert.ok(canAccessAdminPath("CLOSER", "/admin/sales/closing/abc/audit"));
  assert.ok(canAccessAdminPath("CLOSER", "/admin/sales/rechnungen/abc"));
  for (const path of [
    "/admin/dashboard",
    "/admin/kunden",
    "/admin/kunden/abc/dokumente",
    "/admin/lernen",
    "/admin/methodik",
    "/admin/strategy",
    "/admin/dokumente",
    "/admin/termine",
    "/admin/einstellungen",
    "/admin/einstellungen/team",
    "/admin/einstellungen/vertragsdokumente",
  ]) {
    assert.equal(canAccessAdminPath("CLOSER", path), false, `CLOSER darf ${path} nicht sehen`);
  }
});
test("Präfix-Prüfung lässt sich nicht durch ähnliche Pfade umgehen", () => {
  assert.equal(canAccessAdminPath("CLOSER", "/admin/sales-intern"), false);
  assert.equal(canAccessAdminPath("CLOSER", "/admin/salesx/leads"), false);
});
test("ADMIN erreicht alles, CLIENT nichts im Adminbereich", () => {
  assert.ok(canAccessAdminPath("ADMIN", "/admin/einstellungen/team"));
  assert.equal(canAccessAdminPath("CLIENT", "/admin/sales"), false);
  assert.equal(canAccessAdminPath("", "/admin/sales"), false);
});
test("Startseite je Rolle", () => {
  assert.equal(homeFor("ADMIN"), "/admin/dashboard");
  assert.equal(homeFor("CLOSER"), "/admin/sales");
  assert.equal(homeFor("CLIENT"), "/dashboard");
  assert.equal(homeFor("unbekannt"), "/dashboard");
});

console.log("\nsnapshot integrity");
test("kanonischer Hash ist unabhängig von der Feldreihenfolge", () => {
  const a = sha256Canonical({ b: 1, a: { d: 2, c: [1, 2] } });
  const b = sha256Canonical({ a: { c: [1, 2], d: 2 }, b: 1 });
  assert.equal(a, b);
  assert.notEqual(a, sha256Canonical({ b: 1, a: { d: 3, c: [1, 2] } }));
});

console.log("\nBlueprint-Empfehlungen");

/** Antwort mit Signal und konkreten Lösungsverweisen. */
function answered(
  externalId: string,
  signals: Array<{ category: string; value: number; solutionRefs: string[] }>
): EvaluatedQuestion {
  return {
    questionId: externalId,
    externalId,
    moduleNumber: 5,
    groupCode: null,
    questionType: "A",
    isGating: false,
    isFollowUp: true,
    internalWeight: null,
    order: 1,
    isActive: true,
    status: "ANSWERED",
    selectedOptionExternalIds: [],
    computedScore: null,
    signals,
  };
}

function solution(externalId: string, category: string, tiers: string[]): SolutionInput {
  return {
    id: `db_${externalId}`,
    externalId,
    name: externalId,
    category,
    description: "",
    packageTypes: JSON.stringify(tiers),
    isActive: true,
  };
}

const SOLUTIONS: SolutionInput[] = [
  solution("SOL-B-001", "BEWAEHRTE_LOESUNG", ["foundation", "operations", "custom"]),
  solution("SOL-B-006", "BEWAEHRTE_LOESUNG", ["foundation", "operations", "custom"]),
  solution("SOL-C-004", "CUSTOM_DEVELOPMENT", ["operations", "custom"]),
  solution("SOL-W-001", "WORKFORCE", ["operations", "custom"]),
];

test("nur die Lösungen, auf die eine Antwort tatsächlich verweist", () => {
  const evaluated = [
    answered("5.7.1-a", [
      { category: "BEWAEHRTE_LOESUNG", value: 10, solutionRefs: ["SOL-C-004", "SOL-B-001"] },
    ]),
  ];
  const result = matchSolutions(
    aggregateSignals(evaluated),
    SOLUTIONS,
    "operations",
    aggregateSolutionRefs(evaluated)
  );
  assert.deepEqual(
    result.map((r) => r.externalId).sort(),
    ["SOL-B-001", "SOL-C-004"],
    "das Wiki aus derselben Kategorie darf nicht mitkommen"
  );
  assert.ok(result.every((r) => r.fromAnswers));
});

test("mehrfach ausgelöste Lösungen stehen oben", () => {
  const evaluated = [
    answered("5.5.2-a", [
      { category: "BEWAEHRTE_LOESUNG", value: 10, solutionRefs: ["SOL-B-001"] },
    ]),
    answered("5.7.1-a", [
      { category: "BEWAEHRTE_LOESUNG", value: 10, solutionRefs: ["SOL-B-001", "SOL-C-004"] },
    ]),
  ];
  const result = matchSolutions(
    aggregateSignals(evaluated),
    SOLUTIONS,
    "operations",
    aggregateSolutionRefs(evaluated)
  );
  assert.equal(result[0].externalId, "SOL-B-001");
  assert.equal(result[0].signalScore, 20);
  assert.equal(result[1].externalId, "SOL-C-004");
});

test("Lösungen außerhalb des gebuchten Pakets bleiben draußen", () => {
  const evaluated = [
    answered("5.7.1-a", [
      { category: "CUSTOM_DEVELOPMENT", value: 15, solutionRefs: ["SOL-C-004"] },
    ]),
  ];
  const result = matchSolutions(
    aggregateSignals(evaluated),
    SOLUTIONS,
    "foundation",
    aggregateSolutionRefs(evaluated)
  );
  /*
    Seit „Paket an die Blueprint-Sitzung hängen" (b231052) filtert die
    Auswertung nicht mehr, sondern markiert: Eine Lösung jenseits des
    gebuchten Pakets verschwindet nicht, sie trägt `beyondPackage`. Der
    Bericht setzt sie sichtbar ab. Dieser Test hing seitdem an der alten
    Erwartung fest.
  */
  assert.equal(result.length, 1, "SOL-C-004 bleibt sichtbar");
  assert.equal(result[0].externalId, "SOL-C-004");
  assert.equal(result[0].beyondPackage, true, "aber als außerhalb des Pakets markiert");
});

test("unbeantwortete und inaktive Fragen lösen nichts aus", () => {
  const pending = answered("5.7.1-a", [
    { category: "BEWAEHRTE_LOESUNG", value: 10, solutionRefs: ["SOL-B-001"] },
  ]);
  pending.status = "PENDING";
  const inactive = answered("5.5.2-a", [
    { category: "WORKFORCE", value: 10, solutionRefs: ["SOL-W-001"] },
  ]);
  inactive.isActive = false;
  const refs = aggregateSolutionRefs([pending, inactive]);
  assert.equal(refs.size, 0);
});

test("ohne Verweise greift die Kategorie weiter — alte Sitzungen gehen nicht leer aus", () => {
  const evaluated = [
    answered("5.7.1-a", [
      { category: "BEWAEHRTE_LOESUNG", value: 10, solutionRefs: [] },
    ]),
  ];
  const result = matchSolutions(
    aggregateSignals(evaluated),
    SOLUTIONS,
    "operations",
    aggregateSolutionRefs(evaluated)
  );
  assert.deepEqual(result.map((r) => r.externalId).sort(), ["SOL-B-001", "SOL-B-006"]);
  assert.ok(result.every((r) => !r.fromAnswers));
});

console.log("\nBlueprint, dritte Säule");

function system(
  id: string,
  name: string,
  purposes: string[],
  category = "Kundenverwaltung"
): SystemRecord {
  return { id, catalogKey: id, name, category, purposes, isCustom: false };
}

function task(
  key: string,
  frequencyBand: string,
  durationBand: string,
  systemIds: string[] = []
): TaskRecord {
  const entry = TASK_CATALOG.find((t) => t.key === key)!;
  return {
    id: `db_${key}`,
    catalogKey: key,
    label: entry.label,
    area: entry.area,
    frequencyBand,
    durationBand,
    systemIds,
    minutesPerMonth: minutesPerMonth(frequencyBand, durationBand) ?? 0,
  };
}

test("Katalog ist in sich schlüssig", () => {
  assert.equal(TASK_CATALOG.length, 40);
  // Seit 96e9d7b gibt es „Sonstiges" als eigenen Zweck.
  assert.equal(PURPOSES.length, 12);
  assert.equal(STATIONS.length, 9);
  assert.equal(MAX_TASKS, 10);
  // Jede Aufgabe zeigt auf einen Ablauf, den es gibt.
  for (const entry of TASK_CATALOG) {
    assert.ok(flowByKey(entry.flowKey), `unbekannter Ablauf: ${entry.flowKey}`);
  }
  // Schlüssel sind eindeutig.
  assert.equal(new Set(TASK_CATALOG.map((t) => t.key)).size, TASK_CATALOG.length);
  assert.equal(new Set(STATIONS.map((s) => s.key)).size, STATIONS.length);
  assert.equal(new Set(FREQUENCY_BANDS.map((b) => b.key)).size, FREQUENCY_BANDS.length);
  assert.equal(new Set(DURATION_BANDS.map((b) => b.key)).size, DURATION_BANDS.length);
});

test("Stunden pro Monat rechnen sich aus den Bändern", () => {
  // täglich (5 / Woche) × 10 Minuten × 4,33 Wochen = 216,5 → 217 Minuten
  assert.equal(minutesPerMonth("freq_daily", "dur_5_15"), 217);
  assert.equal(minutesPerMonth("freq_monthly", "dur_under5"), 3);
  assert.equal(minutesPerMonth("unbekannt", "dur_5_15"), null, "kein Band, keine Schätzung");
});

test("Aufgabensumme und Übergabekandidaten", () => {
  const summary = summariseTasks([
    task("t02", "freq_daily", "dur_5_15", ["a", "b"]),
    task("t12", "freq_weekly", "dur_30_60", ["a"]),
    task("t17", "freq_weekly_multi", "dur_15_30", ["a", "b", "c"]),
  ]);
  // Einsatzpläne (3 × / Woche à 22 min) kosten mehr als Kundendaten übertragen
  // (5 × / Woche à 10 min) — 286 gegen 217 Minuten im Monat.
  assert.equal(summary.entries[0].task.catalogKey, "t17", "die teuerste Aufgabe steht oben");
  assert.equal(summary.entries[0].hoursPerMonth, 4.8);
  assert.equal(summary.entries[2].task.catalogKey, "t12", "die günstigste steht unten");
  assert.equal(summary.handoffCandidates, 2, "zwei Aufgaben berühren mehr als ein Programm");
  // 217 + 195 + 286 = 698 Minuten = 11,6 Stunden
  assert.equal(summary.totalHoursPerMonth, 11.6);
});

test("Medienbruch, Lücke und Behelfslösung fallen aus der Matrix", () => {
  const finding = analyseSystems([
    system("s1", "Excel", [
      "pur_customers",
      "pur_offers",
      "pur_orders",
      "pur_scheduling",
      "pur_time",
      "pur_reports",
    ]),
    system("s2", "HubSpot", ["pur_customers"]),
    system("s3", "Lexoffice", ["pur_invoices"]),
  ]);

  const customers = finding.rows.find((r) => r.purposeKey === "pur_customers")!;
  assert.equal(customers.isMediaBreak, true, "Excel und HubSpot pflegen beide Kundendaten");
  assert.deepEqual(customers.systemNames.sort(), ["Excel", "HubSpot"]);

  const documents = finding.rows.find((r) => r.purposeKey === "pur_documents")!;
  assert.equal(documents.isGap, true, "für Dokumente gibt es nichts");

  assert.equal(finding.overloaded.length, 1);
  assert.equal(finding.overloaded[0].name, "Excel");
  assert.equal(finding.overloaded[0].purposeCount, 6);
});

test("Handarbeitsquote, Programmwechsel und Trägerperson", () => {
  const flow: FlowRecord = {
    id: "f1",
    catalogKey: "flow_inquiry",
    title: "Eine Kundenanfrage kommt herein",
    position: 0,
    stations: [
      { stationKey: "st_receive", position: 0, role: "Büro", systemId: "s1", systemLabel: null, mode: "manual" },
      { stationKey: "st_route", position: 1, role: "Büro", systemId: null, systemLabel: "none", mode: "manual" },
      { stationKey: "st_transfer", position: 2, role: "Büro", systemId: "s2", systemLabel: null, mode: "manual" },
      { stationKey: "st_create", position: 3, role: "Büro", systemId: "s2", systemLabel: null, mode: "manual" },
      { stationKey: "st_document", position: 4, role: "Meister", systemId: "s3", systemLabel: null, mode: "manual" },
      { stationKey: "st_reply", position: 5, role: "Büro", systemId: "s1", systemLabel: null, mode: "manual" },
      { stationKey: "st_inform", position: 6, role: "Büro", systemId: null, systemLabel: "paper", mode: "partial" },
      { stationKey: "st_followup", position: 7, role: "Büro", systemId: null, systemLabel: "none", mode: "manual" },
      { stationKey: "st_archive", position: 8, role: null, systemId: null, systemLabel: null, mode: "none" },
    ],
  };

  const finding = analyseFlow(flow);
  assert.equal(finding.relevantStations, 8, "die entfallende Station zählt nicht mit");
  assert.equal(finding.manualStations, 7);
  assert.equal(finding.manualShare, 88);
  // s1, s2, s3 und Papier = vier Werkzeuge → drei Wechsel
  assert.equal(finding.systemSwitches, 3);
  assert.equal(finding.carrier?.role, "Büro");
  assert.equal(finding.carrier?.stations, 7);
  assert.ok(
    !finding.takeoverStations.includes("st_route"),
    "die Entscheidung über die Zuständigkeit bleibt beim Menschen"
  );
  assert.ok(!finding.takeoverStations.includes("st_reply"), "der Inhalt der Antwort auch");
  assert.ok(finding.takeoverStations.includes("st_transfer"));
});

test("ein vollständig automatisierter Ablauf ergibt Quote null", () => {
  const flow: FlowRecord = {
    id: "f2",
    catalogKey: "flow_invoice",
    title: "Eine Rechnung muss geschrieben werden",
    position: 0,
    stations: STATIONS.map((station, index) => ({
      stationKey: station.key,
      position: index,
      role: "System",
      systemId: "s1",
      systemLabel: null,
      mode: "automatic",
    })),
  };
  const summary = summariseFlows([flow]);
  assert.equal(summary.overallManualShare, 0);
  assert.equal(summary.findings[0].takeoverStations.length, 0);
});

test("Abläufe folgen den teuersten Aufgaben, nicht der Reihenfolge im Katalog", () => {
  const selected = selectFlows(
    [
      task("t38", "freq_monthly", "dur_under5"),      // Einkauf, sehr wenig
      task("t12", "freq_daily", "dur_30_60"),          // Rechnungen, viel
      task("t17", "freq_weekly_multi", "dur_over60"),  // Planung, am meisten
    ],
    null
  );
  assert.deepEqual(selected, ["flow_scheduling", "flow_invoice", "flow_purchase"]);
});

test("ohne genug Aufgaben füllt der Branchenstandard auf", () => {
  // M1.1-OPT-3 ist Gebäudereinigung → flow_sickness
  const selected = selectFlows([task("t12", "freq_weekly", "dur_5_15")], "M1.1-OPT-3");
  assert.deepEqual(selected, ["flow_invoice", "flow_sickness"]);

  const empty = selectFlows([], null);
  assert.deepEqual(empty, ["flow_inquiry"], "ohne alles bleibt der Standardablauf");
});

test("Gesamtbild trennt Reifegrad und Stunden", () => {
  const result = evaluatePillar3({
    systems: [system("s1", "Excel", ["pur_customers"])],
    tasks: [task("t02", "freq_daily", "dur_5_15", ["s1", "s2"])],
    flows: [
      {
        id: "f1",
        catalogKey: "flow_inquiry",
        title: "Eine Kundenanfrage kommt herein",
        position: 0,
        stations: [
          { stationKey: "st_receive", position: 0, role: "Büro", systemId: "s1", systemLabel: null, mode: "manual" },
          { stationKey: "st_reply", position: 1, role: "Büro", systemId: "s1", systemLabel: null, mode: "automatic" },
        ],
      },
    ],
  });
  assert.equal(result.hasData, true);
  assert.equal(result.flows.overallManualShare, 50);
  assert.equal(result.flowMaturity, 50);
  assert.equal(result.tasks.totalHoursPerMonth, 3.6);
  assert.equal(result.systems.gaps.length, 11, "elf Zwecke ohne Programm");
});

test("ohne Eingaben bleibt alles bei null statt zu raten", () => {
  const result = evaluatePillar3({ systems: [], tasks: [], flows: [] });
  assert.equal(result.hasData, false);
  assert.equal(result.tasks.totalHoursPerMonth, 0);
  assert.equal(result.flows.overallManualShare, 0);
  assert.equal(result.flowMaturity, 100);
});

// ─── Zeitzone ────────────────────────────────────────────────────────────────

/*
  Der Fehler, den diese Tests festhalten: Ein Terminfenster wurde mit
  `setHours` gebaut, also in der Zone des Servers. Auf Railway ist das UTC —
  aus 13 Uhr wurde 15 Uhr im Portal.
*/

test("13 Uhr im Sommer ist 11:00 UTC", () => {
  const t = berlinZeitpunkt(2026, 7, 15, 13);
  assert.equal(t.toISOString(), "2026-07-15T11:00:00.000Z");
  assert.equal(berlinStundeVon(t), 13);
});

test("13 Uhr im Winter ist 12:00 UTC", () => {
  const t = berlinZeitpunkt(2026, 1, 15, 13);
  assert.equal(t.toISOString(), "2026-01-15T12:00:00.000Z");
  assert.equal(berlinStundeVon(t), 13);
});

test("die Umstellungsnacht verschiebt den Termin nicht", () => {
  // Am 29. März 2026 wird um 2 Uhr auf 3 Uhr vorgestellt.
  const vorher = berlinZeitpunkt(2026, 3, 29, 1);
  const nachher = berlinZeitpunkt(2026, 3, 29, 13);
  assert.equal(vorher.toISOString(), "2026-03-29T00:00:00.000Z");
  assert.equal(nachher.toISOString(), "2026-03-29T11:00:00.000Z");
  assert.equal(berlinStundeVon(nachher), 13);
});

test("der Tag läuft von Mitternacht bis Mitternacht in Berlin", () => {
  const { von, bis } = berlinTagesgrenzen(2026, 7, 15);
  assert.equal(von.toISOString(), "2026-07-14T22:00:00.000Z");
  assert.equal(bis.toISOString(), "2026-07-15T21:59:59.999Z");
});

test("der Wochentag kommt aus dem Kalender, nicht aus der Zone", () => {
  assert.equal(berlinWochentagVon(2026, 10, 10), 6, "Samstag");
  assert.equal(berlinWochentagVon(2026, 10, 12), 1, "Montag");
});

test("eine Formulareingabe meint Berliner Zeit, nicht Serverzeit", () => {
  // Der Fehler: angelegt wurde 10 Uhr, im Portal des Kunden stand 11.
  const sommer = berlinAusEingabe("2026-07-15", "10:00");
  assert.equal(sommer?.toISOString(), "2026-07-15T08:00:00.000Z");
  const winter = berlinAusEingabe("2026-01-15", "10:00");
  assert.equal(winter?.toISOString(), "2026-01-15T09:00:00.000Z");
});

test("eine unbrauchbare Eingabe gibt null statt eines falschen Termins", () => {
  assert.equal(berlinAusEingabe("", "10:00"), null);
  assert.equal(berlinAusEingabe("2026-07-15", ""), null);
  assert.equal(berlinAusEingabe("15.07.2026", "10:00"), null);
  assert.equal(berlinAusEingabe("2026-07-15", "25:00"), null);
  assert.equal(berlinAusEingabe("2026-07-15", "10:70"), null);
});

test("ein gebuchter Termin wird in Berliner Zeit angezeigt", () => {
  // Was der Kunde ausgewählt hat, muss er im Portal wiederfinden.
  const gebucht = berlinZeitpunkt(2026, 7, 15, 13);
  assert.ok(formatiereBerlin(gebucht).includes("13:00"));
});

// ─── Angebot: wer sieht es wann ─────────────────────────────────────────────

/*
  Der teuerste Fehler bisher: Ein frisch angelegtes Angebot ist sofort das
  aktive, und der Knopf zum Zeigen hing daran, dass es das *nicht* sei. Der
  Berater konnte das erste Angebot also nie aufschalten.
*/
test("ein neu angelegtes, aktives Angebot lässt sich zeigen", () => {
  const angebot = { id: "a1", presentedAt: null, status: "draft" };
  assert.equal(kannGezeigtWerden(angebot, "a1"), true);
  assert.equal(knopfBeschriftung(angebot), "Dem Kunden zeigen");
});

test("ein gezeigtes, aktives Angebot braucht keinen Knopf mehr", () => {
  const angebot = { id: "a1", presentedAt: new Date(), status: "presented" };
  assert.equal(kannGezeigtWerden(angebot, "a1"), false);
});

test("ein gezeigtes Angebot lässt sich erneut aufrufen, wenn ein anderes läuft", () => {
  const angebot = { id: "a1", presentedAt: new Date(), status: "presented" };
  assert.equal(kannGezeigtWerden(angebot, "a2"), true);
  assert.equal(knopfBeschriftung(angebot), "Erneut zeigen");
});

test("ein angenommenes Angebot wird nicht noch einmal vorgestellt", () => {
  assert.equal(
    kannGezeigtWerden({ id: "a1", presentedAt: new Date(), status: "accepted" }, "a2"),
    false
  );
});

test("das vorgestellte Angebot bekommt die Bühne des Interessenten", () => {
  assert.equal(
    angebotAufDerBuehne({
      isActivated: false,
      radarActive: false,
      radarVorrang: false,
      offerPresented: true,
    }),
    true
  );
});

test("ein laufendes Radar mit Vorrang behält die Bühne", () => {
  assert.equal(
    angebotAufDerBuehne({
      isActivated: false,
      radarActive: true,
      radarVorrang: true,
      offerPresented: true,
    }),
    false
  );
});

test("nach dem Radar gewinnt das zuletzt aufgeschaltete Angebot", () => {
  assert.equal(
    angebotAufDerBuehne({
      isActivated: false,
      radarActive: true,
      radarVorrang: false,
      offerPresented: true,
    }),
    true
  );
});

test("nach der Freischaltung steht der Zugang, nicht mehr das Angebot", () => {
  assert.equal(
    angebotAufDerBuehne({
      isActivated: true,
      radarActive: false,
      radarVorrang: false,
      offerPresented: true,
    }),
    false
  );
});

console.log("\nOKUN Care");
test("ohne gesetzte Nummer gibt es keinen WhatsApp-Kanal", () => {
  delete process.env.OKUN_WHATSAPP;
  assert.equal(careKontakt().whatsappNummer, null);
});

test("eine zu kurze Nummer gilt nicht als Kanal", () => {
  process.env.OKUN_WHATSAPP = "0170";
  assert.equal(careKontakt().whatsappNummer, null);
});

test("Schreibweise mit Plus und Leerzeichen wird zu reinen Ziffern", () => {
  process.env.OKUN_WHATSAPP = "+49 170 1234567";
  assert.equal(careKontakt().whatsappNummer, "491701234567");
  delete process.env.OKUN_WHATSAPP;
});

test("der WhatsApp-Link nennt den Betrieb im vorbereiteten Text", () => {
  const link = whatsappLink("491701234567", "Arwed Spanehl GmbH");
  assert.ok(link.startsWith("https://wa.me/491701234567?text="));
  assert.ok(decodeURIComponent(link).includes("Arwed Spanehl GmbH"));
});

test("der mailto-Betreff nennt Care und den Betrieb", () => {
  const link = mailtoLink("care@okun-systems.com", "Arwed Spanehl GmbH");
  assert.ok(decodeURIComponent(link).includes("OKUN Care — Arwed Spanehl GmbH"));
});

test("Care deckt ausdruecklich auch Automationen ab, nicht nur Support", () => {
  assert.ok(istCareArt("automatisierung"));
  assert.equal(careArtLabel("automatisierung"), "Automation");
});

test("eine unbekannte Art kippt die Anzeige nicht", () => {
  assert.equal(istCareArt("quatsch"), false);
  assert.equal(careArtLabel("quatsch"), "Sonstiges");
});

console.log("\nOnboarding-Checkliste");

const LEER: OnboardingStand = {
  zugangEingerichtet: false,
  blueprintFertig: false,
  strategieterminVorhanden: false,
  studioFreigegeben: false,
  lernenBegonnen: false,
  selbstErledigt: [],
};

test("ein frischer Betrieb hat nichts erledigt", () => {
  const schritte = baueCheckliste(LEER);
  assert.equal(schritte.length, ONBOARDING_SCHRITTE.length);
  assert.equal(fortschritt(schritte).erledigt, 0);
  assert.equal(fortschritt(schritte).prozent, 0);
});

test("der Stand des Betriebs hakt von selbst ab", () => {
  const schritte = baueCheckliste({
    ...LEER,
    zugangEingerichtet: true,
    blueprintFertig: true,
  });
  assert.equal(schritte.find((s) => s.schluessel === "zugang")?.erledigt, true);
  assert.equal(schritte.find((s) => s.schluessel === "blueprint")?.erledigt, true);
  assert.equal(schritte.find((s) => s.schluessel === "termin")?.erledigt, false);
});

test("abgeleitete Schritte lassen sich nicht von Hand setzen", () => {
  const schritte = baueCheckliste({ ...LEER, selbstErledigt: ["blueprint"] });
  assert.equal(schritte.find((s) => s.schluessel === "blueprint")?.erledigt, false);
  assert.equal(schritte.find((s) => s.schluessel === "blueprint")?.abhakbar, false);
});

test("selbst gesetzte Haken zaehlen und bleiben loesbar", () => {
  const schritte = baueCheckliste({ ...LEER, selbstErledigt: ["video", "stammdaten"] });
  const video = schritte.find((s) => s.schluessel === "video");
  assert.equal(video?.erledigt, true);
  assert.equal(video?.abhakbar, true);
  assert.equal(fortschritt(schritte).erledigt, 2);
});

test("ein freigegebenes Studio laesst den Termin-Haken nicht zurueckfallen", () => {
  const schritte = baueCheckliste({ ...LEER, studioFreigegeben: true });
  assert.equal(schritte.find((s) => s.schluessel === "termin")?.erledigt, true);
});

test("der naechste Schritt ist nie einer, auf den der Kunde nur warten kann", () => {
  const schritte = baueCheckliste({
    ...LEER,
    zugangEingerichtet: true,
    blueprintFertig: true,
    strategieterminVorhanden: true,
    selbstErledigt: ["video", "stammdaten"],
  });
  // Offen sind jetzt „studio" (macht OKUN) und „lernen" (macht der Kunde).
  assert.equal(naechsterSchritt(schritte)?.schluessel, "lernen");
});

test("ist alles erledigt, gibt es keinen naechsten Schritt mehr", () => {
  const schritte = baueCheckliste({
    zugangEingerichtet: true,
    blueprintFertig: true,
    strategieterminVorhanden: true,
    studioFreigegeben: true,
    lernenBegonnen: true,
    selbstErledigt: ["video", "stammdaten"],
  });
  assert.equal(fortschritt(schritte).prozent, 100);
  assert.equal(naechsterSchritt(schritte), null);
});

console.log("\nArbeitsauftrag und Projektstatus");

const POSTEN: AuftragsPosten[] = [
  { id: "c", titel: "Angebote automatisch verschicken", warum: null, art: "automatisierung", zustand: "gewaehlt", kundeSieht: true, position: 2 },
  { id: "a", titel: "Termine ohne Rueckfragen", warum: "Weniger Telefonate", art: "automatisierung", zustand: "gewaehlt", kundeSieht: true, position: 0 },
  { id: "b", titel: "Spaeter mal: Lager", warum: null, art: "automatisierung", zustand: "spaeter", kundeSieht: true, position: 1 },
  { id: "d", titel: "Intern vorsortiert", warum: null, art: "automatisierung", zustand: "gewaehlt", kundeSieht: false, position: 3 },
  { id: "e", titel: "Abgelehnt", warum: null, art: "automatisierung", zustand: "verworfen", kundeSieht: true, position: 4 },
];

test("in die Umsetzung geht nur Gewaehltes, in der Reihenfolge des Gespraechs", () => {
  const auftrag = auftragsPosten(POSTEN);
  assert.deepEqual(auftrag.map((p) => p.id), ["a", "c"]);
});

test("was der Kunde nie zur Wahl hatte, erscheint nicht in seinem Projekt", () => {
  assert.equal(auftragsPosten(POSTEN).some((p) => p.id === "d"), false);
});

test("ein Posten auf spaeter ist kein Auftrag", () => {
  assert.equal(auftragsPosten(POSTEN).some((p) => p.id === "b"), false);
});

test("Fortschritt: in Umsetzung zaehlt halb, live ganz", () => {
  assert.equal(projektFortschritt([]), 0);
  assert.equal(projektFortschritt(["geplant", "geplant"]), 0);
  assert.equal(projektFortschritt(["umsetzung", "geplant"]), 25);
  assert.equal(projektFortschritt(["live", "umsetzung"]), 75);
  assert.equal(projektFortschritt(["live", "live"]), 100);
});

test("Status folgt den Meilensteinen, nicht der Hand", () => {
  assert.equal(projektStatus([]), "PLANNING");
  assert.equal(projektStatus(["geplant", "geplant"]), "PLANNING");
  assert.equal(projektStatus(["geplant", "umsetzung"]), "ACTIVE");
  assert.equal(projektStatus(["live", "geplant"]), "ACTIVE");
  assert.equal(projektStatus(["live", "live"]), "COMPLETED");
});

test("ein unbekannter Zustand wird nicht gesetzt und faellt auf Geplant zurueck", () => {
  assert.equal(istMeilensteinZustand("live"), true);
  assert.equal(istMeilensteinZustand("fertig"), false);
  assert.equal(zustandLabel("fertig"), "Geplant");
});

console.log("\nKosten der Programme");
test("eine glatte Zahl bleibt, was sie ist", () => {
  assert.equal(leseKosten("49"), 49);
  assert.equal(leseKosten(49), 49);
});

test("deutsche Schreibweise wird gelesen, Cent kaufmaennisch gerundet", () => {
  assert.equal(leseKosten("49,90 €"), 50);
  assert.equal(leseKosten("49,40"), 49);
  assert.equal(leseKosten("1.200"), 1200);
  assert.equal(leseKosten("1.299,50 €"), 1300);
});

test("Beiwerk im Feld haelt die Eingabe nicht auf", () => {
  assert.equal(leseKosten("ca. 50 € pro Nutzer"), 50);
  assert.equal(leseKosten("  80  "), 80);
});

test("ohne lesbare Zahl ist es nicht angegeben, nicht null Euro", () => {
  assert.equal(leseKosten(""), null);
  assert.equal(leseKosten("keine Ahnung"), null);
  assert.equal(leseKosten(null), null);
  assert.equal(leseKosten(undefined), null);
  assert.equal(leseKosten("-20"), 20); // Das Minus gehoert nicht zur Zahl.
});

test("eine absurde Zahl wird gedeckelt statt uebernommen", () => {
  assert.equal(leseKosten("99999999"), MAX_KOSTEN_PRO_MONAT);
});

test("nur Bekanntes wird summiert — die Summe ist eine Untergrenze", () => {
  const ergebnis = summiereKosten([
    { kostenProMonat: 49 },
    { kostenProMonat: null },
    { kostenProMonat: 131 },
  ]);
  assert.equal(ergebnis.summe, 180);
  assert.equal(ergebnis.bekannt, 2);
});

test("ohne jede Angabe bleibt die Summe null und gilt als unbekannt", () => {
  const ergebnis = summiereKosten([{ kostenProMonat: null }, { kostenProMonat: null }]);
  assert.equal(ergebnis.summe, 0);
  assert.equal(ergebnis.bekannt, 0);
});

test("nur bekannte Schluessel werden gespeichert", () => {
  assert.equal(istBindung("jahresvertrag"), true);
  assert.equal(istBindung("quartalsweise"), false);
  assert.equal(istZufriedenheit("laeuft"), true);
  assert.equal(istZufriedenheit("super"), false);
});

console.log("\nSchablone fuer die digitalen Grundlagen");

function prog(teil: Partial<Programm> & { name: string; zwecke: string[] }): Programm {
  return {
    kostenProMonat: null,
    bindung: null,
    zufriedenheit: null,
    ...teil,
  };
}

test("Workforce steckt nur in Operations und Custom", () => {
  assert.equal(workforceImPaket("operations"), true);
  assert.equal(workforceImPaket("custom"), true);
  assert.equal(workforceImPaket("foundation"), false);
  assert.equal(workforceImPaket(null), false);
});

test("die Zuordnung behauptet nur drei Zwecke, nicht sechs Module", () => {
  // Auswertungen und Lohnabrechnung sind bewusst nicht dabei.
  assert.deepEqual([...WORKFORCE_ZWECKE], ["pur_scheduling", "pur_time", "pur_hr"]);
  assert.equal(WORKFORCE_ZWECKE.includes("pur_reports"), false);
});

test("ein abgedecktes Programm faellt weg und nennt die Ersparnis", () => {
  const v = legeSchabloneAn({
    paket: "operations",
    zweckeMitAufwand: [],
    programme: [
      prog({ name: "Papershift", zwecke: ["pur_scheduling"], kostenProMonat: 89, zufriedenheit: "aergert" }),
    ],
  });
  const weg = v.filter((x) => x.bewegung === "faellt_weg");
  assert.equal(weg.length, 1);
  assert.equal(weg[0].sparenProMonat, 89);
  assert.equal(weg[0].pruefen, true);
});

test("wer zufrieden ist, behaelt sein Programm", () => {
  const v = legeSchabloneAn({
    paket: "operations",
    zweckeMitAufwand: [],
    programme: [
      prog({ name: "Papershift", zwecke: ["pur_scheduling"], kostenProMonat: 89, zufriedenheit: "laeuft" }),
    ],
  });
  assert.equal(v.filter((x) => x.bewegung === "faellt_weg").length, 0);
  assert.equal(v.filter((x) => x.bewegung === "bleibt").length, 1);
});

test("ein Programm, das mehr kann als Workforce, faellt nicht weg", () => {
  const v = legeSchabloneAn({
    paket: "operations",
    zweckeMitAufwand: [],
    programme: [
      prog({
        name: "Branchensoftware",
        zwecke: ["pur_scheduling", "pur_invoices"],
        kostenProMonat: 300,
        zufriedenheit: "gehtso",
      }),
    ],
  });
  assert.equal(v.filter((x) => x.bewegung === "faellt_weg").length, 0);
});

test("ohne Workforce im Paket wird nichts gestrichen", () => {
  const v = legeSchabloneAn({
    paket: "foundation",
    zweckeMitAufwand: [],
    programme: [
      prog({ name: "Papershift", zwecke: ["pur_scheduling"], kostenProMonat: 89, zufriedenheit: "aergert" }),
    ],
  });
  assert.equal(v.filter((x) => x.bewegung === "faellt_weg").length, 0);
});

test("zwei Programme fuer denselben Zweck gehen zusammen", () => {
  const v = legeSchabloneAn({
    paket: "foundation",
    zweckeMitAufwand: [],
    programme: [
      prog({ name: "Lexoffice", zwecke: ["pur_invoices"] }),
      prog({ name: "Excel", zwecke: ["pur_invoices"] }),
    ],
  });
  const zus = v.filter((x) => x.bewegung === "geht_zusammen");
  assert.equal(zus.length, 1);
  assert.deepEqual(zus[0].programme, ["Lexoffice", "Excel"]);
});

test("was ohnehin abgeloest wird, bekommt keine zweite Empfehlung", () => {
  const v = legeSchabloneAn({
    paket: "operations",
    zweckeMitAufwand: [],
    programme: [
      prog({ name: "Papershift", zwecke: ["pur_scheduling"], zufriedenheit: "aergert" }),
      prog({ name: "Excel", zwecke: ["pur_scheduling"], zufriedenheit: "aergert" }),
    ],
  });
  assert.equal(v.filter((x) => x.bewegung === "geht_zusammen").length, 0);
  assert.equal(v.filter((x) => x.bewegung === "faellt_weg").length, 2);
});

test("eine Luecke zaehlt nur, wo auch Zeit anfaellt", () => {
  const ohne = legeSchabloneAn({ paket: "foundation", zweckeMitAufwand: [], programme: [] });
  assert.equal(ohne.filter((x) => x.bewegung === "fehlt").length, 0);

  const mit = legeSchabloneAn({
    paket: "foundation",
    zweckeMitAufwand: ["pur_customers"],
    programme: [],
  });
  assert.equal(mit.filter((x) => x.bewegung === "fehlt").length, 1);
});

test("Ersparnis trennt sofort von zum Vertragsende und zaehlt Unbekanntes", () => {
  const v = legeSchabloneAn({
    paket: "operations",
    zweckeMitAufwand: [],
    programme: [
      prog({ name: "A", zwecke: ["pur_time"], kostenProMonat: 40, bindung: "monatlich", zufriedenheit: "aergert" }),
      prog({ name: "B", zwecke: ["pur_hr"], kostenProMonat: 60, bindung: "jahresvertrag", zufriedenheit: "gehtso" }),
      prog({ name: "C", zwecke: ["pur_scheduling"], kostenProMonat: null, zufriedenheit: "aergert" }),
    ],
  });
  const e = ersparnis(v);
  assert.equal(e.sofort, 40);
  assert.equal(e.zumVertragsende, 60);
  assert.equal(e.unbekannt, 1);
});

console.log("\nVorbereitungsgespraech");

const KONTEXT: Kontext = {
  firma: "Nordlicht Gebaeudetechnik GmbH",
  branche: "Handwerk",
  paket: "operations",
  beraterName: "Felix",
  bericht: null,
  dossier: null,
  posten: [
    { id: "p1", titel: "Serviceberichte ohne Abtippen", art: "automatisierung", zustand: "kandidat", warum: "Spart das Abtippen.", kundeSieht: true },
  ],
  programme: [
    { name: "Papershift", zwecke: ["pur_scheduling"], kostenProMonat: 89, bindung: "jahresvertrag", zufriedenheit: "laeuft" },
    { name: "Excel", zwecke: ["pur_time"], kostenProMonat: null, bindung: null, zufriedenheit: null },
  ],
  vorschlaege: [
    { id: "v1", bewegung: "faellt_weg", titel: "Excel wird nicht mehr gebraucht", zustand: "offen", sparenProMonat: null },
  ],
};

test("die Anweisung nennt Betrieb, Paket und die Paketgrenze", () => {
  const text = anweisung(KONTEXT);
  assert.ok(text.includes("Nordlicht Gebaeudetechnik GmbH"));
  assert.ok(text.includes("operations"));
  assert.ok(/h.chstens 3 Automatisierungen/.test(text));
});

test("die Anweisung verbietet ausdruecklich das Erfinden von Zahlen", () => {
  const text = anweisung(KONTEXT);
  assert.ok(text.includes("Keine Zahl erfinden"));
  // Der Satz laeuft ueber einen Zeilenumbruch, deshalb nur das Ende pruefen.
  assert.ok(text.includes("nicht null."));
});

test("die Lage markiert ein zufriedenes Programm als tabu", () => {
  const text = lage(KONTEXT);
  assert.ok(text.includes("Papershift"));
  assert.ok(text.includes("läuft gut — nicht ablösen"));
});

test("die Lage sagt, bei wie vielen Programmen der Preis fehlt", () => {
  const text = lage(KONTEXT);
  assert.ok(text.includes("Bei 1 von 2 Programmen fehlt der Preis"));
});

test("Posten und Vorschlaege stehen mit ihrer ID da, damit Werkzeuge sie treffen", () => {
  const text = lage(KONTEXT);
  assert.ok(text.includes("[p1]"));
  assert.ok(text.includes("[v1]"));
});

test("ohne Daten bleibt die Lage leer statt erfunden", () => {
  const text = lage({ ...KONTEXT, programme: [], posten: [], vorschlaege: [] });
  assert.equal(text.includes("Programme im Einsatz"), false);
  assert.equal(text.includes("Posten aus dem Leitfaden"), false);
});

test("jedes Werkzeug hat einen Namen, eine Beschreibung und ein Schema", () => {
  assert.ok(WERKZEUGE.length >= 8);
  for (const w of WERKZEUGE) {
    assert.ok(w.name.length > 0, `Name fehlt: ${JSON.stringify(w)}`);
    assert.ok((w.description ?? "").length > 20, `Beschreibung zu knapp: ${w.name}`);
    assert.equal(w.input_schema.type, "object");
  }
});

test("der Abschluss fragt nach dem Probedurchlauf", () => {
  const w = WERKZEUGE.find((x) => x.name === "vorbereitung_abschliessen");
  assert.ok(w);
  const eigenschaften = w!.input_schema.properties as Record<string, unknown>;
  assert.ok("probeGelaufen" in eigenschaften);
});

console.log("\nBesprechungen");

test("die Standardart ist waehlbar und hat einen Videoraum", () => {
  assert.ok(terminart(STANDARD_ART));
  assert.ok(waehlbareArten().some((a) => a.key === STANDARD_ART));
  assert.equal(hatVideoraum(STANDARD_ART), true);
});

test("das Closing laesst sich hier nicht anlegen", () => {
  // Es entsteht im Vertriebsbereich, nicht im Terminformular.
  assert.equal(waehlbareArten().some((a) => a.key === "CLOSING_CALL"), false);
});

test("Arten mit eigenem Arbeitsplatz landen nicht in der Besprechung", () => {
  assert.equal(fuehrtZurBesprechung("STRATEGY"), false);
  assert.equal(fuehrtZurBesprechung("CLOSING_CALL"), false);
  assert.equal(fuehrtZurBesprechung("MEETING"), true);
  assert.equal(fuehrtZurBesprechung("SUPPORT"), true);
});

test("ein Termin vor Ort bekommt keinen Videoraum", () => {
  assert.equal(hatVideoraum("ONSITE"), false);
  assert.equal(fuehrtZurBesprechung("ONSITE"), false);
});

test("jede Art hat einen eigenen Raum-Namensraum oder gar keinen", () => {
  for (const a of waehlbareArten()) {
    if (a.raumPraefix !== null) assert.ok(a.raumPraefix.length > 0, a.key);
  }
});

test("eine unbekannte Art zeigt ihren rohen Wert statt einer falschen Beschriftung", () => {
  assert.equal(terminartLabel("WORKSHOP_2019"), "WORKSHOP_2019");
  assert.equal(terminartLabel(null), "Termin");
  assert.equal(hatVideoraum("WORKSHOP_2019"), false);
});

console.log("\nTermine ohne Kunden");

test("ist ein Kunde da, zaehlt sein Name und seine Kundenseite", () => {
  const mit = gegenueber({
    company: { id: "c1", name: "Arwed Dienstleistungen" },
    companyId: "c1",
    gastName: "wird ignoriert",
  });
  assert.equal(mit.name, "Arwed Dienstleistungen");
  assert.equal(mit.companyId, "c1");
});

test("ohne Kunden zaehlt der Gastname, und es gibt keine Kundenseite", () => {
  const mit = gegenueber({ company: null, companyId: null, gastName: "Feuerwehr Freiburg" });
  assert.equal(mit.name, "Feuerwehr Freiburg");
  assert.equal(mit.companyId, null);
});

test("weder Kunde noch Name gibt einen ehrlichen Platzhalter", () => {
  const mit = gegenueber({ company: null, companyId: null, gastName: "   " });
  assert.equal(mit.name, "Ohne Angabe");
  assert.equal(mit.companyId, null);
});

test("Strategiegespraech und Closing gehen nur mit einem Betrieb", () => {
  assert.equal(darfOhneKunden("STRATEGY"), false);
  assert.equal(darfOhneKunden("CLOSING_CALL"), false);
  assert.equal(darfOhneKunden("MEETING"), true);
  assert.equal(darfOhneKunden("REVIEW"), true);
  assert.equal(darfOhneKunden("ONSITE"), true);
});

test("eine unbekannte Art darf nicht ohne Kunden angelegt werden", () => {
  // Lieber eine Absage als ein Termin, von dem niemand weiss, was er kann.
  assert.equal(darfOhneKunden("WORKSHOP_2019"), false);
  assert.equal(darfOhneKunden(null), false);
});

test("der Beistand liefert Lage und Hinweise getrennt", () => {
  const b = leseBeistand(
    '{"lage":"Er beschreibt die Dienstplanung.","hinweise":[{"art":"frage","text":"Wie viele Mitarbeiter?"}]}'
  );
  assert.equal(b.lage, "Er beschreibt die Dienstplanung.");
  assert.equal(b.hinweise.length, 1);
  assert.equal(b.hinweise[0].art, "frage");
});

test("eine Lage ohne Hinweise ist der Normalfall", () => {
  const b = leseBeistand('{"lage":"Noch Begruessung, nichts zur Sache."}');
  assert.equal(b.lage, "Noch Begruessung, nichts zur Sache.");
  assert.deepEqual(b.hinweise, []);
});

test("auch die alte Form — ein nacktes Array — wird noch gelesen", () => {
  const b = leseBeistand('[{"art":"notiz","text":"49 Euro pro Nutzer"}]');
  assert.equal(b.lage, null);
  assert.equal(b.hinweise.length, 1);
});

test("eine kaputte Antwort stoert das Gespraech nicht", () => {
  assert.deepEqual(leseBeistand("Hm, schwer zu sagen"), { lage: null, hinweise: [] });
  assert.deepEqual(leseBeistand(""), { lage: null, hinweise: [] });
  assert.deepEqual(leseBeistand('{"lage":"   "}'), { lage: null, hinweise: [] });
});

test("Hinweise: das leere Array ist der Normalfall", () => {
  assert.deepEqual(leseHinweise("[]"), []);
  assert.deepEqual(leseHinweise(""), []);
  assert.deepEqual(leseHinweise("   "), []);
});

test("Hinweise werden auch aus einem Codeblock gelesen", () => {
  const h = leseHinweise('```json\n[{"art":"frage","text":"Nach dem Budget fragen."}]\n```');
  assert.equal(h.length, 1);
  assert.equal(h[0].art, "frage");
});

test("hoechstens zwei Hinweise, auch wenn das Modell mehr schickt", () => {
  const h = leseHinweise(
    '[{"art":"frage","text":"a"},{"art":"notiz","text":"b"},{"art":"achtung","text":"c"}]'
  );
  assert.equal(h.length, 2);
});

test("kaputte Antworten stoeren das Gespraech nicht", () => {
  assert.deepEqual(leseHinweise("{nicht json"), []);
  assert.deepEqual(leseHinweise('"ein String"'), []);
  // Leerer Text ist kein Hinweis.
  assert.deepEqual(leseHinweise('[{"art":"frage","text":"   "}]'), []);
});


// ——— Academy: Freigaben ———

test("eine Fähigkeit ohne Zeile läuft", () => {
  assert.equal(freigabeAktiv("zertifikat", new Set()), true);
  assert.equal(freigabeAktiv("kasse", new Set()), true);
});

test("abgeschaltet heißt aus", () => {
  assert.equal(freigabeAktiv("zertifikat", new Set(["zertifikat"])), false);
});

test("eine Abhängigkeit nimmt mit, was darauf aufsitzt", () => {
  const aus = new Set(["abschlusspruefung"]);
  assert.equal(freigabeAktiv("zertifikat", aus), false);
  assert.equal(freigabeAktiv("zertifikat_verifikation", aus), false);
  assert.deepEqual(fehlendeVoraussetzungen("zertifikat", aus), ["abschlusspruefung"]);
  assert.ok(haengtDaran("kasse").includes("oeffentlicher_verkauf"));
});

// ——— Academy: Berechtigung ———

test("eine Berechtigung ohne Ende gilt", () => {
  const b = { produktId: "p", gueltigAb: new Date("2026-01-01"), gueltigBis: null, updatesBis: null, widerrufenAm: null };
  assert.equal(gilt(b, new Date("2030-01-01")), true);
  assert.equal(bekommtUpdates(b, new Date("2030-01-01")), true);
});

test("Widerruf und Zukunft gelten nicht", () => {
  const basis = { produktId: "p", gueltigAb: new Date("2026-01-01"), gueltigBis: null, updatesBis: null };
  assert.equal(gilt({ ...basis, widerrufenAm: new Date("2026-06-01") }, new Date("2026-07-01")), false);
  assert.equal(gilt({ ...basis, gueltigAb: new Date("2027-01-01"), widerrufenAm: null }, new Date("2026-07-01")), false);
});

test("Updates laufen aus, der Zugang bleibt", () => {
  const b = {
    produktId: "p",
    gueltigAb: new Date("2026-01-01"),
    gueltigBis: null,
    updatesBis: new Date("2026-06-01"),
    widerrufenAm: null,
  };
  assert.equal(gilt(b, new Date("2027-01-01")), true);
  assert.equal(bekommtUpdates(b, new Date("2027-01-01")), false);
});

test("Updates-Ende wird aus Monaten gerechnet, ohne Angabe unbegrenzt", () => {
  const bis = updatesBis(new Date("2026-01-15T10:00:00Z"), 12);
  assert.equal(bis?.toISOString().slice(0, 10), "2027-01-15");
  assert.equal(updatesBis(new Date(), null), null);
  assert.equal(updatesBis(new Date(), 0), null);
});

// ——— Academy: Geräte ———

function geraet(teil: Partial<Geraet>): Geraet {
  return {
    id: "g",
    kennungHash: "h",
    bestaetigtAm: new Date("2026-01-01"),
    entferntAm: null,
    entferntVonMir: false,
    zuletztGesehen: new Date("2026-01-01"),
    ...teil,
  };
}

test("ein freier Platz nimmt ein neues Gerät auf", () => {
  const a = pruefeAufnahme("neu", [geraet({ id: "1", kennungHash: "a" })]);
  assert.equal(a.art, "platz_frei");
});

test("ein bekanntes Gerät kommt auch über der Grenze durch", () => {
  const viele = ["a", "b", "c", "d"].map((k, i) => geraet({ id: String(i), kennungHash: k }));
  const a = pruefeAufnahme("c", viele);
  assert.equal(a.art, "bekannt");
});

test("sind alle Plätze belegt, muss erst einer geräumt werden", () => {
  const voll = Array.from({ length: SLOTS }, (_, i) => geraet({ id: String(i), kennungHash: "k" + i }));
  const a = pruefeAufnahme("neu", voll);
  assert.equal(a.art, "slots_voll");
});

test("nach einem eigenen Tausch gilt die Sperre", () => {
  const jetzt = new Date("2026-03-01T12:00:00Z");
  const geraete = [
    geraet({ id: "1", kennungHash: "a" }),
    geraet({ id: "2", kennungHash: "b" }),
    geraet({ id: "3", kennungHash: "c" }),
    geraet({ id: "alt", kennungHash: "z", entferntAm: new Date("2026-02-20T12:00:00Z"), entferntVonMir: true }),
  ];
  const a = pruefeAufnahme("neu", geraete, jetzt);
  assert.equal(a.art, "gesperrt");
  const ab = naechsterTauschAb(geraete);
  assert.equal(ab?.getTime(), new Date("2026-02-20T12:00:00Z").getTime() + WECHSEL_SPERRE_TAGE * 86_400_000);
});

test("was der Betrieb entfernt hat, sperrt den Kunden nicht", () => {
  const geraete = [
    geraet({ id: "alt", kennungHash: "z", entferntAm: new Date("2026-02-20"), entferntVonMir: false }),
  ];
  assert.equal(naechsterTauschAb(geraete), null);
});

// ——— Academy: Wiedergabe ———

test("ohne laufende Wiedergabe ist der Platz frei", () => {
  assert.equal(pruefeWiedergabe("g1", []).art, "frei");
});

test("dasselbe Gerät darf weiterspielen", () => {
  const jetzt = new Date("2026-03-01T12:00:00Z");
  const p = pruefeWiedergabe("g1", [{ id: "w", geraetId: "g1", letzterPuls: jetzt, beendetAm: null }], jetzt);
  assert.equal(p.art, "eigene");
});

test("ein zweiter Bildschirm wird abgewiesen", () => {
  const jetzt = new Date("2026-03-01T12:00:00Z");
  const p = pruefeWiedergabe("g2", [{ id: "w", geraetId: "g1", letzterPuls: jetzt, beendetAm: null }], jetzt);
  assert.equal(p.art, "besetzt");
});

test("ein verstummter Puls gibt den Platz frei", () => {
  const jetzt = new Date("2026-03-01T12:00:00Z");
  const alt = new Date(jetzt.getTime() - PULS_FRIST_MS - 1000);
  assert.equal(laeuftNoch({ id: "w", geraetId: "g1", letzterPuls: alt, beendetAm: null }, jetzt), false);
  const p = pruefeWiedergabe("g2", [{ id: "w", geraetId: "g1", letzterPuls: alt, beendetAm: null }], jetzt);
  assert.equal(p.art, "frei");
});

// ——— Academy: Codes ———

test("ein Code hat sechs Ziffern, auch mit Nullen vorn", () => {
  for (let i = 0; i < 50; i++) assert.match(erzeugeCode(), /^[0-9]{6}$/);
});

test("der richtige Code auf dem richtigen Gerät gilt", () => {
  const jetzt = new Date("2026-03-01T12:00:00Z");
  const satz = {
    codeHash: hashe("123456"),
    kennungHash: "kh",
    gueltigBis: new Date(jetzt.getTime() + 60_000),
    eingeloestAm: null,
    versuche: 0,
  };
  assert.equal(pruefeCode("123456", satz, "kh", jetzt).art, "ok");
  assert.equal(pruefeCode(" 123456 ", satz, "kh", jetzt).art, "ok");
  assert.equal(pruefeCode("654321", satz, "kh", jetzt).art, "falsch");
  // Weitergereicht auf ein anderes Gerät: nützt nichts.
  assert.equal(pruefeCode("123456", satz, "anderes", jetzt).art, "falsch");
});

test("abgelaufen, verbraucht, zu oft probiert", () => {
  const jetzt = new Date("2026-03-01T12:00:00Z");
  const basis = { codeHash: hashe("123456"), kennungHash: "kh", versuche: 0, eingeloestAm: null };
  assert.equal(
    pruefeCode("123456", { ...basis, gueltigBis: new Date(jetzt.getTime() - 1) }, "kh", jetzt).art,
    "abgelaufen"
  );
  assert.equal(
    pruefeCode("123456", { ...basis, gueltigBis: new Date(jetzt.getTime() + 1000), eingeloestAm: jetzt }, "kh", jetzt).art,
    "verbraucht"
  );
  assert.equal(
    pruefeCode("123456", { ...basis, gueltigBis: new Date(jetzt.getTime() + 1000), versuche: CODE_VERSUCHE }, "kh", jetzt).art,
    "zu_viele"
  );
});

// ——— Academy: Wasserzeichen und Verdacht ———

test("das Wasserzeichen nennt Mensch und Zeit", () => {
  const t = wasserzeichen("Jan Okun", "jan@example.com", new Date("2026-03-01T12:00:00Z"));
  assert.ok(t.includes("Jan Okun"));
  assert.ok(t.includes("jan@example.com"));
  assert.ok(t.includes("01.03.2026"));
  assert.ok(wasserzeichen(null, "jan@example.com").includes("jan@example.com"));
  assert.ok(wasserzeichen("   ", "jan@example.com").startsWith("jan@"));
});

test("normale Nutzung erzeugt keinen Verdacht", () => {
  assert.equal(
    teilungsverdacht({ ipPraefixe: ["84.1.2", "84.1.2", "212.9.3"], geraeteGesehen: 2, wechsel: 0, abgewieseneWiedergaben: 0 }),
    0
  );
});

test("abgewiesene Gleichzeitigkeit wiegt am schwersten", () => {
  const nur_orte = teilungsverdacht({ ipPraefixe: ["a", "b", "c", "d", "e"], geraeteGesehen: 2, wechsel: 0, abgewieseneWiedergaben: 0 });
  const nur_parallel = teilungsverdacht({ ipPraefixe: ["a"], geraeteGesehen: 2, wechsel: 0, abgewieseneWiedergaben: 5 });
  assert.ok(nur_parallel > nur_orte);
  assert.equal(
    teilungsverdacht({
      ipPraefixe: ["a", "b", "c", "d", "e", "f", "g", "h"],
      geraeteGesehen: 9,
      wechsel: 5,
      abgewieseneWiedergaben: 9,
    }),
    100
  );
});


// ——— Academy: Übungen ———

test("die Arten sind bekannt und haben Runden", () => {
  assert.ok(istArt("zwei_prompts"));
  assert.equal(istArt("irgendwas"), false);
  assert.equal(rundenFuer("zwei_prompts"), 2);
  // Eine unbekannte Art hat eine Runde, statt zu stolpern.
  assert.equal(rundenFuer("gibtsnicht"), 1);
  assert.ok(ARTEN.length >= 1);
});

test("Punkte werden gelesen, auch wenn das Modell schludert", () => {
  assert.equal(lesePunkte(72), 72);
  assert.equal(lesePunkte("85 von 100"), 85);
  assert.equal(lesePunkte(120), PUNKTE_MAX);
  assert.equal(lesePunkte(-5), 0);
  assert.equal(lesePunkte(71.6), 72);
  assert.equal(lesePunkte(null), null);
  assert.equal(lesePunkte("keine Zahl"), null);
});

test("bestanden ist eine Schwelle, kein Gefühl", () => {
  assert.equal(istBestanden(70, 70), true);
  assert.equal(istBestanden(69, 70), false);
  assert.equal(istBestanden(null, 70), false);
});

test("XP wird gerechnet und zählt dieselbe Übung nur einmal", () => {
  // Zweimal bestanden ist nicht doppelt so viel wert — ein Zähler könnte das
  // nicht verhindern, eine Summe über eine Menge schon.
  assert.equal(
    xpAus([
      { aufgabeId: "a", xp: 10 },
      { aufgabeId: "a", xp: 10 },
      { aufgabeId: "b", xp: 25 },
    ]),
    35
  );
  assert.equal(xpAus([]), 0);
  assert.equal(xpAus([{ aufgabeId: "a", xp: -5 }]), 0);
});

test("Stufen wachsen und die letzte endet offen", () => {
  assert.equal(stufeVon(0).nummer, 1);
  assert.equal(stufeVon(49).nummer, 1);
  assert.equal(stufeVon(50).nummer, 2);
  assert.equal(stufeVon(100000).bis, null);
  assert.equal(stufenFortschritt(100000), 100);
  assert.equal(stufenFortschritt(0), 0);
  assert.equal(stufenFortschritt(100), 50); // zwischen 50 und 150
});

test("Versuche werden begrenzt, aber nicht gegängelt", () => {
  const jetzt = new Date("2026-03-01T12:00:00Z");
  assert.equal(darfVersuchen([], jetzt).art, "ok");

  const geradeEben = [{ createdAt: new Date(jetzt.getTime() - 500) }];
  const schnell = darfVersuchen(geradeEben, jetzt);
  assert.equal(schnell.art, "zu_schnell");
  if (schnell.art === "zu_schnell") assert.ok(schnell.wartenMs <= ABSTAND_MS);

  const laengerHer = [{ createdAt: new Date(jetzt.getTime() - ABSTAND_MS - 1) }];
  assert.equal(darfVersuchen(laengerHer, jetzt).art, "ok");

  const viele = Array.from({ length: VERSUCHE_JE_TAG }, () => ({
    createdAt: new Date(jetzt.getTime() - 3_600_000),
  }));
  assert.equal(darfVersuchen(viele, jetzt).art, "tagesgrenze");
});

test("nach dem ersten Anlauf kommt die Überarbeitung, danach von vorn", () => {
  assert.equal(naechsteRunde(undefined, 2), 1);
  assert.equal(naechsteRunde({ runde: 1, bestanden: false }, 2), 2);
  // Zweite Runde nicht bestanden: die Übung beginnt neu.
  assert.equal(naechsteRunde({ runde: 2, bestanden: false }, 2), 1);
  // Bestanden: wer sie wiederholt, fängt vorn an.
  assert.equal(naechsteRunde({ runde: 1, bestanden: true }, 2), 1);
});

test("eine Rückmeldung ohne Punkte bleibt eine Rückmeldung", () => {
  const r = leseRueckmeldung({ staerken: ["klarer Zweck"], naechsterSchritt: "Wer liest das?" });
  assert.ok(r);
  assert.equal(r!.punkte, 0);
  assert.deepEqual(r!.staerken, ["klarer Zweck"]);
  // Leeres bleibt leer, statt eine Null-Bewertung vorzutäuschen.
  assert.equal(leseRueckmeldung({}), null);
  assert.equal(leseRueckmeldung(null), null);
  assert.equal(leseRueckmeldung("text"), null);
});

test("die Rückmeldung wird auf drei bis vier Punkte gekürzt", () => {
  const r = leseRueckmeldung({
    punkte: 80,
    staerken: ["a", "b", "c", "d", "e", "f"],
    luecken: ["  ", "echt"],
    naechsterSchritt: "  weiter  ",
  });
  assert.equal(r!.staerken.length, 4);
  assert.deepEqual(r!.luecken, ["echt"]);
  assert.equal(r!.naechsterSchritt, "weiter");
});


// ——— Academy: Wo klemmt's? ———

const ABLAUF = JSON.stringify({
  schritte: [
    { name: "Anfrage erfassen", minuten: 10, jeMonat: 60 },
    { name: "Angebot schreiben", minuten: 45, jeMonat: 40 },
    { name: "Rechnung stellen", minuten: 90, jeMonat: 40, vonHand: false },
  ],
  loesung: 1,
  hinweis: "Der dickste Posten, der heute von Hand läuft.",
});

test("ein Ablauf wird gelesen, ein kaputter nicht", () => {
  const k = leseEngpass(ABLAUF);
  assert.ok(k);
  assert.equal(k!.schritte.length, 3);
  assert.equal(k!.schritte[0].vonHand, true);
  assert.equal(k!.schritte[2].vonHand, false);
  assert.equal(k!.loesung, 1);
  // Ein Ablauf mit einem Schritt ist keine Wahl.
  assert.equal(leseEngpass(JSON.stringify({ schritte: [{ name: "a" }], loesung: 0 })), null);
  // Eine Lösung außerhalb des Ablaufs wäre nicht erreichbar.
  assert.equal(
    leseEngpass(JSON.stringify({ schritte: [{ name: "a" }, { name: "b" }], loesung: 7 })),
    null
  );
  assert.equal(leseEngpass("kein json"), null);
});

test("der Aufwand je Schritt wird gerechnet, nicht geschätzt", () => {
  const k = leseEngpass(ABLAUF)!;
  assert.deepEqual(aufwandJeSchritt(k), [600, 1800, 3600]);
});

test("was schon automatisch läuft, ist kein Engpass", () => {
  // Die Rechnungsstellung kostet die meiste Zeit — aber sie läuft bereits
  // automatisch, also klemmt es woanders.
  assert.equal(dickstesEnde(leseEngpass(ABLAUF)!), 1);
});

test("richtig raten reicht nicht", () => {
  assert.equal(engpassPunkte(true, 100), 100);
  assert.equal(engpassPunkte(true, 0), PUNKTE_WAHL);
  // 60 Punkte liegen unter der üblichen Schwelle von 70.
  assert.ok(engpassPunkte(true, 0) < 70);
  assert.equal(engpassPunkte(false, 100), 40);
  assert.equal(engpassPunkte(false, 0), 0);
});

test("Eingaben werden gelesen, auch die alten", () => {
  assert.deepEqual(leseEingabe(JSON.stringify({ text: "hallo", wahl: 2 })), {
    text: "hallo",
    wahl: 2,
  });
  // Frühere Zeilen enthielten blanken Text.
  assert.deepEqual(leseEingabe("nur text"), { text: "nur text" });
});

// ——— Academy: Prüfung ———

test("die Note ist der Schnitt über alle Aufgaben, nicht über die bearbeiteten", () => {
  assert.equal(note([90, 90], 2), 90);
  // Zwei von vier Aufgaben gut gelöst und abgebrochen ist keine Eins.
  assert.equal(note([90, 90], 4), 45);
  assert.equal(note([], 3), 0);
  assert.equal(note([80], 0), 0);
  assert.equal(note([150, -20], 2), 50);
});

test("bestanden ist eine Schwelle", () => {
  assert.equal(pruefungBestanden(70, 70), true);
  assert.equal(pruefungBestanden(69, 70), false);
});

test("nach einem Fehlversuch vergeht ein Tag", () => {
  const jetzt = new Date("2026-03-01T12:00:00Z");
  assert.equal(darfAntreten([], jetzt).art, "ok");

  const geradeDurchgefallen = [
    { bestanden: false, beendetAm: new Date(jetzt.getTime() - 3_600_000), begonnenAm: jetzt },
  ];
  const gesperrt = darfAntreten(geradeDurchgefallen, jetzt);
  assert.equal(gesperrt.art, "gesperrt");

  const laengerHer = [
    {
      bestanden: false,
      beendetAm: new Date(jetzt.getTime() - (SPERRE_STUNDEN + 1) * 3_600_000),
      begonnenAm: jetzt,
    },
  ];
  assert.equal(darfAntreten(laengerHer, jetzt).art, "ok");

  // Ein offener Lauf sperrt nicht — er wird fortgesetzt.
  assert.equal(
    darfAntreten([{ bestanden: false, beendetAm: null, begonnenAm: jetzt }], jetzt).art,
    "ok"
  );
  assert.equal(
    darfAntreten([{ bestanden: true, beendetAm: jetzt, begonnenAm: jetzt }], jetzt).art,
    "schon_bestanden"
  );
});

test("eine Zeugnisnummer lässt sich vorlesen", () => {
  for (let i = 0; i < 40; i++) {
    const n = zertifikatsnummer(2026);
    assert.match(n, /^OKUN-2026-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    // Keine Zeichen, die sich verwechseln lassen.
    assert.doesNotMatch(n.slice(10), /[IO01]/);
  }
});


// ——— Einwilligungen: Wortlaute, die der Kunde liest ———

test("ein sauberer Wortlaut gibt keinen Befund", () => {
  assert.deepEqual(
    pruefeErklaerung({
      title: "Auftragsverarbeitung",
      checkboxText:
        "Ich habe die Vereinbarung zur Auftragsverarbeitung gelesen und stimme ihr zu.",
    }),
    []
  );
});

test("Tastaturproben fallen auf", () => {
  // Genau der Fall aus dem Betrieb: eine Erklärung namens „sss".
  const b = pruefeErklaerung({ title: "sss", checkboxText: "sss" });
  assert.ok(b.some((x) => x.art === "platzhalter"));
  assert.ok(b.length >= 2);
  assert.ok(pruefeErklaerung({ title: "Test", checkboxText: "asdf" }).length > 0);
});

test("interne Notizen im Kundentext fallen auf", () => {
  const b = pruefeErklaerung({
    title: "Aufzeichnung",
    checkboxText:
      "UI-Hinweis: hier noch den Text von Frau Meier einsetzen. Ich willige in die Aufzeichnung ein.",
  });
  assert.ok(b.some((x) => x.art === "notiz"));
});

test("eine Überschrift im Bestätigungsfeld fällt auf", () => {
  const b = pruefeErklaerung({
    title: "Datenschutz",
    checkboxText: "Datenschutzerklärung und Hinweise zur Verarbeitung personenbezogener Daten",
  });
  assert.ok(b.some((x) => x.art === "keine_erklaerung"));
});

test("ein sehr kurzer Wortlaut wird angemerkt", () => {
  const b = pruefeErklaerung({ title: "Vertrag", checkboxText: "Ich stimme zu." });
  assert.ok(b.some((x) => x.art === "zu_kurz"));
});

test("die Übersicht nennt nur die auffälligen", () => {
  const treffer = pruefeAlle([
    { id: "a", title: "Auftragsverarbeitung", checkboxText: "Ich habe die Vereinbarung gelesen und stimme ihr zu." },
    { id: "b", title: "sss", checkboxText: "sss" },
  ]);
  assert.equal(treffer.size, 1);
  assert.ok(treffer.has("b"));
});


// ——— Academy: Standards der Schalter und KI-Budget ———

test("ohne Zeile gilt der Standard des Schalters, und der ist nicht für alle gleich", () => {
  const aus = abgeschalteteAus([]);
  // Lernen läuft ohne Zutun …
  assert.equal(freigabeAktiv("uebungen", aus), true);
  assert.equal(freigabeAktiv("zertifikat", aus), true);
  // … was laufend Geld kostet oder Daten Dritter berührt, nicht.
  assert.equal(freigabeAktiv("ki_tutor", aus), false);
  assert.equal(freigabeAktiv("playground", aus), false);
  assert.equal(freigabeAktiv("team_fortschritt", aus), false);
  assert.equal(standardVon("ki_tutor"), false);
  assert.equal(standardVon("uebungen"), true);
});

test("eine Zeile sticht den Standard in beide Richtungen", () => {
  const aus = abgeschalteteAus([
    { schluessel: "ki_tutor", aktiv: true },
    { schluessel: "uebungen", aktiv: false },
  ]);
  assert.equal(freigabeAktiv("ki_tutor", aus), true);
  assert.equal(freigabeAktiv("uebungen", aus), false);
  // Die Prüfung sitzt auf den Übungen auf.
  assert.equal(freigabeAktiv("abschlusspruefung", aus), false);
});

test("ohne KI-Verarbeitung gibt es weder Tutor noch Playground", () => {
  const aus = abgeschalteteAus([
    { schluessel: "ki_tutor", aktiv: true },
    { schluessel: "playground", aktiv: true },
    { schluessel: "externe_ki", aktiv: false },
  ]);
  assert.equal(freigabeAktiv("ki_tutor", aus), false);
  assert.equal(freigabeAktiv("playground", aus), false);
});

test("jeder Schalter hat eine Gruppe und einen Standard", () => {
  for (const f of FREIGABEN) {
    assert.ok(f.label.length > 3);
    assert.ok(f.gruppe.length > 1);
    assert.equal(typeof f.standard, "boolean");
  }
  // Keine doppelten Schlüssel.
  assert.equal(new Set(FREIGABEN.map((f) => f.schluessel)).size, FREIGABEN.length);
});

test("das KI-Budget hat eine Tagesgrenze je Zweck", () => {
  const frisch = budgetstand("tutor", 0);
  assert.equal(frisch.erlaubt, true);
  assert.equal(frisch.rest, TAGESGRENZE.tutor);
  const voll = budgetstand("tutor", TAGESGRENZE.tutor);
  assert.equal(voll.erlaubt, false);
  assert.equal(voll.rest, 0);
  // Über der Grenze wird der Rest nicht negativ.
  assert.equal(budgetstand("playground", 999).rest, 0);
});


// ——— Academy: Lektion — Zeit, Kapitel, Untertitel ———

test("Zeit wird gelesen und geschrieben, wie man sie tippt", () => {
  assert.equal(formatZeit(272), "4:32");
  assert.equal(formatZeit(3872), "1:04:32");
  assert.equal(formatZeit(-5), "0:00");
  assert.equal(leseZeit("4:32"), 272);
  assert.equal(leseZeit("04:32"), 272);
  assert.equal(leseZeit("1:04:32"), 3872);
  assert.equal(leseZeit("272"), 272);
  // Ein Tippfehler wird nicht stillschweigend zu null Sekunden.
  assert.equal(leseZeit("4:75"), null);
  assert.equal(leseZeit("abc"), null);
  assert.equal(leseZeit(""), null);
});

test("Kapitel werden aus Zeilen gelesen und sortiert", () => {
  const { kapitel, fehler } = leseKapitel(
    "04:20 Live-Demonstration\n00:00 Einführung\n01:45 - Die sechs Bestandteile\n\n"
  );
  assert.deepEqual(fehler, []);
  assert.deepEqual(kapitel.map((k) => k.t), [0, 105, 260]);
  assert.equal(kapitel[1].titel, "Die sechs Bestandteile");
});

test("eine unlesbare Kapitelzeile wird gemeldet, nicht verschluckt", () => {
  const { kapitel, fehler } = leseKapitel("00:00 Einführung\nspäter Zusammenfassung\n12:99 Kaputt");
  assert.equal(kapitel.length, 1);
  assert.deepEqual(fehler, ["später Zusammenfassung", "12:99 Kaputt"]);
});

test("Kapitel überstehen den Weg durch die Datenbank", () => {
  const { kapitel } = leseKapitel("00:00 Anfang\n10:15 Deine Aufgabe");
  assert.deepEqual(kapitelAusJson(JSON.stringify(kapitel)), kapitel);
  assert.equal(kapitelAlsText(kapitel), "00:00 Anfang\n10:15 Deine Aufgabe");
  assert.deepEqual(kapitelAusJson("kaputt"), []);
  assert.deepEqual(kapitelAusJson(null), []);
});

test("das aktive Kapitel folgt der Wiedergabe", () => {
  const k = [{ t: 0, titel: "a" }, { t: 105, titel: "b" }, { t: 260, titel: "c" }];
  assert.equal(aktivesKapitel(k, 0), 0);
  assert.equal(aktivesKapitel(k, 104), 0);
  assert.equal(aktivesKapitel(k, 105), 1);
  assert.equal(aktivesKapitel(k, 9999), 2);
  assert.equal(aktivesKapitel([], 50), -1);
});

test("die Leiste hat einen Abschnitt je Kapitel und fängt immer bei null an", () => {
  assert.deepEqual(segmente([], 100), [{ von: 0, bis: 100, titel: null }]);
  const mitLuecke = segmente([{ t: 20, titel: "b" }], 100);
  assert.deepEqual(mitLuecke, [
    { von: 0, bis: 20, titel: null },
    { von: 20, bis: 100, titel: "b" },
  ]);
  // Ein Kapitel hinter dem Ende des Videos wird nicht gezeichnet.
  assert.equal(segmente([{ t: 0, titel: "a" }, { t: 500, titel: "zu spät" }], 100).length, 1);
  // Solange die Dauer unbekannt ist, gibt es keine Leiste.
  assert.deepEqual(segmente([{ t: 0, titel: "a" }], 0), []);
});

test("Untertitel werden aus WebVTT und SRT gelesen", () => {
  const vtt = "WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.500 line:90%\n<v Jan>Willkommen zur Lektion.\n\n00:04.000 --> 00:06.000\nHeute geht es um Prompts.";
  const cues = leseUntertitel(vtt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].von, 1);
  assert.equal(cues[0].bis, 3.5);
  assert.equal(cues[0].text, "Willkommen zur Lektion.");
  assert.equal(cues[1].von, 4);

  const srt = "1\n00:00:01,000 --> 00:00:03,000\nErste Zeile\nzweite Zeile\n\n2\n00:00:03,500 --> 00:00:05,000\nNoch eine.";
  const ausSrt = leseUntertitel(srt);
  assert.equal(ausSrt.length, 2);
  assert.equal(ausSrt[0].text, "Erste Zeile zweite Zeile");
  assert.equal(ausSrt[1].von, 3.5);

  assert.deepEqual(leseUntertitel("kein Untertitel"), []);
});

test("aus SRT wird gültiges WebVTT für das Video", () => {
  const vtt = alsVtt(leseUntertitel("1\n00:00:01,000 --> 00:00:03,000\nHallo."));
  assert.ok(vtt.startsWith("WEBVTT"));
  assert.ok(vtt.includes("00:00:01.000 --> 00:00:03.000"));
});

test("das Transkript zieht Häppchen zu Absätzen zusammen", () => {
  const cues = Array.from({ length: 20 }, (_, i) => ({
    von: i * 3,
    bis: i * 3 + 3,
    text: i % 5 === 4 ? `Satz ${i} endet hier.` : `Teil ${i}`,
  }));
  const absaetze = transkript(cues);
  assert.ok(absaetze.length >= 2 && absaetze.length < cues.length);
  assert.equal(absaetze[0].t, 0);
  // Jeder Absatz beginnt dort, wo sein erstes Häppchen beginnt.
  assert.ok(absaetze.every((a, i) => i === 0 || a.t > absaetze[i - 1].t));
  // Nichts geht verloren.
  assert.equal(absaetze.map((a) => a.text).join(" "), cues.map((c) => c.text).join(" "));
});

test("nur Adressen, die ins Netz führen, werden zu Links", () => {
  assert.equal(sichereAdresse("https://okun-systems.com/x"), "https://okun-systems.com/x");
  assert.equal(sichereAdresse("javascript:alert(1)"), null);
  assert.equal(sichereAdresse("data:text/html,x"), null);
  assert.equal(sichereAdresse("kein link"), null);
  assert.equal(sichereAdresse(""), null);
});

test("Dateigrößen werden lesbar", () => {
  assert.equal(formatGroesse(2048), "2 KB");
  assert.equal(formatGroesse(3 * 1024 * 1024), "3,0 MB");
  assert.equal(formatGroesse(0), "");
  assert.equal(formatGroesse(null), "");
});


// ——— Academy: Textlektionen ———

test("ein Lektionstext wird in Bausteine zerlegt", () => {
  const b = zerlegeText("# Titel\n\nEin Absatz\nüber zwei Zeilen.\n\n- eins\n- zwei\n\n1. erstens\n2. zweitens\n\n> Ein Zitat\n\n```\ncode bleibt\n  wie er ist\n```");
  assert.deepEqual(b.map((x) => x.art), ["ueberschrift", "absatz", "liste", "liste", "zitat", "code"]);
  assert.equal(b[0].art === "ueberschrift" && b[0].stufe, 1);
  assert.equal(b[2].art === "liste" && b[2].geordnet, false);
  assert.equal(b[3].art === "liste" && b[3].geordnet, true);
  assert.equal(b[5].art === "code" && b[5].text, "code bleibt\n  wie er ist");
  // Ein Absatz über zwei Zeilen bleibt ein Absatz.
  assert.equal(b[1].art === "absatz" && b[1].stuecke[0].text, "Ein Absatz über zwei Zeilen.");
});

test("Auszeichnungen in der Zeile werden erkannt", () => {
  const s = zerlegeZeile("Das ist **wichtig**, das *betont* und das `code`.");
  assert.deepEqual(s.map((x) => x.art), ["text", "fett", "text", "kursiv", "text", "code", "text"]);
  assert.equal(s[1].text, "wichtig");
});

test("aus einem Lektionstext wird nie ein gefährlicher Link", () => {
  const gut = zerlegeZeile("Siehe [Doku](https://example.com/a).");
  assert.equal(gut[1].art, "link");
  // Eine Adresse, die nicht ins Netz führt, bleibt Text — nichts verschwindet,
  // aber anklicken lässt es sich nicht.
  const boese = zerlegeZeile("Klick [hier](javascript:alert(1)).");
  assert.ok(boese.every((x) => x.art !== "link"));
  assert.ok(boese.some((x) => x.text.includes("hier")));
  // Markup im Text ist Text.
  const markup = zerlegeText("<script>alert(1)</script>");
  assert.equal(markup[0].art, "absatz");
});


// ——— Academy: Vorlagen ———

test("Platzhalter einer Vorlage werden in ihrer Reihenfolge gefunden", () => {
  assert.deepEqual(platzhalterIn("An {{empfaenger}} über {{thema}}, nochmal {{empfaenger}}."), ["empfaenger", "thema"]);
  // Auch der Name eines Abschnitts ist ein Platzhalter, den jemand ausfüllen kann.
  assert.deepEqual(platzhalterIn("{{aufgabe}}{{#ton}} Ton: {{ton}}{{/ton}}"), ["aufgabe", "ton"]);
  assert.deepEqual(platzhalterIn("Umlaute gehen: {{größe}} und {{ziel_gruppe}}"), ["größe", "ziel_gruppe"]);
  assert.deepEqual(platzhalterIn("Kein Platzhalter: {thema} und { {thema} }"), []);
});

test("Werte werden eingesetzt, Lücken bleiben sichtbar", () => {
  const teile = setzeEin("An {{wer}} über {{thema}}.", { wer: " Frau Okun " }, { thema: "Worum geht es?" });
  assert.equal(alsText(teile), "An Frau Okun über [Worum geht es?].");
  assert.deepEqual(teile.map((t) => t.art), ["text", "wert", "text", "luecke", "text"]);
  assert.deepEqual(offene(teile), ["thema"]);
  // Ohne Beschriftung trägt die Lücke den Namen.
  assert.equal(alsText(setzeEin("{{thema}}", {})), "[thema]");
});

test("ein Abschnitt erscheint nur, wenn sein Feld ausgefüllt ist", () => {
  const vorlage = "Aufgabe: {{aufgabe}}\n{{#ton}}\nTon: {{ton}}.\n{{/ton}}\n\nEnde.";
  assert.equal(alsText(setzeEin(vorlage, { aufgabe: "Schreibe", ton: "sachlich" })), "Aufgabe: Schreibe\n\nTon: sachlich.\n\nEnde.");
  // Fällt der Abschnitt weg, bleibt kein Loch aus Leerzeilen.
  assert.equal(alsText(setzeEin(vorlage, { aufgabe: "Schreibe", ton: "  " })), "Aufgabe: Schreibe\n\nEnde.");
});

test("ein eingesetzter Wert wird nicht noch einmal als Vorlage gelesen", () => {
  // Wer {{geheim}} in ein Feld tippt, bekommt genau das zurück — und nicht
  // den Inhalt eines anderen Feldes.
  const teile = setzeEin("{{a}} / {{b}}", { a: "{{b}}", b: "zwei" });
  assert.equal(alsText(teile), "{{b}} / zwei");
});

// ——— Academy: Bibliothek ———

test("die Daten eines Eintrags behalten nur, was die Art kennt", () => {
  const d = leseDaten("prompt", {
    text: "  Schreibe {{x}}  ",
    stufe: "meister",
    unbekannt: "weg damit",
    variablen: [{ name: "x", label: "Was?", beispiel: "", lang: "on", boese: "<script>" }, { name: "", label: "" }],
  });
  assert.equal(datenZeichen(d, "text"), "Schreibe {{x}}");
  // Ein Niveau, das es nicht gibt, ist keins.
  assert.equal(datenZeichen(d, "stufe"), "");
  assert.equal("unbekannt" in d, false);
  const v = datenZeilen(d, "variablen");
  assert.equal(v.length, 1);
  assert.equal(v[0].lang, true);
  assert.equal("boese" in v[0], false);
});

test("Daten lassen sich aus gespeichertem JSON und aus dem Formular lesen", () => {
  const ausJson = leseDaten("werkzeug", JSON.stringify({ einsatz: ["Texte", "Texte prüfen"], empfohlen: true, url: "https://example.com" }));
  assert.deepEqual(datenListe(ausJson, "einsatz"), ["Texte", "Texte prüfen"]);
  // Das Formular schickt Listen als Zeilen und Haken als „on".
  const ausFormular = leseDaten("werkzeug", { einsatz: "- Texte\n\n• Texte prüfen\n", empfohlen: "on", url: "javascript:alert(1)" });
  assert.deepEqual(datenListe(ausFormular, "einsatz"), ["Texte", "Texte prüfen"]);
  assert.equal(ausFormular.empfohlen, true);
  // Eine Adresse, die nicht ins Netz führt, wird nicht gespeichert.
  assert.equal(datenZeichen(ausFormular, "url"), "");
  // Kaputtes JSON ist ein leerer Eintrag, kein Absturz.
  assert.deepEqual(datenListe(leseDaten("werkzeug", "{kaputt"), "einsatz"), []);
});

test("veröffentlicht wird nur, was vollständig ist", () => {
  const leer = { titel: "Ein Titel", kurz: null, inhalt: null, datum: null };
  assert.deepEqual(fehltZurVeroeffentlichung("prompt", leer, leseDaten("prompt", {})), ["Der Prompt"]);
  assert.deepEqual(fehltZurVeroeffentlichung("prompt", leer, leseDaten("prompt", { text: "Schreibe" })), []);
  assert.equal(fehltZurVeroeffentlichung("rahmen", leer, leseDaten("rahmen", {})).length, 2);
  assert.deepEqual(fehltZurVeroeffentlichung("neuigkeit", leer, leseDaten("neuigkeit", {})), ["Datum"]);
  assert.deepEqual(fehltZurVeroeffentlichung("begriff", { ...leer, kurz: "Kurz erklärt" }, leseDaten("begriff", {})), []);
  assert.ok(fehltZurVeroeffentlichung("werkzeug", { ...leer, titel: "  " }, leseDaten("werkzeug", {})).includes("Titel"));
});

test("Schlagworte werden bereinigt und nicht doppelt geführt", () => {
  assert.deepEqual(leseTags(" E-Mail, #Vertrieb ,e-mail,, Kunden\nAngebot "), ["E-Mail", "Vertrieb", "Kunden", "Angebot"]);
  assert.deepEqual(leseTags(null), []);
});

function karte(teil: Partial<Karte> & { id: string; titel: string }): Karte {
  return { kurz: null, kategorie: null, tags: [], istTest: false, gemerkt: false, marken: [], suchtext: "", zwecke: [], ...teil };
}

test("die Suche findet über Umlaute hinweg und stellt Titeltreffer nach vorn", () => {
  const karten = [
    karte({ id: "a", titel: "Angebot schreiben", kurz: "Für Kunden, die eine Übersicht wollen" }),
    karte({ id: "b", titel: "Übersicht für die Geschäftsführung", tags: ["Bericht"] }),
    karte({ id: "c", titel: "Besprechung", suchtext: "Protokoll Aufgaben" }),
  ];
  assert.equal(fuerSuche("Übersicht Größe"), "uebersicht groesse");
  // „ubersicht" ohne Umlaut findet nichts Falsches, „uebersicht" und „Übersicht" dasselbe.
  assert.deepEqual(filtere(karten, { suche: "Übersicht" }).map((k) => k.id), ["b", "a"]);
  assert.deepEqual(filtere(karten, { suche: "uebersicht" }).map((k) => k.id), ["b", "a"]);
  // Jedes Wort muss vorkommen.
  assert.deepEqual(filtere(karten, { suche: "übersicht bericht" }).map((k) => k.id), ["b"]);
  // Auch im Suchtext, der nicht auf der Karte steht.
  assert.deepEqual(filtere(karten, { suche: "protokoll" }).map((k) => k.id), ["c"]);
  assert.deepEqual(filtere(karten, { suche: "gibtesnicht" }), []);
  // Ohne Suche bleibt die Reihenfolge der Verwaltung.
  assert.deepEqual(filtere(karten, {}).map((k) => k.id), ["a", "b", "c"]);
});

test("Kategorie, Zweck und Merker grenzen ein", () => {
  const karten = [
    karte({ id: "a", titel: "A", kategorie: "Text", zwecke: ["Schreiben", "Zusammenfassen"], gemerkt: true }),
    karte({ id: "b", titel: "B", kategorie: "Sprache", zwecke: ["Zusammenfassen"] }),
    karte({ id: "c", titel: "C", kategorie: "Text", zwecke: [] }),
  ];
  assert.deepEqual(kategorienVon(karten), ["Text", "Sprache"]);
  // Der häufigste Zweck steht vorn — danach fragt der Finder zuerst.
  assert.deepEqual(zweckeVon(karten), ["Zusammenfassen", "Schreiben"]);
  assert.deepEqual(filtere(karten, { kategorie: "Text" }).map((k) => k.id), ["a", "c"]);
  assert.deepEqual(filtere(karten, { zweck: "Zusammenfassen" }).map((k) => k.id), ["a", "b"]);
  assert.deepEqual(filtere(karten, { nurGemerkte: true }).map((k) => k.id), ["a"]);
  assert.deepEqual(filtere(karten, { kategorie: "Sprache", nurGemerkte: true }), []);
});

test("die Kennzeichen an der Karte kommen aus den Daten", () => {
  const w = leseDaten("werkzeug", { empfohlen: true, preis: "kostenlos", euHosting: "ja" });
  assert.deepEqual(markenFuer("werkzeug", w).map((m) => m.text), ["Empfehlung", "Kostenlos", "EU-Verarbeitung"]);
  const a = leseDaten("ablauf", { stufe: "profi", dauer: "20 Minuten", schritte: [{ titel: "Eins" }] });
  assert.deepEqual(markenFuer("ablauf", a).map((m) => m.text), ["Profi", "20 Minuten", "1 Schritt"]);
  assert.deepEqual(markenFuer("begriff", leseDaten("begriff", {})), []);
});

test("aus den Zeilen eines Rahmens werden Eingabefelder", () => {
  const d = leseDaten("rahmen", {
    felder: [
      { schluessel: "rolle", label: "Rolle", art: "zeile", pflicht: true },
      { schluessel: "ton", label: "", art: "auswahl", optionen: "sachlich, freundlich ,", pflicht: false },
      { schluessel: "leer", label: "Auswahl ohne Möglichkeiten", art: "auswahl", optionen: "" },
      { schluessel: "rolle", label: "Doppelt" },
      { schluessel: "mit leerzeichen", label: "Ungültig" },
    ],
  });
  const felder = rahmenfelder(d);
  assert.deepEqual(felder.map((f) => f.schluessel), ["rolle", "ton", "leer"]);
  // Ohne Beschriftung trägt das Feld seinen Namen.
  assert.equal(felder[1].label, "ton");
  assert.deepEqual(felder[1].optionen, ["sachlich", "freundlich"]);
  // Eine Auswahl ohne Möglichkeiten wäre ein leeres Aufklappfeld — sie wird zur Zeile.
  assert.equal(felder[2].art, "zeile");
});

test("die Vollständigkeit zählt die Pflichtfelder", () => {
  const felder = rahmenfelder(
    leseDaten("rahmen", {
      felder: [
        { schluessel: "rolle", label: "Rolle", pflicht: true },
        { schluessel: "aufgabe", label: "Aufgabe", pflicht: true },
        { schluessel: "ton", label: "Ton", pflicht: false },
      ],
    })
  );
  assert.deepEqual(vollstaendigkeit(felder, { rolle: "Bauleiterin", ton: "sachlich" }), { erfuellt: 1, von: 2, fehlt: ["Aufgabe"] });
  assert.deepEqual(vollstaendigkeit(felder, { rolle: "x", aufgabe: " " }).fehlt, ["Aufgabe"]);
  assert.equal(vollstaendigkeit(felder, { rolle: "x", aufgabe: "y" }).erfuellt, 2);
});

test("die Abrufbremse zählt verschiedene Einträge, nicht Aufrufe", () => {
  const geoeffnet = new Set(Array.from({ length: ABRUF_GRENZE - 1 }, (_, i) => `e${i}`));
  // Einer geht noch.
  assert.equal(abrufErlaubt(geoeffnet, "neu"), true);
  geoeffnet.add("neu");
  // Jetzt ist die Grenze erreicht: Neues nicht mehr, schon Geöffnetes weiter.
  assert.equal(abrufErlaubt(geoeffnet, "noch-einer"), false);
  assert.equal(abrufErlaubt(geoeffnet, "e3"), true);
});

test("ein Werkzeug zeigt beim Datenschutz „nicht bekannt“, wo nichts geprüft wurde", () => {
  const w = alsWerkzeug(leseDaten("werkzeug", { euHosting: "ja", avv: "", partnerText: "Rabatt", partnerUrl: "https://example.com/a" }), true);
  assert.equal(w.euHosting, "ja");
  assert.equal(w.avv, "unbekannt");
  assert.ok(w.partner);
  // Ist der Schalter für Partnerangebote aus, gibt es keins.
  assert.equal(alsWerkzeug(leseDaten("werkzeug", { partnerText: "Rabatt", partnerUrl: "https://example.com/a" }), false).partner, null);
  // Ein Angebot ohne Adresse ist keins.
  assert.equal(alsWerkzeug(leseDaten("werkzeug", { partnerText: "Rabatt" }), true).partner, null);
});


// ——— Academy: Felder ———

test("Zeilen können Zeilen enthalten, Zahlen werden gelesen", () => {
  const felder = SPIELE.find((x) => x.schluessel === "entscheidung")!.felder;
  const d = leseNachFeldern(felder, {
    kennzahlen: [{ name: "Budget", start: "6000", einheit: "€" }, { name: "", start: 5 }],
    runden: [
      { lage: "Womit anfangen?", optionen: [{ text: "A", punkte: "80,5", w1: -100 }, { text: "", punkte: 50 }] },
      { lage: "", optionen: [] },
    ],
  });
  // Eine Zeile ohne Text ist keine — auch wenn eine Zahl darin steht.
  assert.equal(feldZeilen(d, "kennzahlen").length, 1);
  assert.equal(feldZahl(feldZeilen(d, "kennzahlen")[0], "start"), 6000);
  const runden = feldZeilen(d, "runden");
  assert.equal(runden.length, 1);
  const optionen = feldZeilen(runden[0], "optionen");
  assert.equal(optionen.length, 1);
  // Eine Zahl mit Komma ist eine Zahl.
  assert.equal(feldZahl(optionen[0], "punkte"), 80.5);
  assert.equal(feldZahl(optionen[0], "w1"), -100);
  // Was keine Zahl ist, zählt als null — nicht als NaN.
  assert.equal(feldZahl(feldZeilen(leseNachFeldern(felder, { kennzahlen: [{ name: "X", start: "viel" }] }), "kennzahlen")[0], "start"), 0);
});

// ——— Academy: Spiele ———

const REIHE = { schritte: ["Eins", "Zwei", "Drei", "Vier", "Fünf"].map((text) => ({ text, warum: `weil ${text}` })) };

/** Die Kennungen so legen, dass die Schritte in der gewünschten Reihenfolge liegen. */
function lege(konfig: unknown, schluessel: string, gewuenscht: number[]): string[] {
  const karte = spielkarte("reihenfolge", konfig, schluessel);
  assert.ok(karte && karte.art === "reihenfolge");
  const mischung = mische(karte.elemente.length, schluessel);
  return gewuenscht.map((ursprung) => String(mischung.indexOf(ursprung)));
}

test("gemischt wird für denselben Schlüssel immer gleich — und nie in der richtigen Reihenfolge", () => {
  assert.deepEqual(mische(6, "aufgabe:konto"), mische(6, "aufgabe:konto"));
  assert.notDeepEqual(mische(6, "aufgabe:konto"), mische(6, "aufgabe:anderes-konto"));
  for (let i = 0; i < 200; i++) {
    const m = mische(4, `s${i}`);
    assert.deepEqual([...m].sort(), [0, 1, 2, 3]);
    assert.notDeepEqual(m, [0, 1, 2, 3]);
  }
  assert.deepEqual(mische(1, "x"), [0]);
});

test("die Karte eines Spiels verrät die Lösung nicht", () => {
  const karte = spielkarte("reihenfolge", REIHE, "k");
  assert.ok(karte && karte.art === "reihenfolge");
  assert.equal(karte.elemente.length, 5);
  // Im Wortlaut der Karte steht kein „warum" und keine Stelle.
  assert.equal(JSON.stringify(karte).includes("weil"), false);
  const sicherheit = spielkarte(
    "fehlersuche",
    { zeilen: [{ text: "A", fehler: true, warum: "geheim" }, { text: "B", fehler: false }, { text: "C", fehler: false }] },
    "k"
  );
  assert.ok(sicherheit && sicherheit.art === "fehlersuche");
  assert.equal(sicherheit.anzahl, 1);
  assert.equal(JSON.stringify(sicherheit).includes("geheim"), false);
  assert.equal(JSON.stringify(sicherheit).includes("fehler"), true); // nur der Name der Art
  assert.equal("fehler" in sicherheit.zeilen[0], false);
});

test("ein unvollständiges Spiel gibt es nicht zu spielen", () => {
  assert.equal(spielkarte("reihenfolge", { schritte: [{ text: "Eins" }, { text: "Zwei" }] }, "k"), null);
  assert.deepEqual(spielFehlt("reihenfolge", leseSpiel("reihenfolge", REIHE)), []);
  assert.equal(spielFehlt("fehlersuche", leseSpiel("fehlersuche", { zeilen: [{ text: "A", fehler: true }, { text: "B", fehler: true }, { text: "C", fehler: true }] })).length, 1);
  assert.ok(spielFehlt("prompt_reparatur", leseSpiel("prompt_reparatur", {})).length >= 3);
  assert.deepEqual(werteAus("reihenfolge", {}, { folge: [] }, "k"), { fehler: "Dieses Spiel ist nicht vollständig eingerichtet." });
});

test("die längste richtige Abfolge wird gefunden", () => {
  assert.deepEqual(laengsteAbfolge([0, 1, 2, 3]), [0, 1, 2, 3]);
  assert.equal(laengsteAbfolge([3, 2, 1, 0]).length, 1);
  // Ein Schritt steht falsch: die übrigen vier bilden die Abfolge.
  assert.equal(laengsteAbfolge([1, 2, 3, 0, 4]).length, 4);
  assert.deepEqual(laengsteAbfolge([]), []);
});

test("Reihenfolge: richtig gelegt gibt volle Punkte, verdreht keine", () => {
  const richtig = werteAus("reihenfolge", REIHE, { folge: lege(REIHE, "k", [0, 1, 2, 3, 4]) }, "k");
  assert.ok(!("fehler" in richtig));
  assert.equal(richtig.punkte, 100);
  assert.deepEqual(richtig.antwort, { folge: [0, 1, 2, 3, 4] });
  assert.ok(Object.values(richtig.marken).every((m) => m === "richtig"));

  const verdreht = werteAus("reihenfolge", REIHE, { folge: lege(REIHE, "k", [4, 3, 2, 1, 0]) }, "k");
  assert.ok(!("fehler" in verdreht));
  assert.equal(verdreht.punkte, 0);

  // Ein Schritt an der falschen Stelle: 75 Punkte, und genau er ist markiert.
  const einer = werteAus("reihenfolge", REIHE, { folge: lege(REIHE, "k", [1, 2, 3, 0, 4]) }, "k");
  assert.ok(!("fehler" in einer));
  assert.equal(einer.punkte, 75);
  assert.equal(Object.values(einer.marken).filter((m) => m === "falsch").length, 1);
  assert.ok(einer.rueckmeldung.luecken[0].includes("Eins"));
  assert.ok(einer.rueckmeldung.luecken[0].includes("zu spät"));
});

test("Reihenfolge: wer nicht alles legt oder doppelt legt, bekommt keine Punkte, sondern einen Hinweis", () => {
  assert.ok("fehler" in werteAus("reihenfolge", REIHE, { folge: ["0", "1"] }, "k"));
  assert.ok("fehler" in werteAus("reihenfolge", REIHE, { folge: ["0", "0", "1", "2", "3"] }, "k"));
  assert.ok("fehler" in werteAus("reihenfolge", REIHE, { folge: ["0", "1", "2", "3", "9"] }, "k"));
  assert.ok("fehler" in werteAus("reihenfolge", REIHE, null, "k"));
});

const FAECHER = {
  faecher: [
    { name: "KI", karten: [{ text: "Zusammenfassen", warum: "Vorarbeit" }, { text: "Entwurf" }] },
    { name: "Mensch", karten: [{ text: "Preis festlegen" }, { text: "Freigeben" }] },
  ],
};

test("Zuordnung: gezählt wird, was im richtigen Fach liegt", () => {
  const karte = spielkarte("zuordnung", FAECHER, "k");
  assert.ok(karte && karte.art === "zuordnung");
  assert.equal(karte.karten.length, 4);
  const richtigesFach = (text: string) => (text === "Zusammenfassen" || text === "Entwurf" ? "0" : "1");

  const alles = Object.fromEntries(karte.karten.map((k) => [k.id, richtigesFach(k.text)]));
  const voll = werteAus("zuordnung", FAECHER, { zuordnung: alles }, "k");
  assert.ok(!("fehler" in voll));
  assert.equal(voll.punkte, 100);

  // Eine Karte ins falsche Fach: drei von vier.
  const eine = karte.karten.find((k) => k.text === "Preis festlegen")!;
  const fast = werteAus("zuordnung", FAECHER, { zuordnung: { ...alles, [eine.id]: "0" } }, "k");
  assert.ok(!("fehler" in fast));
  assert.equal(fast.punkte, 75);
  assert.equal(fast.marken[eine.id], "falsch");
  // Die Rückmeldung sagt, was nicht passt — aber nicht, wohin es gehört.
  assert.ok(fast.rueckmeldung.luecken[0].includes("gehört nicht zu „KI“"));
  assert.equal(fast.rueckmeldung.luecken.join(" ").includes("Mensch"), false);

  // Eine Karte fehlt.
  const { [eine.id]: _weg, ...unvollstaendig } = alles;
  void _weg;
  assert.ok("fehler" in werteAus("zuordnung", FAECHER, { zuordnung: unvollstaendig }, "k"));
});

test("Fehlersuche: ein Fehlalarm kostet so viel wie ein Treffer bringt", () => {
  assert.equal(trefferquote(3, 0, 3), 100);
  assert.equal(trefferquote(2, 0, 3), 67);
  assert.equal(trefferquote(3, 1, 3), 67);
  // Alles anzukreuzen ist keine Strategie.
  assert.equal(trefferquote(3, 3, 3), 0);
  assert.equal(trefferquote(1, 4, 3), 0);
  assert.equal(trefferquote(0, 0, 0), 0);

  const konfig = {
    zeilen: [
      { text: "Harmlos", fehler: false, warum: "Verrät nichts." },
      { text: "Passwort im Chat", fehler: true, warum: "Zugangsdaten gehören nie in einen Chat." },
      { text: "Kundenname", fehler: true, warum: "Personenbezug." },
    ],
  };
  const u = werteAus("fehlersuche", konfig, { markiert: ["1", "0"] }, "k");
  assert.ok(!("fehler" in u));
  assert.equal(u.punkte, 0); // ein Treffer, ein Fehlalarm, zwei zu finden
  assert.equal(u.marken["1"], "richtig");
  assert.equal(u.marken["0"], "falsch");
  assert.ok(u.rueckmeldung.staerken[0].includes("Zugangsdaten"));
  // Was übersehen wurde, wird gezählt, aber nicht verraten.
  assert.ok(u.rueckmeldung.luecken.some((l) => l.includes("übersehen")));
  assert.equal(u.rueckmeldung.luecken.join(" ").includes("Personenbezug"), false);
  assert.ok("fehler" in werteAus("fehlersuche", konfig, { markiert: [] }, "k"));
});

const PLANSPIEL = {
  kennzahlen: [{ name: "Budget", start: 1000, einheit: "€" }],
  runden: [
    { lage: "Runde eins", optionen: [{ text: "Gut", folge: "Es klappt.", punkte: 100, w1: -200 }, { text: "Schlecht", folge: "Es klappt nicht.", punkte: 0, w1: -900 }] },
    { lage: "Runde zwei", optionen: [{ text: "Mittel", folge: "Geht so.", punkte: 50, w1: -100 }, { text: "Gut", folge: "Prima.", punkte: 100, w1: 0 }] },
  ],
};

function waehle(konfig: unknown, schluessel: string, texte: string[]): string[] {
  const karte = spielkarte("entscheidung", konfig, schluessel);
  assert.ok(karte && karte.art === "entscheidung");
  return texte.map((t, i) => karte.runden[i].optionen.find((o) => o.text === t)!.id);
}

test("Entscheidung: die Punkte sind der Schnitt, die Kennzahlen laufen mit", () => {
  const u = werteAus("entscheidung", PLANSPIEL, { wahl: waehle(PLANSPIEL, "k", ["Gut", "Mittel"]) }, "k");
  assert.ok(!("fehler" in u));
  assert.equal(u.punkte, 75);
  assert.deepEqual(u.verlauf?.map((v) => v.kennzahlen[0]), [800, 700]);
  assert.equal(u.verlauf?.[0].folge, "Es klappt.");
  assert.deepEqual(u.antwort, { wahl: [0, 0] });

  const schlecht = werteAus("entscheidung", PLANSPIEL, { wahl: waehle(PLANSPIEL, "k", ["Schlecht", "Gut"]) }, "k");
  assert.ok(!("fehler" in schlecht));
  assert.equal(schlecht.punkte, 50);
  assert.ok(schlecht.rueckmeldung.luecken[0].includes("Runde 1"));
  // Nicht jede Runde entschieden.
  assert.ok("fehler" in werteAus("entscheidung", PLANSPIEL, { wahl: ["0"] }, "k"));
  assert.ok("fehler" in werteAus("entscheidung", PLANSPIEL, { wahl: ["0", "7"] }, "k"));
});

test("Entscheidung: der Weg lässt sich Runde für Runde nachgehen", () => {
  const d = leseSpiel("entscheidung", PLANSPIEL);
  const wahl = waehle(PLANSPIEL, "k", ["Gut", "Gut"]);
  const halb = geheWeg(d, wahl.slice(0, 1), "k");
  assert.equal(halb?.verlauf.length, 1);
  assert.equal(halb?.verlauf[0].kennzahlen[0], 800);
  // Mehr Entscheidungen als Runden gibt es nicht.
  assert.equal(geheWeg(d, [...wahl, "0"], "k"), null);
  // Die Karte nennt weder Punkte noch Folgen.
  const karte = JSON.stringify(spielkarte("entscheidung", PLANSPIEL, "k"));
  assert.equal(karte.includes("Es klappt"), false);
  assert.equal(karte.includes("punkte"), false);
});

const REPARATUR = {
  prompt: "Schreib was.",
  ziel: "Ein Text für die Startseite.",
  maengel: [
    { text: "Zielgruppe fehlt", zutrifft: true, warum: "Ohne Leser kein Ton." },
    { text: "Länge fehlt", zutrifft: true },
    { text: "Zu höflich", zutrifft: false, warum: "Höflichkeit schadet nicht." },
  ],
  fassungen: [
    { text: "Die gute Fassung", punkte: 100, warum: "Alles da." },
    { text: "Die halbe Fassung", punkte: 40 },
  ],
};

test("Prompt-Reparatur: Erkennen und Beheben zählen je zur Hälfte", () => {
  const karte = spielkarte("prompt_reparatur", REPARATUR, "k");
  assert.ok(karte && karte.art === "prompt_reparatur");
  assert.equal(karte.anzahl, 2);
  const m = (text: string) => karte.maengel.find((x) => x.text === text)!.id;
  const f = (text: string) => karte.fassungen.find((x) => x.text === text)!.id;

  const voll = werteAus("prompt_reparatur", REPARATUR, { maengel: [m("Zielgruppe fehlt"), m("Länge fehlt")], fassung: f("Die gute Fassung") }, "k");
  assert.ok(!("fehler" in voll));
  assert.equal(voll.punkte, 100);

  // Die richtige Fassung geraten, aber nur eine Schwäche erkannt und eine falsche angekreuzt.
  const geraten = werteAus("prompt_reparatur", REPARATUR, { maengel: [m("Zielgruppe fehlt"), m("Zu höflich")], fassung: f("Die gute Fassung") }, "k");
  assert.ok(!("fehler" in geraten));
  assert.equal(geraten.punkte, 50);
  assert.equal(geraten.marken[`m${m("Zu höflich")}`], "falsch");

  // Alles erkannt, aber die schwächere Fassung gewählt.
  const halb = werteAus("prompt_reparatur", REPARATUR, { maengel: [m("Zielgruppe fehlt"), m("Länge fehlt")], fassung: f("Die halbe Fassung") }, "k");
  assert.ok(!("fehler" in halb));
  assert.equal(halb.punkte, 70);
  assert.equal(halb.marken[`f${f("Die halbe Fassung")}`], "falsch");

  assert.ok("fehler" in werteAus("prompt_reparatur", REPARATUR, { maengel: [m("Länge fehlt")] }, "k"));
  assert.ok("fehler" in werteAus("prompt_reparatur", REPARATUR, { maengel: [], fassung: f("Die gute Fassung") }, "k"));
});

test("die Musterlösung steht in den Bausteinen", () => {
  assert.deepEqual(loesungFuer("reihenfolge", REIHE)[0], { titel: "1. Eins", text: "weil Eins" });
  assert.equal(loesungFuer("zuordnung", FAECHER)[0].text, "Zusammenfassen — Vorarbeit\nEntwurf");
  assert.deepEqual(loesungFuer("entscheidung", PLANSPIEL).map((p) => p.text), ["Es klappt.", "Prima."]);
  const r = loesungFuer("prompt_reparatur", REPARATUR);
  assert.equal(r.length, 3);
  assert.ok(r[2].text.startsWith("Die gute Fassung"));
});

test("die Musterlösung gibt es nach dem Bestehen oder nach drei Fehlversuchen — in der Prüfung nie", () => {
  const basis = { schalterAn: true, bestanden: false, fehlversuche: 0, inPruefung: false };
  assert.equal(zeigtLoesung(basis), false);
  assert.equal(zeigtLoesung({ ...basis, fehlversuche: 2 }), false);
  assert.equal(zeigtLoesung({ ...basis, fehlversuche: 3 }), true);
  assert.equal(zeigtLoesung({ ...basis, bestanden: true }), true);
  assert.equal(zeigtLoesung({ ...basis, bestanden: true, schalterAn: false }), false);
  assert.equal(zeigtLoesung({ ...basis, bestanden: true, inPruefung: true }), false);
});


// ——— Academy: Kompetenzbaum ———

const kn = (id: string, voraussetzungen: string[] = [], aufgaben: string[] = [`${id}-1`], position = 0): Knoten => ({
  id,
  titel: id.toUpperCase(),
  voraussetzungen,
  aufgaben,
  position,
});
// a und b sind Wurzeln; c baut auf a, d auf a und b, e auf c und d.
const BAUM = [kn("a", [], ["a1"], 0), kn("b", [], ["b1"], 1), kn("c", ["a"], ["c1", "c2"], 2), kn("d", ["a", "b"], ["d1"], 3), kn("e", ["c", "d"], ["e1"], 4)];

test("die Ebene eines Knotens liegt eine unter seiner tiefsten Voraussetzung", () => {
  const e = ebenen(BAUM);
  assert.deepEqual([e.get("a"), e.get("b"), e.get("c"), e.get("d"), e.get("e")], [0, 0, 1, 1, 2]);
  assert.deepEqual(leseVoraussetzungen('["a","a",3,"b"]'), ["a", "b"]);
  assert.deepEqual(leseVoraussetzungen("kaputt"), []);
});

test("ein Kreis in den Voraussetzungen sperrt den Baum nicht", () => {
  // x braucht y, y braucht x: Eine der beiden Kanten fällt weg, beide Knoten bleiben erreichbar.
  const kreis = [kn("x", ["y"], ["x1"], 0), kn("y", ["x"], ["y1"], 1)];
  const kanten = gueltigeKanten(kreis);
  assert.equal((kanten.get("x") ?? []).length + (kanten.get("y") ?? []).length, 1);
  assert.ok([...ebenen(kreis).values()].every((n) => Number.isFinite(n)));
  // Verweise auf sich selbst und auf Unbekanntes zählen nicht.
  assert.deepEqual(gueltigeKanten([kn("z", ["z", "gibtsnicht"])]).get("z"), []);
});

test("die Verwaltung erkennt eine Voraussetzung, die einen Kreis schlösse", () => {
  // e baut über c auf a auf — a darf darum nicht auf e aufbauen.
  assert.equal(schliesstKreis(BAUM, "a", ["e"]), true);
  assert.equal(schliesstKreis(BAUM, "a", ["c"]), true);
  assert.equal(schliesstKreis(BAUM, "a", ["a"]), true);
  // b hängt nicht an a.
  assert.equal(schliesstKreis(BAUM, "a", ["b"]), false);
  assert.equal(schliesstKreis(BAUM, "e", ["a", "b"]), false);
});

test("gemeistert ist, wessen Übungen alle bestanden sind — der Rest wartet oder ist offen", () => {
  const leer = baumstand(BAUM, new Set());
  assert.equal(leer.get("a")?.zustand, "offen");
  assert.equal(leer.get("c")?.zustand, "wartet");
  assert.deepEqual(leer.get("d")?.wartetAuf, ["A", "B"]);

  const mitte = baumstand(BAUM, new Set(["a1", "c1"]));
  assert.equal(mitte.get("a")?.zustand, "gemeistert");
  // c ist angefangen, aber nicht fertig.
  assert.deepEqual([mitte.get("c")?.zustand, mitte.get("c")?.bestanden, mitte.get("c")?.von], ["in_arbeit", 1, 2]);
  // d wartet nur noch auf b.
  assert.deepEqual(mitte.get("d")?.wartetAuf, ["B"]);
  // Wer vorgreift, ist trotzdem dabei: e hat eine bestandene Übung, obwohl c und d offen sind.
  assert.equal(baumstand(BAUM, new Set(["e1"])).get("e")?.zustand, "gemeistert");
  // Ein Knoten ohne Übungen ist nie gemeistert.
  assert.equal(baumstand([kn("leer", [], [])], new Set()).get("leer")?.zustand, "offen");
});

test("die Anordnung stellt jede Ebene in eine Reihe und jede Kante zwischen zwei Plätze", () => {
  const a = ordneAn(BAUM);
  const y = new Map(a.plaetze.map((p) => [p.id, p.y]));
  assert.equal(y.get("a"), y.get("b"));
  assert.equal(y.get("c"), y.get("d"));
  assert.ok((y.get("e") as number) > (y.get("c") as number) && (y.get("c") as number) > (y.get("a") as number));
  // Kein Platz liegt außerhalb der Fläche, keine zwei liegen aufeinander.
  assert.ok(a.plaetze.every((p) => p.x > 0 && p.x < a.breite && p.y > 0 && p.y < a.hoehe));
  assert.equal(new Set(a.plaetze.map((p) => `${p.x}:${p.y}`)).size, 5);
  assert.equal(a.kanten.length, 5);
  // Ein leerer Baum ist eine leere Fläche, kein Fehler.
  assert.deepEqual(ordneAn([]).plaetze, []);
});

// ——— Academy: Würdigungen ———

const LAGE: Lage = {
  xp: 0,
  bestanden: 0,
  gespielteMechaniken: [],
  mechaniken: ["reihenfolge", "zuordnung", "fehlersuche"],
  module: [{ id: "m1", titel: "Modul 1", lektionen: 2, abgeschlossen: 1 }, { id: "m2", titel: "Leeres Modul", lektionen: 0, abgeschlossen: 0 }],
  kompetenzen: [{ id: "k1", titel: "Aufträge", gemeistert: false }, { id: "k2", titel: "Vertrauliches", gemeistert: false }],
  zeugnisse: [],
};

test("erreicht ist, was sich aus der Lage ergibt — und nichts darüber hinaus", () => {
  assert.deepEqual(errungenschaften(LAGE), []);
  const weiter: Lage = {
    ...LAGE,
    xp: 160,
    bestanden: 3,
    gespielteMechaniken: ["reihenfolge", "zuordnung", "fehlersuche"],
    module: [{ id: "m1", titel: "Modul 1", lektionen: 2, abgeschlossen: 2 }, { id: "m2", titel: "Leeres Modul", lektionen: 0, abgeschlossen: 0 }],
    kompetenzen: [{ id: "k1", titel: "Aufträge", gemeistert: true }, { id: "k2", titel: "Vertrauliches", gemeistert: false }],
    zeugnisse: [{ nummer: "OKA-1", titel: "KI-Masterclass" }],
  };
  const schluessel = errungenschaften(weiter).map((e) => e.schluessel);
  // 160 XP heißt Stufe 3: gewürdigt werden die Aufstiege auf 2 und 3, nicht die erste Stufe.
  assert.deepEqual(schluessel.filter((s) => s.startsWith("stufe:")), ["stufe:2", "stufe:3"]);
  // Ein Modul ohne Lektionen ist nicht „abgeschlossen".
  assert.deepEqual(schluessel.filter((s) => s.startsWith("modul:")), ["modul:m1"]);
  assert.ok(schluessel.includes("kompetenz:k1") && !schluessel.includes("kompetenz:k2"));
  assert.ok(schluessel.includes("auszeichnung:erste-uebung") && schluessel.includes("auszeichnung:alle-mechaniken"));
  assert.ok(!schluessel.includes("auszeichnung:zehn-uebungen") && !schluessel.includes("auszeichnung:alle-kompetenzen"));
  assert.ok(schluessel.includes("zeugnis:OKA-1"));
});

test("eine Auszeichnung gibt es nur, wo sie sich verdienen lässt", () => {
  // Bei nur zwei Spielarten gibt es „Vielseitig" nicht — sie wäre geschenkt.
  const wenige = auszeichnungen({ ...LAGE, mechaniken: ["reihenfolge", "zuordnung"], kompetenzen: [] });
  assert.deepEqual(wenige.map((a) => a.schluessel), ["auszeichnung:erste-uebung", "auszeichnung:zehn-uebungen"]);
  assert.ok(auszeichnungen(LAGE).some((a) => a.schluessel === "auszeichnung:alle-mechaniken" && !a.erreicht));
  // Den Praxisnachweis gibt es nur, solange Projekte bewertet werden.
  assert.ok(!auszeichnungen(LAGE).some((a) => a.schluessel === "auszeichnung:praxisnachweis"));
  assert.ok(auszeichnungen({ ...LAGE, angenommeneProjekte: 0 }).some((a) => a.schluessel === "auszeichnung:praxisnachweis" && !a.erreicht));
  assert.ok(errungenschaften({ ...LAGE, angenommeneProjekte: 1 }).some((e) => e.schluessel === "auszeichnung:praxisnachweis"));
});

test("beim ersten Abgleich wird nichts gezeigt, danach nur das Neue", () => {
  const alle = errungenschaften({ ...LAGE, xp: 60, bestanden: 1 });
  // Wer schon etwas erreicht hat, wenn die Funktion zum ersten Mal läuft, wird nicht mit Meldungen begrüßt.
  const erst = anstehend(alle, null);
  assert.deepEqual(erst.zeigen, []);
  assert.deepEqual(erst.merken, alle.map((e) => e.schluessel));
  // Danach: nichts Neues, nichts zu tun.
  assert.deepEqual(anstehend(alle, erst.merken), { zeigen: [], merken: null });
  // Ein Aufstieg kommt dazu.
  const mehr = errungenschaften({ ...LAGE, xp: 160, bestanden: 1 });
  const dann = anstehend(mehr, erst.merken);
  assert.deepEqual(dann.zeigen.map((e) => e.schluessel), ["stufe:3"]);
  assert.ok(dann.merken?.includes("stufe:3") && dann.merken?.includes("stufe:2"));
  // Wer beim ersten Abgleich noch nichts erreicht hat, bekommt eine leere Liste zu merken —
  // und beim ersten Erfolg danach die Würdigung.
  assert.deepEqual(anstehend([], null), { zeigen: [], merken: [] });
  assert.deepEqual(anstehend(alle, []).zeigen.map((e) => e.schluessel), alle.map((e) => e.schluessel));
  assert.equal(leseGefeiert(null), null);
  assert.deepEqual(leseGefeiert("[]"), []);
  assert.deepEqual(leseGefeiert('["a",1]'), ["a"]);
  assert.deepEqual(leseGefeiert("kaputt"), []);
});

test("steht vieles auf einmal an, geht nur das Wichtigste auf — der Rest gilt als gezeigt", () => {
  const viel = errungenschaften({
    ...LAGE,
    xp: 400,
    bestanden: 12,
    module: [{ id: "m1", titel: "Modul 1", lektionen: 1, abgeschlossen: 1 }],
    kompetenzen: [{ id: "k1", titel: "A", gemeistert: true }, { id: "k2", titel: "B", gemeistert: true }],
    zeugnisse: [{ nummer: "OKA-1", titel: "Kurs" }],
  });
  assert.ok(viel.length > HOECHSTENS_AUF_EINMAL);
  const { zeigen, merken } = anstehend(viel, []);
  assert.equal(zeigen.length, HOECHSTENS_AUF_EINMAL);
  assert.equal(zeigen[0].art, "zeugnis");
  assert.ok(zeigen.slice(1).every((e) => e.art === "stufe"));
  // Gemerkt wird alles — sonst käme der Rest beim nächsten Seitenwechsel nach.
  assert.equal(merken?.length, viel.length);
});


// ——— Academy: Arbeitsbücher ———

const BUCH = {
  abschnitte: [
    {
      titel: "Erster Teil",
      einleitung: "Worum es geht",
      fragen: [
        { kennung: "aaaaaa1", frage: "Welche Aufgabe?", art: "zeile" },
        { kennung: "aaaaaa2", frage: "Wer macht sie?", art: "auswahl", optionen: "Ich, Das Büro" },
        { kennung: "", frage: "Was noch?", art: "text" },
        { kennung: "aaaaaa4", frage: "", art: "text" },
      ],
    },
    { titel: "Zweiter Teil", fragen: [{ kennung: "bbbbbb1", frage: "Welche Teile?", art: "haken", optionen: "Texte, Zahlen, Termine" }, { kennung: "bbbbbb2", frage: "Wie sicher?", art: "skala" }, { kennung: "bbbbbb3", frage: "Auswahl ohne Möglichkeiten", art: "auswahl", optionen: "" }] },
    { titel: "Leerer Teil", fragen: [] },
  ],
};

test("aus einem Arbeitsbuch werden Abschnitte mit Fragen", () => {
  const felder = BESCHREIBUNG.arbeitsbuch.felder;
  const a = abschnitteAus(leseNachFeldern(felder, BUCH));
  // Ein Abschnitt ohne Fragen und eine Frage ohne Wortlaut fallen weg.
  assert.deepEqual(a.map((x) => x.fragen.length), [3, 3]);
  // Ohne Kennung muss die Stelle genügen.
  assert.equal(a[0].fragen[2].kennung, "p0-2");
  assert.deepEqual(a[0].fragen[1].optionen, ["Ich", "Das Büro"]);
  // Eine Auswahl ohne Möglichkeiten wäre nicht zu beantworten — sie wird zur Zeile.
  assert.equal(a[1].fragen[2].art, "zeile");
});

test("beim Speichern bekommt jede Frage eine eigene Kennung", () => {
  const felder = BESCHREIBUNG.arbeitsbuch.felder;
  let n = 0;
  const neu = () => `neu${String(n++).padStart(4, "0")}`;
  const doppelt = { abschnitte: [{ titel: "T", fragen: [{ kennung: "aaaaaa1", frage: "Eins" }, { kennung: "aaaaaa1", frage: "Kopie" }, { frage: "Ohne" }, { kennung: "NICHT GÜLTIG", frage: "Ungültig" }] }] };
  const d = vergibKennungen(felder, leseNachFeldern(felder, doppelt), neu);
  const kennungen = feldZeilen(feldZeilen(d, "abschnitte")[0], "fragen").map((f) => f.kennung);
  // Die erste behält ihre; die Kopie, die fehlende und die ungültige bekommen neue.
  assert.deepEqual(kennungen, ["aaaaaa1", "neu0000", "neu0001", "neu0002"]);
  // Wer noch einmal speichert, ändert nichts mehr.
  assert.deepEqual(feldZeilen(feldZeilen(vergibKennungen(felder, d, neu), "abschnitte")[0], "fragen").map((f) => f.kennung), kennungen);
});

test("Antworten werden gegen die Fragen geprüft", () => {
  const a = abschnitteAus(leseNachFeldern(BESCHREIBUNG.arbeitsbuch.felder, BUCH));
  const sauber = bereinigeAntworten(a, {
    aaaaaa1: "  Angebote schreiben  ",
    aaaaaa2: "Jemand anderes",
    "p0-2": "   ",
    bbbbbb1: ["Texte", "Gibt es nicht", "Texte", "Termine"],
    bbbbbb2: "7",
    fremd: "gehört zu keiner Frage",
  });
  // Eine Möglichkeit, die es nicht gibt, ist keine Antwort; eine Zahl außerhalb der Skala auch nicht.
  assert.deepEqual(sauber, { aaaaaa1: "  Angebote schreiben  ", bbbbbb1: ["Texte", "Termine"] });
  assert.deepEqual(bereinigeAntworten(a, { aaaaaa2: "Ich", bbbbbb2: "4" }), { aaaaaa2: "Ich", bbbbbb2: "4" });
  assert.deepEqual(bereinigeAntworten(a, null), {});
  assert.deepEqual(buchFortschritt(a, sauber), { beantwortet: 2, von: 6 });
  assert.deepEqual(leseAntworten('{"a":"x","b":["y",1],"c":5}'), { a: "x", b: ["y"] });
  assert.deepEqual(leseAntworten("kaputt"), {});
});

test("im PDF eines Arbeitsbuchs steht, was geschrieben wurde — und nie Markup", () => {
  const a = abschnitteAus(leseNachFeldern(BESCHREIBUNG.arbeitsbuch.felder, BUCH));
  const html = arbeitsbuchHtml({
    titel: "Mein <b>Ablauf</b>",
    kurz: null,
    abschnitte: a,
    antworten: { aaaaaa1: "<script>alert(1)</script>", bbbbbb1: ["Texte"], bbbbbb2: "4" },
    name: "Maria & Co",
    datum: new Date("2026-12-09T10:00:00Z"),
    istTest: true,
  });
  assert.ok(!html.includes("<script>alert") && html.includes("&lt;script&gt;"));
  assert.ok(html.includes("Mein &lt;b&gt;Ablauf&lt;/b&gt;"));
  assert.ok(html.includes("Maria &amp; Co"));
  assert.ok(html.includes("4 von 5"));
  assert.ok(html.includes("nicht ausgefüllt"));
  assert.ok(html.includes("3 von 6 Fragen ausgefüllt"));
  assert.ok(html.includes("Testinhalt"));
});

// ——— Academy: Portfolio ———

test("ein Projekt lässt sich nur ändern, solange es nicht zur Bewertung liegt", () => {
  assert.deepEqual(["entwurf", "eingereicht", "zurueck", "angenommen"].map((s) => darfBearbeiten(s as never)), [true, false, true, false]);
  // Löschen geht immer — außer während jemand es liest.
  assert.deepEqual(["entwurf", "eingereicht", "zurueck", "angenommen"].map((s) => darfLoeschen(s as never)), [true, false, true, true]);
});

test("eingereicht wird nur, was sich zu lesen lohnt", () => {
  const lang = "x".repeat(MINDESTENS);
  const voll = bereinigeProjekt({ titel: " Angebote ", ausgangslage: lang, vorgehen: lang, ergebnis: lang, werkzeuge: "Chat", link: "javascript:alert(1)" });
  assert.equal(voll.titel, "Angebote");
  // Eine Adresse, die nicht ins Netz führt, wird nicht gespeichert.
  assert.equal(voll.link, null);
  assert.deepEqual(fehltZumEinreichen(voll, "entwurf"), []);
  assert.deepEqual(fehltZumEinreichen(voll, "zurueck"), []);
  assert.equal(fehltZumEinreichen(voll, "eingereicht").length, 1);
  const duenn = bereinigeProjekt({ titel: "", ausgangslage: "kurz", vorgehen: lang, ergebnis: 5 });
  assert.equal(fehltZumEinreichen(duenn, "entwurf").length, 3);
});

test("im Portfolio steht der Vermerk nur bei angenommenen Projekten", () => {
  const basis = { titel: "Projekt <1>", ausgangslage: "A\nB", vorgehen: "V", ergebnis: "E", werkzeuge: "", link: null };
  const html = portfolioHtml({
    projekte: [
      { ...basis, status: "angenommen", bewertetAm: new Date("2026-12-01T10:00:00Z") },
      { ...basis, titel: "Entwurf", status: "entwurf", bewertetAm: null },
    ],
    name: "Maria",
    datum: new Date("2026-12-09T10:00:00Z"),
  });
  assert.equal(html.split("angesehen und angenommen").length - 1, 1);
  assert.ok(html.includes("Projekt &lt;1&gt;") && html.includes("A<br>B"));
  assert.ok(html.includes("2 Projekte"));
});


// ——— Academy: Kompetenzprofil und Lernpfad ———

test("eine Einstufung behält nur, was es gibt", () => {
  const e = bereinigeEinstufung({ rolle: "kaiser", ziel: "zeit", zeit: "45", kompetenzen: { a: "4", b: 9, c: "2", fremd: 3 } }, ["a", "b", "c"]);
  assert.deepEqual(e, { rolle: "", ziel: "zeit", zeit: 60, kompetenzen: { a: 4, c: 2 } });
  assert.deepEqual(bereinigeEinstufung(null, ["a"]), { rolle: "", ziel: "", zeit: 60, kompetenzen: {} });
  assert.deepEqual([alsAnteil(1), alsAnteil(3), alsAnteil(5)], [0, 50, 100]);
});

test("das Profil nennt nur überschätzt, wer es versucht hat", () => {
  const stand = baumstand(BAUM, new Set(["a1"]));
  const erste = { rolle: "", ziel: "", zeit: 60, kompetenzen: { a: 1, b: 5, c: 5, d: 3 } };
  // a: bestanden, aber mit 1 eingeschätzt. b: hoch eingeschätzt, nie versucht. c: hoch eingeschätzt, versucht, nichts bestanden.
  const zeilen = kompetenzprofil(BAUM, stand, erste, erste, new Set(["a1", "c1"]));
  const nach = new Map(zeilen.map((z) => [z.id, z]));
  assert.equal(nach.get("a")?.lesart, "unterschaetzt");
  assert.equal(nach.get("b")?.lesart, "offen");
  assert.equal(nach.get("c")?.lesart, "ueberschaetzt");
  // Ohne Einschätzung gibt es nichts zu vergleichen.
  assert.equal(nach.get("e")?.lesart, "offen");
  assert.deepEqual([nach.get("a")?.nachgewiesen, nach.get("c")?.nachgewiesen], [100, 0]);
  // Bei nur einer Einstufung gibt es kein „zuletzt".
  assert.equal(nach.get("a")?.jetzt, null);
  const spaeter = { ...erste, kompetenzen: { a: 4 } };
  assert.equal(kompetenzprofil(BAUM, stand, erste, spaeter, new Set(["a1"]))[0].jetzt, 4);
  assert.equal(kompetenzprofil(BAUM, stand, erste, spaeter, new Set(["a1"]))[0].lesart, "bestaetigt");
});

const PFAD_LEKTIONEN = [
  { id: "l1", titel: "Lektion 1", minuten: 10, abgeschlossen: true },
  { id: "l2", titel: "Lektion 2", minuten: null, abgeschlossen: false },
  { id: "l3", titel: "Lektion 3", minuten: 20, abgeschlossen: false },
];
const PFAD_AUFGABEN = [
  { id: "a1", titel: "Übung A", lektionId: "l1", kompetenzId: "a", bestanden: false, erreichbar: true },
  { id: "b1", titel: "Übung B", lektionId: "l2", kompetenzId: "b", bestanden: false, erreichbar: true },
  { id: "c1", titel: "Übung C1", lektionId: "l2", kompetenzId: "c", bestanden: false, erreichbar: true },
  { id: "c2", titel: "Übung C2", lektionId: null, kompetenzId: "c", bestanden: false, erreichbar: true },
  { id: "d1", titel: "Prüfungsspiel", lektionId: "l3", kompetenzId: "d", bestanden: false, erreichbar: false },
  { id: "frei", titel: "Ohne Kompetenz", lektionId: null, kompetenzId: null, bestanden: false, erreichbar: true },
];

test("der Lernpfad beginnt, wo sich jemand am wenigsten sicher fühlt", () => {
  const stand = baumstand(BAUM, new Set());
  const ohne = lernpfad({ knoten: BAUM, stand, einschaetzung: {}, lektionen: PFAD_LEKTIONEN, aufgaben: PFAD_AUFGABEN });
  // Ohne Einstufung: die Reihenfolge des Baums — a vor b.
  assert.equal(ohne[0].id, "a1");
  const mit = lernpfad({ knoten: BAUM, stand, einschaetzung: { a: 5, b: 1 }, lektionen: PFAD_LEKTIONEN, aufgaben: PFAD_AUFGABEN });
  // b ist offen und am niedrigsten eingeschätzt; vor seiner Übung steht die ungesehene Lektion.
  assert.deepEqual(mit.slice(0, 2).map((s) => `${s.art}:${s.id}`), ["lektion:l2", "uebung:b1"]);
  assert.ok(mit[1].grund.includes("am wenigsten sicher"));
  // Keine Lektion und keine Übung steht doppelt im Pfad.
  assert.equal(new Set(mit.map((s) => `${s.art}:${s.id}`)).size, mit.length);
  // Was außerhalb der Prüfung nicht zu haben ist, steht nicht drin; seine Lektion schon.
  assert.ok(!mit.some((s) => s.id === "d1") && mit.some((s) => s.id === "l3"));
  // Eine abgeschlossene Lektion kommt nicht wieder vor.
  assert.ok(!mit.some((s) => s.id === "l1"));
  // Was an keiner Kompetenz hängt, kommt zuletzt.
  assert.equal(mit[mit.length - 1].id, "frei");
  // Freie Challenges führen auf ihre eigene Seite.
  assert.equal(mit.find((s) => s.id === "c2")?.href, "/akademie/challenges/c2");
});

test("was angefangen ist, kommt vor dem, was offen ist — und Wartendes zuletzt", () => {
  const stand = baumstand(BAUM, new Set(["c1"]));
  const pfad = lernpfad({ knoten: BAUM, stand, einschaetzung: {}, lektionen: PFAD_LEKTIONEN, aufgaben: PFAD_AUFGABEN.map((a) => (a.id === "c1" ? { ...a, bestanden: true } : a)) });
  assert.equal(pfad[0].id, "c2");
  assert.ok(pfad[0].grund.includes("zu Ende"));
  // Wer alles bestanden und gesehen hat, hat keinen Pfad mehr.
  const fertig = lernpfad({
    knoten: BAUM,
    stand: baumstand(BAUM, new Set(["a1", "b1", "c1", "c2", "d1", "e1"])),
    einschaetzung: {},
    lektionen: PFAD_LEKTIONEN.map((l) => ({ ...l, abgeschlossen: true })),
    aufgaben: PFAD_AUFGABEN.map((a) => ({ ...a, bestanden: true })),
  });
  assert.deepEqual(fertig, []);
});

test("der Pfad verteilt sich auf Wochen nach der angegebenen Zeit", () => {
  const s = (id: string, minuten: number) => ({ art: "uebung" as const, id, titel: id, href: "", minuten, grund: "" });
  const wochen = inWochen([s("a", 20), s("b", 20), s("c", 30), s("d", 90), s("e", 10)], 60);
  assert.deepEqual(wochen.map((w) => w.map((x) => x.id)), [["a", "b"], ["c"], ["d"], ["e"]]);
  // Ein Schritt, der allein zu lang ist, bekommt trotzdem seine Woche.
  assert.equal(wochen[2].length, 1);
  assert.deepEqual(inWochen([], 60), []);
});


// ——— Academy: Suche ———

test("eine Anfrage wird in Worte zerlegt", () => {
  assert.deepEqual(zerlegeAnfrage("  Angebot,  schreiben  a  „Kunde“ angebot?"), ["angebot", "schreiben", "kunde"]);
  // Höchstens fünf Worte — der Rest macht die Suche nur langsamer, nicht besser.
  assert.equal(zerlegeAnfrage("eins zwei drei vier fuenf sechs sieben").length, 5);
  assert.deepEqual(zerlegeAnfrage(" a ! "), []);
});

test("die Datenbank wird nach jeder Schreibweise eines Wortes gefragt", () => {
  assert.ok(varianten("uebung").includes("übung"));
  assert.ok(varianten("Größe").includes("groesse") && varianten("Größe").includes("größe"));
  assert.ok(varianten("groesse").includes("größe"));
  // Ein Wort ohne Umlaut hat nur sich selbst.
  assert.deepEqual(varianten("prompt"), ["prompt"]);
});

test("gefunden wird über Umlaute und Groß und Klein hinweg — an der richtigen Stelle", () => {
  assert.equal(enthaeltAlle("Die Übung zur Größe", ["uebung", "groesse"]), true);
  assert.equal(enthaeltAlle("Die Übung zur Größe", ["übung", "GRÖSSE"]), true);
  assert.equal(enthaeltAlle("Die Übung", ["übung", "fehlt"]), false);
  // Die Stelle im ursprünglichen Text — nicht in dem, der zum Vergleichen umgeschrieben wurde.
  const text = "Größe: eine Übung";
  const f = fundstelle(text, "uebung");
  assert.ok(f);
  assert.equal(text.slice(f.von, f.bis), "Übung");
  assert.equal(fundstelle(text, "fehlt"), null);
  assert.equal(fundstelle(text, ""), null);
});

test("hervorgehoben wird jede Fundstelle, ohne den Text zu verändern", () => {
  const stuecke = hebeHervor("Übung macht den Meister, und Uebung auch", ["übung", "meister"]);
  assert.equal(stuecke.map((s) => s.text).join(""), "Übung macht den Meister, und Uebung auch");
  assert.deepEqual(stuecke.filter((s) => s.treffer).map((s) => s.text), ["Übung", "Meister", "Uebung"]);
  assert.deepEqual(hebeHervor("Nichts davon", ["fehlt"]), [{ text: "Nichts davon", treffer: false }]);
  // Überlappende Worte markieren die Stelle einmal.
  assert.deepEqual(hebeHervor("Angebot", ["angebot", "gebot"]).filter((s) => s.treffer).map((s) => s.text), ["Angebot"]);
});

test("der Ausschnitt zeigt die Fundstelle und beginnt nicht mitten im Wort", () => {
  const lang = `${"Vorrede ".repeat(40)}Hier steht das Kontextfenster eines Modells. ${"Nachrede ".repeat(40)}`;
  const a = ausschnitt(lang, ["kontextfenster"], 120);
  assert.ok(a.includes("Kontextfenster"));
  assert.ok(a.startsWith("…") && a.endsWith("…"));
  assert.ok(a.length <= 124);
  assert.ok(a.startsWith("…Vorrede") || a.startsWith("…Hier"));
  // Ein kurzer Text bleibt, wie er ist.
  assert.equal(ausschnitt("Kurz  und\nknapp", ["knapp"]), "Kurz und knapp");
  // Ohne Fundstelle: der Anfang.
  assert.ok(ausschnitt(lang, ["fehlt"], 60).startsWith("Vorrede"));
});

test("Treffer stehen nach Gruppen, Titeltreffer vorn", () => {
  const t = (gruppe: string, titel: string) => ({ gruppe, titel, text: "", href: titel });
  const sortiert = ordne([t("Lexikon", "Token"), t("Meine Notizen", "Lektion 1"), t("Lektionen", "Was ist ein Kontextfenster"), t("Lektionen", "Token zählen")], ["token"]);
  assert.deepEqual(sortiert.map((x) => x.titel), ["Token zählen", "Was ist ein Kontextfenster", "Token", "Lektion 1"]);
});


// ——— Academy: Tutor ———

const KURS: Passage[] = [
  { art: "video", titel: "Die Anatomie eines guten Auftrags", text: "Ein guter Auftrag an ein Sprachmodell hat sechs Bestandteile: Rolle, Zusammenhang, Aufgabe, Format, Zielgruppe, Beispiel.", href: "/akademie/lektion/l1?t=9", marke: "0:09", lektionId: "l1" },
  { art: "text", titel: "Wo die Zeit bleibt", text: "Der größte Zeitfresser ist selten der, über den am meisten geklagt wird.", href: "/akademie/lektion/l2", lektionId: "l2" },
  { art: "lexikon", titel: "Lexikon: Halluzination", text: "Eine Antwort, die überzeugend klingt und falsch ist.", href: "/akademie/lexikon#h" },
  { art: "video", titel: "Wo die Zeit bleibt", text: "Fehlt ein Bestandteil im Auftrag, rät das Modell.", href: "/akademie/lektion/l2?t=40", marke: "0:40", lektionId: "l2" },
];

test("aus einer Frage bleiben die Worte, auf die es ankommt", () => {
  assert.deepEqual(fragewoerter("Was sind eigentlich die Bestandteile von einem guten Auftrag?"), ["bestandteile", "guten", "auftrag"]);
  // Umlaute werden angeglichen, damit die Frage zur Stelle passt, wie auch immer sie geschrieben ist.
  assert.deepEqual(fragewoerter("Größter Zeitfresser"), ["groesster", "zeitfresser"]);
  assert.deepEqual(fragewoerter("Und wie ist das?"), []);
});

test("zu einer Frage werden die passenden Stellen gewählt — und nur die", () => {
  const stellen = waehlePassagen(KURS, "Welche Bestandteile hat ein guter Auftrag?");
  assert.deepEqual(stellen.map((p) => p.href), ["/akademie/lektion/l1?t=9", "/akademie/lektion/l2?t=40"]);
  // Der Titel zählt doppelt, und Mehrzahl oder Beugung stören nicht.
  assert.ok(bewertePassage(KURS[2], ["halluzinationen"]) === 2);
  // Wer aus einer Lektion heraus fragt, bekommt deren Stellen zuerst.
  assert.equal(waehlePassagen(KURS, "Welche Bestandteile hat ein Auftrag?", { lektionId: "l2" })[0].lektionId, "l2");
  // Passt nichts, gibt es nichts — und damit keinen Aufruf beim Modell.
  assert.deepEqual(waehlePassagen(KURS, "Wie wird das Wetter morgen in Hamburg?"), []);
  assert.deepEqual(waehlePassagen(KURS, "Und wie ist das?"), []);
});

test("die Stellen für das Modell bleiben unter der Obergrenze", () => {
  const viele = Array.from({ length: 20 }, (_, i) => ({ art: "text" as const, titel: `Auftrag ${i}`, text: "Auftrag ".repeat(100), href: `/akademie/lektion/x${i}` }));
  const gewaehlt = waehlePassagen(viele, "Was ist ein Auftrag?", { max: 6, zeichenMax: 2000 });
  assert.ok(gewaehlt.length >= 1 && gewaehlt.length <= 6);
  assert.ok(gewaehlt.reduce((s, p) => s + p.text.length, 0) <= 2000);
  // Die erste Stelle geht immer mit, auch wenn sie allein die Grenze sprengt.
  assert.equal(waehlePassagen(viele, "Was ist ein Auftrag?", { zeichenMax: 10 }).length, 1);
});

test("die Anfrage an das Modell trennt Auszüge, Vorgeschichte und Frage", () => {
  const anfrage = baueTutoranfrage("Und was ist mit dem Format?", KURS.slice(0, 2), { frage: "Welche Bestandteile?", antwort: "Sechs [1]." });
  assert.ok(anfrage.includes("[1] Die Anatomie eines guten Auftrags (Video, ab 0:09)"));
  assert.ok(anfrage.includes("[2] Wo die Zeit bleibt"));
  assert.ok(anfrage.indexOf("AUSZÜGE AUS DEM KURS") < anfrage.indexOf("DIE FRAGE DAVOR") && anfrage.indexOf("DIE FRAGE DAVOR") < anfrage.indexOf("=== DIE FRAGE ==="));
  assert.ok(!baueTutoranfrage("Frage?", KURS.slice(0, 1), null).includes("DIE FRAGE DAVOR"));
});

test("unter der Antwort stehen die Stellen, die sie nennt", () => {
  assert.deepEqual(genannteQuellen("Sechs Teile [2], siehe auch [1] und nochmal [2]. Unsinn: [9] [0]", 3), [2, 1]);
  const q = quellenFuer("Das steht im Video [1].", KURS.slice(0, 2));
  assert.deepEqual(q, [{ nummer: 1, titel: "Die Anatomie eines guten Auftrags", href: "/akademie/lektion/l1?t=9", marke: "0:09" }]);
  // Nennt die Antwort keine Nummer, stehen alle Stellen da — lieber eine zu viel als keine.
  assert.equal(quellenFuer("Eine Antwort ohne Beleg.", KURS.slice(0, 2)).length, 2);
  // Aus der Datenbank kommt nur zurück, was in die Academy führt.
  assert.deepEqual(leseQuellen('[{"nummer":1,"titel":"A","href":"/akademie/lektion/l1"},{"nummer":2,"titel":"B","href":"https://example.com"},{"nummer":0,"titel":"C","href":"/akademie/x"}]').map((x) => x.nummer), [1]);
  assert.deepEqual(leseQuellen("kaputt"), []);
});

test("ein langer Text wird an Absätzen geteilt", () => {
  const text = `${"a".repeat(400)}\n\n${"b".repeat(400)}\n\n${"c".repeat(400)}\n\n${"d".repeat(2000)}`;
  const teile = stuecke(text, 900);
  assert.ok(teile.every((t) => t.length <= 900));
  assert.equal(teile.join("").replace(/\n/g, "").length, 3200);
  assert.ok(teile[0].includes("a") && teile[0].includes("b") && !teile[0].includes("c"));
  assert.deepEqual(stuecke("  \n\n "), []);
});

// ——— Wiederholen ———

const TAG = 24 * 60 * 60 * 1000;
const HEUTE = new Date("2026-12-09T10:00:00");
const vor = (tage: number) => new Date(HEUTE.getTime() - tage * TAG);
const kandidat = (id: string, art: "begriff" | "karte" = "karte"): Kandidat => ({ id, art, frage: `Frage ${id}`, antwort: `Antwort ${id}`, erklaerung: "" });
const kartenstand = (eintragId: string, fach: number, faelligVor: number, angelegtVor = 30): Stand => ({ eintragId, fach, faelligAm: vor(faelligVor), createdAt: vor(angelegtVor) });

test("eine gewusste Karte wandert ein Fach weiter, eine verfehlte fängt vorn an", () => {
  // Neu und gewusst: erstes Fach, morgen wieder.
  assert.deepEqual(naechsterStand(0, true, HEUTE), { fach: 1, faelligAm: new Date(HEUTE.getTime() + PAUSEN[0] * TAG) });
  assert.deepEqual(naechsterStand(1, true, HEUTE), { fach: 2, faelligAm: new Date(HEUTE.getTime() + PAUSEN[1] * TAG) });
  // Im letzten Fach bleibt sie, mit der längsten Pause.
  assert.deepEqual(naechsterStand(5, true, HEUTE), { fach: 5, faelligAm: new Date(HEUTE.getTime() + 35 * TAG) });
  assert.equal(naechsterStand(99, true, HEUTE).fach, 5);
  // Verfehlt: zurück ins erste Fach, und noch heute wieder dran.
  const zurueck = naechsterStand(4, false, HEUTE);
  assert.equal(zurueck.fach, 1);
  assert.ok(zurueck.faelligAm.getTime() - HEUTE.getTime() < TAG / 2);
  // Die Pausen wachsen von Fach zu Fach.
  assert.ok(PAUSEN.every((p, i) => i === 0 || p > PAUSEN[i - 1]));
});

test("eine Karte, die noch nicht dran war, steigt nicht auf", () => {
  // Verfehlt und in derselben Sitzung gewusst: Sie bleibt im ersten Fach und kommt morgen.
  assert.deepEqual(naechsterStand(1, true, HEUTE, false), { fach: 1, faelligAm: new Date(HEUTE.getTime() + PAUSEN[0] * TAG) });
  // War sie dran, steigt sie wie gewohnt.
  assert.equal(naechsterStand(1, true, HEUTE, true).fach, 2);
  // Auch weiter hinten: zu früh gewusst heißt, die Pause beginnt neu, das Fach bleibt.
  assert.deepEqual(naechsterStand(3, true, HEUTE, false), { fach: 3, faelligAm: new Date(HEUTE.getTime() + PAUSEN[2] * TAG) });
  // Verfehlt bleibt verfehlt, ob dran oder nicht.
  assert.equal(naechsterStand(3, false, HEUTE, false).fach, 1);
  // Eine neue Karte hat kein Fach, in dem sie bleiben könnte.
  assert.equal(naechsterStand(0, true, HEUTE, false).fach, 1);
});

test("eine Sitzung zeigt erst das Fällige, das Älteste zuerst, dann Neues", () => {
  const karten = ["a", "b", "c", "d"].map((id) => kandidat(id));
  const s = sitzung(karten, [kartenstand("a", 2, 1), kartenstand("b", 3, 5), kartenstand("c", 4, -3)], HEUTE);
  // b ist am längsten überfällig, c ist noch nicht dran, d ist neu.
  assert.deepEqual(s.karten.map((k) => k.id), ["b", "a", "d"]);
  assert.deepEqual(s.karten.map((k) => k.fach), [3, 2, 0]);
  assert.deepEqual([s.faellig, s.neu, s.gesamt, s.gelernt], [2, 1, 4, 3]);
});

test("an einem Tag kommen nur begrenzt viele neue Karten dazu", () => {
  const viele = Array.from({ length: 30 }, (_, i) => kandidat(`k${i}`));
  assert.equal(sitzung(viele, [], HEUTE).karten.length, NEU_JE_TAG);
  // Fünf sind heute schon dazugekommen — dann bleiben drei.
  const heute = Array.from({ length: 5 }, (_, i) => ({ eintragId: `k${i}`, fach: 1, faelligAm: new Date(HEUTE.getTime() + TAG), createdAt: new Date(HEUTE.getTime() - 60 * 60 * 1000) }));
  const rest = sitzung(viele, heute, HEUTE);
  assert.equal(rest.neu, NEU_JE_TAG - 5);
  assert.deepEqual(rest.karten.map((k) => k.id), ["k5", "k6", "k7"]);
  // Ist das Tagesmaß voll, kommt nichts Neues mehr — Fälliges schon.
  const voll = Array.from({ length: NEU_JE_TAG }, (_, i) => ({ eintragId: `k${i}`, fach: 1, faelligAm: i === 0 ? vor(0.01) : new Date(HEUTE.getTime() + TAG), createdAt: new Date(HEUTE.getTime() - 60 * 60 * 1000) }));
  assert.deepEqual(sitzung(viele, voll, HEUTE).karten.map((k) => k.id), ["k0"]);
});

test("eine Sitzung hat eine Obergrenze, und fremde Stände zählen nicht", () => {
  const viele = Array.from({ length: 40 }, (_, i) => kandidat(`k${i}`));
  const alleFaellig = viele.map((k, i) => kartenstand(k.id, 1, i + 1));
  const s = sitzung(viele, alleFaellig, HEUTE);
  assert.equal(s.karten.length, SITZUNG_MAX);
  assert.equal(s.faellig, 40);
  // Ein Stand zu einer Karte, die es für dieses Konto nicht mehr gibt, bringt keine Karte hervor.
  const fremd = sitzung([kandidat("a")], [kartenstand("gibt-es-nicht", 3, 2)], HEUTE);
  assert.deepEqual(fremd.karten.map((k) => k.id), ["a"]);
  assert.equal(fremd.gelernt, 0);
});

test("der Karteikasten zählt je Fach, was darin liegt", () => {
  assert.deepEqual(verteilung([{ fach: 1 }, { fach: 1 }, { fach: 3 }, { fach: 5 }, { fach: 9 }], 8), [3, 2, 0, 1, 0, 2]);
  assert.deepEqual(verteilung([], 0), [0, 0, 0, 0, 0, 0]);
});

test("erinnert wird nur auf Wunsch, nach einer Woche Pause und höchstens wöchentlich", () => {
  const lage = { gewuenscht: true, zuletztGelernt: vor(8), zuletztErinnert: null, offeneSchritte: 3, faelligeKarten: 0, jetzt: HEUTE };
  assert.equal(sollErinnern(lage), true);
  assert.equal(sollErinnern({ ...lage, gewuenscht: false }), false);
  // Wer vor drei Tagen gelernt hat, braucht keine Erinnerung.
  assert.equal(sollErinnern({ ...lage, zuletztGelernt: vor(3) }), false);
  // Wer nie angefangen hat, wird nicht an etwas erinnert, das er nie begonnen hat.
  assert.equal(sollErinnern({ ...lage, zuletztGelernt: null }), false);
  // Die letzte Erinnerung ist vier Tage her — die nächste kommt frühestens nach sieben.
  assert.equal(sollErinnern({ ...lage, zuletztErinnert: vor(4) }), false);
  assert.equal(sollErinnern({ ...lage, zuletztGelernt: vor(15), zuletztErinnert: vor(7) }), true);
  // Nichts mehr zu tun: keine Post. Fällige Karten allein genügen aber als Anlass.
  assert.equal(sollErinnern({ ...lage, offeneSchritte: 0 }), false);
  assert.equal(sollErinnern({ ...lage, offeneSchritte: 0, faelligeKarten: 4 }), true);
});

test("nach vier Wochen ohne Besuch hören die Erinnerungen auf", () => {
  const lage = { gewuenscht: true, zuletztErinnert: null, offeneSchritte: 3, faelligeKarten: 0, jetzt: HEUTE };
  assert.equal(sollErinnern({ ...lage, zuletztGelernt: vor(ERINNERUNG_BIS_TAGE - 1) }), true);
  assert.equal(sollErinnern({ ...lage, zuletztGelernt: vor(ERINNERUNG_BIS_TAGE + 1) }), false);
  // Zwischen Tag 7 und Tag 30 liegen bei wöchentlichem Abstand höchstens vier Nachrichten.
  let gesendet = 0;
  let zuletztErinnert: Date | null = null;
  const start = vor(0);
  for (let tag = 0; tag <= 90; tag++) {
    const jetzt = new Date(start.getTime() + tag * TAG);
    if (sollErinnern({ gewuenscht: true, zuletztGelernt: start, zuletztErinnert, offeneSchritte: 1, faelligeKarten: 0, jetzt })) {
      gesendet++;
      zuletztErinnert = jetzt;
    }
  }
  assert.equal(gesendet, 4);
});

test("eine Lernkarte braucht Frage und Antwort", () => {
  const frage = { titel: "Was ist ein Prompt?", inhalt: null, datum: null };
  assert.deepEqual(fehltZurVeroeffentlichung("karte", { ...frage, kurz: "" }, leseDaten("karte", {})), ["Die Antwort"]);
  assert.deepEqual(fehltZurVeroeffentlichung("karte", { ...frage, kurz: "Der Auftrag an das Modell." }, leseDaten("karte", {})), []);
});

// ——— Anmeldung ———

const vorMin = (min: number) => new Date(HEUTE.getTime() - min * 60_000);

test("nach fünf Fehlversuchen in einer Viertelstunde ist gesperrt", () => {
  assert.equal(gesperrtBis([], HEUTE), null);
  assert.equal(gesperrtBis([vorMin(1), vorMin(2), vorMin(3), vorMin(4)], HEUTE), null);
  // Der fünfte sperrt — bis der älteste aus dem Fenster fällt.
  const bis = gesperrtBis([vorMin(1), vorMin(2), vorMin(3), vorMin(4), vorMin(10)], HEUTE);
  assert.deepEqual(bis, new Date(vorMin(10).getTime() + FENSTER_MS));
  assert.equal(wartezeit(bis as Date, HEUTE), "in 5 Minuten");
  // Was länger als eine Viertelstunde her ist, zählt nicht mehr.
  assert.equal(gesperrtBis([vorMin(1), vorMin(2), vorMin(3), vorMin(4), vorMin(16)], HEUTE), null);
  // Bei mehr als fünf endet die Sperre erst, wenn nur noch vier im Fenster liegen.
  const viele = gesperrtBis([vorMin(1), vorMin(2), vorMin(3), vorMin(4), vorMin(5), vorMin(12), vorMin(14)], HEUTE);
  assert.deepEqual(viele, new Date(vorMin(5).getTime() + FENSTER_MS));
  assert.equal(FEHLVERSUCHE_MAX, 5);
});

test("die Wartezeit wird aufgerundet und heißt nie null Minuten", () => {
  assert.equal(wartezeit(new Date(HEUTE.getTime() + 10_000), HEUTE), "in einer Minute");
  assert.equal(wartezeit(new Date(HEUTE.getTime() + 61_000), HEUTE), "in 2 Minuten");
  assert.equal(wartezeit(new Date(HEUTE.getTime() - 5_000), HEUTE), "in einer Minute");
});

test("die Drosselung kennt das Konto ohne Groß- und Kleinschreibung und das Netz vom Eingang", () => {
  assert.equal(kontoSchluessel(" Max@Firma.de "), kontoSchluessel("max@firma.de"));
  assert.notEqual(kontoSchluessel("max@firma.de"), kontoSchluessel("moritz@firma.de"));
  // Im Schlüssel steht weder die Adresse noch die IP.
  assert.ok(!kontoSchluessel("max@firma.de").includes("max"));
  const kopf = (h: Record<string, string>) => ({ get: (n: string) => h[n] ?? null });
  // x-real-ip geht vor.
  assert.equal(netzSchluessel(kopf({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" })), netzSchluessel(kopf({ "x-real-ip": "203.0.113.7" })));
  // Aus der Kette zählt das letzte Glied: Das erste kann der Besucher erfinden.
  assert.equal(netzSchluessel(kopf({ "x-forwarded-for": "1.1.1.1, 203.0.113.7" })), netzSchluessel(kopf({ "x-forwarded-for": "9.9.9.9, 203.0.113.7" })));
  assert.notEqual(netzSchluessel(kopf({ "x-forwarded-for": "203.0.113.7" })), netzSchluessel(kopf({ "x-forwarded-for": "203.0.113.8" })));
  assert.equal(netzSchluessel(kopf({})), netzSchluessel(kopf({ "x-forwarded-for": " " })));
});

// ——— Videoauslieferung ———

test("wer ein Video auffällig oft lädt, steht in der Verdachtsliste", () => {
  const ruhig = { ipPraefixe: ["84.1"], geraeteGesehen: 1, wechsel: 0, abgewieseneWiedergaben: 0 };
  assert.equal(teilungsverdacht(ruhig), 0);
  assert.equal(teilungsverdacht({ ...ruhig, vielGeladen: 1 }), 15);
  // Gedeckelt: Auch zehn solche Tage allein machen niemanden zum sicheren Fall.
  assert.equal(teilungsverdacht({ ...ruhig, vielGeladen: 10 }), 30);
});

test("an den Speicher geht nur eine Bereichsangabe, wie ein Browser sie schickt", () => {
  assert.equal(bereich("bytes=0-"), "bytes=0-");
  assert.equal(bereich(" bytes=100-199 "), "bytes=100-199");
  assert.equal(bereich("bytes=-500"), "bytes=-500");
  // Mehrere Bereiche, andere Einheiten, Unsinn: lieber die ganze Datei als eine Überraschung.
  assert.equal(bereich("bytes=0-1, 5-9"), null);
  assert.equal(bereich("items=0-5"), null);
  assert.equal(bereich("bytes=abc"), null);
  assert.equal(bereich(null), null);
});

test("die Größe der Datei steht hinter dem Schrägstrich", () => {
  assert.equal(groesseAus("bytes 0-99/1234", 100), BigInt(1234));
  assert.equal(groesseAus("bytes 500-999/5000000000", 500), BigInt(5000000000));
  // Ohne Ausschnitt ist die Länge die Größe.
  assert.equal(groesseAus(null, 4321), BigInt(4321));
  // Ein Speicher, der die Größe verschweigt („/*"), nennt keine.
  assert.equal(groesseAus("bytes 0-99/*", 100), null);
  assert.equal(groesseAus(null, null), null);
});

test("ein Video lässt sich an einem Tag nicht beliebig oft laden", () => {
  const GB = BigInt(1024 * 1024 * 1024);
  const g = GB * BigInt(2);
  assert.equal(ladegrenzeErreicht(g * BigInt(LADEN_MAX_FACH) - BigInt(1), g), false);
  assert.equal(ladegrenzeErreicht(g * BigInt(LADEN_MAX_FACH), g), true);
  // Ein kurzer Clip: Das Zehnfache wäre mit ein paar Sprüngen erreicht — darunter greift nichts.
  const clip = BigInt(19 * 1024 * 1024);
  assert.equal(ladegrenzeErreicht(clip * BigInt(20), clip), false);
  assert.equal(ladegrenzeErreicht(LADEN_MINDESTENS, clip), true);
  // Ohne bekannte Größe gibt es keine Grenze — sonst träfe sie jeden.
  assert.equal(ladegrenzeErreicht(GB * BigInt(1000), null), false);
  assert.equal(ladungen(g * BigInt(5) / BigInt(2), g), 2.5);
  assert.equal(ladungen(BigInt(2500), null), 0);
  // Auffällig ist deutlich weniger, als gesperrt wird: erst hinsehen, dann handeln.
  assert.ok(AUFFAELLIG_AB_FACH < LADEN_MAX_FACH && AUFFAELLIG_MINDESTENS < LADEN_MINDESTENS);
  assert.equal(auffaelligGeladen(g * BigInt(3), g), true);
  assert.equal(auffaelligGeladen(g * BigInt(2), g), false);
  assert.equal(auffaelligGeladen(clip * BigInt(5), clip), false);
});

test("eine signierte Adresse gilt so lange, wie die Lektion mit Pausen dauert", () => {
  // Kurze Lektion: mindestens eine halbe Stunde.
  assert.equal(gueltigkeitSekunden(5), 30 * 60);
  // 40 Minuten Video: doppelt so lang plus eine Viertelstunde.
  assert.equal(gueltigkeitSekunden(40), 95 * 60);
  // Nie länger als drei Stunden, und ohne Angabe wie bei 20 Minuten.
  assert.equal(gueltigkeitSekunden(600), 180 * 60);
  assert.equal(gueltigkeitSekunden(null), 55 * 60);
  assert.equal(tagVon(new Date("2026-12-09T23:59:59Z")), "2026-12-09");
});

// ——— Bremsen und Exemplare ———

test("eine Bremse lässt nur so viele Vorgänge im Fenster zu, wie erlaubt sind", () => {
  vergissDrossel();
  const t = 1_000_000;
  assert.equal(nochFrei("a", 2, 1000, t), true);
  assert.equal(nochFrei("a", 2, 1000, t + 10), true);
  assert.equal(nochFrei("a", 2, 1000, t + 20), false);
  // Ein anderer Schlüssel hat sein eigenes Fenster.
  assert.equal(nochFrei("b", 2, 1000, t + 20), true);
  // Ist der erste Vorgang aus dem Fenster gefallen, ist wieder einer frei.
  assert.equal(nochFrei("a", 2, 1000, t + 1001), true);
  assert.equal(nochFrei("a", 2, 1000, t + 1002), false);
  // Ein abgewiesener Vorgang zählt nicht mit — sonst sperrte sich aus, wer es weiter versucht.
  for (let i = 0; i < 50; i++) nochFrei("a", 2, 1000, t + 1003 + i);
  assert.equal(nochFrei("a", 2, 1000, t + 2012), true);
});

test("die Zeile im persönlichen Exemplar nennt Namen, Adresse und Tag", () => {
  const zeile = stempeltext({ name: "Jörg Müßig", email: "joerg@example.com", datum: new Date("2026-12-09T10:00:00") });
  assert.equal(zeile, "Persönliches Exemplar für Jörg Müßig (joerg@example.com) · 09.12.2026 · OKUN Academy · Weitergabe nicht gestattet");
  // Ohne Namen steht die Adresse allein.
  assert.ok(stempeltext({ name: " ", email: "a@example.com", datum: new Date() }).includes("für a@example.com ·"));
  // Was die eingebaute Schrift nicht kennt, wird ersetzt statt den Download zu sprengen.
  const fremd = stempeltext({ name: "Łukasz 张 😀", email: "l@example.com", datum: new Date() });
  assert.ok(fremd.includes("?ukasz ? ?"));
  assert.ok(Array.from(fremd).every((z) => (z.codePointAt(0) as number) <= 0xff));
  // Ein sehr langer Name sprengt die Zeile nicht.
  assert.ok(stempeltext({ name: "A".repeat(500), email: "a@example.com", datum: new Date() }).length <= 180);
});

testAsync("eine PDF bekommt die Zeile auf jede Seite und bleibt eine lesbare PDF", async () => {
  const vorlage = await PDFDocument.create();
  vorlage.addPage([595, 842]);
  vorlage.addPage([842, 595]);
  vorlage.addPage([200, 200]);
  const original = await vorlage.save();
  const zeile = stempeltext({ name: "Maria Lindqvist", email: "maria@example.com", datum: new Date("2026-12-09T10:00:00") });
  const exemplar = await personalisiere(original, zeile);
  assert.ok(exemplar && exemplar.byteLength > original.byteLength);
  const wieder = await PDFDocument.load(exemplar as Uint8Array);
  assert.equal(wieder.getPageCount(), 3);
  assert.equal(wieder.getSubject(), zeile);
  // Was keine PDF ist, bleibt unangetastet: Der Aufrufer liefert dann das Original.
  assert.equal(await personalisiere(new TextEncoder().encode("keine PDF"), zeile), null);
});

testAsync("vor dem Rendern stehen höchstens so viele an, wie die Schlange fasst", async () => {
  const mitPlatz = schlange(2, 1);
  let gleichzeitig = 0;
  let hoechstens = 0;
  const freigaben: (() => void)[] = [];
  const arbeit = () =>
    mitPlatz(async () => {
      gleichzeitig++;
      hoechstens = Math.max(hoechstens, gleichzeitig);
      await new Promise<void>((r) => freigaben.push(r));
      gleichzeitig--;
      return "fertig";
    });
  const a = arbeit();
  const b = arbeit();
  const c = arbeit(); // wartet
  await new Promise((r) => setTimeout(r, 5));
  // Der vierte findet zwei bei der Arbeit und einen in der Schlange — er wird abgewiesen.
  await assert.rejects(arbeit(), Ueberlastet);
  assert.equal(freigaben.length, 2);
  freigaben.shift()?.();
  await new Promise((r) => setTimeout(r, 5));
  // Der Wartende ist nachgerückt; es arbeiten wieder zwei, nie mehr.
  assert.equal(freigaben.length, 2);
  freigaben.splice(0).forEach((f) => f());
  assert.deepEqual(await Promise.all([a, b, c]), ["fertig", "fertig", "fertig"]);
  assert.equal(hoechstens, 2);
  // Scheitert die Arbeit, wird der Platz trotzdem frei.
  await assert.rejects(mitPlatz(async () => { throw new Error("kaputt"); }), /kaputt/);
  assert.equal(await mitPlatz(async () => "geht"), "geht");
});

void (async () => {
  for (const lauf of wartende) await lauf();
  console.log(`\n${passed} Tests bestanden.\n`);
})();

