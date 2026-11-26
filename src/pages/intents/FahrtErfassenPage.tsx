/**
 * Fahrt erfassen — 7-Schritt-Wizard.
 * Steps: 1) Fahrer & Kontakt → 2) Mitfahrer → 3) Datum & Art → 4) Start per Standort-Button
 *        → 5) Ziel per Standort-Button → 6) Grund & Tacho-Foto → 7) Prüfen & anlegen.
 * Reads: nichts (reine Erfassung). Writes: fahrtenbuch (Entfernung berechnet danach ein Tool).
 * Composes: IntentWizardShell, Bound, Field, StepNav, SummaryStep, SuccessStep (Hook useFahrtErfassenFlow).
 */
import { useRef, useState } from 'react';
import { IconCurrentLocation, IconMapPin } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { todayIso, type StepForm } from '@/lib/journey';
import { useFahrtErfassenFlow } from '@/lib/journey/flows/FahrtErfassen';
import { reverseGeocode } from '@/lib/ai';
import { tx } from '@/i18n';

type Geo = { lat: number; long: number; info?: string };

function readGeo(v: unknown): Geo | null {
  if (v && typeof v === 'object' && 'lat' in v && 'long' in v) return v as Geo;
  return null;
}

/** Standort-Button: übernimmt die aktuellen Koordinaten in ein geo-Feld des Formulars. */
function LocationButton({ form, name, label }: { form: StepForm; name: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const geo = readGeo(form.get(name));
  const [typed, setTyped] = useState<{ lat: string; long: string } | null>(null);
  const shown = typed ?? { lat: geo ? String(geo.lat) : '', long: geo ? String(geo.long) : '' };
  const latest = useRef(shown);
  latest.current = typed ?? latest.current;
  if (!typed) latest.current = shown;

  // Fallback ohne Standortfreigabe: Breiten- und Längengrad eintippen
  const onType = (change: Partial<{ lat: string; long: string }>) => {
    const next = { ...latest.current, ...change };
    latest.current = next;
    setTyped(next);
    const lat = Number(next.lat.trim().replace(',', '.'));
    const long = Number(next.long.trim().replace(',', '.'));
    if (next.lat.trim() && next.long.trim() && Number.isFinite(lat) && Number.isFinite(long) && Math.abs(lat) <= 90 && Math.abs(long) <= 180) {
      (form.set as (k: string, v: unknown) => void)(name, { lat, long, info: '' } satisfies Geo);
    }
  };

  const capture = () => {
    setProblem(null);
    if (!navigator.geolocation) {
      setProblem(tx('Dein Gerät kann keinen Standort bestimmen.'));
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async pos => {
        const lat = pos.coords.latitude;
        const long = pos.coords.longitude;
        let info = '';
        try { info = (await reverseGeocode(lat, long)) ?? ''; } catch { info = ''; }
        (form.set as (k: string, v: unknown) => void)(name, { lat, long, info } satisfies Geo);
        setTyped(null);
        setBusy(false);
      },
      () => {
        setProblem(tx('Der Standort konnte nicht ermittelt werden. Bitte erlaube den Zugriff auf deinen Standort.'));
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  return (
    <div className="space-y-3">
      <Button
        type="button"
        size="lg"
        onClick={capture}
        disabled={busy}
        className="w-full sm:w-auto"
      >
        <IconCurrentLocation size={18} className="shrink-0" />
        {busy ? tx('Standort wird ermittelt …') : geo ? tx('Standort neu übernehmen') : label}
      </Button>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          {...form.field(name)}
          value={shown.lat}
          onChange={e => onType({ lat: e.target.value })}
          placeholder={tx('Breitengrad, z. B. 52.52000')}
          inputMode="decimal"
          aria-label={tx('Breitengrad')}
        />
        <Input
          id={`${form.fieldId(name)}-long`}
          value={shown.long}
          onChange={e => onType({ long: e.target.value })}
          placeholder={tx('Längengrad, z. B. 13.40500')}
          inputMode="decimal"
          aria-label={tx('Längengrad')}
        />
      </div>
      {geo && (
        <div className="flex min-w-0 items-start gap-2 overflow-hidden rounded-2xl bg-secondary p-3 text-sm">
          <IconMapPin size={18} className="mt-0.5 shrink-0 text-primary" />
          <div className="min-w-0">
            {geo.info ? <p className="line-clamp-2 font-medium">{geo.info}</p> : null}
            <p className="truncate text-muted-foreground">{geo.lat.toFixed(5)}, {geo.long.toFixed(5)}</p>
          </div>
        </div>
      )}
      {problem && <p className="text-sm text-destructive">{problem}</p>}
    </div>
  );
}

export default function FahrtErfassenPage() {
  const [step, setStep] = useState(1);
  const flow = useFahrtErfassenFlow({
    steps: {
      fahrer_vorname: 1, fahrer_nachname: 1, kontakt_email: 1,
      mitfahrer_vorname: 2, mitfahrer_nachname: 2,
      datum: 3, art_der_fahrt: 3,
      von: 4,
      nach: 5,
      grund_bemerkung: 6, tacho_foto: 6,
    },
    initial: { datum: todayIso() },
  });
  const f = flow.forms.fahrtenbuch;

  return (
    <IntentWizardShell
      title={tx('Fahrt erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Fahrt mit Fahrer, Datum, Start und Ziel ins Fahrtenbuch eintragen.'),
        needs: [tx('Name und E-Mail des Fahrers'), tx('Standortfreigabe am Gerät'), tx('Foto vom Tachometer')],
      }}
    >
      <WizardStep label={tx('Fahrer')} description={tx('Wer ist gefahren und wie erreichen wir die Person?')}>
        <div className="space-y-4">
          <Bound form={f} name="fahrer_vorname" />
          <Bound form={f} name="fahrer_nachname" />
          <Bound form={f} name="kontakt_email" />
          <StepNav
            hideBack
            onNext={() => flow.validateStep(1)}
            nextStepLabel={tx('Mitfahrer')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Mitfahrer')} description={tx('War jemand dabei? Dann trage die Person hier ein, sonst überspringe den Schritt.')}>
        <div className="space-y-4">
          <Bound form={f} name="mitfahrer_vorname" />
          <Bound form={f} name="mitfahrer_nachname" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Datum und Art')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Datum & Art')} description={tx('Wann war die Fahrt und was für eine Fahrt war es?')}>
        <div className="space-y-4">
          <Bound form={f} name="datum" />
          <Bound form={f} name="art_der_fahrt" />
          <StepNav
            onBack={() => setStep(2)}
            onNext={() => flow.validateStep(3)}
            nextStepLabel={tx('Start')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Start')} heading={tx('Start (Von)')} description={tx('Tippe am Startpunkt auf den Button, um deinen aktuellen Standort zu übernehmen.')}>
        <div className="space-y-4">
          <Field form={f} name="von">
            <LocationButton key="von" form={f} name="von" label={tx('Aktuellen Standort als Start übernehmen')} />
          </Field>
          <StepNav
            onBack={() => setStep(3)}
            onNext={() => flow.validateStep(4)}
            nextStepLabel={tx('Ziel')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Ziel')} heading={tx('Ziel (Nach)')} description={tx('Tippe am Ziel auf den Button, um deinen aktuellen Standort zu übernehmen. Die Entfernung wird danach automatisch berechnet.')}>
        <div className="space-y-4">
          <Field form={f} name="nach">
            <LocationButton key="nach" form={f} name="nach" label={tx('Aktuellen Standort als Ziel übernehmen')} />
          </Field>
          <StepNav
            onBack={() => setStep(4)}
            onNext={() => flow.validateStep(5)}
            nextStepLabel={tx('Grund und Foto')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Grund & Foto')} description={tx('Optional einen Grund notieren und das Tachometer fotografieren.')}>
        <div className="space-y-4">
          <Bound form={f} name="grund_bemerkung" rows={3} />
          <Bound form={f} name="tacho_foto" />
          <StepNav
            onBack={() => setStep(5)}
            onNext={() => flow.validateStep(6)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Fahrt wird im Fahrtenbuch angelegt. Die Entfernung und die gefahrenen Kilometer werden danach automatisch berechnet.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Tachometer-Foto hinzufügen'), href: '#/intents/tachometer-foto-hinzufuegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
