import type { Bestellpositionen, Leihgeschirr, Bestellungen, Allergene } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface BestellpositionenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Bestellpositionen;
  /** N:1-Ziel „Leihgeschirr": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  leihgeschirrList: Leihgeschirr[];
  /** Reserviert — Leihgeschirr ist hier nur über ein Mehrfach-Feld verknüpft (Text-Join, keine Einzel-Relation); Übergabe erlaubt, aber ohne Wirkung. */
  onOpenLeihgeschirr?: (record: Leihgeschirr) => void;
  /** N:1-Ziel „Bestellungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  bestellungenList: Bestellungen[];
  /** Klick auf die Bestellungen-Relation → overlay.push auf dessen Detail. */
  onOpenBestellungen?: (record: Bestellungen) => void;
  /** N:1-Ziel „Allergene": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  allergeneList: Allergene[];
  /** Reserviert — Allergene ist hier nur über ein Mehrfach-Feld verknüpft (Text-Join, keine Einzel-Relation); Übergabe erlaubt, aber ohne Wirkung. */
  onOpenAllergene?: (record: Allergene) => void;
}

export function BestellpositionenDetails({
  record,
  leihgeschirrList,
  bestellungenList,
  onOpenBestellungen,
  allergeneList,
}: BestellpositionenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const bestellungTarget = bestellungenList.find(r => r.record_id === extractRecordId(record.fields.bestellung));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('bestellpositionen', 'leihgeschirr')} value={Array.isArray(record.fields.leihgeschirr) ? record.fields.leihgeschirr.map((u: unknown) => leihgeschirrList.find(t => t.record_id === extractRecordId(u))?.fields.bezeichnung ?? '—').join(', ') : null} format="text" />
        <RecordField label={fieldLabel('bestellpositionen', 'anmerkung')} value={record.fields.anmerkung} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('bestellpositionen', 'gericht')} value={record.fields.gericht} format="text" />
        <RecordField label={fieldLabel('bestellpositionen', 'anzahl')} value={record.fields.anzahl} format="text" />
        <RecordField label={fieldLabel('bestellpositionen', 'allergene')} value={Array.isArray(record.fields.allergene) ? record.fields.allergene.map((u: unknown) => allergeneList.find(t => t.record_id === extractRecordId(u))?.fields.bezeichnung ?? '—').join(', ') : null} format="text" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('bestellpositionen', 'bestellung')}
          name={bestellungTarget ? (displayNameOf('bestellungen', bestellungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[bestellungTarget?.fields.rechnung_telefon, bestellungTarget?.fields.rechnung_email].filter(Boolean).join(' · ') || undefined}
          onClick={bestellungTarget && onOpenBestellungen ? () => onOpenBestellungen!(bestellungTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.BESTELLPOSITIONEN} recordId={record.record_id} readOnly={!perms.canWrite('bestellpositionen')} />
    </>
  );
}
