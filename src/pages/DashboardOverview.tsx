import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { IconCamera, IconPlus, IconRoute } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { Fahrtenbuch } from '@/types/app';
import { formatDate } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { Button } from '@/components/ui/button';
import { ChartWidget, type ChartRow, type ChartSegment } from '@/components/widgets/ChartWidget';

type Filter = 'all' | 'notacho' | 'nokm';

const fahrerName = (r: Fahrtenbuch) =>
  [r.fields.fahrer_vorname, r.fields.fahrer_nachname].filter(Boolean).join(' ');

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { fahrtenbuch } = data;
  const clock = useClock();
  const [filter, setFilter] = useState<Filter>('all');
  const [sel, setSel] = useState<ChartSegment<Fahrtenbuch> | null>(null);
  const [showAll, setShowAll] = useState(false);

  // One next step for the overlay footer, the work list and the list rows: add the tacho photo (owned by a flow).
  const tachoAction = (r: Fahrtenbuch) => {
    if (r.fields.tacho_foto) return undefined;
    const go = flowActionFor('fahrtenbuch', 'tacho_foto', r.record_id);
    return go ? { label: tx('Foto'), onClick: go } : undefined;
  };

  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'fahrtenbuch') return undefined;
      const a = tachoAction(top.record as Fahrtenbuch);
      return a ? { label: tx('Tachometer-Foto hinzufügen'), onClick: a.onClick } : undefined;
    },
  });

  void clock;
  const sorted = useMemo(
    () => [...fahrtenbuch].sort((a, b) =>
      (b.fields.datum ?? '').localeCompare(a.fields.datum ?? '') || b.createdat.localeCompare(a.createdat)),
    [fahrtenbuch],
  );
  const rows = useMemo<ChartRow<Fahrtenbuch>[]>(
    () => sorted.map(r => ({ id: `fahrtenbuch:${r.record_id}`, data: r })),
    [sorted],
  );

  const noTacho = sorted.filter(r => !r.fields.tacho_foto);
  const noKm = sorted.filter(r => r.fields.gefahrene_km == null);
  const incomplete = sorted.filter(r => !r.fields.tacho_foto || r.fields.gefahrene_km == null);

  const visible = rows
    .filter(r => !sel || sel.test(r))
    .filter(r => filter === 'all' || (filter === 'notacho' ? !r.data.fields.tacho_foto : r.data.fields.gefahrene_km == null))
    .map(r => r.data);
  const shown = showAll ? visible : visible.slice(0, 8);

  const recentNames = namen(sorted.slice(0, 4).map(r => r.fields.fahrer_vorname ?? fahrerName(r)).filter(Boolean) as string[]);
  const context = sorted.length === 0
    ? tx('Noch keine Fahrt im Buch — erfasse die erste.')
    : incomplete.length > 0
      ? tx`Zuletzt unterwegs: ${recentNames}. Bei ${countOf('fahrtenbuch', incomplete.length, appLabel('fahrtenbuch'))} fehlen noch Tacho-Foto oder gefahrene Kilometer.`
      : tx`Zuletzt unterwegs: ${recentNames}. Alle Fahrten sind vollständig dokumentiert.`;

  const newTrip = (
    <Button asChild className="w-full sm:w-auto">
      <a href="#/intents/fahrt-erfassen"><IconPlus size={16} className="shrink-0" />{tx('Neue Fahrt erfassen')}</a>
    </Button>
  );

  const toggle = (f: Filter) => setFilter(cur => (cur === f ? 'all' : f));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{context}</p>
        </div>
        {newTrip}
      </div>

      {sorted.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[27px] bg-card p-10 text-center shadow-lg">
          <IconRoute size={48} className="text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{tx('Dein Fahrtenbuch ist noch leer.')}</p>
          {newTrip}
        </div>
      ) : (
        <DashboardGrid
          variant="split"
          kpis={
            <StatStrip>
              <StatStripItem
                title={tx('Ohne Tacho-Foto')}
                value={noTacho.length}
                icon={<IconCamera size={18} className="text-muted-foreground" />}
                tone={noTacho.length > 0 ? 'warning' : 'default'}
                onClick={() => toggle('notacho')}
                active={filter === 'notacho'}
              />
              <StatStripItem
                title={tx('Ohne gefahrene km')}
                value={noKm.length}
                icon={<IconRoute size={18} className="text-muted-foreground" />}
                tone={noKm.length > 0 ? 'warning' : 'default'}
                onClick={() => toggle('nokm')}
                active={filter === 'nokm'}
              />
            </StatStrip>
          }
          aside={
            <>
              <ChartWidget<Fahrtenbuch>
                title={tx('Fahrten je Art der Fahrt')}
                rows={rows}
                dimension={{ kind: 'category', accessor: r => r.data.fields.art_der_fahrt, label: tx('Art der Fahrt') }}
                measure={{ aggregate: 'sum', label: tx('Kilometer'), value: r => r.data.fields.entfernung_km ?? null, format: 'number' }}
                interaction={{ mode: 'filter', selectedKey: sel?.key ?? null, onSelect: setSel }}
              />
              <WorkList
                title={tx('Unvollständige Fahrten')}
                items={incomplete.map(r => ({
                  id: r.record_id,
                  title: `${formatDate(r.fields.datum)} · ${fahrerName(r)}`,
                  secondLine: (
                    <span className="font-medium text-amber-600">
                      {!r.fields.tacho_foto ? tx('Tacho-Foto fehlt') : tx('Gefahrene km fehlen')}
                    </span>
                  ),
                  action: tachoAction(r),
                }))}
                onItemClick={id => {
                  const r = fahrtenbuch.find(x => x.record_id === id);
                  if (r) crud.fahrtenbuch.openDetail(r);
                }}
                empty={{ text: tx('Alles vollständig — jede Fahrt hat Foto und Kilometer.') }}
              />
            </>
          }
          primary={
            // widget rejected: none — no widget covers a chronological logbook list; the cards open the shared overlay
            <section className="overflow-hidden rounded-[27px] bg-card p-5 shadow-lg">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {tx('Neueste Fahrten')}
                </h2>
                <span className="text-xs text-muted-foreground">
                  {countOf('fahrtenbuch', visible.length, appLabel('fahrtenbuch'))}
                </span>
              </div>
              {shown.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">{tx('Keine Fahrt passt zu diesem Filter.')}</p>
              ) : (
                <ul className="divide-y">
                  {shown.map(r => (
                    <li key={r.record_id}>
                      <button
                        type="button"
                        onClick={() => crud.fahrtenbuch.openDetail(r)}
                        className="flex w-full min-w-0 items-center gap-3 py-3 text-left hover:bg-muted/50"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">
                            {formatDate(r.fields.datum)} · {fahrerName(r)}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {r.fields.art_der_fahrt?.label ?? '—'}
                            {r.fields.von?.info ? ` · ${r.fields.von.info}` : ''}
                            {r.fields.nach?.info ? ` → ${r.fields.nach.info}` : ''}
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-xs">
                          <div className="font-medium">
                            {r.fields.entfernung_km != null ? `${r.fields.entfernung_km} km` : '—'}
                          </div>
                          <div className={r.fields.gefahrene_km != null ? 'text-muted-foreground' : 'text-amber-600'}>
                            {r.fields.gefahrene_km != null ? tx`${r.fields.gefahrene_km} km gefahren` : tx('km offen')}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {visible.length > 8 && (
                <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setShowAll(v => !v)}>
                  {showAll ? tx('Weniger anzeigen') : tx`Alle ${visible.length} anzeigen`}
                </Button>
              )}
            </section>
          }
        />
      )}
      {crud.surfaces}
    </div>
  );
}
