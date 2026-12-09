/**
 * Field rules — GENERATED from the app metadata. Do not edit.
 *
 * The mechanical truth about every field: what kind it is, whether the
 * platform's base view marks it required, which lookup keys exist, where an
 * applookup points, what the label is. `useStepForm` validates against these
 * rules and phrases its messages with the real labels; `toWirePayload` uses
 * them to shape the create payload; `SHAPES` tells a page which input FORM
 * fits the data (a date pair wants a calendar, not two fields) — it is a
 * signal, not a gate.
 */
import { appLabel, fieldLabel, lookupLabel } from '@/i18n';
import { formatDate, formatDateTime } from '@/lib/formatters';
import { policyLabel } from './policy';
import { LOOKUP_OPTIONS } from '@/types/app';

export type EntityKey = 'pakete' | 'allergene' | 'leihgeschirr' | 'bestellungen' | 'bestellpositionen';

/** The text fields of each entity — what a search may run over (generated;
 *  `never` for an entity without text of its own, e.g. a link table). */
export interface StringFields {
  "pakete": "bezeichnung" | "beschreibung";
  "allergene": "bezeichnung" | "kurzbeschreibung";
  "leihgeschirr": "bezeichnung" | "beschreibung";
  "bestellungen": "bestellnummer" | "vereinsname" | "rechnung_vorname" | "rechnung_nachname" | "rechnung_strasse" | "rechnung_hausnummer" | "rechnung_plz" | "rechnung_ort" | "rechnung_telefon" | "rechnung_email" | "liefer_vorname" | "liefer_nachname" | "liefer_strasse" | "liefer_hausnummer" | "liefer_plz" | "liefer_ort" | "liefer_telefon" | "liefer_email";
  "bestellpositionen": "anmerkung" | "gericht";
}
export type StringFieldKey<E extends EntityKey> = E extends keyof StringFields ? StringFields[E] : never;

/** The applookup fields of each entity (generated). A pick stored through
 *  `form.set` on one of these must carry its display name — at compile time
 *  (`StepForm.set`), because the review would otherwise show the id. */
export interface RecordFields {
  "pakete": never;
  "allergene": never;
  "leihgeschirr": never;
  "bestellungen": "hauptpaket" | "extras";
  "bestellpositionen": "leihgeschirr" | "bestellung" | "allergene";
}
export type RecordFieldKey<E extends EntityKey> = E extends keyof RecordFields ? RecordFields[E] : never;

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'tel'
  | 'url'
  | 'number'
  | 'bool'
  | 'date'
  | 'datetime'
  | 'lookup'
  | 'multilookup'
  | 'record'
  | 'multirecord'
  | 'file'
  | 'geo';

export interface FieldRule {
  key: string;
  fulltype: string;
  kind: FieldKind;
  /** From the app's base view. A public page may override this per field. */
  required: boolean;
  /** Build-time label — `labelOf()` prefers the runtime i18n bundle. */
  label: string;
  /** Whether a journey may write it as a value. `file` is false: a file is UPLOADED
   *  (`form.file(key)` → FileField; the chosen file travels in the create as a data URL). */
  writable: boolean;
  maxLength?: number;
  /** lookup / multilookup: the ONLY valid write values. */
  options?: string[];
  /** record / multirecord: the target app (always) and its entity key (when inside this appgroup). */
  targetAppId?: string;
  targetEntity?: EntityKey;
  format?: 'currency';
  /** HTML autocomplete token derived from the field name (given-name, email, tel, …). */
  autoComplete?: string;
}

export interface EntityInfo {
  key: EntityKey;
  appId: string;
  label: string;
  /** PascalCase plural — `get<pascal>()` on the service. */
  pascal: string;
  /** The single-record suffix — `create<single>()` on the service. */
  single: string;
}

/** Input-form signals per entity: which data shape each field (pair) has.
 *  `range`  — two date fields that form a stay/period → AvailabilityRangePicker
 *  `choice` — a lookup with few options → ChoiceGroup pills instead of a select
 *  `record` — an applookup → EntitySelectStep with search, never a raw id field
 *  `stock`  — a quantity that has a stock/capacity counterpart → show it, warn on overshoot */
export type Shape =
  | { kind: 'range'; from: string; to: string }
  | { kind: 'choice'; field: string; count: number }
  | { kind: 'record'; field: string; targetEntity?: EntityKey }
  | { kind: 'stock'; field: string };

export const ENTITIES: Record<EntityKey, EntityInfo> = {
  "pakete": {
    "key": "pakete",
    "appId": "6b1988364f81eb2b4fce18ef",
    "label": "Pakete",
    "pascal": "Pakete",
    "single": "PaketeEntry"
  },
  "allergene": {
    "key": "allergene",
    "appId": "6b19883b650b553548278897",
    "label": "Allergene",
    "pascal": "Allergene",
    "single": "AllergeneEntry"
  },
  "leihgeschirr": {
    "key": "leihgeschirr",
    "appId": "6b198840b2c90fb111bd38ab",
    "label": "Leihgeschirr",
    "pascal": "Leihgeschirr",
    "single": "LeihgeschirrEntry"
  },
  "bestellungen": {
    "key": "bestellungen",
    "appId": "6b1988430acbc0d6e3e1b8b4",
    "label": "Bestellungen",
    "pascal": "Bestellungen",
    "single": "BestellungenEntry"
  },
  "bestellpositionen": {
    "key": "bestellpositionen",
    "appId": "6b198847df8329870c62a0e7",
    "label": "Bestellpositionen",
    "pascal": "Bestellpositionen",
    "single": "BestellpositionenEntry"
  }
};

export const FIELD_RULES: Record<EntityKey, Record<string, FieldRule>> = {
  "pakete": {
    "bezeichnung": {
      "key": "bezeichnung",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Bezeichnung",
      "writable": true,
      "maxLength": 4000
    },
    "beschreibung": {
      "key": "beschreibung",
      "fulltype": "string/textarea",
      "kind": "textarea",
      "required": false,
      "label": "Beschreibung",
      "writable": true
    },
    "preis_pro_person": {
      "key": "preis_pro_person",
      "fulltype": "number",
      "kind": "number",
      "required": false,
      "label": "Preis pro Person (€)",
      "writable": true,
      "format": "currency"
    }
  },
  "allergene": {
    "bezeichnung": {
      "key": "bezeichnung",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Bezeichnung",
      "writable": true,
      "maxLength": 4000
    },
    "kurzbeschreibung": {
      "key": "kurzbeschreibung",
      "fulltype": "string/textarea",
      "kind": "textarea",
      "required": false,
      "label": "Kurzbeschreibung",
      "writable": true
    }
  },
  "leihgeschirr": {
    "bezeichnung": {
      "key": "bezeichnung",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Bezeichnung",
      "writable": true,
      "maxLength": 4000
    },
    "beschreibung": {
      "key": "beschreibung",
      "fulltype": "string/textarea",
      "kind": "textarea",
      "required": false,
      "label": "Beschreibung",
      "writable": true
    },
    "preis_pro_stueck": {
      "key": "preis_pro_stueck",
      "fulltype": "number",
      "kind": "number",
      "required": false,
      "label": "Preis pro Stück (€)",
      "writable": true,
      "format": "currency"
    }
  },
  "bestellungen": {
    "bestellnummer": {
      "key": "bestellnummer",
      "fulltype": "string/text",
      "kind": "text",
      "required": false,
      "label": "Bestellnummer",
      "writable": true,
      "maxLength": 4000
    },
    "vereinsname": {
      "key": "vereinsname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Name des Vereins",
      "writable": true,
      "maxLength": 4000
    },
    "veranstaltungsdatum": {
      "key": "veranstaltungsdatum",
      "fulltype": "date/datetimeminute",
      "kind": "datetime",
      "required": true,
      "label": "Datum des Festes",
      "writable": true
    },
    "hauptpaket": {
      "key": "hauptpaket",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Hauptpaket",
      "writable": true,
      "targetAppId": "6b1988364f81eb2b4fce18ef",
      "targetEntity": "pakete"
    },
    "extras": {
      "key": "extras",
      "fulltype": "multipleapplookup/select",
      "kind": "multirecord",
      "required": false,
      "label": "Weitere Pakete als Extras",
      "writable": true,
      "targetAppId": "6b1988364f81eb2b4fce18ef",
      "targetEntity": "pakete"
    },
    "rechnung_vorname": {
      "key": "rechnung_vorname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Vorname",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "given-name"
    },
    "rechnung_nachname": {
      "key": "rechnung_nachname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Nachname",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "family-name"
    },
    "rechnung_strasse": {
      "key": "rechnung_strasse",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Straße",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "address-line1"
    },
    "rechnung_hausnummer": {
      "key": "rechnung_hausnummer",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Hausnummer",
      "writable": true,
      "maxLength": 4000
    },
    "rechnung_plz": {
      "key": "rechnung_plz",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Postleitzahl",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "postal-code"
    },
    "rechnung_ort": {
      "key": "rechnung_ort",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Ort",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "address-level2"
    },
    "rechnung_telefon": {
      "key": "rechnung_telefon",
      "fulltype": "string/tel",
      "kind": "tel",
      "required": true,
      "label": "Telefon",
      "writable": true,
      "autoComplete": "tel"
    },
    "rechnung_email": {
      "key": "rechnung_email",
      "fulltype": "string/email",
      "kind": "email",
      "required": true,
      "label": "E-Mail",
      "writable": true,
      "autoComplete": "email"
    },
    "liefer_vorname": {
      "key": "liefer_vorname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Vorname",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "given-name"
    },
    "liefer_nachname": {
      "key": "liefer_nachname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Nachname",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "family-name"
    },
    "liefer_strasse": {
      "key": "liefer_strasse",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Straße",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "address-line1"
    },
    "liefer_hausnummer": {
      "key": "liefer_hausnummer",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Hausnummer",
      "writable": true,
      "maxLength": 4000
    },
    "liefer_plz": {
      "key": "liefer_plz",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Postleitzahl",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "postal-code"
    },
    "liefer_ort": {
      "key": "liefer_ort",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Ort",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "address-level2"
    },
    "liefer_telefon": {
      "key": "liefer_telefon",
      "fulltype": "string/tel",
      "kind": "tel",
      "required": true,
      "label": "Telefon",
      "writable": true,
      "autoComplete": "tel"
    },
    "liefer_email": {
      "key": "liefer_email",
      "fulltype": "string/email",
      "kind": "email",
      "required": true,
      "label": "E-Mail",
      "writable": true,
      "autoComplete": "email"
    },
    "zahlungsart": {
      "key": "zahlungsart",
      "fulltype": "lookup/radio",
      "kind": "lookup",
      "required": true,
      "label": "Zahlungsart",
      "writable": true,
      "options": [
        "karte",
        "lastschrift"
      ]
    },
    "zahlungsstatus": {
      "key": "zahlungsstatus",
      "fulltype": "lookup/select",
      "kind": "lookup",
      "required": false,
      "label": "Zahlungsstatus",
      "writable": true,
      "options": [
        "offen",
        "bezahlt",
        "fehlgeschlagen"
      ]
    }
  },
  "bestellpositionen": {
    "leihgeschirr": {
      "key": "leihgeschirr",
      "fulltype": "multipleapplookup/select",
      "kind": "multirecord",
      "required": false,
      "label": "Benötigtes Leihgeschirr",
      "writable": true,
      "targetAppId": "6b198840b2c90fb111bd38ab",
      "targetEntity": "leihgeschirr"
    },
    "anmerkung": {
      "key": "anmerkung",
      "fulltype": "string/textarea",
      "kind": "textarea",
      "required": false,
      "label": "Anmerkung",
      "writable": true
    },
    "bestellung": {
      "key": "bestellung",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Bestellung",
      "writable": true,
      "targetAppId": "6b1988430acbc0d6e3e1b8b4",
      "targetEntity": "bestellungen"
    },
    "gericht": {
      "key": "gericht",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Gericht",
      "writable": true,
      "maxLength": 4000
    },
    "anzahl": {
      "key": "anzahl",
      "fulltype": "number",
      "kind": "number",
      "required": true,
      "label": "Anzahl",
      "writable": true
    },
    "allergene": {
      "key": "allergene",
      "fulltype": "multipleapplookup/select",
      "kind": "multirecord",
      "required": false,
      "label": "Zu beachtende Allergene",
      "writable": true,
      "targetAppId": "6b19883b650b553548278897",
      "targetEntity": "allergene"
    }
  }
};

export const SHAPES: Record<EntityKey, Shape[]> = {
  "pakete": [],
  "allergene": [],
  "leihgeschirr": [],
  "bestellungen": [
    {
      "kind": "choice",
      "field": "zahlungsart",
      "count": 2
    },
    {
      "kind": "choice",
      "field": "zahlungsstatus",
      "count": 3
    },
    {
      "kind": "record",
      "field": "hauptpaket",
      "targetEntity": "pakete"
    },
    {
      "kind": "record",
      "field": "extras",
      "targetEntity": "pakete"
    }
  ],
  "bestellpositionen": [
    {
      "kind": "record",
      "field": "leihgeschirr",
      "targetEntity": "leihgeschirr"
    },
    {
      "kind": "record",
      "field": "bestellung",
      "targetEntity": "bestellungen"
    },
    {
      "kind": "record",
      "field": "allergene",
      "targetEntity": "allergene"
    }
  ]
};

/** The fields a record of this entity is recognised by (a person: first and
 *  last name; else its title-like text field) — the same choice the dashboard's
 *  enrichment makes for `<key>Name`. `useRecordSearch` resolves an applookup to
 *  this name (`ctx.ref('gast')` in `toItem`). */
export const DISPLAY_FIELDS: Record<EntityKey, string[]> = {
  "pakete": [
    "bezeichnung"
  ],
  "allergene": [
    "bezeichnung"
  ],
  "leihgeschirr": [
    "bezeichnung"
  ],
  "bestellungen": [
    "bestellnummer"
  ],
  "bestellpositionen": [
    "gericht"
  ]
};

/** The display name of a record: its display fields joined, else the first
 *  non-empty text value, else ''. */
/** A display-field value as text: strings as they are, a lookup `{ key, label }`
 *  (either door hydrates lookups to objects) by its label — an entity whose
 *  only title-like field is a lookup/select otherwise had no name at all. */
/** A date reads as a date (a target whose only readable fields are `beginn`/`ende` — Doodle KB 6),
 *  a number as a number; a record URL or a bare id is never a name (0.0.389). */
export function displayPart(v: unknown): string {
  if (typeof v === 'string') {
    const s = v.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return formatDate(s);
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return formatDateTime(s);
    if (/^https?:\/\//.test(s) || /^[0-9a-f]{24}$/i.test(s)) return '';
    return s;
  }
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (v && typeof v === 'object' && 'label' in v) {
    const l = (v as { label?: unknown }).label;
    return l === null || l === undefined ? '' : String(l).trim();
  }
  return '';
}

export function displayNameOf(entity: EntityKey, fields: Record<string, unknown>): string {
  const parts = (DISPLAY_FIELDS[entity] ?? [])
    .map(k => displayPart(fields[k]))
    .filter(v => v !== '');
  if (parts.length > 0) return parts.join(' ');
  for (const [k, rule] of Object.entries(FIELD_RULES[entity] ?? {})) {
    if (rule.kind !== 'text' && rule.kind !== 'email') continue;
    const v = fields[k];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return '';
}

export function ruleOf(entity: EntityKey, key: string): FieldRule | undefined {
  return FIELD_RULES[entity]?.[key];
}

/** The field label as the user sees it — the owner's policy label first (a
 *  public page's "Felder anpassen"), runtime bundle second, generated label last. */
export function labelOf(entity: EntityKey, key: string): string {
  const own = policyLabel(entity, key);
  if (own) return own;
  const fromBundle = fieldLabel(entity, key);
  if (fromBundle !== key) return fromBundle;
  return ruleOf(entity, key)?.label ?? key;
}

export function entityLabel(entity: EntityKey): string {
  const fromBundle = appLabel(entity);
  if (fromBundle !== entity) return fromBundle;
  return ENTITIES[entity]?.label ?? entity;
}

/** Lookup options with runtime labels — the only legitimate source of `{key,label}` pairs. */
export function optionsOf(entity: EntityKey, key: string): Array<{ key: string; label: string }> {
  const generated = (LOOKUP_OPTIONS as Record<string, Record<string, Array<{ key: string; label: string }>>>)[entity]?.[key];
  if (generated && generated.length) return generated.map(o => ({ key: o.key, label: o.label }));
  const keys = ruleOf(entity, key)?.options ?? [];
  return keys.map(k => ({ key: k, label: lookupLabel(entity, key, k) ?? k }));
}

/** „Nicht ausgefüllt“ for a required field, by its kind: a checkbox that is
 *  `false` is NOT filled — the person did not consent (live 03.11.2026: a
 *  consent page validated with the box unticked and the grant took it). Every
 *  other kind is isEmptyValue. */
export function isUnfilled(entity: EntityKey, key: string, v: unknown): boolean {
  if (ruleOf(entity, key)?.kind === 'bool') return v !== true;
  return isEmptyValue(v);
}

export function isEmptyValue(v: unknown): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object' && 'from' in (v as object) && 'to' in (v as object)) {
    const r = v as { from: unknown; to: unknown };
    return isEmptyValue(r.from) && isEmptyValue(r.to);
  }
  return false;
}
