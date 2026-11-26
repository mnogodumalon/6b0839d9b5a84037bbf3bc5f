/**
 * Tachometer-Foto hinzufügen — 2-Schritt-Wizard + Prüfen.
 * Steps: 1) Fahrt ohne Tachometer-Foto wählen → 2) Foto hochladen → 3) Prüfen & speichern.
 * Reads: fahrtenbuch. Writes: fahrtenbuch (update tacho_foto; gefahrene_km liest das Tool danach aus dem Foto).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldNumber } from '@/lib/journey';
import { useTachometerFotoHinzufuegenFlow } from '@/lib/journey/flows/TachometerFotoHinzufuegen';
import { tx } from '@/i18n';

export default function TachometerFotoHinzufuegenPage() {
  const [step, setStep] = useState(1);
  const flow = useTachometerFotoHinzufuegenFlow({
    steps: { fahrtenbuch: 1, tacho_foto: 2 },
    where: { fahrtenbuch: r => !r.fields.tacho_foto },
    items: {
      fahrtenbuch: r => {
        const datum = fieldDate(r, 'datum');
        const km = fieldNumber(r, 'entfernung_km');
        const name = fieldText(r, 'fahrer_nachname');
        return {
          id: r.id,
          title: datum ? `${format(parseISO(datum), 'dd.MM.yyyy')} — ${name}` : name,
          subtitle: km != null ? tx`${km} km geplant` : undefined,
        };
      },
    },
  });

  return (
    <IntentWizardShell
      title={tx('Tachometer-Foto hinzufügen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Lade das Tachometer-Foto zu einer Fahrt hoch.'),
        needs: [tx('Eine Fahrt ohne Foto'), tx('Ein Foto des Tachometers')],
      }}
    >
      <WizardStep label={tx('Fahrt')} description={tx('Zu welcher Fahrt gehört das Foto?')}>
        <EntitySelectStep
          {...flow.picks.fahrtenbuch.select}
          {...flow.pick('fahrtenbuch')}
          emptyText={tx('Alle Fahrten haben schon ein Tachometer-Foto.')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Foto')}
        description={tx('Lade ein gut lesbares Foto des Tachometers hoch.')}
        needs={['fahrtenbuch']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.fahrtenbuch} name="tacho_foto" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die gefahrenen Kilometer werden danach automatisch aus dem Foto gelesen.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Fahrt erfassen'), href: '#/intents/fahrt-erfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Die gefahrenen Kilometer erscheinen in Kürze an der Fahrt.')}
        />
      )}
    </IntentWizardShell>
  );
}
