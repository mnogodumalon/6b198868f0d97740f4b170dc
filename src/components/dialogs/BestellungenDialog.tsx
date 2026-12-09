/**
 * BestellungenDialog — pre-generated create/edit dialog for Bestellungen.
 *
 * Props: open, onClose, onSubmit(fields) => Promise<void>, defaultValues?,
 * recordId? (pass when EDITING — enables the attachments section),
 * paketeList (full hook array — resolves the Pakete applookup),
 * enablePhotoScan?, enablePhotoLocation?.
 *
 * defaultValues is SHAPE-TOLERANT and its prop type is the EXPORTED
 * BestellungenDialogDefaults — NOT the entity field type: lookup fields accept
 * the bare KEY string (or LookupValue), applookup fields the bare record id
 * (or record URL); the dialog normalizes. Type prefill STATE with the export:
 *  ❌ useState<Partial<Bestellungen['fields']>>({ … })   // LookupValue fields reject string prefills (TS2322)
 *  ✓ useState<BestellungenDialogDefaults | undefined>(undefined)
 */
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { Bestellungen, Pakete, LookupValue, CreateBestellungen } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { extractRecordId, createRecordUrl, cleanFieldsForApi, extractRecordIds, getUserProfile, LivingAppsService } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ComputedContext } from '@/config/form-enhancements/types';
import { applyFieldOrder, flattenFieldOrder, applyDefaults, evalComputed, numberInputProps, clampNumberValue, classifyComputed, extractApplookupRefs, mergeApplookupRefs, resolveApplookupRef, dialogLabel, dropHidden } from '@/config/form-enhancements/types';
import { formEnhancements, computedDeps, computedApplookupRefs } from '@/config/form-enhancements/Bestellungen';
import { AttachmentsSection } from '@/components/AttachmentsSection';
import { requiredMessage } from '@/lib/journey/messages';
import { displayNameOf } from '@/lib/journey/rules';
import { t, appLabel, fieldLabel, lookupLabel, localeTag, CURRENCY } from '@/i18n';
import { Textarea } from '@/components/ui/textarea';
import { Combobox, MultiCombobox } from '@/components/Combobox';
import { PaketeDialog } from '@/components/dialogs/PaketeDialog';
import { DatePicker } from '@/components/DatePicker';
import { Checkbox } from '@/components/ui/checkbox';
import { IconAlertCircle, IconCamera, IconChevronDown, IconCircleCheck, IconClipboard, IconFileText, IconLoader2, IconPhotoPlus, IconSparkles, IconUpload, IconX } from '@tabler/icons-react';
import { fileToDataUri, extractFromInput, extractPhotoMeta, reverseGeocode } from '@/lib/ai';
import { lookupKey } from '@/lib/formatters';

/** Widened prefill type for BestellungenDialog.defaultValues — see file header. */
export type BestellungenDialogDefaults = Omit<Bestellungen['fields'], 'zahlungsart' | 'zahlungsstatus'> & {
    zahlungsart?: LookupValue | string;
    zahlungsstatus?: LookupValue | string;
  };

interface BestellungenDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (fields: Bestellungen['fields']) => Promise<void>;
  /** SHAPE-TOLERANT: lookup fields accept the bare key (string) or the
   *  LookupValue object; applookup fields the bare record id or the full
   *  record URL — the dialog normalizes both. */
  defaultValues?: BestellungenDialogDefaults;
  /** Record id when editing — enables the attachments section. Omit on create. */
  recordId?: string;
  paketeList: Pakete[];
  enablePhotoScan?: boolean;
  enablePhotoLocation?: boolean;
}

// defaultValues are SHAPE-TOLERANT: the dialog resolves bare lookup keys via
// its own options and bare record ids via the field's target app — consumers
// never carry the LookupValue/record-URL shape in their head.
const NORMALIZE_LOOKUPS: Record<string, readonly { key: string; label: string }[]> = {
  zahlungsart: LOOKUP_OPTIONS['bestellungen']?.['zahlungsart'] ?? [],
  zahlungsstatus: LOOKUP_OPTIONS['bestellungen']?.['zahlungsstatus'] ?? [],
};
const NORMALIZE_APPLOOKUPS: Record<string, string> = {
  hauptpaket: APP_IDS.PAKETE,
  extras: APP_IDS.PAKETE,
};
function normalizeDefaults(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...values };
  for (const [k, opts] of Object.entries(NORMALIZE_LOOKUPS)) {
    const v = out[k];
    if (typeof v === 'string') out[k] = opts.find(o => o.key === v) ?? { key: v, label: v };
    else if (Array.isArray(v)) out[k] = v.map(x => (typeof x === 'string' ? opts.find(o => o.key === x) ?? { key: x, label: x } : x));
  }
  for (const [k, appId] of Object.entries(NORMALIZE_APPLOOKUPS)) {
    const v = out[k];
    if (typeof v === 'string' && v !== '' && !v.startsWith('http')) out[k] = createRecordUrl(appId, v);
    else if (Array.isArray(v)) out[k] = v.map(x => (typeof x === 'string' && x !== '' && !x.startsWith('http') ? createRecordUrl(appId, x) : x));
  }
  return out;
}

export function BestellungenDialog({ open, onClose, onSubmit, defaultValues, recordId, paketeList, enablePhotoScan = true, enablePhotoLocation = true }: BestellungenDialogProps) {
  const [fields, setFields] = useState<Partial<Bestellungen['fields']>>({});
  const [saving, setSaving] = useState(false);
  const normalizedDefaults = useMemo<Record<string, unknown> | undefined>(
    () => (defaultValues ? normalizeDefaults(defaultValues as Record<string, unknown>) : undefined),
    [defaultValues],
  );
  // Dirty-tracking: in edit-mode the Speichern button is disabled until the
  // user actually changes something. JSON.stringify is good enough for our
  // fields (plain values + LookupValue objects + string arrays).
  const isDirty = useMemo(() => {
    if (!normalizedDefaults) return true;  // create-mode: always allow submit
    try {
      return JSON.stringify(fields) !== JSON.stringify(normalizedDefaults);
    } catch {
      return true;
    }
  }, [fields, normalizedDefaults]);
  // Inline-Create state for "Pakete" target. The dropdown's
  // "+ Neuer …" option opens a sub-dialog; on submit we POST, add the new
  // record to the local `extraPakete` list, and select it in
  // the originating Combobox via the captured `createPaketeField`.
  const [createPaketeOpen, setCreatePaketeOpen] = useState(false);
  const [createPaketeInitial, setCreatePaketeInitial] = useState('');
  const [createPaketeField, setCreatePaketeField] = useState<string>('');
  const [extraPakete, setExtraPakete] = useState< Pakete[]>([]);
  const paketeListAll = useMemo(
    () => [...paketeList, ...extraPakete],
    [paketeList, extraPakete],
  );
  function openCreatePakete(fieldKey: string, q: string) {
    setCreatePaketeField(fieldKey);
    setCreatePaketeInitial(q);
    setCreatePaketeOpen(true);
  }
  // Fields the plan assigns to a tool (empty without a plan).
  const SYSTEM_ASSIGNED: string[] = ["bestellnummer"];
  const PLAN_CREATE_PRESETS: Partial<CreateBestellungen> = {"zahlungsstatus": "offen"};
  const [showErrors, setShowErrors] = useState(false);
  const REQUIRED_FIELDS = ['vereinsname', 'veranstaltungsdatum', 'hauptpaket', 'rechnung_vorname', 'rechnung_nachname', 'rechnung_strasse', 'rechnung_hausnummer', 'rechnung_plz', 'rechnung_ort', 'rechnung_telefon', 'rechnung_email', 'liefer_vorname', 'liefer_nachname', 'liefer_strasse', 'liefer_hausnummer', 'liefer_plz', 'liefer_ort', 'liefer_telefon', 'liefer_email', 'zahlungsart'] as const;
  const missingRequired = REQUIRED_FIELDS.filter(k => {
    const v = (fields as Record<string, unknown>)[k];
    return v == null || v === '' || (Array.isArray(v) && v.length === 0);
  });
  const [aiOpen, setAiOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanSuccess, setScanSuccess] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [usePersonalInfo, setUsePersonalInfo] = useState(() => {
    try { return localStorage.getItem('ai-use-personal-info') === 'true'; } catch { return false; }
  });
  const [showProfileInfo, setShowProfileInfo] = useState(false);
  const [profileData, setProfileData] = useState<Record<string, unknown> | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [aiText, setAiText] = useState('');

  // Computed-field plumbing. Pure no-op when formEnhancements.computed is {}.
  // The number renderer uses computedValues only as a fallback when the user
  // hasn't typed anything — clearing the input always restores the computation.
  // computedContext exposes applookup list props so { kind: 'applookup', ... }
  // operands can resolve to numeric fields on the target record.
  const computedContext = useMemo<ComputedContext>(() => ({
    lookupLists: {
      'hauptpaket': paketeList,
      'extras': paketeList,
    },
  }), [paketeList, paketeList, ]);
  const computedValues = useMemo<Record<string, number | null>>(() => {
    let out: Record<string, number | null> = {};
    const entries = Object.entries(formEnhancements.computed);
    for (let i = 0; i < 5; i++) {
      const merged: Record<string, unknown> = { ...(fields as Record<string, unknown>) };
      for (const [k, v] of Object.entries(out)) {
        if (v === null) continue;
        const cur = merged[k];
        if (cur === undefined || cur === null || cur === '') merged[k] = v;
      }
      const next: Record<string, number | null> = {};
      let changed = false;
      for (const [key, spec] of entries) {
        const v = evalComputed(spec, merged, computedContext);
        next[key] = v;
        if (v !== out[key]) changed = true;
      }
      out = next;
      if (!changed) break;
    }
    return out;
  }, [fields, computedContext]);

  useEffect(() => {
    if (open) {
      setFields(applyDefaults({ ...(recordId ? {} : normalizeDefaults(PLAN_CREATE_PRESETS)), ...(normalizedDefaults ?? {}) }, formEnhancements.defaults) as Partial<Bestellungen['fields']>);
      setPreview(null);
      setScanSuccess(false);
      setAiText('');
      setSubmitError(null);
    }
  }, [open, normalizedDefaults]);
  useEffect(() => {
    try { localStorage.setItem('ai-use-personal-info', String(usePersonalInfo)); } catch {}
  }, [usePersonalInfo]);
  async function handleShowProfileInfo() {
    if (showProfileInfo) { setShowProfileInfo(false); return; }
    setProfileLoading(true);
    try {
      const p = await getUserProfile();
      setProfileData(p);
    } catch {
      setProfileData(null);
    } finally {
      setProfileLoading(false);
      setShowProfileInfo(true);
    }
  }

  // Submit errors surface IN the dialog (it is modal — a banner in the page
  // body would be hidden behind it). A consumer onSubmit that THROWS (the
  // documented "throw to prevent closing" validation pattern) lands here:
  // the dialog stays open, nothing is saved, the message is visible.
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (missingRequired.length > 0) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSubmitError(null);
    try {
      // Fill empty number slots from computed values; user-typed values always win.
      // CRITICAL: only backend-mapped keys may be backfilled. Virtual computeds
      // (sub-agent invents `_netto`, `_bestellung_gesamtbetrag` etc. for the
      // "Berechnungen" display) have no backend counterpart — writing them
      // triggers a 422 from the Living-Apps API ("field does not exist").
      const merged = { ...fields };
      for (const [key, val] of Object.entries(computedValues)) {
        if (val === null) continue;
        if (!backendFieldSet.has(key)) continue;
        const cur = (merged as Record<string, unknown>)[key];
        if (cur === undefined || cur === null || cur === '') {
          (merged as Record<string, unknown>)[key] = val;
        }
      }
      const clean = cleanFieldsForApi(merged, 'bestellungen');
      await onSubmit(clean as Bestellungen['fields']);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error && err.message ? err.message : t('submit_error'));
    } finally {
      setSaving(false);
    }
  }

  async function handleAiExtract(file?: File) {
    if (!file && !aiText.trim()) return;
    setScanning(true);
    setScanSuccess(false);
    try {
      let uri: string | undefined;
      let gps: { latitude: number; longitude: number } | null = null;
      let geoAddr = '';
      const parts: string[] = [];
      if (file) {
        const [dataUri, meta] = await Promise.all([fileToDataUri(file), extractPhotoMeta(file)]);
        uri = dataUri;
        if (file.type.startsWith('image/')) setPreview(uri);
        gps = enablePhotoLocation ? meta?.gps ?? null : null;
        if (gps) {
          geoAddr = await reverseGeocode(gps.latitude, gps.longitude);
          parts.push(`Location coordinates: ${gps.latitude}, ${gps.longitude}`);
          if (geoAddr) parts.push(`Reverse-geocoded address: ${geoAddr}`);
        }
        if (meta?.dateTime) {
          parts.push(`Date taken: ${meta.dateTime.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3')}`);
        }
      }
      const contextParts: string[] = [];
      if (parts.length) {
        contextParts.push(`<photo-metadata>\nThe following metadata was extracted from the photo\'s EXIF data:\n${parts.join('\n')}\n</photo-metadata>`);
      }
      contextParts.push(`<available-records field="hauptpaket" entity="Pakete">\n${JSON.stringify(paketeList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      contextParts.push(`<available-records field="extras" entity="Pakete">\n${JSON.stringify(paketeList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      if (usePersonalInfo) {
        try {
          const profile = await getUserProfile();
          contextParts.push(`<user-profile>\nThe following is the logged-in user\'s personal information. Use this to pre-fill relevant fields like name, email, address, company etc. when appropriate:\n${JSON.stringify(profile, null, 2)}\n</user-profile>`);
        } catch (err) {
          console.warn('Failed to fetch user profile:', err);
        }
      }
      const photoContext = contextParts.length ? contextParts.join('\n') : undefined;
      const schema = `{\n  "bestellnummer": string | null, // Bestellnummer\n  "vereinsname": string | null, // Name des Vereins\n  "veranstaltungsdatum": string | null, // YYYY-MM-DDTHH:MM\n  "hauptpaket": string | null, // Display name from Pakete (see <available-records>)\n  "extras": string[] | null, // Display names from Pakete, one per referenced record (see <available-records>)\n  "rechnung_vorname": string | null, // Vorname\n  "rechnung_nachname": string | null, // Nachname\n  "rechnung_strasse": string | null, // Straße\n  "rechnung_hausnummer": string | null, // Hausnummer\n  "rechnung_plz": string | null, // Postleitzahl\n  "rechnung_ort": string | null, // Ort\n  "rechnung_telefon": string | null, // Telefon\n  "rechnung_email": string | null, // E-Mail\n  "liefer_vorname": string | null, // Vorname\n  "liefer_nachname": string | null, // Nachname\n  "liefer_strasse": string | null, // Straße\n  "liefer_hausnummer": string | null, // Hausnummer\n  "liefer_plz": string | null, // Postleitzahl\n  "liefer_ort": string | null, // Ort\n  "liefer_telefon": string | null, // Telefon\n  "liefer_email": string | null, // E-Mail\n  "zahlungsart": LookupValue | null, // Zahlungsart (select one key: "karte" | "lastschrift") mapping: karte=Karte, lastschrift=Lastschrift\n  "zahlungsstatus": LookupValue | null, // Zahlungsstatus (select one key: "offen" | "bezahlt" | "fehlgeschlagen") mapping: offen=Offen, bezahlt=Bezahlt, fehlgeschlagen=Fehlgeschlagen\n}`;
      const raw = await extractFromInput<Record<string, unknown>>(schema, {
        dataUri: uri,
        userText: aiText.trim() || undefined,
        photoContext,
        intent: DIALOG_INTENT,
      });
      setFields(prev => {
        const merged = { ...prev } as Record<string, unknown>;
        function matchName(name: string, candidates: string[]): boolean {
          const n = name.toLowerCase().trim();
          return candidates.some(c => c.toLowerCase().includes(n) || n.includes(c.toLowerCase()));
        }
        const applookupKeys = new Set<string>(["hauptpaket", "extras"]);
        for (const [k, v] of Object.entries(raw)) {
          if (applookupKeys.has(k)) continue;
          if (v != null) merged[k] = v;
        }
        const hauptpaketName = raw['hauptpaket'] as string | null;
        if (hauptpaketName) {
          const hauptpaketMatch = paketeList.find(r => matchName(hauptpaketName!, [String(r.fields.bezeichnung ?? '')]));
          if (hauptpaketMatch) merged['hauptpaket'] = createRecordUrl(APP_IDS.PAKETE, hauptpaketMatch.record_id);
        }
        const extrasNames = raw['extras'];
        if (Array.isArray(extrasNames) && extrasNames.length > 0) {
          const extrasUrls = (extrasNames as unknown[])
            .map(n => paketeList.find(r => matchName(String(n), [String(r.fields.bezeichnung ?? '')])))
            .filter((r): r is NonNullable<typeof r> => Boolean(r))
            .map(r => createRecordUrl(APP_IDS.PAKETE, r.record_id));
          if (extrasUrls.length > 0) merged['extras'] = extrasUrls;
        }
        return merged as Partial<Bestellungen['fields']>;
      });
      setAiText('');
      setScanSuccess(true);
      setTimeout(() => setScanSuccess(false), 3000);
    } catch (err) {
      console.error(`${t('scan_error')}:`, err);
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setScanning(false);
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) handleAiExtract(f);
    e.target.value = '';
  }

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type.startsWith('image/') || file.type === 'application/pdf')) {
      handleAiExtract(file);
    }
  }, []);

  // EDIT is a record, not a prefill: openCreate(defaults) used to read „bearbeiten“
  // (acceptance 4, L-42) because the title keyed on defaultValues
  const DIALOG_INTENT = recordId
    ? (formEnhancements.title?.edit ?? t('edit_entity', { entity: appLabel('bestellungen') }))
    : (formEnhancements.title?.create ?? t('new_entity', { entity: appLabel('bestellungen') }));
  // the dialog's word for a field — the config may rename it (S-3)
  const labelFor = (k: string) => dialogLabel(formEnhancements, k, fieldLabel('bestellungen', k));

  const fieldBlocks: Record<string, React.ReactNode> = {
    'bestellnummer': (
      <div key="bestellnummer" className="space-y-1.5">
        <Label htmlFor="bestellnummer">{labelFor('bestellnummer')}</Label>
        <Input
          id="bestellnummer"
          placeholder="z. B. BE-2026-001"
          value={fields.bestellnummer ?? ''}
          onChange={e => setFields(f => ({ ...f, bestellnummer: e.target.value }))}
        />
      </div>
    ),
    'vereinsname': (
      <div key="vereinsname" className="space-y-1.5">
        <Label htmlFor="vereinsname">{labelFor('vereinsname')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="vereinsname"
          placeholder="z. B. SV Musterdorf"
          value={fields.vereinsname ?? ''}
          onChange={e => setFields(f => ({ ...f, vereinsname: e.target.value }))}
          required
        />
        {showErrors && !fields.vereinsname && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'vereinsname')}</p>
        )}
      </div>
    ),
    'veranstaltungsdatum': (
      <div key="veranstaltungsdatum" className="space-y-1.5">
        <Label htmlFor="veranstaltungsdatum">{labelFor('veranstaltungsdatum')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <DatePicker
          id="veranstaltungsdatum"
          placeholder="Wann findet das Fest statt?"
          mode="datetime"
          value={fields.veranstaltungsdatum ?? null}
          onChange={v => setFields(f => ({ ...f, veranstaltungsdatum: v ?? undefined }))}
          required
        />
        {showErrors && !fields.veranstaltungsdatum && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'veranstaltungsdatum')}</p>
        )}
      </div>
    ),
    'hauptpaket': (
      <div key="hauptpaket" className="space-y-1.5">
        <Label htmlFor="hauptpaket">{labelFor('hauptpaket')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Combobox
          id="hauptpaket"
          placeholder="Welches Paket?"
          items={paketeListAll.map(r => ({
            id: r.record_id,
            label: displayNameOf('pakete', r.fields as Record<string, unknown>) || r.record_id,
          }))}
          value={extractRecordId(fields.hauptpaket)}
          onChange={id => setFields(f => ({ ...f, hauptpaket: id ? createRecordUrl(APP_IDS.PAKETE, id) : undefined }))}
          onCreateNew={(q) => openCreatePakete("hauptpaket", q)}
          createLabel={t('create_in', { entity: appLabel('pakete') })}
        />
        {showErrors && !fields.hauptpaket && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'hauptpaket')}</p>
        )}
      </div>
    ),
    'extras': (
      <div key="extras" className="space-y-1.5">
        <Label htmlFor="extras">{labelFor('extras')}</Label>
        <MultiCombobox
          id="extras"
          placeholder="Welche Extras?"
          items={paketeListAll.map(r => ({
            id: r.record_id,
            label: displayNameOf('pakete', r.fields as Record<string, unknown>) || r.record_id,
          }))}
          values={extractRecordIds(fields.extras)}
          onChange={ids => setFields(f => ({ ...f, extras: ids.length ? ids.map(id => createRecordUrl(APP_IDS.PAKETE, id)) as any : undefined }))}
          onCreateNew={(q) => openCreatePakete("extras", q)}
          createLabel={t('create_in', { entity: appLabel('pakete') })}
        />
      </div>
    ),
    'rechnung_vorname': (
      <div key="rechnung_vorname" className="space-y-1.5">
        <Label htmlFor="rechnung_vorname">{labelFor('rechnung_vorname')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="rechnung_vorname"
          placeholder="z. B. Anna"
          value={fields.rechnung_vorname ?? ''}
          onChange={e => setFields(f => ({ ...f, rechnung_vorname: e.target.value }))}
          required
        />
        {showErrors && !fields.rechnung_vorname && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'rechnung_vorname')}</p>
        )}
      </div>
    ),
    'rechnung_nachname': (
      <div key="rechnung_nachname" className="space-y-1.5">
        <Label htmlFor="rechnung_nachname">{labelFor('rechnung_nachname')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="rechnung_nachname"
          placeholder="z. B. Müller"
          value={fields.rechnung_nachname ?? ''}
          onChange={e => setFields(f => ({ ...f, rechnung_nachname: e.target.value }))}
          required
        />
        {showErrors && !fields.rechnung_nachname && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'rechnung_nachname')}</p>
        )}
      </div>
    ),
    'rechnung_strasse': (
      <div key="rechnung_strasse" className="space-y-1.5">
        <Label htmlFor="rechnung_strasse">{labelFor('rechnung_strasse')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="rechnung_strasse"
          placeholder="z. B. Hauptstraße"
          value={fields.rechnung_strasse ?? ''}
          onChange={e => setFields(f => ({ ...f, rechnung_strasse: e.target.value }))}
          required
        />
        {showErrors && !fields.rechnung_strasse && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'rechnung_strasse')}</p>
        )}
      </div>
    ),
    'rechnung_hausnummer': (
      <div key="rechnung_hausnummer" className="space-y-1.5">
        <Label htmlFor="rechnung_hausnummer">{labelFor('rechnung_hausnummer')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="rechnung_hausnummer"
          placeholder="z. B. 12a"
          value={fields.rechnung_hausnummer ?? ''}
          onChange={e => setFields(f => ({ ...f, rechnung_hausnummer: e.target.value }))}
          required
        />
        {showErrors && !fields.rechnung_hausnummer && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'rechnung_hausnummer')}</p>
        )}
      </div>
    ),
    'rechnung_plz': (
      <div key="rechnung_plz" className="space-y-1.5">
        <Label htmlFor="rechnung_plz">{labelFor('rechnung_plz')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="rechnung_plz"
          placeholder="z. B. 80331"
          value={fields.rechnung_plz ?? ''}
          onChange={e => setFields(f => ({ ...f, rechnung_plz: e.target.value }))}
          required
        />
        {showErrors && !fields.rechnung_plz && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'rechnung_plz')}</p>
        )}
      </div>
    ),
    'rechnung_ort': (
      <div key="rechnung_ort" className="space-y-1.5">
        <Label htmlFor="rechnung_ort">{labelFor('rechnung_ort')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="rechnung_ort"
          placeholder="z. B. München"
          value={fields.rechnung_ort ?? ''}
          onChange={e => setFields(f => ({ ...f, rechnung_ort: e.target.value }))}
          required
        />
        {showErrors && !fields.rechnung_ort && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'rechnung_ort')}</p>
        )}
      </div>
    ),
    'rechnung_telefon': (
      <div key="rechnung_telefon" className="space-y-1.5">
        <Label htmlFor="rechnung_telefon">{labelFor('rechnung_telefon')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="rechnung_telefon"
          type="tel"
          inputMode="tel"
          placeholder=""
          value={fields.rechnung_telefon ?? ''}
          onChange={e => setFields(f => ({ ...f, rechnung_telefon: e.target.value }))}
          required
        />
        {showErrors && !fields.rechnung_telefon && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'rechnung_telefon')}</p>
        )}
      </div>
    ),
    'rechnung_email': (
      <div key="rechnung_email" className="space-y-1.5">
        <Label htmlFor="rechnung_email">{labelFor('rechnung_email')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="rechnung_email"
          type="email"
          inputMode="email"
          placeholder="z. B. anna@verein.de"
          value={fields.rechnung_email ?? ''}
          onChange={e => setFields(f => ({ ...f, rechnung_email: e.target.value }))}
          required
        />
        {showErrors && !fields.rechnung_email && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'rechnung_email')}</p>
        )}
      </div>
    ),
    'liefer_vorname': (
      <div key="liefer_vorname" className="space-y-1.5">
        <Label htmlFor="liefer_vorname">{labelFor('liefer_vorname')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="liefer_vorname"
          placeholder="z. B. Anna"
          value={fields.liefer_vorname ?? ''}
          onChange={e => setFields(f => ({ ...f, liefer_vorname: e.target.value }))}
          required
        />
        {showErrors && !fields.liefer_vorname && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'liefer_vorname')}</p>
        )}
      </div>
    ),
    'liefer_nachname': (
      <div key="liefer_nachname" className="space-y-1.5">
        <Label htmlFor="liefer_nachname">{labelFor('liefer_nachname')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="liefer_nachname"
          placeholder="z. B. Müller"
          value={fields.liefer_nachname ?? ''}
          onChange={e => setFields(f => ({ ...f, liefer_nachname: e.target.value }))}
          required
        />
        {showErrors && !fields.liefer_nachname && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'liefer_nachname')}</p>
        )}
      </div>
    ),
    'liefer_strasse': (
      <div key="liefer_strasse" className="space-y-1.5">
        <Label htmlFor="liefer_strasse">{labelFor('liefer_strasse')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="liefer_strasse"
          placeholder="z. B. Festplatz"
          value={fields.liefer_strasse ?? ''}
          onChange={e => setFields(f => ({ ...f, liefer_strasse: e.target.value }))}
          required
        />
        {showErrors && !fields.liefer_strasse && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'liefer_strasse')}</p>
        )}
      </div>
    ),
    'liefer_hausnummer': (
      <div key="liefer_hausnummer" className="space-y-1.5">
        <Label htmlFor="liefer_hausnummer">{labelFor('liefer_hausnummer')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="liefer_hausnummer"
          placeholder="z. B. 1"
          value={fields.liefer_hausnummer ?? ''}
          onChange={e => setFields(f => ({ ...f, liefer_hausnummer: e.target.value }))}
          required
        />
        {showErrors && !fields.liefer_hausnummer && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'liefer_hausnummer')}</p>
        )}
      </div>
    ),
    'liefer_plz': (
      <div key="liefer_plz" className="space-y-1.5">
        <Label htmlFor="liefer_plz">{labelFor('liefer_plz')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="liefer_plz"
          placeholder="z. B. 80331"
          value={fields.liefer_plz ?? ''}
          onChange={e => setFields(f => ({ ...f, liefer_plz: e.target.value }))}
          required
        />
        {showErrors && !fields.liefer_plz && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'liefer_plz')}</p>
        )}
      </div>
    ),
    'liefer_ort': (
      <div key="liefer_ort" className="space-y-1.5">
        <Label htmlFor="liefer_ort">{labelFor('liefer_ort')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="liefer_ort"
          placeholder="z. B. München"
          value={fields.liefer_ort ?? ''}
          onChange={e => setFields(f => ({ ...f, liefer_ort: e.target.value }))}
          required
        />
        {showErrors && !fields.liefer_ort && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'liefer_ort')}</p>
        )}
      </div>
    ),
    'liefer_telefon': (
      <div key="liefer_telefon" className="space-y-1.5">
        <Label htmlFor="liefer_telefon">{labelFor('liefer_telefon')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="liefer_telefon"
          type="tel"
          inputMode="tel"
          placeholder=""
          value={fields.liefer_telefon ?? ''}
          onChange={e => setFields(f => ({ ...f, liefer_telefon: e.target.value }))}
          required
        />
        {showErrors && !fields.liefer_telefon && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'liefer_telefon')}</p>
        )}
      </div>
    ),
    'liefer_email': (
      <div key="liefer_email" className="space-y-1.5">
        <Label htmlFor="liefer_email">{labelFor('liefer_email')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="liefer_email"
          type="email"
          inputMode="email"
          placeholder="z. B. anna@verein.de"
          value={fields.liefer_email ?? ''}
          onChange={e => setFields(f => ({ ...f, liefer_email: e.target.value }))}
          required
        />
        {showErrors && !fields.liefer_email && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'liefer_email')}</p>
        )}
      </div>
    ),
    'zahlungsart': (
      <div key="zahlungsart" className="space-y-1.5">
        <Label htmlFor="zahlungsart">{labelFor('zahlungsart')} <span className="text-destructive" aria-hidden="true">*</span></Label>
        <div role="radiogroup" className="flex flex-wrap gap-1.5">
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.zahlungsart) === 'karte'}
            onClick={() => setFields(f => ({ ...f, zahlungsart: (lookupKey(f.zahlungsart) === 'karte' ? undefined : 'karte') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.zahlungsart) === 'karte'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            {lookupLabel('bestellungen', 'zahlungsart', 'karte') ?? 'Karte'}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.zahlungsart) === 'lastschrift'}
            onClick={() => setFields(f => ({ ...f, zahlungsart: (lookupKey(f.zahlungsart) === 'lastschrift' ? undefined : 'lastschrift') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.zahlungsart) === 'lastschrift'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            {lookupLabel('bestellungen', 'zahlungsart', 'lastschrift') ?? 'Lastschrift'}
          </button>
        </div>
        {showErrors && !fields.zahlungsart && (
          <p className="text-xs text-destructive mt-1" role="alert">{requiredMessage('bestellungen', 'zahlungsart')}</p>
        )}
      </div>
    ),
    'zahlungsstatus': (
      <div key="zahlungsstatus" className="space-y-1.5">
        <Label htmlFor="zahlungsstatus">{labelFor('zahlungsstatus')}</Label>
        <div role="radiogroup" className="flex flex-wrap gap-1.5">
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.zahlungsstatus) === 'offen'}
            onClick={() => setFields(f => ({ ...f, zahlungsstatus: (lookupKey(f.zahlungsstatus) === 'offen' ? undefined : 'offen') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.zahlungsstatus) === 'offen'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            {lookupLabel('bestellungen', 'zahlungsstatus', 'offen') ?? 'Offen'}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.zahlungsstatus) === 'bezahlt'}
            onClick={() => setFields(f => ({ ...f, zahlungsstatus: (lookupKey(f.zahlungsstatus) === 'bezahlt' ? undefined : 'bezahlt') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.zahlungsstatus) === 'bezahlt'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            {lookupLabel('bestellungen', 'zahlungsstatus', 'bezahlt') ?? 'Bezahlt'}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.zahlungsstatus) === 'fehlgeschlagen'}
            onClick={() => setFields(f => ({ ...f, zahlungsstatus: (lookupKey(f.zahlungsstatus) === 'fehlgeschlagen' ? undefined : 'fehlgeschlagen') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.zahlungsstatus) === 'fehlgeschlagen'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            {lookupLabel('bestellungen', 'zahlungsstatus', 'fehlgeschlagen') ?? 'Fehlgeschlagen'}
          </button>
        </div>
      </div>
    ),
  };
  // Fields this dialog never shows: the config's `hidden` and the fields the
  // OVERVIEW changes with its own button (plan.dashboard.writes, how: button —
  // a control, not a form value; S-3). A required field stays visible.
  const DASHBOARD_BUTTON_FIELDS: string[] = [];
  const ALWAYS_SHOWN: string[] = ['vereinsname', 'veranstaltungsdatum', 'hauptpaket', 'rechnung_vorname', 'rechnung_nachname', 'rechnung_strasse', 'rechnung_hausnummer', 'rechnung_plz', 'rechnung_ort', 'rechnung_telefon', 'rechnung_email', 'liefer_vorname', 'liefer_nachname', 'liefer_strasse', 'liefer_hausnummer', 'liefer_plz', 'liefer_ort', 'liefer_telefon', 'liefer_email', 'zahlungsart'];
  // the values the plan's create flow sets itself (fixed:…): preset on create and
  // not asked — the dialog is the record's door, the flow's rule still holds (S-12)
  const HIDDEN = new Set<string>([...(formEnhancements.hidden ?? []), ...DASHBOARD_BUTTON_FIELDS, ...(recordId ? [] : Object.keys(PLAN_CREATE_PRESETS))].filter(k => !ALWAYS_SHOWN.includes(k)));
  const orderedFields = dropHidden(applyFieldOrder(Object.keys(fieldBlocks), formEnhancements.fieldOrder), HIDDEN);
  const orderedFieldsKey = orderedFields.map((it) => typeof it === 'string' ? it : it.row.join('+')).join(',');

  // Render-Modell für Computed-Felder:
  //
  //   • BACKEND-FELDER mit computed-Eintrag (z.B. gesamtpreis bei einer
  //     Katzenpension) bleiben als normales Eingabe-Feld stehen. Der Number-
  //     Input nutzt den computed-Wert als Vorschlag, der User kann jederzeit
  //     überschreiben (clearing → restore computed).
  //   • VIRTUELLE computed-Keys (Eintrag in formEnhancements.computed, ABER
  //     kein passendes Backend-Feld in orderedFields) erscheinen NICHT als
  //     Input, sondern unten als kompakte 'Berechnungen'-Übersicht oder als
  //     Inline-Hint unter dem letzten beitragenden Input.
  const FIELD_LABELS: Record<string, string> = {"bestellnummer": "Bestellnummer", "vereinsname": "Name des Vereins", "veranstaltungsdatum": "Datum des Festes", "hauptpaket": "Hauptpaket", "extras": "Weitere Pakete als Extras", "rechnung_vorname": "Vorname", "rechnung_nachname": "Nachname", "rechnung_strasse": "Straße", "rechnung_hausnummer": "Hausnummer", "rechnung_plz": "Postleitzahl", "rechnung_ort": "Ort", "rechnung_telefon": "Telefon", "rechnung_email": "E-Mail", "liefer_vorname": "Vorname", "liefer_nachname": "Nachname", "liefer_strasse": "Straße", "liefer_hausnummer": "Hausnummer", "liefer_plz": "Postleitzahl", "liefer_ort": "Ort", "liefer_telefon": "Telefon", "liefer_email": "E-Mail", "zahlungsart": "Zahlungsart", "zahlungsstatus": "Zahlungsstatus"};
  const CURRENCY_KEYS = new Set<string>([]);
  // Applookup-Referenz-Labels: pro applookup-Feld in dieser Form (ownKey)
  // eine Map { lookupKey: label } für ALLE Felder des Target-Schemas. Wird
  // beim Render-Walk gefiltert auf die in der computed-Formel tatsächlich
  // referenzierten lookupKeys (siehe applookupRefs unten).
  const APPLOOKUP_LABELS: Record<string, Record<string, string>> = {"hauptpaket": {"bezeichnung": "Bezeichnung", "beschreibung": "Beschreibung", "preis_pro_person": "Preis pro Person (€)"}, "extras": {"bezeichnung": "Bezeichnung", "beschreibung": "Beschreibung", "preis_pro_person": "Preis pro Person (€)"}};
  const inputFields = useMemo(() => flattenFieldOrder(orderedFields), [orderedFieldsKey]);
  const backendFieldSet = useMemo(() => new Set(inputFields), [inputFields.join(',')]);
  const virtualComputed = useMemo(
    () => Object.fromEntries(
      Object.entries(formEnhancements.computed).filter(([k]) => !backendFieldSet.has(k)),
    ),
    [backendFieldSet],
  );
  const virtualFormEnhancements = useMemo(
    () => ({ ...formEnhancements, computed: virtualComputed }),
    [virtualComputed],
  );
  const computedLayout = useMemo(
    () => classifyComputed(virtualFormEnhancements, inputFields, computedDeps),
    [virtualFormEnhancements, inputFields.join(',')],
  );
  // Applookup-Referenzen: pro ownKey (Lookup-Feld im Form) die Liste der
  // lookupKeys, die in irgendeiner computed-Formel referenziert werden.
  // MODUS-1: aus dem Spec-Tree extrahiert. MODUS-2: aus dem Build-Time-
  // Export computedApplookupRefs (parse-formulas hat Regex-Pairs gesammelt).
  // Pro (ownKey, lookupKey)-Paar nur einmal; pro ownKey können aber mehrere
  // lookupKeys gleichzeitig auftauchen (z.B. einzelpreis UND karten10_preis
  // beim Yoga-Kurs), und alle werden separat als Inline-Hint gerendert.
  const applookupRefs = useMemo(
    () => mergeApplookupRefs(
      extractApplookupRefs(formEnhancements.computed),
      computedApplookupRefs,
    ),
    [],
  );
  function summaryLabel(k: string): string {
    if (FIELD_LABELS[k]) return FIELD_LABELS[k];
    // Leading underscore(s) als Virtual-Marker abstreifen; Unterstriche zu
    // Leerzeichen, jedes Wort kapitalisieren. Umlaute kommen vom Sub-Agent
    // direkt im Key (z. B. `_buchung_dauer_nächte`) — JS/TS/Vite unterstützen
    // Unicode-Identifier nativ, daher keine ASCII-Transliteration nötig.
    return k.replace(/^_+/, '')
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  function formatSummaryValue(k: string, v: unknown): string {
    if (v === undefined || v === null || v === '' || (typeof v === 'number' && !Number.isFinite(v))) return '—';
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isFinite(n)) return String(v);
    // Backend-Feld mit €-Label ODER virtueller Computed-Key, dessen Name nach Geld aussieht.
    const looksLikeCurrency = CURRENCY_KEYS.has(k) || /(?:kosten|preis|betrag|gesamt|netto|brutto|summe|mwst|rabatt|anzahlung|umsatz|saldo)/i.test(k);
    if (looksLikeCurrency) {
      return n.toLocaleString(localeTag(), { style: 'currency', currency: CURRENCY, minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return n.toLocaleString(localeTag(), { maximumFractionDigits: 2 });
  }

  return (
    <>
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] flex flex-col overflow-hidden p-0 gap-0 max-sm:[&>button]:size-10 max-sm:[&>button]:grid max-sm:[&>button]:place-items-center max-sm:[&>button]:rounded-full max-sm:[&>button]:border max-sm:[&>button]:border-input max-sm:[&>button]:bg-background max-sm:[&>button]:opacity-100 max-sm:[&>button>svg]:size-5">
        <DialogHeader className="px-6 pt-5 pb-3 border-b flex flex-row items-center gap-3 space-y-0">
          <DialogTitle className="flex-1 truncate text-left">{DIALOG_INTENT}</DialogTitle>
          {enablePhotoScan && (
            <button
              type="button"
              onClick={() => setAiOpen(o => !o)}
              aria-expanded={aiOpen}
              aria-controls="ai-fill-panel"
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 max-sm:py-2.5 max-sm:px-4 text-xs font-semibold transition-all mr-7 max-sm:mr-12 shadow-sm ${
                aiOpen
                  ? 'bg-primary text-primary-foreground ring-2 ring-primary/30'
                  : 'bg-primary/10 text-primary border border-primary/30 hover:bg-primary/15 hover:border-primary/50'
              }`}
            >
              <IconSparkles className={`h-3.5 w-3.5 ${aiOpen ? '' : 'text-primary'}`} />
              <span className="hidden sm:inline">{t('smart_fill')}</span>
              <IconChevronDown className={`h-3 w-3 transition-transform ${aiOpen ? 'rotate-180' : ''}`} />
            </button>
          )}
        </DialogHeader>
        {enablePhotoScan && aiOpen && (
          <div id="ai-fill-panel" className="border-b bg-muted/20 px-6 py-4 space-y-3">
            <p className="text-xs text-muted-foreground">{t('scan_header_sub')}</p>
            <div className="flex items-start gap-2 pl-0.5">
              <Checkbox
                id="ai-use-personal-info"
                checked={usePersonalInfo}
                onCheckedChange={(v) => setUsePersonalInfo(!!v)}
                className="mt-0.5"
              />
              <span className="text-xs text-muted-foreground leading-snug">
                <Label htmlFor="ai-use-personal-info" className="text-xs font-normal text-muted-foreground cursor-pointer inline">
                  {t('useinfo_label')}
                </Label>
                {' '}
                <button type="button" onClick={handleShowProfileInfo} className="text-xs text-primary hover:underline whitespace-nowrap">
                  {profileLoading ? t('useinfo_loading') : `(${t('useinfo_more')})`}
                </button>
              </span>
            </div>
            {showProfileInfo && (
              <div className="rounded-md border bg-muted/50 p-2 text-xs max-h-40 overflow-y-auto">
                <p className="font-medium mb-1">{t('profile_preamble')}</p>
                {profileData ? Object.values(profileData).map((v, i) => (
                  <span key={i}>{i > 0 && ", "}{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                )) : (
                  <span className="text-muted-foreground">{t('useinfo_error')}</span>
                )}
              </div>
            )}

            <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFileSelect} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} />

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !scanning && fileInputRef.current?.click()}
              className={`
                relative rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer
                ${scanning
                  ? 'border-primary/40 bg-primary/5'
                  : scanSuccess
                    ? 'border-green-500/40 bg-green-50/50'
                    : dragOver
                      ? 'border-primary bg-primary/10 scale-[1.01]'
                      : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50'
                }
              `}
            >
              {scanning ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <IconLoader2 className="h-7 w-7 text-primary animate-spin" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">{t('scan_analyzing')}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t('scan_analyzing_sub')}</p>
                  </div>
                </div>
              ) : scanSuccess ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-green-100 flex items-center justify-center">
                    <IconCircleCheck className="h-7 w-7 text-green-600" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-green-700">{t('scan_success')}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t('scan_success_sub')}</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-primary/8 flex items-center justify-center">
                    <IconPhotoPlus className="h-7 w-7 text-primary/70" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">{t('scan_upload')}</p>
                  </div>
                </div>
              )}

              {preview && !scanning && (
                <div className="absolute top-2 right-2">
                  <div className="relative group">
                    <img src={preview} alt="" className="h-10 w-10 rounded-md object-cover border shadow-sm" />
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); setPreview(null); }}
                      className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-muted-foreground/80 text-white flex items-center justify-center"
                    >
                      <IconX className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => { e.stopPropagation(); cameraInputRef.current?.click(); }}>
                <IconCamera className="h-3.5 w-3.5 mr-1" />{t('scan_camera_btn')}
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                <IconUpload className="h-3.5 w-3.5 mr-1" />{t('scan_file_btn')}
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => {
                  e.stopPropagation();
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = 'application/pdf,.pdf';
                    fileInputRef.current.click();
                    setTimeout(() => { if (fileInputRef.current) fileInputRef.current.accept = 'image/*,application/pdf'; }, 100);
                  }
                }}>
                <IconFileText className="h-3.5 w-3.5 mr-1" />{t('scan_doc_btn')}
              </Button>
            </div>

            <div className="relative">
              <Textarea
                placeholder={t('scan_text_placeholder')}
                value={aiText}
                onChange={e => {
                  setAiText(e.target.value);
                  const el = e.target;
                  el.style.height = 'auto';
                  el.style.height = Math.min(Math.max(el.scrollHeight, 56), 96) + 'px';
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && aiText.trim() && !scanning) {
                    e.preventDefault();
                    handleAiExtract();
                  }
                }}
                disabled={scanning}
                rows={2}
                className="pr-12 resize-none text-sm overflow-y-auto"
              />
              <button
                type="button"
                className="absolute right-2 top-2 h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                disabled={scanning}
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    if (text) setAiText(prev => prev ? prev + '\n' + text : text);
                  } catch {}
                }}
                title={t('paste')}
              >
                <IconClipboard className="h-4 w-4" />
              </button>
            </div>
            {aiText.trim() && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full h-9 text-xs"
                disabled={scanning}
                onClick={() => handleAiExtract()}
              >
                <IconSparkles className="h-3.5 w-3.5 mr-1.5" />{t('scan_text_analyze')}
              </Button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0 min-w-0 max-sm:[&_input]:h-11">
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-4 space-y-4 min-w-0">
            {(() => {
              const renderField = (k: string) => {
                const inlineHints = computedLayout.anchors[k] ?? [];
                const refs = applookupRefs[k] ?? [];
                // A field the plan gives to a TOOL. On CREATE it is not shown
                // at all — the value does not exist yet and typing one only
                // gets overwritten. On EDIT it stays a normal input with a
                // note: when a tool could not compose its value (a missing
                // ingredient), this is the only place to repair the record.
                if (SYSTEM_ASSIGNED.includes(k) && !recordId) {
                  return (
                    <div key={k} className="space-y-1.5 min-w-0">
                      <Label>{labelFor(k)}</Label>
                      <p className="text-sm text-muted-foreground">{t('assigned_by_system')}</p>
                    </div>
                  );
                }
                return (
                  <div key={k} className="space-y-1.5 min-w-0">
                    {fieldBlocks[k]}
                    {SYSTEM_ASSIGNED.includes(k) && (
                      <p className="text-xs text-muted-foreground">{t('assigned_by_system')}</p>
                    )}
                    {refs.map(({ lookupKey }) => {
                      // Show the live numeric value the formula will pull from
                      // the selected lookup target (e.g. "Monatspreis: 34,90 €"
                      // under the Tarif combobox). Hidden while no lookup is
                      // selected or the target field is non-numeric.
                      const v = resolveApplookupRef(k, lookupKey, fields as Record<string, unknown>, computedContext);
                      if (v === null) return null;
                      const lbl = APPLOOKUP_LABELS[k]?.[lookupKey] ?? lookupKey;
                      const text = formatSummaryValue(lookupKey, v);
                      return (
                        <div key={`alh-${k}-${lookupKey}`} className="flex items-center gap-1.5 pl-3 text-xs text-muted-foreground">
                          <span className="text-primary/70">→</span>
                          <span>{lbl}</span>
                          <span className="ml-auto font-medium tabular-nums text-foreground">{text}</span>
                        </div>
                      );
                    })}
                    {inlineHints.map((cKey) => {
                      const v = computedValues[cKey];
                      const text = formatSummaryValue(cKey, v);
                      if (text === '—') return null;
                      return (
                        <div key={cKey} className="flex items-center gap-1.5 pl-3 text-xs text-muted-foreground">
                          <span className="text-primary/70">→</span>
                          <span>{summaryLabel(cKey)}</span>
                          <span className="ml-auto font-medium tabular-nums text-foreground">{text}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              };
              return orderedFields.map((item, idx) => {
                if (typeof item === 'string') return renderField(item);
                const cols = item.cols ?? `repeat(${item.row.length}, minmax(0, 1fr))`;
                return (
                  <div key={`row-${idx}`} className="grid gap-3" style={{ gridTemplateColumns: cols }}>
                    {item.row.map(renderField)}
                  </div>
                );
              });
            })()}
            {(computedLayout.aggregates.length > 0 || computedLayout.finalTotal) && (
              <div className="mt-6 pt-4 border-t border-border space-y-1.5">
                {computedLayout.aggregates.length > 0 && (
                  <dl className="space-y-1.5 pb-2">
                    {computedLayout.aggregates.map((k) => {
                      const userVal = (fields as Record<string, unknown>)[k];
                      const computed = computedValues[k];
                      const v = userVal !== undefined && userVal !== null && userVal !== '' ? userVal : computed;
                      return (
                        <div key={k} className="flex justify-between items-baseline gap-3">
                          <dt className="text-sm text-muted-foreground truncate">{summaryLabel(k)}</dt>
                          <dd className="text-sm font-medium tabular-nums whitespace-nowrap">{formatSummaryValue(k, v)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
                {computedLayout.finalTotal && (() => {
                  const k = computedLayout.finalTotal;
                  const userVal = (fields as Record<string, unknown>)[k];
                  const computed = computedValues[k];
                  const v = userVal !== undefined && userVal !== null && userVal !== '' ? userVal : computed;
                  // Innere Border nur wenn aggregates existieren — sonst hätten wir
                  // zwei direkt aufeinanderfolgende Striche (Outer + Inner) mit nur
                  // einer Aggregat-Zeile dazwischen → zu viel visuelles Rauschen.
                  const sep = computedLayout.aggregates.length > 0 ? 'pt-3 border-t border-border' : 'pt-1';
                  return (
                    <div className={`flex justify-between items-baseline gap-3 ${sep}`}>
                      <span className="text-base font-semibold text-foreground">{summaryLabel(k)}</span>
                      <span className="text-lg font-bold tabular-nums whitespace-nowrap text-foreground">{formatSummaryValue(k, v)}</span>
                    </div>
                  );
                })()}
              </div>
            )}
            {showErrors && missingRequired.length > 0 && (
              <p className="text-xs text-destructive flex items-center gap-1.5" role="alert">
                <IconAlertCircle className="h-3.5 w-3.5 shrink-0" />
                {t('missing_required')}
              </p>
            )}
            {recordId && (
              <div className="pt-2 border-t border-border">
                <AttachmentsSection appId={APP_IDS.BESTELLUNGEN} recordId={recordId} />
              </div>
            )}
          </div>
          {submitError && (
            <div className="flex items-start gap-2 border-t border-destructive/20 bg-destructive/10 px-6 py-2.5 text-sm text-destructive" role="alert">
              <IconAlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span className="min-w-0 break-words">{submitError}</span>
            </div>
          )}
          <DialogFooter className="sticky bottom-0 border-t bg-background/95 backdrop-blur px-6 py-3 gap-2 max-sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose} className="max-sm:h-12 max-sm:flex-1 max-sm:text-base">{t('cancel')}</Button>
            <Button
              type="submit"
              className="max-sm:h-12 max-sm:flex-1 max-sm:text-base"
              disabled={saving || !isDirty || (showErrors && missingRequired.length > 0)}
            >
              {saving ? t('saving') : defaultValues ? t('save') : t('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {createPaketeOpen && (
      <PaketeDialog
        open={createPaketeOpen}
        onClose={() => setCreatePaketeOpen(false)}
        onSubmit={async (newFields) => {
          const result = await LivingAppsService.createPaketeEntry(newFields as any) as { id?: string };
          if (result?.id) {
            const newRec = { record_id: result.id, fields: newFields } as unknown as Pakete;
            setExtraPakete(prev => [...prev, newRec]);
            const url = createRecordUrl(APP_IDS.PAKETE, result.id);
            setFields(prev => ({ ...prev, [createPaketeField]: url } as any));
          }
          setCreatePaketeOpen(false);
        }}
        defaultValues={createPaketeInitial
          ? ({ bezeichnung: createPaketeInitial } as any)
          : undefined}
      />
    )}
    </>
  );
}