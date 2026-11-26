import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Fahrtenbuch {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    fahrer_vorname?: string;
    fahrer_nachname?: string;
    mitfahrer_vorname?: string;
    mitfahrer_nachname?: string;
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    art_der_fahrt?: LookupValue;
    von?: GeoLocation; // { lat, long, info }
    nach?: GeoLocation; // { lat, long, info }
    entfernung_km?: number;
    tacho_foto?: string;
    gefahrene_km?: number;
    kontakt_email?: string;
    grund_bemerkung?: string;
  };
}

export const APP_IDS = {
  FAHRTENBUCH: '6b0839c9645490cbebbca859',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'fahrtenbuch': {
    art_der_fahrt: [{ key: "dienstfahrt", get label() { return lookupLabel('fahrtenbuch', 'art_der_fahrt', "dienstfahrt") ?? "Dienstfahrt"; } }, { key: "privatfahrt", get label() { return lookupLabel('fahrtenbuch', 'art_der_fahrt', "privatfahrt") ?? "Privatfahrt"; } }, { key: "arbeitsweg", get label() { return lookupLabel('fahrtenbuch', 'art_der_fahrt', "arbeitsweg") ?? "Fahrt zur Arbeit"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'fahrtenbuch': {
    'fahrer_vorname': 'string/text',
    'fahrer_nachname': 'string/text',
    'mitfahrer_vorname': 'string/text',
    'mitfahrer_nachname': 'string/text',
    'datum': 'date/date',
    'art_der_fahrt': 'lookup/radio',
    'von': 'geo',
    'nach': 'geo',
    'entfernung_km': 'number',
    'tacho_foto': 'file',
    'gefahrene_km': 'number',
    'kontakt_email': 'string/email',
    'grund_bemerkung': 'string/textarea',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateFahrtenbuch = StripLookup<Fahrtenbuch['fields']>;