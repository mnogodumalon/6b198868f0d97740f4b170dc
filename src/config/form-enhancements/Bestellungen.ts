// Auto-generated. Per-entity form-enhancements config for "Bestellungen".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["bestellnummer", "vereinsname", "veranstaltungsdatum", "hauptpaket", {"row": ["zahlungsart", "zahlungsstatus"], "cols": "1fr 1fr"}, {"row": ["rechnung_vorname", "rechnung_nachname"], "cols": "1fr 1fr"}, {"row": ["rechnung_strasse", "rechnung_hausnummer"], "cols": "2fr 1fr"}, {"row": ["rechnung_plz", "rechnung_ort"], "cols": "1fr 2fr"}, {"row": ["rechnung_telefon", "rechnung_email"], "cols": "1fr 1fr"}, {"row": ["liefer_vorname", "liefer_nachname"], "cols": "1fr 1fr"}, {"row": ["liefer_strasse", "liefer_hausnummer"], "cols": "2fr 1fr"}, {"row": ["liefer_plz", "liefer_ort"], "cols": "1fr 2fr"}, {"row": ["liefer_telefon", "liefer_email"], "cols": "1fr 1fr"}, "extras"],
  defaults: {
    'zahlungsstatus': { kind: 'lookup', key: 'offen', label: 'Offen' },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
