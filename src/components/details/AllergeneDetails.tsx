import type { Allergene, Bestellpositionen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface AllergeneDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Allergene;
  /** 1:N „Bestellpositionen" (allergene): VOLLE Liste — der Block filtert auf diesen Record. */
  bestellpositionenList: Bestellpositionen[];
  /** Zeilen-Klick → overlay.push auf das Bestellpositionen-Detail (nie der Edit-Dialog). */
  onOpenBestellpositionen: (record: Bestellpositionen) => void;
  /** Kontextuelles „+": öffnet den Bestellpositionen-Dialog mit diesem Record vorgesetzt. */
  onAddBestellpositionen?: () => void;
  /** „Vorhandene wählen": Listenfeld-Rückbezug — hängt diesen Record an einen bestehenden Bestellpositionen-Datensatz. */
  onPickBestellpositionen?: () => void;
}

export function AllergeneDetails({
  record,
  bestellpositionenList,
  onOpenBestellpositionen,
  onAddBestellpositionen,
  onPickBestellpositionen,
}: AllergeneDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('allergene', 'bezeichnung')} value={record.fields.bezeichnung} format="text" />
        <RecordField label={fieldLabel('allergene', 'kurzbeschreibung')} value={record.fields.kurzbeschreibung} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('bestellpositionen')}
        items={bestellpositionenList.filter(r => Array.isArray(r.fields.allergene) && r.fields.allergene.some((u: unknown) => extractRecordId(u) === record.record_id))}
        map={r => ({ name: displayNameOf('bestellpositionen', r.fields as Record<string, unknown>) || appLabel('bestellpositionen'), meta: undefined })}
        onOpen={onOpenBestellpositionen}
        onAdd={onAddBestellpositionen}
        onPick={onPickBestellpositionen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.ALLERGENE} recordId={record.record_id} readOnly={!perms.canWrite('allergene')} />
    </>
  );
}
