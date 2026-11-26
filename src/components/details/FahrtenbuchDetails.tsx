import type { Fahrtenbuch } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';
import { MapRouteLinks } from '@/components/widgets/MapWidget';
import { usePermissions } from '@/lib/permissions';

export interface FahrtenbuchDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Fahrtenbuch;
}

export function FahrtenbuchDetails({
  record,
}: FahrtenbuchDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('fahrtenbuch', 'fahrer_vorname')} value={record.fields.fahrer_vorname} format="text" />
        <RecordField label={fieldLabel('fahrtenbuch', 'fahrer_nachname')} value={record.fields.fahrer_nachname} format="text" />
        <RecordField label={fieldLabel('fahrtenbuch', 'mitfahrer_vorname')} value={record.fields.mitfahrer_vorname} format="text" />
        <RecordField label={fieldLabel('fahrtenbuch', 'mitfahrer_nachname')} value={record.fields.mitfahrer_nachname} format="text" />
        <RecordField label={fieldLabel('fahrtenbuch', 'datum')} value={record.fields.datum} format="date" />
        <RecordField label={fieldLabel('fahrtenbuch', 'art_der_fahrt')} value={record.fields.art_der_fahrt} format="pill" />
        <RecordField label={fieldLabel('fahrtenbuch', 'von')}>
          {record.fields.von ? (
            <div className="space-y-1">
              <div>{record.fields.von.info ?? `${record.fields.von.lat}, ${record.fields.von.long}`}</div>
              {/* Directions links — the map popup is hover-fleeting; the overlay
                  is the only mobile-reachable place for navigation. */}
              <MapRouteLinks lat={record.fields.von.lat} long={record.fields.von.long} />
            </div>
          ) : '—'}
        </RecordField>
        <RecordField label={fieldLabel('fahrtenbuch', 'nach')}>
          {record.fields.nach ? (
            <div className="space-y-1">
              <div>{record.fields.nach.info ?? `${record.fields.nach.lat}, ${record.fields.nach.long}`}</div>
              {/* Directions links — the map popup is hover-fleeting; the overlay
                  is the only mobile-reachable place for navigation. */}
              <MapRouteLinks lat={record.fields.nach.lat} long={record.fields.nach.long} />
            </div>
          ) : '—'}
        </RecordField>
        <RecordField label={fieldLabel('fahrtenbuch', 'entfernung_km')} value={record.fields.entfernung_km} format="text" />
        <RecordField label={fieldLabel('fahrtenbuch', 'tacho_foto')} className="md:col-span-2">
          {record.fields.tacho_foto ? (
            <MediaThumbnail src={record.fields.tacho_foto as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
        <RecordField label={fieldLabel('fahrtenbuch', 'gefahrene_km')} value={record.fields.gefahrene_km} format="text" />
        <RecordField label={fieldLabel('fahrtenbuch', 'kontakt_email')} value={record.fields.kontakt_email} format="email" />
        <RecordField label={fieldLabel('fahrtenbuch', 'grund_bemerkung')} value={record.fields.grund_bemerkung} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.FAHRTENBUCH} recordId={record.record_id} readOnly={!perms.canWrite('fahrtenbuch')} />
    </>
  );
}
