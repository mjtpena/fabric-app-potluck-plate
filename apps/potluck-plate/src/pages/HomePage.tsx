import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  FloatingPanel,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  type TodayItem,
} from '@x10/shared/ui';

import { COURSE_LABELS, UNDER_COVERED_THRESHOLD } from '../domain/config';
import {
  computeCourseCoverage,
  computeDietCoverage,
  computeLogistics,
  expectedHeadcount,
  findDuplicates,
  suggest,
} from '../domain/rules';
import { loadPotluckSnapshot } from '../domain/store';
import type { Schema } from '../model';
import { PlateStage, type PlateLens } from '../plate/PlateStage';

const LENSES: { value: PlateLens; label: string; key: string }[] = [
  { value: 'coverage', label: 'Coverage', key: '1' },
  { value: 'diets', label: 'Diets', key: '2' },
  { value: 'bringers', label: 'Bringers', key: '3' },
  { value: 'logistics', label: 'Heat & fridge', key: '4' },
  { value: 'duplicates', label: 'Duplicates', key: '5' },
];

export function HomePage() {
  const { store, me: user } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<PlateLens>('coverage');
  const [viewAs, setViewAs] = useState<'host' | 'guest'>(user?.isAdmin ? 'host' : 'guest');
  const [focusId, setFocusId] = useState<string | null>(null);

  const load = useCallback(() => loadPotluckSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  useHotkeys({
    '1': () => setLens('coverage'),
    '2': () => setLens('diets'),
    '3': () => setLens('bringers'),
    '4': () => setLens('logistics'),
    '5': () => setLens('duplicates'),
    v: () => setViewAs((prev) => (prev === 'host' ? 'guest' : 'host')),
    Escape: () => setFocusId(null),
  });

  const potluck = state.data?.potluck ?? null;
  const guests = state.data?.guests ?? [];
  const dishes = state.data?.dishes ?? [];

  const headcount = useMemo(() => expectedHeadcount(guests), [guests]);
  const coverage = useMemo(() => computeCourseCoverage(guests, dishes), [guests, dishes]);
  const { groups: dietGroups } = useMemo(() => computeDietCoverage(guests, dishes), [guests, dishes]);
  const duplicates = useMemo(() => findDuplicates(dishes), [dishes]);
  const suggestion = useMemo(() => suggest(guests, dishes), [guests, dishes]);
  const logistics = useMemo(
    () => computeLogistics(potluck ?? { ovenSlots: 4, fridgeShelves: 4 }, dishes),
    [potluck, dishes],
  );

  const daysUntil = useMemo(() => {
    if (!potluck) return 0;
    const diff = new Date(potluck.date).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  }, [potluck]);

  // Today panel: 3-5 ranked clickable items
  const todayItems = useMemo<TodayItem[]>(() => {
    const items: TodayItem[] = [];
    for (const g of dietGroups) {
      if (!g.hasSafeMain) {
        items.push({
          id: `diet:${g.diet}`,
          title: `No ${g.label.toLowerCase()} main`,
          meta: `${g.expectedGuests} expected ${g.label.toLowerCase()} guests`,
          severity: 'bad',
        });
      }
    }
    for (const pair of duplicates) {
      items.push({
        id: `dish:${pair.dishA.id}`,
        title: `Duplicate ${COURSE_LABELS[pair.course].toLowerCase()}`,
        meta: `${pair.dishA.name} & ${pair.dishB.name}`,
        severity: 'warn',
      });
    }
    const under = coverage
      .filter((c) => c.ratio < UNDER_COVERED_THRESHOLD)
      .sort((a, b) => a.ratio - b.ratio);
    for (const c of under.slice(0, 2)) {
      items.push({
        id: `course:${c.course}`,
        title: `${c.label} at ${c.displayPct}%`,
        meta: `${c.servings} of ${Math.ceil(c.required)} servings`,
        severity: 'warn',
      });
    }
    if (logistics.heatOver) {
      items.push({
        id: 'course:main',
        title: `Oven over capacity (${logistics.heatCount}/${logistics.ovenSlots})`,
        meta: 'Check Warmer Board to stagger heat',
        severity: 'warn',
      });
    }
    return items.slice(0, 5);
  }, [dietGroups, duplicates, coverage, logistics]);

  const handleTodaySelect = (item: TodayItem) => {
    const id = item.id;
    setFocusId(id);
    if (id.startsWith('diet:')) setLens('diets');
    else if (id.startsWith('dish:') && duplicates.some((d) => `dish:${d.dishA.id}` === id))
      setLens('duplicates');
    else setLens('coverage');
  };

  const focusedSummary = useMemo(() => {
    if (!focusId) return null;
    if (focusId.startsWith('course:')) {
      const c = coverage.find((x) => `course:${x.course}` === focusId);
      if (!c) return null;
      return {
        title: `${c.label} · ${c.displayPct}%`,
        body: `${c.servings} of ${Math.ceil(c.required)} servings across ${c.dishes.length} dish${c.dishes.length === 1 ? '' : 'es'}.`,
      };
    }
    if (focusId.startsWith('diet:')) {
      const g = dietGroups.find((x) => `diet:${x.diet}` === focusId);
      if (!g) return null;
      return {
        title: `${g.label} · ${g.expectedGuests} expected`,
        body: g.hasSafeMain
          ? `Covered (${g.totalQualifyingServings} of ${g.requiredServings} servings).`
          : `No safe main yet. Needs at least ${Math.ceil(g.requiredServings)} servings.`,
      };
    }
    if (focusId.startsWith('dish:')) {
      const d = dishes.find((x) => `dish:${x.id}` === focusId);
      if (!d) return null;
      return {
        title: d.name,
        body: `${COURSE_LABELS[d.course]} · ${d.servings} servings · ${d.bringerName}${d.diets !== 'none' ? ` · ${d.diets}` : ''}`,
      };
    }
    return null;
  }, [focusId, coverage, dietGroups, dishes]);

  const legendItems = useMemo(
    () => [
      { label: 'On target (70–110%)', color: 'var(--accent-9)' },
      { label: 'Under 70% / Diet gap', color: 'var(--bad-solid)' },
      { label: 'Over 110% (excess)', color: 'var(--warn-solid)' },
    ],
    [],
  );

  return (
    <AppShell immersive>
      <DataState
        state={state}
        isEmpty={(d) => !d.potluck}
        empty={<div className="p-6 text-sm text-muted">No potluck yet.</div>}
      >
        {() => (
        <StagePage
          label="Potluck ceramic plate"
          view={view}
          title={potluck?.name ?? 'Potluck Plate'}
          meta={`${headcount} expected · ${dishes.length} dishes · ${daysUntil} days to go`}
          breadcrumb={[{ label: 'The Plate', onClick: () => setFocusId(null) }]}
          topRight={
            <ViewToggle
              value={view}
              onChange={setView}
              stageLabel="Plate"
              glass={view === 'stage'}
            />
          }
          lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
          legend={<Legend title="Coverage key" items={legendItems} collapsible />}
          bottomRight={
            <ViewAsSwitch
              options={[
                { value: 'host', label: 'Host' },
                { value: 'guest', label: 'Guest' },
              ]}
              value={viewAs}
              onChange={(v) => setViewAs(v as 'host' | 'guest')}
            />
          }
          side={
            <div className="flex flex-col gap-3">
              <div className="rounded-lg border border-border/70 bg-surface/80 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Next dish to bring
                </div>
                <div className="mt-1 text-sm font-semibold text-fg">{suggestion.headline}</div>
                <p className="mt-1 text-xs text-muted">{suggestion.detail}</p>
                <div className="mt-2.5">
                  <Link to="/signup">
                    <Button size="sm" variant="primary">
                      Claim a dish
                    </Button>
                  </Link>
                </div>
              </div>
              <TodayPanel
                bare
                items={todayItems}
                activeId={focusId}
                onSelect={handleTodaySelect}
              />
            </div>
          }
          sideCount={todayItems.length}
          stage={
            <div className="relative h-full w-[calc(100%-var(--side-w,0px))]">
              <PlateStage
                coverage={coverage}
                dietGroups={dietGroups}
                duplicates={duplicates}
                dishes={dishes}
                lens={lens}
                viewAs={viewAs}
                currentSub={user?.sub ?? ''}
                focusId={focusId}
                onSelect={setFocusId}
              />
              {focusedSummary && (
                <div className="pointer-events-auto absolute bottom-16 left-4 z-20 max-w-xs">
                  <FloatingPanel className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold text-fg">{focusedSummary.title}</div>
                      <button
                        type="button"
                        onClick={() => setFocusId(null)}
                        className="text-xs text-muted hover:text-fg"
                        aria-label="Close detail"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-muted">{focusedSummary.body}</p>
                  </FloatingPanel>
                </div>
              )}
            </div>
          }
          list={
            <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-6">
              <div>
                <h2 className="text-base font-semibold text-fg">Course coverage</h2>
                <TableWrap className="mt-2">
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Course</Th>
                        <Th numeric>Dishes</Th>
                        <Th numeric>Servings</Th>
                        <Th numeric>Required</Th>
                        <Th numeric>Coverage</Th>
                        <Th>Status</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {coverage.map((c) => (
                        <Tr key={c.course} data-testid={`list-course-${c.course}`}>
                          <Td className="font-medium">{c.label}</Td>
                          <Td numeric>{c.dishes.length}</Td>
                          <Td numeric>{c.servings}</Td>
                          <Td numeric>{Math.ceil(c.required)}</Td>
                          <Td numeric data-testid={`list-cov-${c.course}`}>
                            {c.displayPct}%
                          </Td>
                          <Td>
                            <Badge
                              tone={
                                c.overCovered ? 'warn' : c.ratio < 0.7 ? 'bad' : 'ok'
                              }
                            >
                              {c.overCovered ? 'Over' : c.ratio < 0.7 ? 'Under' : 'Balanced'}
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>

              <div>
                <h2 className="text-base font-semibold text-fg">Dietary coverage matrix</h2>
                <TableWrap className="mt-2">
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Diet</Th>
                        <Th numeric>Expected guests</Th>
                        <Th numeric>Qualifying servings</Th>
                        <Th numeric>Needed (1.5×)</Th>
                        <Th>Safe main</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {dietGroups.map((g) => (
                        <Tr key={g.diet} data-testid={`list-diet-${g.diet}`}>
                          <Td className="font-medium">{g.label}</Td>
                          <Td numeric>{g.expectedGuests}</Td>
                          <Td numeric>{g.totalQualifyingServings}</Td>
                          <Td numeric>{Math.ceil(g.requiredServings)}</Td>
                          <Td>
                            <Badge tone={g.hasSafeMain ? 'ok' : 'bad'}>
                              {g.hasSafeMain ? 'Covered' : 'No safe main'}
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>
            </div>
          }
        />
        )}
      </DataState>
    </AppShell>
  );
}
