import type { Pakete, Bestellungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface PaketeDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Pakete;
  /** 1:N „Bestellungen" (hauptpaket): VOLLE Liste — der Block filtert auf diesen Record. */
  bestellungenHauptpaketList: Bestellungen[];
  /** Zeilen-Klick → overlay.push auf das Bestellungen-Detail (nie der Edit-Dialog). */
  onOpenBestellungenHauptpaket: (record: Bestellungen) => void;
  /** Kontextuelles „+": öffnet den Bestellungen-Dialog mit diesem Record vorgesetzt. */
  onAddBestellungenHauptpaket?: () => void;
  /** 1:N „Bestellungen" (extras): VOLLE Liste — der Block filtert auf diesen Record. */
  bestellungenExtrasList: Bestellungen[];
  /** Zeilen-Klick → overlay.push auf das Bestellungen-Detail (nie der Edit-Dialog). */
  onOpenBestellungenExtras: (record: Bestellungen) => void;
  /** Kontextuelles „+": öffnet den Bestellungen-Dialog mit diesem Record vorgesetzt. */
  onAddBestellungenExtras?: () => void;
  /** „Vorhandene wählen": Listenfeld-Rückbezug — hängt diesen Record an einen bestehenden Bestellungen-Datensatz. */
  onPickBestellungenExtras?: () => void;
}

export function PaketeDetails({
  record,
  bestellungenHauptpaketList,
  onOpenBestellungenHauptpaket,
  onAddBestellungenHauptpaket,
  bestellungenExtrasList,
  onOpenBestellungenExtras,
  onAddBestellungenExtras,
  onPickBestellungenExtras,
}: PaketeDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('pakete', 'bezeichnung')} value={record.fields.bezeichnung} format="text" />
        <RecordField label={fieldLabel('pakete', 'beschreibung')} value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('pakete', 'preis_pro_person')} value={record.fields.preis_pro_person} format="text" />
      </RecordSection>

      <SatelliteSection
        title={`${appLabel('bestellungen')} · ${fieldLabel('bestellungen', 'hauptpaket')}`}
        items={bestellungenHauptpaketList.filter(r => extractRecordId(r.fields.hauptpaket) === record.record_id)}
        map={r => ({ name: displayNameOf('bestellungen', r.fields as Record<string, unknown>) || appLabel('bestellungen'), meta: displayPart(r.fields.veranstaltungsdatum) })}
        onOpen={onOpenBestellungenHauptpaket}
        onAdd={onAddBestellungenHauptpaket}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={`${appLabel('bestellungen')} · ${fieldLabel('bestellungen', 'extras')}`}
        items={bestellungenExtrasList.filter(r => Array.isArray(r.fields.extras) && r.fields.extras.some((u: unknown) => extractRecordId(u) === record.record_id))}
        map={r => ({ name: displayNameOf('bestellungen', r.fields as Record<string, unknown>) || appLabel('bestellungen'), meta: displayPart(r.fields.veranstaltungsdatum) })}
        onOpen={onOpenBestellungenExtras}
        onAdd={onAddBestellungenExtras}
        onPick={onPickBestellungenExtras}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.PAKETE} recordId={record.record_id} readOnly={!perms.canWrite('pakete')} />
    </>
  );
}
