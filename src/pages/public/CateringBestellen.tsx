import { useEffect, useMemo, useState } from 'react';
import { PublicShell } from '@/components/PublicShell';
import {
  loadPublicPagesConfig, PageUnavailableError,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import { createPublicPort } from '@/lib/journey/publicPort';
import {
  useStepForm, useJourneySubmit, useRecordSearch, fieldText, fieldNumber,
  type PlanStep, type FormValues, type SummaryItem,
} from '@/lib/journey';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep, type SelectItem } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { ListEntries } from '@/components/blocks/ListEntries';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { tx } from '@/i18n';

const SLUG = 'catering-bestellen';
const DRAFT_KEY = 'catering-bestellen';

const ORDER_FIELDS = [
  'vereinsname', 'veranstaltungsdatum', 'hauptpaket', 'extras',
  'rechnung_vorname', 'rechnung_nachname', 'rechnung_strasse', 'rechnung_hausnummer',
  'rechnung_plz', 'rechnung_ort', 'rechnung_telefon', 'rechnung_email',
  'liefer_vorname', 'liefer_nachname', 'liefer_strasse', 'liefer_hausnummer',
  'liefer_plz', 'liefer_ort', 'liefer_telefon', 'liefer_email', 'zahlungsart',
];
const POS_FIELDS = ['gericht', 'anzahl', 'allergene', 'leihgeschirr', 'anmerkung'];

const euro = (n: number | null) => (n == null ? undefined : `${n.toFixed(2).replace('.', ',')} €`);

interface PosEntry { id: string; values: FormValues; labels: Record<string, string>; rows: SummaryItem[] }

export default function CateringBestellen() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    loadPublicPagesConfig(SLUG)
      .then(c => { setCfg(c); setPage(c?.pages[SLUG] ?? null); })
      .catch(e => { if (e instanceof PageUnavailableError) setUnavailable(true); })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !cfg || !page || unavailable) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }
  return <OrderWizard cfg={cfg} page={page} />;
}

function OrderWizard({ cfg, page }: { cfg: PublicPagesConfig; page: PublicPageConfig }) {
  const port = useMemo(() => createPublicPort(cfg, page), [cfg, page]);
  const [step, setStep] = useState(1);
  const [entries, setEntries] = useState<PosEntry[]>([]);

  const order = useStepForm('bestellungen', {
    fields: ['vereinsname', 'veranstaltungsdatum', 'hauptpaket', 'extras', 'rechnung_vorname', 'rechnung_nachname', 'rechnung_strasse', 'rechnung_hausnummer', 'rechnung_plz', 'rechnung_ort', 'rechnung_telefon', 'rechnung_email', 'liefer_vorname', 'liefer_nachname', 'liefer_strasse', 'liefer_hausnummer', 'liefer_plz', 'liefer_ort', 'liefer_telefon', 'liefer_email', 'zahlungsart'],
    autoComplete: true,
    steps: {
      hauptpaket: 1, extras: 1, vereinsname: 3, veranstaltungsdatum: 3,
      rechnung_vorname: 4, rechnung_nachname: 4, rechnung_strasse: 4, rechnung_hausnummer: 4,
      rechnung_plz: 4, rechnung_ort: 4, rechnung_telefon: 4, rechnung_email: 4,
      liefer_vorname: 5, liefer_nachname: 5, liefer_strasse: 5, liefer_hausnummer: 5,
      liefer_plz: 5, liefer_ort: 5, liefer_telefon: 5, liefer_email: 5, zahlungsart: 5,
    },
  });
  const pos = useStepForm('bestellpositionen', {
    fields: ['gericht', 'anzahl', 'allergene', 'leihgeschirr', 'anmerkung', 'bestellung'],
    autoComplete: true,
    required: { bestellung: false },
    id: 'position',
  });

  const hauptId = (order.get('hauptpaket') as string | null) ?? null;
  const hauptSearch = useRecordSearch(port, 'pakete', {
    searchFields: ['bezeichnung'],
    toItem: (r): SelectItem => ({
      id: r.id, title: fieldText(r, 'bezeichnung'),
      subtitle: [fieldText(r, 'beschreibung'), euro(fieldNumber(r, 'preis_pro_person'))].filter(Boolean).join(' · '),
    }),
  });
  const extraSearch = useRecordSearch(port, 'pakete', {
    searchFields: ['bezeichnung'],
    where: r => r.id !== hauptId,
    toItem: (r): SelectItem => ({
      id: r.id, title: fieldText(r, 'bezeichnung'),
      subtitle: [fieldText(r, 'beschreibung'), euro(fieldNumber(r, 'preis_pro_person'))].filter(Boolean).join(' · '),
    }),
  });
  const allergenSearch = useRecordSearch(port, 'allergene', {
    searchFields: ['bezeichnung'],
    toItem: (r): SelectItem => ({ id: r.id, title: fieldText(r, 'bezeichnung'), subtitle: fieldText(r, 'kurzbeschreibung') }),
  });
  const geschirrSearch = useRecordSearch(port, 'leihgeschirr', {
    searchFields: ['bezeichnung'],
    toItem: (r): SelectItem => ({
      id: r.id, title: fieldText(r, 'bezeichnung'),
      subtitle: [fieldText(r, 'beschreibung'), euro(fieldNumber(r, 'preis_pro_stueck'))].filter(Boolean).join(' · '),
    }),
  });

  const plan: PlanStep[] = [
    { key: 'bestellungen', entity: 'bestellungen', form: order, primary: true },
    ...entries.map((entry, i) => ({
      key: `bestellpositionen:${entry.id}`,
      entity: 'bestellpositionen',
      needs: ['bestellungen'],
      link: { bestellung: 'bestellungen' },
      values: (): FormValues => ({ ...entry.values }),
      review: () => entry.rows.map(r => ({ ...r, key: `pos:${entry.id}:${r.key}`, label: `${i + 1}. ${r.label}`, step: 2 })),
    } as PlanStep)),
  ];
  const submit = useJourneySubmit(port, plan, { draftKey: DRAFT_KEY });

  const addEntry = (): boolean => {
    if (!pos.validate(['gericht', 'anzahl'])) return false;
    const rows = pos.summary().filter(r => r.value !== '—');
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const values = pos.payload();
    const labels = { ...pos.labels };
    setEntries(list => [...list, { id, values, labels, rows }]);
    pos.reset();
    return true;
  };
  const list = {
    entries: entries.map(e => ({ id: e.id, rows: e.rows })),
    count: entries.length,
    label: tx('Gericht'),
    add: addEntry,
    remove: (id: string) => setEntries(l => l.filter(e => e.id !== id)),
    edit: (id: string) => {
      const e = entries.find(x => x.id === id);
      if (!e) return;
      setEntries(l => l.filter(x => x.id !== id));
      pos.reset(e.values, e.labels);
    },
  };

  const restart = () => {
    submit.reset();
    order.reset();
    pos.reset();
    setEntries([]);
    setStep(1);
  };


  if (submit.result) {
    return (
      <PublicShell title={tx('Catering bestellen')}>
        <SuccessStep
          result={submit.result}
          forms={[order]}
          title={tx('Danke für deine Bestellung!')}
          whatHappensNext={tx('Deine Bestellung ist eingegangen. Die Bestellnummer erscheint in der Bestellliste — wir melden uns bei dir.')}
          next={[{ label: tx('Weitere Bestellung'), onClick: restart }]}
        />
      </PublicShell>
    );
  }

  return (
    <PublicShell
      title={tx('Catering bestellen')}
      description={tx('Bestelle Catering für dein Vereinsfest — ganz ohne Anmeldung.')}
      wide
    >
      <IntentWizardShell
        steps={[
    { label: tx('Pakete'), description: tx('Wähle dein Hauptpaket und hake weitere Pakete als Extras an.') },
    { label: tx('Gerichte'), description: tx('Gib je Gericht Anzahl, Allergene und benötigtes Leihgeschirr an.') },
    { label: tx('Fest'), description: tx('Wie heißt dein Verein und wann findet das Fest statt?') },
    { label: tx('Rechnung'), description: tx('An wen geht die Rechnung?') },
    { label: tx('Lieferung'), description: tx('Wohin soll geliefert werden — und wie möchtest du zahlen?') },
    { label: tx('Prüfen') },
          ]}
        currentStep={step}
        onStepChange={setStep}
        back={false}
        forms={[order, pos]}
        draftKey={DRAFT_KEY}
      >
        {step === 1 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">{tx('Hauptpaket')}</h3>
              <EntitySelectStep
                {...hauptSearch.select}
                avatar="none"
                items={hauptSearch.select.items as SelectItem[]}
                selectedId={hauptId}
                onSelect={id => order.set('hauptpaket', id, hauptSearch.labelOf(id))}
                id={order.fieldId('hauptpaket')}
                invalid={!!order.error('hauptpaket')}
              />
              {order.error('hauptpaket') && <p className="text-sm text-destructive">{order.error('hauptpaket')}</p>}
            </div>
            <div className="space-y-2">
<Field form={order} name="extras">
              <EntitySelectStep
                {...extraSearch.select}
                avatar="none"
                items={extraSearch.select.items as SelectItem[]}
                {...order.records('extras', extraSearch.labelOf)}
              />
</Field>
            </div>
            <StepNav hideBack onNext={() => order.validate(['hauptpaket'])} nextStepLabel={tx('Gerichte')} />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <ListEntries list={list} addLabel={tx('Gericht hinzufügen')}>
              <Bound form={pos} name="gericht" />
              <Bound form={pos} name="anzahl" />
              <div className="space-y-2">
<Field form={pos} name="allergene">
                <EntitySelectStep
                  {...allergenSearch.select}
                  avatar="none"
                  items={allergenSearch.select.items as SelectItem[]}
                  {...pos.records('allergene', allergenSearch.labelOf)}
                />
</Field>
              </div>
              <div className="space-y-2">
<Field form={pos} name="leihgeschirr">
                <EntitySelectStep
                  {...geschirrSearch.select}
                  avatar="none"
                  items={geschirrSearch.select.items as SelectItem[]}
                  {...pos.records('leihgeschirr', geschirrSearch.labelOf)}
                />
</Field>
              </div>
              <Bound form={pos} name="anmerkung" />
            </ListEntries>
            <StepNav
              onBack={() => setStep(1)}
              nextStepLabel={tx('Fest')}
              onNext={() => {
                const started = !!pos.get('gericht') || !!pos.get('anzahl');
                if (started && !addEntry()) return false;
                if (!started && entries.length === 0) return tx('Bitte füge mindestens ein Gericht hinzu.');
                return true;
              }}
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <Bound form={order} name="vereinsname" />
            <Bound form={order} name="veranstaltungsdatum" />
            <StepNav onBack={() => setStep(2)} nextStepLabel={tx('Rechnung')} onNext={() => order.validate(['vereinsname', 'veranstaltungsdatum'])} />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Bound form={order} name="rechnung_vorname" />
              <Bound form={order} name="rechnung_nachname" />
              <Bound form={order} name="rechnung_strasse" />
              <Bound form={order} name="rechnung_hausnummer" />
              <Bound form={order} name="rechnung_plz" />
              <Bound form={order} name="rechnung_ort" />
              <Bound form={order} name="rechnung_telefon" />
              <Bound form={order} name="rechnung_email" />
            </div>
            <StepNav
              onBack={() => setStep(3)}
              nextStepLabel={tx('Lieferung')}
              onNext={() => order.validate(ORDER_FIELDS.filter(k => k.startsWith('rechnung_')))}
            />
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Bound form={order} name="liefer_vorname" />
              <Bound form={order} name="liefer_nachname" />
              <Bound form={order} name="liefer_strasse" />
              <Bound form={order} name="liefer_hausnummer" />
              <Bound form={order} name="liefer_plz" />
              <Bound form={order} name="liefer_ort" />
              <Bound form={order} name="liefer_telefon" />
              <Bound form={order} name="liefer_email" />
            </div>
            <Bound form={order} name="zahlungsart" />
            <StepNav
              onBack={() => setStep(4)}
              nextStepLabel={tx('Prüfen')}
              onNext={() => order.validate([...ORDER_FIELDS.filter(k => k.startsWith('liefer_')), 'zahlungsart'])}
            />
          </div>
        )}

        {step === 6 && !submit.done && (
          <SummaryStep
            forms={[order]}
            submit={submit}
            items={entries.flatMap((e, i) => e.rows.map(r => ({ ...r, key: `pos:${e.id}:${r.key}`, label: `${i + 1}. ${r.label}`, step: 2 })))}
            whatHappensNext={tx('Nach dem Absenden erhältst du deine Bestellnummer.')}
          />
        )}
      </IntentWizardShell>
    </PublicShell>
  );
}
