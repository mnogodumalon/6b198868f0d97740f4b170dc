import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Pakete {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    beschreibung?: string;
    preis_pro_person?: number;
  };
}

export interface Allergene {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    kurzbeschreibung?: string;
  };
}

export interface Leihgeschirr {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    beschreibung?: string;
    preis_pro_stueck?: number;
  };
}

export interface Bestellungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    bestellnummer?: string;
    vereinsname?: string;
    veranstaltungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    hauptpaket?: RecordUrl; // applookup -> URL zu 'Pakete' Record
    extras?: RecordUrl[];
    rechnung_vorname?: string;
    rechnung_nachname?: string;
    rechnung_strasse?: string;
    rechnung_hausnummer?: string;
    rechnung_plz?: string;
    rechnung_ort?: string;
    rechnung_telefon?: string;
    rechnung_email?: string;
    liefer_vorname?: string;
    liefer_nachname?: string;
    liefer_strasse?: string;
    liefer_hausnummer?: string;
    liefer_plz?: string;
    liefer_ort?: string;
    liefer_telefon?: string;
    liefer_email?: string;
    zahlungsart?: LookupValue;
    zahlungsstatus?: LookupValue;
  };
}

export interface Bestellpositionen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    leihgeschirr?: RecordUrl[];
    anmerkung?: string;
    bestellung?: RecordUrl; // applookup -> URL zu 'Bestellungen' Record
    gericht?: string;
    anzahl?: number;
    allergene?: RecordUrl[];
  };
}

export const APP_IDS = {
  PAKETE: '6b1988364f81eb2b4fce18ef',
  ALLERGENE: '6b19883b650b553548278897',
  LEIHGESCHIRR: '6b198840b2c90fb111bd38ab',
  BESTELLUNGEN: '6b1988430acbc0d6e3e1b8b4',
  BESTELLPOSITIONEN: '6b198847df8329870c62a0e7',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'bestellungen': {
    zahlungsart: [{ key: "karte", get label() { return lookupLabel('bestellungen', 'zahlungsart', "karte") ?? "Karte"; } }, { key: "lastschrift", get label() { return lookupLabel('bestellungen', 'zahlungsart', "lastschrift") ?? "Lastschrift"; } }],
    zahlungsstatus: [{ key: "offen", get label() { return lookupLabel('bestellungen', 'zahlungsstatus', "offen") ?? "Offen"; } }, { key: "bezahlt", get label() { return lookupLabel('bestellungen', 'zahlungsstatus', "bezahlt") ?? "Bezahlt"; } }, { key: "fehlgeschlagen", get label() { return lookupLabel('bestellungen', 'zahlungsstatus', "fehlgeschlagen") ?? "Fehlgeschlagen"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'pakete': {
    'bezeichnung': 'string/text',
    'beschreibung': 'string/textarea',
    'preis_pro_person': 'number',
  },
  'allergene': {
    'bezeichnung': 'string/text',
    'kurzbeschreibung': 'string/textarea',
  },
  'leihgeschirr': {
    'bezeichnung': 'string/text',
    'beschreibung': 'string/textarea',
    'preis_pro_stueck': 'number',
  },
  'bestellungen': {
    'bestellnummer': 'string/text',
    'vereinsname': 'string/text',
    'veranstaltungsdatum': 'date/datetimeminute',
    'hauptpaket': 'applookup/select',
    'extras': 'multipleapplookup/select',
    'rechnung_vorname': 'string/text',
    'rechnung_nachname': 'string/text',
    'rechnung_strasse': 'string/text',
    'rechnung_hausnummer': 'string/text',
    'rechnung_plz': 'string/text',
    'rechnung_ort': 'string/text',
    'rechnung_telefon': 'string/tel',
    'rechnung_email': 'string/email',
    'liefer_vorname': 'string/text',
    'liefer_nachname': 'string/text',
    'liefer_strasse': 'string/text',
    'liefer_hausnummer': 'string/text',
    'liefer_plz': 'string/text',
    'liefer_ort': 'string/text',
    'liefer_telefon': 'string/tel',
    'liefer_email': 'string/email',
    'zahlungsart': 'lookup/radio',
    'zahlungsstatus': 'lookup/select',
  },
  'bestellpositionen': {
    'leihgeschirr': 'multipleapplookup/select',
    'anmerkung': 'string/textarea',
    'bestellung': 'applookup/select',
    'gericht': 'string/text',
    'anzahl': 'number',
    'allergene': 'multipleapplookup/select',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreatePakete = StripLookup<Pakete['fields']>;
export type CreateAllergene = StripLookup<Allergene['fields']>;
export type CreateLeihgeschirr = StripLookup<Leihgeschirr['fields']>;
export type CreateBestellungen = StripLookup<Bestellungen['fields']>;
export type CreateBestellpositionen = StripLookup<Bestellpositionen['fields']>;