/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'pakete'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.pakete.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.pakete.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.pakete.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.pakete              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   pakete: bezeichnung, beschreibung, preis_pro_person  ·  ← bestellungen (list + contextual +) · ← bestellungen (list + contextual + + choose existing)
 *   allergene: bezeichnung, kurzbeschreibung  ·  ← bestellpositionen (list + contextual + + choose existing)
 *   leihgeschirr: bezeichnung, beschreibung, preis_pro_stueck  ·  ← bestellpositionen (list + contextual + + choose existing)
 *   bestellungen: bestellnummer, vereinsname, veranstaltungsdatum, hauptpaket, extras, rechnung_vorname, rechnung_nachname, rechnung_strasse, …  ·  → pakete · ← bestellpositionen (list + contextual +)
 *   bestellpositionen: leihgeschirr, anmerkung, bestellung, gericht, anzahl, allergene  ·  → leihgeschirr · → bestellungen · → allergene
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Pakete, Allergene, Leihgeschirr, Bestellungen, Bestellpositionen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl, extractRecordIds } from '@/services/livingAppsService';
import { enrichBestellungen, enrichBestellpositionen } from '@/lib/enrich';
import type { EnrichedBestellungen, EnrichedBestellpositionen } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { PaketeDialog, type PaketeDialogDefaults } from '@/components/dialogs/PaketeDialog';
import { PaketeDetails } from '@/components/details/PaketeDetails';
import { AllergeneDialog, type AllergeneDialogDefaults } from '@/components/dialogs/AllergeneDialog';
import { AllergeneDetails } from '@/components/details/AllergeneDetails';
import { LeihgeschirrDialog, type LeihgeschirrDialogDefaults } from '@/components/dialogs/LeihgeschirrDialog';
import { LeihgeschirrDetails } from '@/components/details/LeihgeschirrDetails';
import { BestellungenDialog, type BestellungenDialogDefaults } from '@/components/dialogs/BestellungenDialog';
import { BestellungenDetails } from '@/components/details/BestellungenDetails';
import { BestellpositionenDialog, type BestellpositionenDialogDefaults } from '@/components/dialogs/BestellpositionenDialog';
import { BestellpositionenDetails } from '@/components/details/BestellpositionenDetails';
import { PickExistingDialog } from '@/components/PickExistingDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf, displayPart } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'pakete'; record: Pakete }
  | { type: 'allergene'; record: Allergene }
  | { type: 'leihgeschirr'; record: Leihgeschirr }
  | { type: 'bestellungen'; record: EnrichedBestellungen }
  | { type: 'bestellpositionen'; record: EnrichedBestellpositionen };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  pakete: EntityCrudApi<Pakete, PaketeDialogDefaults>;
  allergene: EntityCrudApi<Allergene, AllergeneDialogDefaults>;
  leihgeschirr: EntityCrudApi<Leihgeschirr, LeihgeschirrDialogDefaults>;
  bestellungen: EntityCrudApi<Bestellungen, BestellungenDialogDefaults>;
  bestellpositionen: EntityCrudApi<Bestellpositionen, BestellpositionenDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { pakete: Pakete[]; allergene: Allergene[]; leihgeschirr: Leihgeschirr[]; bestellungen: EnrichedBestellungen[]; bestellpositionen: EnrichedBestellpositionen[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [paketeDialog, setPaketeDialog] = useState<{ defaults?: PaketeDialogDefaults; editing?: Pakete } | null>(null);
  const [allergeneDialog, setAllergeneDialog] = useState<{ defaults?: AllergeneDialogDefaults; editing?: Allergene } | null>(null);
  const [leihgeschirrDialog, setLeihgeschirrDialog] = useState<{ defaults?: LeihgeschirrDialogDefaults; editing?: Leihgeschirr } | null>(null);
  const [bestellungenDialog, setBestellungenDialog] = useState<{ defaults?: BestellungenDialogDefaults; editing?: Bestellungen } | null>(null);
  const [bestellpositionenDialog, setBestellpositionenDialog] = useState<{ defaults?: BestellpositionenDialogDefaults; editing?: Bestellpositionen } | null>(null);
  // „Vorhandene wählen" für den Listenfeld-Rückbezug bestellungen.extras → pakete: hält die Hub-record_id.
  const [pickPaketeBestellungenExtras, setPickPaketeBestellungenExtras] = useState<string | null>(null);
  // „Vorhandene wählen" für den Listenfeld-Rückbezug bestellpositionen.allergene → allergene: hält die Hub-record_id.
  const [pickAllergeneBestellpositionen, setPickAllergeneBestellpositionen] = useState<string | null>(null);
  // „Vorhandene wählen" für den Listenfeld-Rückbezug bestellpositionen.leihgeschirr → leihgeschirr: hält die Hub-record_id.
  const [pickLeihgeschirrBestellpositionen, setPickLeihgeschirrBestellpositionen] = useState<string | null>(null);
  const enrichedBestellungen = useMemo(() => enrichBestellungen(data.bestellungen, { paketeMap: data.paketeMap }), [data.bestellungen, data.paketeMap]);
  const enrichedBestellpositionen = useMemo(() => enrichBestellpositionen(data.bestellpositionen, { leihgeschirrMap: data.leihgeschirrMap, bestellungenMap: data.bestellungenMap, allergeneMap: data.allergeneMap }), [data.bestellpositionen, data.leihgeschirrMap, data.bestellungenMap, data.allergeneMap]);

  function detailPakete(record: Pakete, push = false) {
    const item: OverlayItem = { type: 'pakete', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitPakete(fields: Pakete['fields']) {
    const editing = paketeDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setPakete(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updatePaketeEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('pakete')} — ${t('crud_updated')}`, async () => {
        data.setPakete(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updatePaketeEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('pakete', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createPaketeEntry(fields);
      undoToast(`${appLabel('pakete')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('pakete', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  // Link an EXISTING Bestellungen to the Pakete hub: append the hub URL to the
  // source's list field. Optimistic setter first, PATCH, undoToast counter-write.
  async function linkPaketeBestellungenExtras(sourceId: string) {
    const hub = pickPaketeBestellungenExtras;
    const src = data.bestellungen.find(r => r.record_id === sourceId);
    if (!hub || !src) return;
    const ids = extractRecordIds(src.fields.extras);
    if (ids.includes(hub)) return;
    const next = [...ids, hub].map(id => createRecordUrl(APP_IDS.PAKETE, id));
    data.setBestellungen(list => list.map(r => (r.record_id === sourceId ? { ...r, fields: { ...r.fields, extras: next } } : r)));
    try {
      await LivingAppsService.updateBestellungenEntry(sourceId, { extras: next });
    } catch (err) {
      data.fetchAll();
      throw err;
    }
    undoToast(`${appLabel('bestellungen')} — ${t('pick_linked')}`, async () => {
      data.setBestellungen(list => list.map(r => (r.record_id === sourceId ? src : r)));
      try { await LivingAppsService.updateBestellungenEntry(sourceId, { extras: src.fields.extras }); } catch { data.fetchAll(); }
    });
  }

  function detailAllergene(record: Allergene, push = false) {
    const item: OverlayItem = { type: 'allergene', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitAllergene(fields: Allergene['fields']) {
    const editing = allergeneDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setAllergene(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateAllergeneEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('allergene')} — ${t('crud_updated')}`, async () => {
        data.setAllergene(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateAllergeneEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('allergene', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createAllergeneEntry(fields);
      undoToast(`${appLabel('allergene')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('allergene', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  // Link an EXISTING Bestellpositionen to the Allergene hub: append the hub URL to the
  // source's list field. Optimistic setter first, PATCH, undoToast counter-write.
  async function linkAllergeneBestellpositionen(sourceId: string) {
    const hub = pickAllergeneBestellpositionen;
    const src = data.bestellpositionen.find(r => r.record_id === sourceId);
    if (!hub || !src) return;
    const ids = extractRecordIds(src.fields.allergene);
    if (ids.includes(hub)) return;
    const next = [...ids, hub].map(id => createRecordUrl(APP_IDS.ALLERGENE, id));
    data.setBestellpositionen(list => list.map(r => (r.record_id === sourceId ? { ...r, fields: { ...r.fields, allergene: next } } : r)));
    try {
      await LivingAppsService.updateBestellpositionenEntry(sourceId, { allergene: next });
    } catch (err) {
      data.fetchAll();
      throw err;
    }
    undoToast(`${appLabel('bestellpositionen')} — ${t('pick_linked')}`, async () => {
      data.setBestellpositionen(list => list.map(r => (r.record_id === sourceId ? src : r)));
      try { await LivingAppsService.updateBestellpositionenEntry(sourceId, { allergene: src.fields.allergene }); } catch { data.fetchAll(); }
    });
  }

  function detailLeihgeschirr(record: Leihgeschirr, push = false) {
    const item: OverlayItem = { type: 'leihgeschirr', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitLeihgeschirr(fields: Leihgeschirr['fields']) {
    const editing = leihgeschirrDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setLeihgeschirr(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateLeihgeschirrEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('leihgeschirr')} — ${t('crud_updated')}`, async () => {
        data.setLeihgeschirr(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateLeihgeschirrEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('leihgeschirr', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createLeihgeschirrEntry(fields);
      undoToast(`${appLabel('leihgeschirr')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('leihgeschirr', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  // Link an EXISTING Bestellpositionen to the Leihgeschirr hub: append the hub URL to the
  // source's list field. Optimistic setter first, PATCH, undoToast counter-write.
  async function linkLeihgeschirrBestellpositionen(sourceId: string) {
    const hub = pickLeihgeschirrBestellpositionen;
    const src = data.bestellpositionen.find(r => r.record_id === sourceId);
    if (!hub || !src) return;
    const ids = extractRecordIds(src.fields.leihgeschirr);
    if (ids.includes(hub)) return;
    const next = [...ids, hub].map(id => createRecordUrl(APP_IDS.LEIHGESCHIRR, id));
    data.setBestellpositionen(list => list.map(r => (r.record_id === sourceId ? { ...r, fields: { ...r.fields, leihgeschirr: next } } : r)));
    try {
      await LivingAppsService.updateBestellpositionenEntry(sourceId, { leihgeschirr: next });
    } catch (err) {
      data.fetchAll();
      throw err;
    }
    undoToast(`${appLabel('bestellpositionen')} — ${t('pick_linked')}`, async () => {
      data.setBestellpositionen(list => list.map(r => (r.record_id === sourceId ? src : r)));
      try { await LivingAppsService.updateBestellpositionenEntry(sourceId, { leihgeschirr: src.fields.leihgeschirr }); } catch { data.fetchAll(); }
    });
  }

  function detailBestellungen(record: Bestellungen, push = false) {
    const rec = enrichedBestellungen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'bestellungen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitBestellungen(fields: Bestellungen['fields']) {
    const editing = bestellungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setBestellungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateBestellungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('bestellungen')} — ${t('crud_updated')}`, async () => {
        data.setBestellungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateBestellungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('bestellungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createBestellungenEntry(fields);
      undoToast(`${appLabel('bestellungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('bestellungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailBestellpositionen(record: Bestellpositionen, push = false) {
    const rec = enrichedBestellpositionen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'bestellpositionen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitBestellpositionen(fields: Bestellpositionen['fields']) {
    const editing = bestellpositionenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setBestellpositionen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateBestellpositionenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('bestellpositionen')} — ${t('crud_updated')}`, async () => {
        data.setBestellpositionen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateBestellpositionenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('bestellpositionen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createBestellpositionenEntry(fields);
      undoToast(`${appLabel('bestellpositionen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('bestellpositionen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <PaketeDialog
        open={paketeDialog !== null}
        onClose={() => setPaketeDialog(null)}
        onSubmit={submitPakete}
        defaultValues={paketeDialog?.defaults}
        recordId={paketeDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Pakete']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Pakete']}
      />
      <AllergeneDialog
        open={allergeneDialog !== null}
        onClose={() => setAllergeneDialog(null)}
        onSubmit={submitAllergene}
        defaultValues={allergeneDialog?.defaults}
        recordId={allergeneDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Allergene']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Allergene']}
      />
      <LeihgeschirrDialog
        open={leihgeschirrDialog !== null}
        onClose={() => setLeihgeschirrDialog(null)}
        onSubmit={submitLeihgeschirr}
        defaultValues={leihgeschirrDialog?.defaults}
        recordId={leihgeschirrDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Leihgeschirr']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Leihgeschirr']}
      />
      <BestellungenDialog
        open={bestellungenDialog !== null}
        onClose={() => setBestellungenDialog(null)}
        onSubmit={submitBestellungen}
        defaultValues={bestellungenDialog?.defaults}
        recordId={bestellungenDialog?.editing?.record_id}
        paketeList={data.pakete}
        enablePhotoScan={AI_PHOTO_SCAN['Bestellungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Bestellungen']}
      />
      <BestellpositionenDialog
        open={bestellpositionenDialog !== null}
        onClose={() => setBestellpositionenDialog(null)}
        onSubmit={submitBestellpositionen}
        defaultValues={bestellpositionenDialog?.defaults}
        recordId={bestellpositionenDialog?.editing?.record_id}
        leihgeschirrList={data.leihgeschirr}
        bestellungenList={data.bestellungen}
        allergeneList={data.allergene}
        enablePhotoScan={AI_PHOTO_SCAN['Bestellpositionen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Bestellpositionen']}
      />
      <PickExistingDialog
        open={pickPaketeBestellungenExtras !== null}
        onClose={() => setPickPaketeBestellungenExtras(null)}
        title={t('pick_title', { title: appLabel('bestellungen') })}
        items={data.bestellungen
          .filter(r => !extractRecordIds(r.fields.extras).includes(pickPaketeBestellungenExtras ?? ''))
          .map(r => ({ id: r.record_id, label: String(displayNameOf('bestellungen', r.fields as Record<string, unknown>) || appLabel('bestellungen')), hint: displayPart(r.fields.veranstaltungsdatum) ? String(displayPart(r.fields.veranstaltungsdatum)) : undefined }))}
        onPick={linkPaketeBestellungenExtras}
      />
      <PickExistingDialog
        open={pickAllergeneBestellpositionen !== null}
        onClose={() => setPickAllergeneBestellpositionen(null)}
        title={t('pick_title', { title: appLabel('bestellpositionen') })}
        items={data.bestellpositionen
          .filter(r => !extractRecordIds(r.fields.allergene).includes(pickAllergeneBestellpositionen ?? ''))
          .map(r => ({ id: r.record_id, label: String(displayNameOf('bestellpositionen', r.fields as Record<string, unknown>) || appLabel('bestellpositionen')) }))}
        onPick={linkAllergeneBestellpositionen}
      />
      <PickExistingDialog
        open={pickLeihgeschirrBestellpositionen !== null}
        onClose={() => setPickLeihgeschirrBestellpositionen(null)}
        title={t('pick_title', { title: appLabel('bestellpositionen') })}
        items={data.bestellpositionen
          .filter(r => !extractRecordIds(r.fields.leihgeschirr).includes(pickLeihgeschirrBestellpositionen ?? ''))
          .map(r => ({ id: r.record_id, label: String(displayNameOf('bestellpositionen', r.fields as Record<string, unknown>) || appLabel('bestellpositionen')) }))}
        onPick={linkLeihgeschirrBestellpositionen}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'pakete') {
            return (
              <>
                <RecordHeader title={displayNameOf('pakete', top.record.fields as Record<string, unknown>) || appLabel('pakete')} subtitle={undefined} />
                <PaketeDetails
                  record={top.record}
                  bestellungenHauptpaketList={data.bestellungen}
                  onOpenBestellungenHauptpaket={(r) => detailBestellungen(r, true)}
                  onAddBestellungenHauptpaket={perms.canWrite('bestellungen') ? () => setBestellungenDialog({ defaults: { hauptpaket: createRecordUrl(APP_IDS.PAKETE, top.record.record_id) } }) : undefined}
                  bestellungenExtrasList={data.bestellungen}
                  onOpenBestellungenExtras={(r) => detailBestellungen(r, true)}
                  onAddBestellungenExtras={perms.canWrite('bestellungen') ? () => setBestellungenDialog({ defaults: { extras: [createRecordUrl(APP_IDS.PAKETE, top.record.record_id)] } }) : undefined}
                  onPickBestellungenExtras={perms.canWrite('bestellungen') ? () => setPickPaketeBestellungenExtras(top.record.record_id) : undefined}
                />
              </>
            );
          }
          if (top.type === 'allergene') {
            return (
              <>
                <RecordHeader title={displayNameOf('allergene', top.record.fields as Record<string, unknown>) || appLabel('allergene')} subtitle={undefined} />
                <AllergeneDetails
                  record={top.record}
                  bestellpositionenList={data.bestellpositionen}
                  onOpenBestellpositionen={(r) => detailBestellpositionen(r, true)}
                  onAddBestellpositionen={perms.canWrite('bestellpositionen') ? () => setBestellpositionenDialog({ defaults: { allergene: [createRecordUrl(APP_IDS.ALLERGENE, top.record.record_id)] } }) : undefined}
                  onPickBestellpositionen={perms.canWrite('bestellpositionen') ? () => setPickAllergeneBestellpositionen(top.record.record_id) : undefined}
                />
              </>
            );
          }
          if (top.type === 'leihgeschirr') {
            return (
              <>
                <RecordHeader title={displayNameOf('leihgeschirr', top.record.fields as Record<string, unknown>) || appLabel('leihgeschirr')} subtitle={undefined} />
                <LeihgeschirrDetails
                  record={top.record}
                  bestellpositionenList={data.bestellpositionen}
                  onOpenBestellpositionen={(r) => detailBestellpositionen(r, true)}
                  onAddBestellpositionen={perms.canWrite('bestellpositionen') ? () => setBestellpositionenDialog({ defaults: { leihgeschirr: [createRecordUrl(APP_IDS.LEIHGESCHIRR, top.record.record_id)] } }) : undefined}
                  onPickBestellpositionen={perms.canWrite('bestellpositionen') ? () => setPickLeihgeschirrBestellpositionen(top.record.record_id) : undefined}
                />
              </>
            );
          }
          if (top.type === 'bestellungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('bestellungen', top.record.fields as Record<string, unknown>) || appLabel('bestellungen')} subtitle={top.record.fields.veranstaltungsdatum ? formatDate(top.record.fields.veranstaltungsdatum) : undefined} />
                <BestellungenDetails
                  record={top.record}
                  paketeList={data.pakete}
                  onOpenPakete={(r) => detailPakete(r, true)}
                  bestellpositionenList={data.bestellpositionen}
                  onOpenBestellpositionen={(r) => detailBestellpositionen(r, true)}
                  onAddBestellpositionen={perms.canWrite('bestellpositionen') ? () => setBestellpositionenDialog({ defaults: { bestellung: createRecordUrl(APP_IDS.BESTELLUNGEN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'bestellpositionen') {
            return (
              <>
                <RecordHeader title={displayNameOf('bestellpositionen', top.record.fields as Record<string, unknown>) || appLabel('bestellpositionen')} subtitle={undefined} />
                <BestellpositionenDetails
                  record={top.record}
                  leihgeschirrList={data.leihgeschirr}
                  bestellungenList={data.bestellungen}
                  onOpenBestellungen={(r) => detailBestellungen(r, true)}
                  allergeneList={data.allergene}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'pakete') return perms.canWrite('pakete');
          if (top.type === 'allergene') return perms.canWrite('allergene');
          if (top.type === 'leihgeschirr') return perms.canWrite('leihgeschirr');
          if (top.type === 'bestellungen') return perms.canWrite('bestellungen');
          if (top.type === 'bestellpositionen') return perms.canWrite('bestellpositionen');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'pakete') setPaketeDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'allergene') setAllergeneDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'leihgeschirr') setLeihgeschirrDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'bestellungen') setBestellungenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'bestellpositionen') setBestellpositionenDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    pakete: {
      openCreate: (defaults?: PaketeDialogDefaults) => (perms.canWrite('pakete') ? setPaketeDialog({ defaults }) : refuse()),
      openEdit: (record: Pakete) => (perms.canWrite('pakete') ? setPaketeDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Pakete) => detailPakete(record, false),
      canWrite: perms.canWrite('pakete'),
    },
    allergene: {
      openCreate: (defaults?: AllergeneDialogDefaults) => (perms.canWrite('allergene') ? setAllergeneDialog({ defaults }) : refuse()),
      openEdit: (record: Allergene) => (perms.canWrite('allergene') ? setAllergeneDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Allergene) => detailAllergene(record, false),
      canWrite: perms.canWrite('allergene'),
    },
    leihgeschirr: {
      openCreate: (defaults?: LeihgeschirrDialogDefaults) => (perms.canWrite('leihgeschirr') ? setLeihgeschirrDialog({ defaults }) : refuse()),
      openEdit: (record: Leihgeschirr) => (perms.canWrite('leihgeschirr') ? setLeihgeschirrDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Leihgeschirr) => detailLeihgeschirr(record, false),
      canWrite: perms.canWrite('leihgeschirr'),
    },
    bestellungen: {
      openCreate: (defaults?: BestellungenDialogDefaults) => (perms.canWrite('bestellungen') ? setBestellungenDialog({ defaults }) : refuse()),
      openEdit: (record: Bestellungen) => (perms.canWrite('bestellungen') ? setBestellungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Bestellungen) => detailBestellungen(record, false),
      canWrite: perms.canWrite('bestellungen'),
    },
    bestellpositionen: {
      openCreate: (defaults?: BestellpositionenDialogDefaults) => (perms.canWrite('bestellpositionen') ? setBestellpositionenDialog({ defaults }) : refuse()),
      openEdit: (record: Bestellpositionen) => (perms.canWrite('bestellpositionen') ? setBestellpositionenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Bestellpositionen) => detailBestellpositionen(record, false),
      canWrite: perms.canWrite('bestellpositionen'),
    },
    enriched: { pakete: data.pakete, allergene: data.allergene, leihgeschirr: data.leihgeschirr, bestellungen: enrichedBestellungen, bestellpositionen: enrichedBestellpositionen },
  };
}
