import { useMemo, useState } from 'react';
import { IconAlertTriangle, IconPlus, IconCalendarEvent, IconToolsKitchen2, IconShoppingCartPlus } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor } from '@/config/plan';
import type { EnrichedBestellungen } from '@/types/enriched';
import { lookupKey, formatDate } from '@/lib/formatters';
import { LOOKUP_OPTIONS } from '@/types/app';
import { tx, appLabel } from '@/i18n';
import { format } from 'date-fns';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { KanbanWidget, type KanbanCard, type KanbanColumn, type KanbanTone } from '@/components/widgets/KanbanWidget';

type Filter = 'all' | 'week' | 'noitems';

function statusOf(b: EnrichedBestellungen): string {
  return lookupKey(b.fields.zahlungsstatus) ?? 'offen';
}

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const crud = useEntityCrud(data, {
    footer: top => {
      if (top.type !== 'bestellungen') return undefined;
      const rec = top.record as EnrichedBestellungen;
      if (statusOf(rec) === 'bezahlt') return undefined;
      const go = flowActionFor('bestellungen', 'zahlungsstatus', rec.record_id, 'bezahlt');
      return go ? { label: tx('Zahlung abschließen'), onClick: go } : undefined;
    },
  });
  const clock = useClock();
  const [filter, setFilter] = useState<Filter>('all');
  const bestellungen = crud.enriched.bestellungen as EnrichedBestellungen[];
  const positionen = crud.enriched.bestellpositionen;

  const todayKey = format(clock, 'yyyy-MM-dd');
  const weekKey = format(new Date(clock.getTime() + 7 * 86400000), 'yyyy-MM-dd');
  const dayOf = (b: EnrichedBestellungen) => (b.fields.veranstaltungsdatum ?? '').slice(0, 10);

  const withItems = useMemo(() => {
    const s = new Set<string>();
    for (const p of positionen) {
      const id = p.fields.bestellung?.split('/').pop();
      if (id) s.add(id);
    }
    return s;
  }, [positionen]);

  const failed = bestellungen.filter(b => statusOf(b) === 'fehlgeschlagen');
  const upcoming = bestellungen
    .filter(b => dayOf(b) >= todayKey && dayOf(b) !== '')
    .sort((a, b) => (a.fields.veranstaltungsdatum ?? '').localeCompare(b.fields.veranstaltungsdatum ?? ''));
  const thisWeek = upcoming.filter(b => dayOf(b) <= weekKey);
  const noItems = bestellungen.filter(b => !withItems.has(b.record_id));

  const shown = bestellungen.filter(b =>
    filter === 'week' ? thisWeek.includes(b) : filter === 'noitems' ? noItems.includes(b) : true);

  const columns: KanbanColumn[] = (LOOKUP_OPTIONS['bestellungen']?.['zahlungsstatus'] ?? []).map(o => ({ key: o.key, label: o.label }));
  const toneOf = (s: string): KanbanTone => (s === 'bezahlt' ? 'success' : s === 'offen' ? 'warning' : 'default');
  const cards: KanbanCard[] = shown.map(b => ({
    id: `bestellung:${b.record_id}`,
    column: statusOf(b),
    title: b.fields.vereinsname ?? '—',
    subtitle: `${b.fields.bestellnummer ?? ''} · ${formatDate(b.fields.veranstaltungsdatum)}`,
    tone: toneOf(statusOf(b)),
  }));

  const payAction = (b: EnrichedBestellungen) => {
    const go = flowActionFor('bestellungen', 'zahlungsstatus', b.record_id, 'bezahlt');
    return go ? { label: tx('Zahlung abschließen'), onClick: go } : undefined;
  };

  const next = upcoming[0];
  const context = failed.length > 0
    ? tx`Bei ${namen(failed.map(b => b.fields.vereinsname ?? ''))} ist die Zahlung fehlgeschlagen.`
    : next
      ? tx`Nächstes Fest: ${next.fields.vereinsname ?? ''} am ${formatDate(next.fields.veranstaltungsdatum)}.`
      : bestellungen.length > 0
        ? tx`Alle Feste sind vorbei — ${namen(bestellungen.map(b => b.fields.vereinsname ?? ''))} waren zuletzt dabei.`
        : tx`Noch keine Bestellung — sobald ein Verein bestellt, siehst du sie hier.`;

  const openRecord = (id: string) => {
    const r = bestellungen.find(b => b.record_id === id);
    if (r) crud.bestellungen.openDetail(r);
  };

  const allergenPositions = positionen.filter(p => (p.allergeneName ?? '').trim() !== '').slice(0, 20);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{context}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a href="#/intents/bestellung-aufgeben"><IconShoppingCartPlus size={16} className="mr-1 shrink-0" />{tx('Bestellung aufgeben')}</a>
          </Button>
          {crud.bestellungen.canWrite && (
            <Button size="sm" onClick={() => crud.bestellungen.openCreate({})}>
              <IconPlus size={16} className="mr-1 shrink-0" />{tx('Neue Bestellung')}
            </Button>
          )}
        </div>
      </div>

      <DashboardGrid
        variant="wide"
        hero={
          bestellungen.length === 0 ? (
            <HeroBanner
              icon={<IconToolsKitchen2 size={18} />}
              action={{ label: tx('Erste Bestellung erfassen'), onClick: () => crud.bestellungen.openCreate({}) }}
            >
              {tx('Richte dein Catering ein: erfasse die erste Bestellung eines Vereins.')}
            </HeroBanner>
          ) : failed.length > 0 ? (
            <HeroBanner
              icon={<IconAlertTriangle size={18} />}
              action={{
                label: tx('Zahlung abschließen'),
                onClick: () => {
                  const go = flowActionFor('bestellungen', 'zahlungsstatus', failed[0].record_id, 'bezahlt');
                  if (go) go(); else crud.bestellungen.openDetail(failed[0]);
                },
              }}
            >
              <b>{namen(failed.map(b => b.fields.vereinsname ?? ''))}</b> — {tx('Zahlung fehlgeschlagen, Fest am')} {formatDate(failed[0].fields.veranstaltungsdatum)}.
            </HeroBanner>
          ) : undefined
        }
        kpis={
          bestellungen.length > 0 ? (
            <StatStrip>
              <StatStripItem
                title={tx('Feste in 7 Tagen')}
                value={thisWeek.length}
                icon={<IconCalendarEvent size={16} />}
                onClick={() => setFilter(f => (f === 'week' ? 'all' : 'week'))}
                active={filter === 'week'}
              />
              <StatStripItem
                title={tx('Ohne Gerichte')}
                value={noItems.length}
                tone={noItems.length > 0 ? 'warning' : 'default'}
                icon={<IconToolsKitchen2 size={16} />}
                onClick={() => setFilter(f => (f === 'noitems' ? 'all' : 'noitems'))}
                active={filter === 'noitems'}
              />
            </StatStrip>
          ) : undefined
        }
        primary={
          <KanbanWidget
            cards={cards}
            columns={columns}
            onCardClick={card => openRecord(card.id.split(':')[1] ?? '')}
            onCardMove={(cardId, col) => {
              const rid = cardId.split(':')[1] ?? '';
              const go = flowActionFor('bestellungen', 'zahlungsstatus', rid, col);
              if (go) { go(); undoToast(tx('Zahlung wird im Ablauf bestätigt')); }
              return tx('Im Ablauf bestätigen');
            }}
            onAddCard={crud.bestellungen.canWrite ? col => crud.bestellungen.openCreate({ zahlungsstatus: col }) : undefined}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Anstehende Feste')}
              items={upcoming.slice(0, 8).map(b => ({
                id: b.record_id,
                title: b.fields.vereinsname ?? '—',
                secondLine: (
                  <>
                    <span className="text-muted-foreground">{formatDate(b.fields.veranstaltungsdatum)} · {b.hauptpaketName}</span>
                    <span className={statusOf(b) === 'bezahlt' ? 'font-medium text-emerald-600' : 'font-medium text-amber-600'}> · {b.fields.zahlungsstatus?.label}</span>
                  </>
                ),
                action: statusOf(b) === 'bezahlt' ? undefined : payAction(b),
              }))}
              onItemClick={openRecord}
              empty={{ text: tx('Keine anstehenden Feste.') }}
            />
            <WorkList
              title={tx('Gerichte mit Allergenen')}
              items={allergenPositions.map(p => ({
                id: p.record_id,
                title: `${p.fields.gericht ?? '—'} × ${p.fields.anzahl ?? 0}`,
                secondLine: (
                  <>
                    <span className="font-medium text-amber-600">{p.allergeneName}</span>
                    <span className="text-muted-foreground"> · {p.bestellungName}</span>
                  </>
                ),
              }))}
              onItemClick={id => {
                const r = positionen.find(p => p.record_id === id);
                if (r) crud.bestellpositionen.openDetail(r);
              }}
              empty={{ text: tx('Keine Gerichte mit Allergen-Hinweis.') }}
            />
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
