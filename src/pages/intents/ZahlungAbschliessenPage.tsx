/**
 * Zahlung abschließen — 3-Schritt-Wizard.
 * Steps: 1) Offene Bestellung wählen → 2) Ergebnis der Zahlung wählen → 3) Prüfen & abschließen.
 * Reads: bestellungen (nur Zahlungsstatus „offen"). Writes: bestellungen.zahlungsstatus (Update).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldLookup } from '@/lib/journey';
import { useZahlungAbschliessenFlow } from '@/lib/journey/flows/ZahlungAbschliessen';
import { tx } from '@/i18n';

export default function ZahlungAbschliessenPage() {
  const [step, setStep] = useState(1);
  const flow = useZahlungAbschliessenFlow({
    steps: { bestellungen: 1, zahlungsstatus: 2 },
    items: {
      bestellungen: r => ({
        id: r.id,
        title: fieldText(r, 'bestellnummer') || fieldText(r, 'vereinsname'),
        subtitle: [fieldText(r, 'vereinsname'), fieldDate(r, 'veranstaltungsdatum')?.slice(0, 10), fieldLookup(r, 'zahlungsart')?.label]
          .filter(Boolean)
          .join(' · '),
      }),
    },
  });

  return (
    <IntentWizardShell
      title={tx('Zahlung abschließen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Setze den Zahlungsstatus einer offenen Bestellung auf bezahlt oder fehlgeschlagen.'),
        needs: [tx('Bestellnummer oder Vereinsname'), tx('Ergebnis der Zahlung')],
      }}
    >
      <WizardStep label={tx('Bestellung')} description={tx('Welche offene Bestellung möchtest du abschließen?')}>
        <EntitySelectStep
          {...flow.picks.bestellungen.select}
          {...flow.pick('bestellungen')}
          searchPlaceholder={tx('Bestellnummer oder Verein …')}
          emptyText={tx('Es gibt keine Bestellung mit offener Zahlung.')}
        />
      </WizardStep>
      <WizardStep label={tx('Ergebnis')} description={tx('Wurde die Zahlung durchgeführt oder ist sie fehlgeschlagen?')} needs={['bestellungen']}>
        <div className="space-y-4">
          <Bound form={flow.forms.bestellungen} name="zahlungsstatus" />
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            variants={flow.actions}
            whatHappensNext={tx('Der Zahlungsstatus der Bestellung wird sofort geändert.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          actions={{ copy: false, print: false }}
          next={[
            { label: tx('Weitere Zahlung abschließen'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Neue Bestellung aufgeben'), href: '#/intents/bestellung-aufgeben' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
