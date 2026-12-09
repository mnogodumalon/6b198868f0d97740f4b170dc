import type { Bestellungen, Pakete, Bestellpositionen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface BestellungenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Bestellungen;
  /** N:1-Ziel „Pakete": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  paketeList: Pakete[];
  /** Klick auf die Pakete-Relation → overlay.push auf dessen Detail. */
  onOpenPakete?: (record: Pakete) => void;
  /** 1:N „Bestellpositionen" (bestellung): VOLLE Liste — der Block filtert auf diesen Record. */
  bestellpositionenList: Bestellpositionen[];
  /** Zeilen-Klick → overlay.push auf das Bestellpositionen-Detail (nie der Edit-Dialog). */
  onOpenBestellpositionen: (record: Bestellpositionen) => void;
  /** Kontextuelles „+": öffnet den Bestellpositionen-Dialog mit diesem Record vorgesetzt. */
  onAddBestellpositionen?: () => void;
}

export function BestellungenDetails({
  record,
  paketeList,
  onOpenPakete,
  bestellpositionenList,
  onOpenBestellpositionen,
  onAddBestellpositionen,
}: BestellungenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const hauptpaketTarget = paketeList.find(r => r.record_id === extractRecordId(record.fields.hauptpaket));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('bestellungen', 'bestellnummer')} value={record.fields.bestellnummer} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'vereinsname')} value={record.fields.vereinsname} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'veranstaltungsdatum')} value={record.fields.veranstaltungsdatum} format="datetime" />
        <RecordField label={fieldLabel('bestellungen', 'extras')} value={Array.isArray(record.fields.extras) ? record.fields.extras.map((u: unknown) => paketeList.find(t => t.record_id === extractRecordId(u))?.fields.bezeichnung ?? '—').join(', ') : null} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'rechnung_vorname')} value={record.fields.rechnung_vorname} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'rechnung_nachname')} value={record.fields.rechnung_nachname} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'rechnung_strasse')} value={record.fields.rechnung_strasse} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'rechnung_hausnummer')} value={record.fields.rechnung_hausnummer} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'rechnung_plz')} value={record.fields.rechnung_plz} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'rechnung_ort')} value={record.fields.rechnung_ort} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'rechnung_telefon')} value={record.fields.rechnung_telefon} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'rechnung_email')} value={record.fields.rechnung_email} format="email" />
        <RecordField label={fieldLabel('bestellungen', 'liefer_vorname')} value={record.fields.liefer_vorname} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'liefer_nachname')} value={record.fields.liefer_nachname} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'liefer_strasse')} value={record.fields.liefer_strasse} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'liefer_hausnummer')} value={record.fields.liefer_hausnummer} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'liefer_plz')} value={record.fields.liefer_plz} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'liefer_ort')} value={record.fields.liefer_ort} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'liefer_telefon')} value={record.fields.liefer_telefon} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'liefer_email')} value={record.fields.liefer_email} format="email" />
        <RecordField label={fieldLabel('bestellungen', 'zahlungsart')} value={record.fields.zahlungsart} format="pill" />
        <RecordField label={fieldLabel('bestellungen', 'zahlungsstatus')} value={record.fields.zahlungsstatus} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('bestellungen', 'hauptpaket')}
          name={hauptpaketTarget ? (displayNameOf('pakete', hauptpaketTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={undefined}
          onClick={hauptpaketTarget && onOpenPakete ? () => onOpenPakete!(hauptpaketTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title={appLabel('bestellpositionen')}
        items={bestellpositionenList.filter(r => extractRecordId(r.fields.bestellung) === record.record_id)}
        map={r => ({ name: displayNameOf('bestellpositionen', r.fields as Record<string, unknown>) || appLabel('bestellpositionen'), meta: undefined })}
        onOpen={onOpenBestellpositionen}
        onAdd={onAddBestellpositionen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.BESTELLUNGEN} recordId={record.record_id} readOnly={!perms.canWrite('bestellungen')} />
    </>
  );
}
