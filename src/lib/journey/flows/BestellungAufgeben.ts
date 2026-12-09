/**
 * useBestellungAufgebenFlow — the plumbing of the flow « Bestellung aufgeben », generated from the plan.
 *
 * Writes `bestellungen`: asks `vereinsname`, `veranstaltungsdatum`, `hauptpaket`, `extras`, `rechnung_vorname`, `rechnung_nachname`, `rechnung_strasse`, `rechnung_hausnummer`, `rechnung_plz`, `rechnung_ort`, `rechnung_telefon`, `rechnung_email`, `liefer_vorname`, `liefer_nachname`, `liefer_strasse`, `liefer_hausnummer`, `liefer_plz`, `liefer_ort`, `liefer_telefon`, `liefer_email`, `zahlungsart`; sets `zahlungsstatus` itself.
Writes `bestellpositionen` SEVERAL times — one record per entry of `flow.lists.bestellpositionen`; the form is the editor of one entry: asks `gericht`, `anzahl`, `allergene`, `leihgeschirr`, `anmerkung`; links `bestellung` ← the created `bestellungen`.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 7)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   Lists (several records of one entity per run): `flow.lists.<key>` holds the
 *   entries — `add()` validates the editor form and takes its values as one more
 *   record, `remove(id)`, `edit(id)` (back into the editor), `entries`, `count`.
 *   Render the editor's fields INSIDE <ListEntries list={flow.lists.<key>}> (the
 *   block adds „Hinzufügen“ and the entry list); „Weiter“ on that step takes a
 *   filled editor as one more entry and needs at least one entry.
 *
 *   const flow = useBestellungAufgebenFlow({
 *     steps: { hauptpaket: 1, extras: 2, allergene: 3, leihgeschirr: 4, vereinsname: 5, veranstaltungsdatum: 5, rechnung_vorname: 5, rechnung_nachname: 5, rechnung_strasse: 5, rechnung_hausnummer: 5, rechnung_plz: 5, rechnung_ort: 5, rechnung_telefon: 5, rechnung_email: 5, liefer_vorname: 5, liefer_nachname: 5, liefer_strasse: 5, liefer_hausnummer: 5, liefer_plz: 5, liefer_ort: 5, liefer_telefon: 5, liefer_email: 5, zahlungsart: 5, gericht: 6, anzahl: 6, anmerkung: 6 },
 *     items: { hauptpaket: r => ({ id: r.id, title: fieldText(r, 'bezeichnung') }) },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     <EntitySelectStep {...flow.picks.hauptpaket.select} {...flow.pick('hauptpaket')} />
 *     <EntitySelectStep {...flow.picks.extras.select} {...flow.pickMany('extras')} />
 *     <EntitySelectStep {...flow.picks.allergene.select} {...flow.pickMany('allergene')} />
 *     <EntitySelectStep {...flow.picks.leihgeschirr.select} {...flow.pickMany('leihgeschirr')} />
 *     <Bound form={flow.forms.bestellungen} name="vereinsname" />
 *     <Bound form={flow.forms.bestellungen} name="veranstaltungsdatum" />
 *     <Bound form={flow.forms.bestellungen} name="rechnung_vorname" />
 *     <Bound form={flow.forms.bestellungen} name="rechnung_nachname" />
 *     <Bound form={flow.forms.bestellungen} name="rechnung_strasse" />
 *     <Bound form={flow.forms.bestellungen} name="rechnung_hausnummer" />
 *     <Bound form={flow.forms.bestellungen} name="rechnung_plz" />
 *     <Bound form={flow.forms.bestellungen} name="rechnung_ort" />
 *     <Bound form={flow.forms.bestellungen} name="rechnung_telefon" />
 *     <Bound form={flow.forms.bestellungen} name="rechnung_email" />
 *     <Bound form={flow.forms.bestellungen} name="liefer_vorname" />
 *     <Bound form={flow.forms.bestellungen} name="liefer_nachname" />
 *     <Bound form={flow.forms.bestellungen} name="liefer_strasse" />
 *     <Bound form={flow.forms.bestellungen} name="liefer_hausnummer" />
 *     <Bound form={flow.forms.bestellungen} name="liefer_plz" />
 *     <Bound form={flow.forms.bestellungen} name="liefer_ort" />
 *     <Bound form={flow.forms.bestellungen} name="liefer_telefon" />
 *     <Bound form={flow.forms.bestellungen} name="liefer_email" />
 *     <Bound form={flow.forms.bestellungen} name="zahlungsart" />
 *     <ListEntries list={flow.lists.bestellpositionen}><Bound form={flow.forms.bestellpositionen} name="gericht" /><Bound form={flow.forms.bestellpositionen} name="anzahl" /><Bound form={flow.forms.bestellpositionen} name="anmerkung" /></ListEntries>
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} />}
 *   </IntentWizardShell>
 */
import { useEffect, useRef, useState } from 'react';
import { readJourneyExtra, writeJourneyExtra } from '@/lib/journey/draft';
import { DOOR_PARENTS, nounOne } from '@/config/plan';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import {
  useStepForm, useJourneySubmit, useRecordSearch,
  fieldText, fieldLookup, fieldLookups, fieldNumber, fieldDate, fieldRef,
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep, type PlanContext, type SummaryItem,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { readOnly } from '@/lib/journey/port';
import { pickHint, whereSentence, type PickWhere } from '@/lib/journey/policy';
import { labelOf, optionsOf, type EntityKey } from '@/lib/journey/rules';
import { entityLabel } from '@/lib/journey/rules';

export type BestellungAufgebenFieldKey = 'allergene' | 'anmerkung' | 'anzahl' | 'extras' | 'gericht' | 'hauptpaket' | 'leihgeschirr' | 'liefer_email' | 'liefer_hausnummer' | 'liefer_nachname' | 'liefer_ort' | 'liefer_plz' | 'liefer_strasse' | 'liefer_telefon' | 'liefer_vorname' | 'rechnung_email' | 'rechnung_hausnummer' | 'rechnung_nachname' | 'rechnung_ort' | 'rechnung_plz' | 'rechnung_strasse' | 'rechnung_telefon' | 'rechnung_vorname' | 'veranstaltungsdatum' | 'vereinsname' | 'zahlungsart';

export interface BestellungAufgebenForms {
  bestellungen: StepForm<'bestellungen'>;
  bestellpositionen: StepForm<'bestellpositionen'>;
}

// Alias so the option generics stay readable.
type Key = BestellungAufgebenFieldKey;

export interface BestellungAufgebenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** How a search hit reads — the card's title/subtitle/status per pick. */
  items?: {
    hauptpaket?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    extras?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    allergene?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    leihgeschirr?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
  };
  /** A page-side narrowing per pick, on top of the plan's filter (J-3): the
   *  questions of the picked event, the open ones — `r => fieldRef(r, 'veranstaltung') === eventId`. */
  where?: {
    hauptpaket?: (record: JourneyRecord) => boolean;
    extras?: (record: JourneyRecord) => boolean;
    allergene?: (record: JourneyRecord) => boolean;
    leihgeschirr?: (record: JourneyRecord) => boolean;
  };
  /** The plan's checks BEFORE the write (custom-block spec, step 2: they had no way into the send — the page may
   *  not call useJourneySubmit next to its hook): fresh reads, the sentence that refuses, or null. */
  check?: (ctx: PlanContext) => Promise<string | null | undefined> | string | null | undefined;
}

/** One entry of a list the flow creates several records from (`flow.lists.<key>`). */
export interface ListEntry { id: string; values: FormValues; labels: Record<string, string>; rows: SummaryItem[] }

const DEFAULT_STEPS: Record<string, number> = {"allergene": 3, "anmerkung": 6, "anzahl": 6, "extras": 2, "gericht": 6, "hauptpaket": 1, "leihgeschirr": 4, "liefer_email": 5, "liefer_hausnummer": 5, "liefer_nachname": 5, "liefer_ort": 5, "liefer_plz": 5, "liefer_strasse": 5, "liefer_telefon": 5, "liefer_vorname": 5, "rechnung_email": 5, "rechnung_hausnummer": 5, "rechnung_nachname": 5, "rechnung_ort": 5, "rechnung_plz": 5, "rechnung_strasse": 5, "rechnung_telefon": 5, "rechnung_vorname": 5, "veranstaltungsdatum": 5, "vereinsname": 5, "zahlungsart": 5};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const BESTELLUNGAUFGEBEN_REVIEW_STEP = 7;

function fromPick<T>(pick: { recordOf(id: string): JourneyRecord | undefined }, form: StepForm, field: string, read: (r: JourneyRecord) => T): T | undefined {
  const id = form.get(field);
  const rec = typeof id === 'string' && id ? pick.recordOf(id) : undefined;
  return rec ? read(rec) : undefined;
}
// local calendar day — the ISO-string of a Date is UTC and flips the date in the evening (J-7)
function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Returns T, not Partial<T>: a Record's index signature is already "maybe
// absent", and Partial<Record<string, string>> does not assign to the
// Record<string, string> useStepForm wants (tsc, live 23.09.2026 — eight
// errors, one per hook, caught only in the sandbox build).
function only<T extends Record<string, unknown>>(obj: T | undefined, keys: string[]): T | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out as T;
}

function hasValues(form: StepForm): boolean {
  return form.keys.some(k => !isEmptyValue(form.values[k]));
}

export function useBestellungAufgebenFlow(options: BestellungAufgebenFlowOptions = {}) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const bestellungen = useStepForm('bestellungen', {
    fields: ["vereinsname", "veranstaltungsdatum", "hauptpaket", "extras", "rechnung_vorname", "rechnung_nachname", "rechnung_strasse", "rechnung_hausnummer", "rechnung_plz", "rechnung_ort", "rechnung_telefon", "rechnung_email", "liefer_vorname", "liefer_nachname", "liefer_strasse", "liefer_hausnummer", "liefer_plz", "liefer_ort", "liefer_telefon", "liefer_email", "zahlungsart"],
    steps: only(steps, ["vereinsname", "veranstaltungsdatum", "hauptpaket", "extras", "rechnung_vorname", "rechnung_nachname", "rechnung_strasse", "rechnung_hausnummer", "rechnung_plz", "rechnung_ort", "rechnung_telefon", "rechnung_email", "liefer_vorname", "liefer_nachname", "liefer_strasse", "liefer_hausnummer", "liefer_plz", "liefer_ort", "liefer_telefon", "liefer_email", "zahlungsart"]) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, ["vereinsname", "veranstaltungsdatum", "hauptpaket", "extras", "rechnung_vorname", "rechnung_nachname", "rechnung_strasse", "rechnung_hausnummer", "rechnung_plz", "rechnung_ort", "rechnung_telefon", "rechnung_email", "liefer_vorname", "liefer_nachname", "liefer_strasse", "liefer_hausnummer", "liefer_plz", "liefer_ort", "liefer_telefon", "liefer_email", "zahlungsart"]),
    messages: only(options.messages as Record<string, string> | undefined, ["vereinsname", "veranstaltungsdatum", "hauptpaket", "extras", "rechnung_vorname", "rechnung_nachname", "rechnung_strasse", "rechnung_hausnummer", "rechnung_plz", "rechnung_ort", "rechnung_telefon", "rechnung_email", "liefer_vorname", "liefer_nachname", "liefer_strasse", "liefer_hausnummer", "liefer_plz", "liefer_ort", "liefer_telefon", "liefer_email", "zahlungsart"]),
  });
  const bestellpositionen = useStepForm('bestellpositionen', {
    fields: ["gericht", "anzahl", "allergene", "leihgeschirr", "anmerkung"],
    steps: only(steps, ["gericht", "anzahl", "allergene", "leihgeschirr", "anmerkung"]) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, ["gericht", "anzahl", "allergene", "leihgeschirr", "anmerkung"]),
    messages: only(options.messages as Record<string, string> | undefined, ["gericht", "anzahl", "allergene", "leihgeschirr", "anmerkung"]),
  });
  const [bestellpositionenEntries, setBestellpositionenEntries] = useState<ListEntry[]>(() => readJourneyExtra<ListEntry[]>('bestellung-aufgeben', 'list:bestellpositionen') ?? []);
  useEffect(() => { writeJourneyExtra('bestellung-aufgeben', 'list:bestellpositionen', bestellpositionenEntries.length ? bestellpositionenEntries : null); }, [bestellpositionenEntries]);
  const forms: BestellungAufgebenForms = { bestellungen, bestellpositionen };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [bestellungen];
  const allForms: StepForm[] = [bestellungen, bestellpositionen];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  const searches = {
    hauptpaket: useRecordSearch(servicePort, 'pakete', withPickPolicy('hauptpaket', {
      searchFields: ["bezeichnung", "beschreibung"] as never,
      where: options.where?.hauptpaket,
      toItem: options.items?.hauptpaket as never,
      claim: 'bestellungen.hauptpaket',
    })),
    extras: useRecordSearch(servicePort, 'pakete', withPickPolicy('extras', {
      searchFields: ["bezeichnung", "beschreibung"] as never,
      where: options.where?.extras,
      toItem: options.items?.extras as never,
      claim: 'bestellungen.extras',
    })),
    allergene: useRecordSearch(servicePort, 'allergene', withPickPolicy('allergene', {
      searchFields: ["bezeichnung", "kurzbeschreibung"] as never,
      where: options.where?.allergene,
      toItem: options.items?.allergene as never,
      claim: 'bestellpositionen.allergene',
    })),
    leihgeschirr: useRecordSearch(servicePort, 'leihgeschirr', withPickPolicy('leihgeschirr', {
      searchFields: ["bezeichnung"] as never,
      where: options.where?.leihgeschirr,
      toItem: options.items?.leihgeschirr as never,
      claim: 'bestellpositionen.leihgeschirr',
    })),
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  // what the person sees under the search field: the rule that narrows the
  // pick (the owner's, else the plan's) — and the link that changes it
  const hintFor = (key: string, entity: EntityKey, planned: PickWhere | null) => pickHint(key, planned,
    w => whereSentence(w, f => labelOf(entity, f), (f, v) => optionsOf(entity, f).find(o => o.key === String(v))?.label ?? String(v)),
    `#/verwaltung/anwendung?line=intent:bestellung-aufgeben:read:${entity}`);
  // a fixed value the flow sets itself, as a review row with the link that changes it
  const setting = (entity: EntityKey, field: string, value: unknown): SummaryItem => ({
    key: `setting:${entity}.${field}`, label: labelOf(entity, field),
    value: optionsOf(entity, field).find(o => o.key === String(value))?.label ?? String(value ?? ''),
    href: `#/verwaltung/anwendung?line=intent:bestellung-aufgeben:write:${entity}.${field}`,
  });
  const picks = {
    hauptpaket: { ...searches.hauptpaket, select: { ...searches.hauptpaket.select, create: false as boolean, hint: hintFor('hauptpaket', 'pakete', null as PickWhere | null) } },
    extras: { ...searches.extras, select: { ...searches.extras.select, create: false as boolean, hint: hintFor('extras', 'pakete', null as PickWhere | null) } },
    allergene: { ...searches.allergene, select: { ...searches.allergene.select, create: false as boolean, hint: hintFor('allergene', 'allergene', null as PickWhere | null) } },
    leihgeschirr: { ...searches.leihgeschirr, select: { ...searches.leihgeschirr.select, create: false as boolean, hint: hintFor('leihgeschirr', 'leihgeschirr', null as PickWhere | null) } },
  };

  // Lists — several records of one entity in one run („ein paar Termine“): the
  // editor form takes one entry at a time, `add()` validates it and puts it on
  // the list, the plan creates one record per entry (02.11.2026: the wish said
  // several, the flow made exactly one and nobody reported the difference)
  const lists = {
    bestellpositionen: {
      entries: bestellpositionenEntries,
      count: bestellpositionenEntries.length,
      label: nounOne('bestellpositionen', entityLabel('bestellpositionen')),
      /** Validates the editor and takes its values as one more `bestellpositionen`; false when a required field is empty. */
      add: (): boolean => {
        if (!bestellpositionen.validate()) return false;
        const rows = bestellpositionen.summary().filter(r => r.value !== '—');
        const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        // the snapshot is taken HERE, never inside the updater: React may run the updater in the
        // next render, after reset() below emptied the editor — and payload() reads the latest
        // values (EF-38), so every entry arrived without its dates (EF-41, Doodle KB 5)
        const values = bestellpositionen.payload();
        const labels = { ...bestellpositionen.labels };
        setBestellpositionenEntries(list => [...list, { id, values, labels, rows }]);
        bestellpositionen.reset();
        return true;
      },
      remove: (id: string) => setBestellpositionenEntries(list => list.filter(e => e.id !== id)),
      /** Takes an entry back into the editor to change it. */
      edit: (id: string) => {
        const e = bestellpositionenEntries.find(x => x.id === id);
        if (!e) return;
        setBestellpositionenEntries(list => list.filter(x => x.id !== id));
        bestellpositionen.reset(e.values, e.labels);
      },
    },
  };
  const plan: PlanStep[] = [
    {
      key: 'bestellungen', entity: 'bestellungen', form: bestellungen, label: nounOne('bestellungen', entityLabel('bestellungen')), primary: true,
      values: (): FormValues => ({
        zahlungsstatus: policyFixedValue('bestellungen', 'zahlungsstatus') ?? "offen",
      }),

      // the review shows what this step sets itself — changeable on „Deine Anwendung“, not here
      settings: () => [setting('bestellungen', 'zahlungsstatus', policyFixedValue('bestellungen', 'zahlungsstatus') ?? "offen")],

      // the planner's assumptions that first act here — shown once with „Passt“ / „ändern“
      notices: () => [{"assumed": "laufende Zahl", "id": "bestellnummer-format", "question": "Welches Format hat die Bestellnummer?"}, {"assumed": "keine Mindestzahl", "id": "positionen-je-bestellung", "question": "Gibt es eine Mindestzahl an Gerichten?"}],
    },
    ...bestellpositionenEntries.map((entry, i) => ({
      key: `bestellpositionen:${entry.id}`, entity: 'bestellpositionen', label: `${nounOne('bestellpositionen', entityLabel('bestellpositionen'))} ${i + 1}`,
      needs: ['bestellungen'],
      link: { bestellung: 'bestellungen' },
      values: (): FormValues => ({
        ...entry.values,
      }),
      // the review lists every entry („1. Termin: …“); „Ändern“ leads back to the list's step
      review: () => entry.rows.map(r => ({ ...r, key: `bestellpositionen:${entry.id}:${r.key}`, label: `${i + 1}. ${r.label}`, step: steps[r.key] })),
    } as PlanStep)),
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'bestellung-aufgeben', ...(options.check ? { check: options.check } : {}), onSuccess: (r) => {
    // EF-51: a created or changed parent record keeps its pair of doors in step (made, closed, reopened)
    for (const [k, rec] of Object.entries(r.records)) {
      const ent = plan.find(s => s.key === k)?.entity;
      if (ent && Object.values(DOOR_PARENTS).some(d => d.entity === ent)) void syncDoorsAfterWrite(ent, rec.id, rec.fields);
    }
  } });

  // A typed field the plan prefills from the picked record (`user:from_pick`),
  // still the person's to change: filled once, only while empty (PV-12)
  const prefillFrom = (pickKey: string, rec: JourneyRecord) => {
    void pickKey; void rec;
  };

  // Opened with `?<field>=<value>` for a field this flow asks — a dashboard
  // link that pre-picks the event, a form that hands the question on (J-2):
  // a typed field takes the value while it is empty (a draft wins), a pick
  // loads the record, takes it into the pick and selects it WITH its name.
  // `initial` with a bare record id gets its name the same way.
  const [linkedParams] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? ''));
  useEffect(() => {
    let on = true;
    const coerce = (form: StepForm, key: string, raw: string): unknown => {
      const kind = form.rules[key]?.kind;
      if (kind === 'number') { const n = Number(raw); return Number.isFinite(n) ? n : raw; }
      if (kind === 'bool') return raw === 'true' || raw === '1' || raw === 'ja';
      return raw;
    };
    { const v = linkedParams.get('vereinsname'); if (v !== null && isEmptyValue(bestellungen.get('vereinsname'))) (bestellungen.set as (k: string, v: unknown) => void)('vereinsname', coerce(bestellungen, 'vereinsname', v)); }
    { const v = linkedParams.get('veranstaltungsdatum'); if (v !== null && isEmptyValue(bestellungen.get('veranstaltungsdatum'))) (bestellungen.set as (k: string, v: unknown) => void)('veranstaltungsdatum', coerce(bestellungen, 'veranstaltungsdatum', v)); }
    { const v = linkedParams.get('rechnung_vorname'); if (v !== null && isEmptyValue(bestellungen.get('rechnung_vorname'))) (bestellungen.set as (k: string, v: unknown) => void)('rechnung_vorname', coerce(bestellungen, 'rechnung_vorname', v)); }
    { const v = linkedParams.get('rechnung_nachname'); if (v !== null && isEmptyValue(bestellungen.get('rechnung_nachname'))) (bestellungen.set as (k: string, v: unknown) => void)('rechnung_nachname', coerce(bestellungen, 'rechnung_nachname', v)); }
    { const v = linkedParams.get('rechnung_strasse'); if (v !== null && isEmptyValue(bestellungen.get('rechnung_strasse'))) (bestellungen.set as (k: string, v: unknown) => void)('rechnung_strasse', coerce(bestellungen, 'rechnung_strasse', v)); }
    { const v = linkedParams.get('rechnung_hausnummer'); if (v !== null && isEmptyValue(bestellungen.get('rechnung_hausnummer'))) (bestellungen.set as (k: string, v: unknown) => void)('rechnung_hausnummer', coerce(bestellungen, 'rechnung_hausnummer', v)); }
    { const v = linkedParams.get('rechnung_plz'); if (v !== null && isEmptyValue(bestellungen.get('rechnung_plz'))) (bestellungen.set as (k: string, v: unknown) => void)('rechnung_plz', coerce(bestellungen, 'rechnung_plz', v)); }
    { const v = linkedParams.get('rechnung_ort'); if (v !== null && isEmptyValue(bestellungen.get('rechnung_ort'))) (bestellungen.set as (k: string, v: unknown) => void)('rechnung_ort', coerce(bestellungen, 'rechnung_ort', v)); }
    { const v = linkedParams.get('rechnung_telefon'); if (v !== null && isEmptyValue(bestellungen.get('rechnung_telefon'))) (bestellungen.set as (k: string, v: unknown) => void)('rechnung_telefon', coerce(bestellungen, 'rechnung_telefon', v)); }
    { const v = linkedParams.get('rechnung_email'); if (v !== null && isEmptyValue(bestellungen.get('rechnung_email'))) (bestellungen.set as (k: string, v: unknown) => void)('rechnung_email', coerce(bestellungen, 'rechnung_email', v)); }
    { const v = linkedParams.get('liefer_vorname'); if (v !== null && isEmptyValue(bestellungen.get('liefer_vorname'))) (bestellungen.set as (k: string, v: unknown) => void)('liefer_vorname', coerce(bestellungen, 'liefer_vorname', v)); }
    { const v = linkedParams.get('liefer_nachname'); if (v !== null && isEmptyValue(bestellungen.get('liefer_nachname'))) (bestellungen.set as (k: string, v: unknown) => void)('liefer_nachname', coerce(bestellungen, 'liefer_nachname', v)); }
    { const v = linkedParams.get('liefer_strasse'); if (v !== null && isEmptyValue(bestellungen.get('liefer_strasse'))) (bestellungen.set as (k: string, v: unknown) => void)('liefer_strasse', coerce(bestellungen, 'liefer_strasse', v)); }
    { const v = linkedParams.get('liefer_hausnummer'); if (v !== null && isEmptyValue(bestellungen.get('liefer_hausnummer'))) (bestellungen.set as (k: string, v: unknown) => void)('liefer_hausnummer', coerce(bestellungen, 'liefer_hausnummer', v)); }
    { const v = linkedParams.get('liefer_plz'); if (v !== null && isEmptyValue(bestellungen.get('liefer_plz'))) (bestellungen.set as (k: string, v: unknown) => void)('liefer_plz', coerce(bestellungen, 'liefer_plz', v)); }
    { const v = linkedParams.get('liefer_ort'); if (v !== null && isEmptyValue(bestellungen.get('liefer_ort'))) (bestellungen.set as (k: string, v: unknown) => void)('liefer_ort', coerce(bestellungen, 'liefer_ort', v)); }
    { const v = linkedParams.get('liefer_telefon'); if (v !== null && isEmptyValue(bestellungen.get('liefer_telefon'))) (bestellungen.set as (k: string, v: unknown) => void)('liefer_telefon', coerce(bestellungen, 'liefer_telefon', v)); }
    { const v = linkedParams.get('liefer_email'); if (v !== null && isEmptyValue(bestellungen.get('liefer_email'))) (bestellungen.set as (k: string, v: unknown) => void)('liefer_email', coerce(bestellungen, 'liefer_email', v)); }
    { const v = linkedParams.get('zahlungsart'); if (v !== null && isEmptyValue(bestellungen.get('zahlungsart'))) (bestellungen.set as (k: string, v: unknown) => void)('zahlungsart', coerce(bestellungen, 'zahlungsart', v)); }
    {
      const cur = forms.bestellungen.get('hauptpaket');
      const fromLink = linkedParams.get('hauptpaket');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.bestellungen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('pakete', id).then(rec => {
        if (!on || !rec) return;
        picks.hauptpaket.adopt(rec);
        const name = picks.hauptpaket.labelOf(rec.id) ?? rec.id;
        (forms.bestellungen.set as (k: string, v: unknown, l?: string) => void)('hauptpaket', rec.id, name);
        prefillFrom('hauptpaket', rec);
      }).catch(() => undefined);
    }
    {
      const cur = forms.bestellungen.get('extras');
      const fromLink = linkedParams.get('extras');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.bestellungen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('pakete', id).then(rec => {
        if (!on || !rec) return;
        picks.extras.adopt(rec);
        const name = picks.extras.labelOf(rec.id) ?? rec.id;
        forms.bestellungen.remember(rec.id, name);
        (forms.bestellungen.set as (k: string, v: unknown, l?: string) => void)('extras', [rec.id], name);
      }).catch(() => undefined);
    }
    {
      const cur = forms.bestellpositionen.get('allergene');
      const fromLink = linkedParams.get('allergene');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.bestellpositionen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('allergene', id).then(rec => {
        if (!on || !rec) return;
        picks.allergene.adopt(rec);
        const name = picks.allergene.labelOf(rec.id) ?? rec.id;
        forms.bestellpositionen.remember(rec.id, name);
        (forms.bestellpositionen.set as (k: string, v: unknown, l?: string) => void)('allergene', [rec.id], name);
      }).catch(() => undefined);
    }
    {
      const cur = forms.bestellpositionen.get('leihgeschirr');
      const fromLink = linkedParams.get('leihgeschirr');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.bestellpositionen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('leihgeschirr', id).then(rec => {
        if (!on || !rec) return;
        picks.leihgeschirr.adopt(rec);
        const name = picks.leihgeschirr.labelOf(rec.id) ?? rec.id;
        forms.bestellpositionen.remember(rec.id, name);
        (forms.bestellpositionen.set as (k: string, v: unknown, l?: string) => void)('leihgeschirr', [rec.id], name);
      }).catch(() => undefined);
    }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: BestellungAufgebenFieldKey) => {
    const owner = allForms.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined; recordOf?(id: string): JourneyRecord | undefined }>)[field];
    return {
      selectedId: (typeof owner.get(field) === 'string' ? (owner.get(field) as string) : null) || null,
      // `field as never` collapsed the conditional SetArgs<E, never> to never and
      // no argument was assignable any more (tsc, live 23.09.2026); widen `set`
      // itself instead — the label stays a required third argument.
      onSelect: (id: string) => {
        (owner.set as (k: string, v: unknown, l?: string) => void)(field, id, search?.labelOf(id));
        const rec = search?.recordOf?.(id);
        if (rec) prefillFrom(field, rec);
      },
    };
  };
  /** Props for a multi-record pick step: {...flow.picks.x.select} {...flow.pickMany('x')} */
  const pickMany = (field: BestellungAufgebenFieldKey) => {
    const owner = allForms.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)))    // the list's step: a filled editor is taken as one more entry; at least one entry is needed
    && (steps['gericht'] !== n || (hasValues(bestellpositionen) ? lists.bestellpositionen.add() : bestellpositionenEntries.length > 0 || bestellpositionen.validate()));
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); bestellpositionen.reset(); setBestellpositionenEntries([]); };

  return {
    slug: 'bestellung-aufgeben' as const,
    draftKey: 'bestellung-aufgeben' as const,    entity: 'bestellungen' as const,
    form: bestellungen,
    forms, formList, picks, submit, steps, lists,    reviewStep: BESTELLUNGAUFGEBEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type BestellungAufgebenFlow = ReturnType<typeof useBestellungAufgebenFlow>;
