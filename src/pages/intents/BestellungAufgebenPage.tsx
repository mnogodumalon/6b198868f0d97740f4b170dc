/**
 * Bestellung aufgeben — 7-Schritt-Wizard für Cateringbestellungen.
 * Steps: 1) Verein & Datum → 2) Hauptpaket & Extras → 3) Rechnungskontakt → 4) Lieferkontakt
 *        → 5) Gerichte mit Allergenen & Leihgeschirr → 6) Zahlungsart → 7) Prüfen & absenden.
 * Reads: pakete, allergene, leihgeschirr. Writes: bestellungen, bestellpositionen (je Gericht ein Eintrag).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, Field, ListEntries, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { ListEntries } from '@/components/blocks/ListEntries';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber } from '@/lib/journey';
import { useBestellungAufgebenFlow } from '@/lib/journey/flows/BestellungAufgeben';
import { tx } from '@/i18n';

const euro = (n: number | null) => (n == null ? '' : `${n.toFixed(2).replace('.', ',')} €`);

export default function BestellungAufgebenPage() {
  const [step, setStep] = useState(1);
  const flow = useBestellungAufgebenFlow({
    steps: {
      vereinsname: 1, veranstaltungsdatum: 1,
      hauptpaket: 2, extras: 2,
      rechnung_vorname: 3, rechnung_nachname: 3, rechnung_strasse: 3, rechnung_hausnummer: 3,
      rechnung_plz: 3, rechnung_ort: 3, rechnung_telefon: 3, rechnung_email: 3,
      liefer_vorname: 4, liefer_nachname: 4, liefer_strasse: 4, liefer_hausnummer: 4,
      liefer_plz: 4, liefer_ort: 4, liefer_telefon: 4, liefer_email: 4,
      gericht: 5, anzahl: 5, allergene: 5, leihgeschirr: 5, anmerkung: 5,
      zahlungsart: 6,
    },
    items: {
      hauptpaket: r => ({
        id: r.id,
        title: fieldText(r, 'bezeichnung'),
        subtitle: [fieldText(r, 'beschreibung'), euro(fieldNumber(r, 'preis_pro_person'))].filter(Boolean).join(' · '),
      }),
      extras: r => ({
        id: r.id,
        title: fieldText(r, 'bezeichnung'),
        subtitle: [fieldText(r, 'beschreibung'), euro(fieldNumber(r, 'preis_pro_person'))].filter(Boolean).join(' · '),
      }),
      allergene: r => ({ id: r.id, title: fieldText(r, 'bezeichnung'), subtitle: fieldText(r, 'kurzbeschreibung') }),
      leihgeschirr: r => ({
        id: r.id,
        title: fieldText(r, 'bezeichnung'),
        subtitle: [fieldText(r, 'beschreibung'), euro(fieldNumber(r, 'preis_pro_stueck'))].filter(Boolean).join(' · '),
      }),
    },
  });

  const b = flow.forms.bestellungen;
  const p = flow.forms.bestellpositionen;
  const grid = 'grid grid-cols-1 gap-4 sm:grid-cols-2';

  return (
    <IntentWizardShell
      title={tx('Bestellung aufgeben')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Cateringbestellung mit Paketen, Gerichten und Kontakten erfassen.'),
        needs: [tx('Name des Vereins und Datum des Festes'), tx('Rechnungs- und Lieferadresse'), tx('Gewünschte Gerichte mit Anzahl')],
      }}
    >
      <WizardStep label={tx('Fest')} description={tx('Für welchen Verein und an welchem Tag soll geliefert werden?')}>
        <div className="space-y-4">
          <Bound form={b} name="vereinsname" />
          <Bound form={b} name="veranstaltungsdatum" />
          <StepNav hideBack onNext={() => flow.validateStep(1)} nextStepLabel={tx('Pakete')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Pakete')} description={tx('Wähle das Hauptpaket und kreuze weitere Pakete als Extras an.')}>
        <div className="space-y-6">
          <Field form={b} name="hauptpaket">
            <EntitySelectStep {...flow.picks.hauptpaket.select} {...flow.pick('hauptpaket')} />
          </Field>
          <Field form={b} name="extras">
            <EntitySelectStep {...flow.picks.extras.select} {...flow.pickMany('extras')} />
          </Field>
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Rechnungskontakt')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Rechnung')} heading={tx('Rechnungskontakt')} description={tx('Wohin soll die Rechnung gehen?')}>
        <div className="space-y-4">
          <div className={grid}>
            <Bound form={b} name="rechnung_vorname" />
            <Bound form={b} name="rechnung_nachname" />
            <Bound form={b} name="rechnung_strasse" />
            <Bound form={b} name="rechnung_hausnummer" />
            <Bound form={b} name="rechnung_plz" />
            <Bound form={b} name="rechnung_ort" />
            <Bound form={b} name="rechnung_telefon" />
            <Bound form={b} name="rechnung_email" />
          </div>
          <StepNav onBack={() => setStep(2)} onNext={() => flow.validateStep(3)} nextStepLabel={tx('Lieferkontakt')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Lieferung')} heading={tx('Lieferkontakt')} description={tx('Wer nimmt die Lieferung an und wohin wird geliefert?')}>
        <div className="space-y-4">
          <div className={grid}>
            <Bound form={b} name="liefer_vorname" />
            <Bound form={b} name="liefer_nachname" />
            <Bound form={b} name="liefer_strasse" />
            <Bound form={b} name="liefer_hausnummer" />
            <Bound form={b} name="liefer_plz" />
            <Bound form={b} name="liefer_ort" />
            <Bound form={b} name="liefer_telefon" />
            <Bound form={b} name="liefer_email" />
          </div>
          <StepNav onBack={() => setStep(3)} onNext={() => flow.validateStep(4)} nextStepLabel={tx('Gerichte')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Gerichte')} description={tx('Erfasse jedes Gericht mit Anzahl, Allergenen und Leihgeschirr und füge es hinzu.')}>
        <div className="space-y-4">
          <ListEntries list={flow.lists.bestellpositionen}>
            <Bound form={p} name="gericht" />
            <Bound form={p} name="anzahl" />
            <Field form={p} name="allergene">
              <EntitySelectStep {...flow.picks.allergene.select} {...flow.pickMany('allergene')} />
            </Field>
            <Field form={p} name="leihgeschirr">
              <EntitySelectStep {...flow.picks.leihgeschirr.select} {...flow.pickMany('leihgeschirr')} />
            </Field>
            <Bound form={p} name="anmerkung" rows={2} />
          </ListEntries>
          <StepNav onBack={() => setStep(4)} onNext={() => flow.validateStep(5)} nextStepLabel={tx('Zahlungsart')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Zahlung')} heading={tx('Zahlungsart')} description={tx('Wie möchte der Verein bezahlen?')}>
        <div className="space-y-4">
          <Bound form={b} name="zahlungsart" />
          <StepNav onBack={() => setStep(5)} onNext={() => flow.validateStep(6)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'zahlungsstatus', label: tx('Zahlungsstatus'), value: tx('Offen') }]}
            whatHappensNext={tx('Die Bestellung wird mit allen Gerichten angelegt und bekommt eine Bestellnummer.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          title={tx('Bestellung aufgegeben')}
          whatHappensNext={tx('Sobald die Zahlung eingegangen ist, kannst du sie im nächsten Ablauf abschließen.')}
          next={[
            { label: tx('Zahlung abschließen'), href: '#/intents/zahlung-abschliessen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        >
          {fieldText(flow.submit.result.primary, 'bestellnummer') && (
            <p className="text-sm text-muted-foreground">
              {tx('Bestellnummer')}: <strong className="text-foreground">{fieldText(flow.submit.result.primary, 'bestellnummer')}</strong>
            </p>
          )}
        </SuccessStep>
      )}
    </IntentWizardShell>
  );
}
