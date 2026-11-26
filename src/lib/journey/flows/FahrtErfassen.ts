/**
 * useFahrtErfassenFlow — the plumbing of the flow « Fahrt erfassen », generated from the plan.
 *
 * Writes `fahrtenbuch`: asks `fahrer_vorname`, `fahrer_nachname`, `mitfahrer_vorname`, `mitfahrer_nachname`, `datum`, `art_der_fahrt`, `von`, `nach`, `kontakt_email`, `grund_bemerkung`, `tacho_foto`.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 2)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   const flow = useFahrtErfassenFlow({
 *     steps: { fahrer_vorname: 1, fahrer_nachname: 1, mitfahrer_vorname: 1, mitfahrer_nachname: 1, datum: 1, art_der_fahrt: 1, von: 1, nach: 1, kontakt_email: 1, grund_bemerkung: 1, tacho_foto: 1 },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     <Bound form={flow.forms.fahrtenbuch} name="fahrer_vorname" />
 *     <Bound form={flow.forms.fahrtenbuch} name="fahrer_nachname" />
 *     <Bound form={flow.forms.fahrtenbuch} name="mitfahrer_vorname" />
 *     <Bound form={flow.forms.fahrtenbuch} name="mitfahrer_nachname" />
 *     <Bound form={flow.forms.fahrtenbuch} name="datum" />
 *     <Bound form={flow.forms.fahrtenbuch} name="art_der_fahrt" />
 *     <Bound form={flow.forms.fahrtenbuch} name="von" />
 *     <Bound form={flow.forms.fahrtenbuch} name="nach" />
 *     <Bound form={flow.forms.fahrtenbuch} name="kontakt_email" />
 *     <Bound form={flow.forms.fahrtenbuch} name="grund_bemerkung" />
 *     <Bound form={flow.forms.fahrtenbuch} name="tacho_foto" />
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} />}
 *   </IntentWizardShell>
 */
import { useEffect, useRef, useState } from 'react';
import { readJourneyExtra, writeJourneyExtra } from '@/lib/journey/draft';
import { DOOR_PARENTS, nounOne } from '@/config/plan';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import {
  useStepForm, useJourneySubmit, useRecordSearch,
  fieldText, fieldLookup, fieldLookups, fieldNumber, fieldDate, fieldRef,
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { entityLabel } from '@/lib/journey/rules';

export type FahrtErfassenFieldKey = 'art_der_fahrt' | 'datum' | 'fahrer_nachname' | 'fahrer_vorname' | 'grund_bemerkung' | 'kontakt_email' | 'mitfahrer_nachname' | 'mitfahrer_vorname' | 'nach' | 'tacho_foto' | 'von';

export interface FahrtErfassenForms {
  fahrtenbuch: StepForm<'fahrtenbuch'>;
}

// Alias so the option generics stay readable.
type Key = FahrtErfassenFieldKey;

export interface FahrtErfassenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
}

const DEFAULT_STEPS: Record<string, number> = {"art_der_fahrt": 1, "datum": 1, "fahrer_nachname": 1, "fahrer_vorname": 1, "grund_bemerkung": 1, "kontakt_email": 1, "mitfahrer_nachname": 1, "mitfahrer_vorname": 1, "nach": 1, "tacho_foto": 1, "von": 1};
export const FAHRTERFASSEN_REVIEW_STEP = 2;

// local calendar day — the ISO-string of a Date is UTC and flips the date in the evening (J-7)
function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Returns T, not Partial<T>: a Record's index signature is already "maybe
// absent", and Partial<Record<string, string>> does not assign to the
// Record<string, string> useStepForm wants (tsc, live 23.09.2026 — eight
// errors, one per hook, caught only in the sandbox build).
function only<T extends Record<string, unknown>>(obj: T | undefined, keys: string[]): T | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out as T;
}

function hasValues(form: StepForm): boolean {
  return form.keys.some(k => !isEmptyValue(form.values[k]));
}

export function useFahrtErfassenFlow(options: FahrtErfassenFlowOptions = {}) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const fahrtenbuch = useStepForm('fahrtenbuch', {
    fields: ["fahrer_vorname", "fahrer_nachname", "mitfahrer_vorname", "mitfahrer_nachname", "datum", "art_der_fahrt", "von", "nach", "kontakt_email", "grund_bemerkung", "tacho_foto"],
    steps: only(steps, ["fahrer_vorname", "fahrer_nachname", "mitfahrer_vorname", "mitfahrer_nachname", "datum", "art_der_fahrt", "von", "nach", "kontakt_email", "grund_bemerkung", "tacho_foto"]) as Record<string, number>,
    // the plan builds a value from these — required here, whatever the app's base view says
    required: { nach: true, von: true },
    initial: only(options.initial as FormValues | undefined, ["fahrer_vorname", "fahrer_nachname", "mitfahrer_vorname", "mitfahrer_nachname", "datum", "art_der_fahrt", "von", "nach", "kontakt_email", "grund_bemerkung", "tacho_foto"]),
    messages: only(options.messages as Record<string, string> | undefined, ["fahrer_vorname", "fahrer_nachname", "mitfahrer_vorname", "mitfahrer_nachname", "datum", "art_der_fahrt", "von", "nach", "kontakt_email", "grund_bemerkung", "tacho_foto"]),
  });
  const forms: FahrtErfassenForms = { fahrtenbuch };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [fahrtenbuch];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  const searches = {
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  const picks = {
  };

  const plan: PlanStep[] = [
    {
      key: 'fahrtenbuch', entity: 'fahrtenbuch', form: fahrtenbuch, label: nounOne('fahrtenbuch', entityLabel('fahrtenbuch')), primary: true,
      // the planner's assumptions that first act here — shown once with „Passt“ / „ändern“
      notices: () => [{"assumed": "Nach", "id": "standort-button", "question": "Welches Feld f\u00fcllt der zweite Klick auf den Standort-Button?"}],
    },
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'fahrt-erfassen', onSuccess: (r) => {
    // EF-51: a created or changed parent record keeps its pair of doors in step (made, closed, reopened)
    for (const [k, rec] of Object.entries(r.records)) {
      const ent = plan.find(s => s.key === k)?.entity;
      if (ent && Object.values(DOOR_PARENTS).some(d => d.entity === ent)) void syncDoorsAfterWrite(ent, rec.id, rec.fields);
    }
  } });

  // A typed field the plan prefills from the picked record (`user:from_pick`),
  // still the person's to change: filled once, only while empty (PV-12)
  const prefillFrom = (pickKey: string, rec: JourneyRecord) => {
    void pickKey; void rec;
  };

  // Opened with `?<field>=<value>` for a field this flow asks — a dashboard
  // link that pre-picks the event, a form that hands the question on (J-2):
  // a typed field takes the value while it is empty (a draft wins), a pick
  // loads the record, takes it into the pick and selects it WITH its name.
  // `initial` with a bare record id gets its name the same way.
  const [linkedParams] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? ''));
  useEffect(() => {
    let on = true;
    const coerce = (form: StepForm, key: string, raw: string): unknown => {
      const kind = form.rules[key]?.kind;
      if (kind === 'number') { const n = Number(raw); return Number.isFinite(n) ? n : raw; }
      if (kind === 'bool') return raw === 'true' || raw === '1' || raw === 'ja';
      return raw;
    };
    { const v = linkedParams.get('fahrer_vorname'); if (v !== null && isEmptyValue(fahrtenbuch.get('fahrer_vorname'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('fahrer_vorname', coerce(fahrtenbuch, 'fahrer_vorname', v)); }
    { const v = linkedParams.get('fahrer_nachname'); if (v !== null && isEmptyValue(fahrtenbuch.get('fahrer_nachname'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('fahrer_nachname', coerce(fahrtenbuch, 'fahrer_nachname', v)); }
    { const v = linkedParams.get('mitfahrer_vorname'); if (v !== null && isEmptyValue(fahrtenbuch.get('mitfahrer_vorname'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('mitfahrer_vorname', coerce(fahrtenbuch, 'mitfahrer_vorname', v)); }
    { const v = linkedParams.get('mitfahrer_nachname'); if (v !== null && isEmptyValue(fahrtenbuch.get('mitfahrer_nachname'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('mitfahrer_nachname', coerce(fahrtenbuch, 'mitfahrer_nachname', v)); }
    { const v = linkedParams.get('datum'); if (v !== null && isEmptyValue(fahrtenbuch.get('datum'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('datum', coerce(fahrtenbuch, 'datum', v)); }
    { const v = linkedParams.get('art_der_fahrt'); if (v !== null && isEmptyValue(fahrtenbuch.get('art_der_fahrt'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('art_der_fahrt', coerce(fahrtenbuch, 'art_der_fahrt', v)); }
    { const v = linkedParams.get('von'); if (v !== null && isEmptyValue(fahrtenbuch.get('von'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('von', coerce(fahrtenbuch, 'von', v)); }
    { const v = linkedParams.get('nach'); if (v !== null && isEmptyValue(fahrtenbuch.get('nach'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('nach', coerce(fahrtenbuch, 'nach', v)); }
    { const v = linkedParams.get('kontakt_email'); if (v !== null && isEmptyValue(fahrtenbuch.get('kontakt_email'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('kontakt_email', coerce(fahrtenbuch, 'kontakt_email', v)); }
    { const v = linkedParams.get('grund_bemerkung'); if (v !== null && isEmptyValue(fahrtenbuch.get('grund_bemerkung'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('grund_bemerkung', coerce(fahrtenbuch, 'grund_bemerkung', v)); }
    { const v = linkedParams.get('tacho_foto'); if (v !== null && isEmptyValue(fahrtenbuch.get('tacho_foto'))) (fahrtenbuch.set as (k: string, v: unknown) => void)('tacho_foto', coerce(fahrtenbuch, 'tacho_foto', v)); }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: FahrtErfassenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined; recordOf?(id: string): JourneyRecord | undefined }>)[field];
    return {
      selectedId: (typeof owner.get(field) === 'string' ? (owner.get(field) as string) : null) || null,
      // `field as never` collapsed the conditional SetArgs<E, never> to never and
      // no argument was assignable any more (tsc, live 23.09.2026); widen `set`
      // itself instead — the label stays a required third argument.
      onSelect: (id: string) => {
        (owner.set as (k: string, v: unknown, l?: string) => void)(field, id, search?.labelOf(id));
        const rec = search?.recordOf?.(id);
        if (rec) prefillFrom(field, rec);
      },
    };
  };
  /** Props for a multi-record pick step: {...flow.picks.x.select} {...flow.pickMany('x')} */
  const pickMany = (field: FahrtErfassenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)));
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); };

  return {
    slug: 'fahrt-erfassen' as const,
    draftKey: 'fahrt-erfassen' as const,    entity: 'fahrtenbuch' as const,
    form: fahrtenbuch,
    forms, formList, picks, submit, steps,    reviewStep: FAHRTERFASSEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    port: servicePort,
  };
}

export type FahrtErfassenFlow = ReturnType<typeof useFahrtErfassenFlow>;
