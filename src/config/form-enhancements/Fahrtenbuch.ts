// Auto-generated. Per-entity form-enhancements config for "Fahrtenbuch".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [{"row": ["fahrer_vorname", "fahrer_nachname"]}, "datum", "art_der_fahrt", "kontakt_email", {"row": ["mitfahrer_vorname", "mitfahrer_nachname"]}, {"row": ["entfernung_km", "gefahrene_km"], "cols": "1fr 1fr"}, "grund_bemerkung"],
  defaults: {
    'datum': { kind: 'today' },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
