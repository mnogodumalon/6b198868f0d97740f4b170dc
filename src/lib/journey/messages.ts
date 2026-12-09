/**
 * Required-field messages — WRITTEN BY THE BUILD AGENT, never by a heuristic.
 *
 * The layer knows two things about an empty required field: that it is
 * required and what its label is. Out of that it can only say „„Anreise" ist
 * ein Pflichtfeld". What the person should do instead („Bitte einen Gast
 * auswählen.") is meaning, and meaning is the agent's: the Phase-2 orchestrator
 * writes one short instruction per required field — what is needed, not why — to
 * `.intents-staging/messages.json`, the integration step validates it against
 * the app metadata and renders it into the block below. Scaffold updates keep
 * the block. Do not edit outside the markers.
 *
 * Every door reads this and nothing else: `useStepForm` (flows and public
 * pages), the generated {Entity}Dialog and the public form's server-error line.
 * A field without a sentence falls back to the label sentence — never to a
 * bare „Dieses Feld ist erforderlich".
 *
 * Required fields per entity (from the base view):
 *   - pakete: bezeichnung (Bezeichnung)
 *   - allergene: bezeichnung (Bezeichnung)
 *   - leihgeschirr: bezeichnung (Bezeichnung)
 *   - bestellungen: vereinsname (Name des Vereins), veranstaltungsdatum (Datum des Festes), hauptpaket (Hauptpaket), rechnung_vorname (Vorname), rechnung_nachname (Nachname), rechnung_strasse (Straße), rechnung_hausnummer (Hausnummer), rechnung_plz (Postleitzahl), rechnung_ort (Ort), rechnung_telefon (Telefon), rechnung_email (E-Mail), liefer_vorname (Vorname), liefer_nachname (Nachname), liefer_strasse (Straße), liefer_hausnummer (Hausnummer), liefer_plz (Postleitzahl), liefer_ort (Ort), liefer_telefon (Telefon), liefer_email (E-Mail), zahlungsart (Zahlungsart)
 *   - bestellpositionen: bestellung (Bestellung), gericht (Gericht), anzahl (Anzahl)
 */
import { t, tx } from '@/i18n';
import { labelOf, type EntityKey } from './rules';

/** The writable fields of each entity — the keys a message may address (generated). */
export interface MessageFields {
  "pakete": "bezeichnung" | "beschreibung" | "preis_pro_person";
  "allergene": "bezeichnung" | "kurzbeschreibung";
  "leihgeschirr": "bezeichnung" | "beschreibung" | "preis_pro_stueck";
  "bestellungen": "bestellnummer" | "vereinsname" | "veranstaltungsdatum" | "hauptpaket" | "extras" | "rechnung_vorname" | "rechnung_nachname" | "rechnung_strasse" | "rechnung_hausnummer" | "rechnung_plz" | "rechnung_ort" | "rechnung_telefon" | "rechnung_email" | "liefer_vorname" | "liefer_nachname" | "liefer_strasse" | "liefer_hausnummer" | "liefer_plz" | "liefer_ort" | "liefer_telefon" | "liefer_email" | "zahlungsart" | "zahlungsstatus";
  "bestellpositionen": "leihgeschirr" | "anmerkung" | "bestellung" | "gericht" | "anzahl" | "allergene";
}
export type MessageFieldKey<E extends EntityKey> = E extends keyof MessageFields ? MessageFields[E] : never;

export const REQUIRED_MESSAGES: { [E in EntityKey]?: Partial<Record<MessageFieldKey<E>, string>> } = {
  // <custom:messages>
  pakete: { bezeichnung: "Bitte die Bezeichnung des Pakets eingeben." },
  allergene: { bezeichnung: "Bitte die Bezeichnung des Allergens eingeben." },
  leihgeschirr: { bezeichnung: "Bitte die Bezeichnung des Leihgeschirrs eingeben." },
  bestellungen: { vereinsname: "Bitte den Namen des Vereins eingeben.", veranstaltungsdatum: "Bitte Datum und Uhrzeit des Festes wählen.", hauptpaket: "Bitte ein Hauptpaket auswählen.", rechnung_vorname: "Bitte den Vornamen des Rechnungskontakts eingeben.", rechnung_nachname: "Bitte den Nachnamen des Rechnungskontakts eingeben.", rechnung_strasse: "Bitte die Straße der Rechnungsadresse eingeben.", rechnung_hausnummer: "Bitte die Hausnummer der Rechnungsadresse eingeben.", rechnung_plz: "Bitte die Postleitzahl der Rechnungsadresse eingeben.", rechnung_ort: "Bitte den Ort der Rechnungsadresse eingeben.", rechnung_telefon: "Bitte die Telefonnummer des Rechnungskontakts eingeben.", rechnung_email: "Bitte die E-Mail des Rechnungskontakts eingeben.", liefer_vorname: "Bitte den Vornamen des Lieferkontakts eingeben.", liefer_nachname: "Bitte den Nachnamen des Lieferkontakts eingeben.", liefer_strasse: "Bitte die Straße der Lieferadresse eingeben.", liefer_hausnummer: "Bitte die Hausnummer der Lieferadresse eingeben.", liefer_plz: "Bitte die Postleitzahl der Lieferadresse eingeben.", liefer_ort: "Bitte den Ort der Lieferadresse eingeben.", liefer_telefon: "Bitte die Telefonnummer des Lieferkontakts eingeben.", liefer_email: "Bitte die E-Mail des Lieferkontakts eingeben.", zahlungsart: "Bitte Karte oder Lastschrift wählen." },
  bestellpositionen: { bestellung: "Bitte eine Bestellung auswählen.", gericht: "Bitte das Gericht eingeben.", anzahl: "Bitte die Anzahl eingeben." },
  // </custom:messages>
};

/** The sentence shown when `key` of `entity` is required and empty — the
 *  agent's own text (translated at runtime like every page string), else the
 *  label sentence. Call it while rendering, not at module scope. */
export function requiredMessage(entity: EntityKey, key: string): string {
  const own = (REQUIRED_MESSAGES as Record<string, Record<string, string | undefined> | undefined>)[entity]?.[key];
  if (own && own.trim()) return tx(own);
  return t('v_required', { label: labelOf(entity, key) });
}

/** True when the agent wrote a sentence for the field. */
export function hasOwnMessage(entity: EntityKey, key: string): boolean {
  const own = (REQUIRED_MESSAGES as Record<string, Record<string, string | undefined> | undefined>)[entity]?.[key];
  return Boolean(own && own.trim());
}
