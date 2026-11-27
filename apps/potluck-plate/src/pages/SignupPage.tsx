import { useCallback, useMemo, useState, type FormEvent } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  Checkbox,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { COURSE_LABELS, COURSES, DIET_LABELS, DIET_TAGS } from '../domain/config';
import {
  computeCourseCoverage,
  computeDietCoverage,
  findDuplicates,
  suggest,
} from '../domain/rules';
import { addDish, loadPotluckSnapshot, removeDish, updateDishStatus } from '../domain/store';
import type { Course, Dish, DishStatus, Schema } from '../model';

export function SignupPage() {
  const { store, me: user } = useApp<Schema>();
  const load = useCallback(() => loadPotluckSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const [name, setName] = useState('');
  const [course, setCourse] = useState<Course>('main');
  const [servings, setServings] = useState('8');
  const [selectedDiets, setSelectedDiets] = useState<string[]>([]);
  const [needsHeat, setNeedsHeat] = useState(false);
  const [needsFridge, setNeedsFridge] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const potluck = state.data?.potluck ?? null;
  const guests = state.data?.guests ?? [];
  const dishes = state.data?.dishes ?? [];

  const suggestion = useMemo(() => suggest(guests, dishes), [guests, dishes]);
  const duplicates = useMemo(() => findDuplicates(dishes), [dishes]);
  const coverage = useMemo(() => computeCourseCoverage(guests, dishes), [guests, dishes]);
  const { groups: dietGroups } = useMemo(() => computeDietCoverage(guests, dishes), [guests, dishes]);

  const duplicateIds = useMemo(() => {
    const s = new Set<string>();
    for (const p of duplicates) {
      s.add(p.dishA.id);
      s.add(p.dishB.id);
    }
    return s;
  }, [duplicates]);

  const toggleDiet = (tag: string) => {
    setSelectedDiets((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const applySuggestion = () => {
    setCourse(suggestion.course);
    setServings(String(suggestion.servingsNeeded));
    if (suggestion.diet) {
      setSelectedDiets([suggestion.diet]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!potluck || !user) return;
    setError(null);
    setSubmitting(true);
    try {
      await addDish(store, user, {
        potluckId: potluck.id,
        name,
        course,
        servings: Number(servings),
        diets: selectedDiets,
        needsHeat,
        needsFridge,
      });
      setName('');
      setSelectedDiets([]);
      setNeedsHeat(false);
      setNeedsFridge(false);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add dish.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (dish: Dish, next: DishStatus) => {
    if (!user) return;
    setError(null);
    try {
      await updateDishStatus(store, user, dish, next);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const handleDelete = async (dish: Dish) => {
    if (!user) return;
    setError(null);
    try {
      await removeDish(store, user, dish);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove dish.');
    }
  };

  const dietGapCount = dietGroups.filter((g) => !g.hasSafeMain).length;
  const overCount = coverage.filter((c) => c.overCovered).length;
  const isLockedForUser = potluck?.status === 'locked' && !user?.isAdmin;

  return (
    <AppShell>
      <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-6">
        <PageHeader
          title="Sign-up Sheet"
          meta={potluck ? `${potluck.name} · ${potluck.status === 'locked' ? 'Locked' : 'Open'}` : undefined}
        />

        <DataState
          state={state}
          isEmpty={(d) => !d.potluck}
          empty={<div className="text-sm text-muted">No potluck found.</div>}
        >
          {() => (
          <>
          <StatStrip>
            <Stat label="Dishes claimed" value={dishes.length} />
            <Stat label="Diet gaps" value={dietGapCount} tone={dietGapCount > 0 ? 'bad' : 'ok'} />
            <Stat label="Duplicate pairs" value={duplicates.length} tone={duplicates.length > 0 ? 'warn' : 'ok'} />
            <Stat label="Over-covered courses" value={overCount} tone={overCount > 0 ? 'warn' : 'ok'} />
          </StatStrip>

          <Callout
            tone={suggestion.kind === 'diet-gap' ? 'warn' : 'info'}
            title={`What's missing: ${suggestion.headline}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{suggestion.detail}</span>
              <Button size="sm" variant="secondary" onClick={applySuggestion}>
                Use suggestion
              </Button>
            </div>
          </Callout>

          <Section title="Claim a dish">
            {isLockedForUser ? (
              <Callout tone="warn" title="Table is locked">
                Only the host can add dishes once the potluck is locked.
              </Callout>
            ) : (
              <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Dish name" htmlFor="dish-name">
                  <Input
                    id="dish-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Roasted Lentil & Squash Wellington"
                    required
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Course" htmlFor="dish-course">
                    <Select
                      id="dish-course"
                      value={course}
                      onChange={(e) => setCourse(e.target.value as Course)}
                    >
                      {COURSES.map((c) => (
                        <option key={c} value={c}>
                          {COURSE_LABELS[c]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Servings" htmlFor="dish-servings">
                    <Input
                      id="dish-servings"
                      type="number"
                      min={1}
                      max={100}
                      value={servings}
                      onChange={(e) => setServings(e.target.value)}
                      required
                    />
                  </Field>
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1.5 text-xs font-medium text-muted">Diets satisfied</div>
                  <div className="flex flex-wrap gap-3">
                    {DIET_TAGS.map((tag) => (
                      <Checkbox
                        key={tag}
                        label={DIET_LABELS[tag]}
                        checked={selectedDiets.includes(tag)}
                        onChange={() => toggleDiet(tag)}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
                  <Checkbox
                    label="Needs oven / heat"
                    checked={needsHeat}
                    onChange={setNeedsHeat}
                  />
                  <Checkbox
                    label="Needs fridge space"
                    checked={needsFridge}
                    onChange={setNeedsFridge}
                  />
                </div>

                {error && (
                  <div className="sm:col-span-2">
                    <InlineError error={error} />
                  </div>
                )}

                <div className="sm:col-span-2">
                  <Button type="submit" variant="primary" disabled={submitting}>
                    {submitting ? 'Claiming…' : 'Claim dish'}
                  </Button>
                </div>
              </form>
            )}
          </Section>

          <Section title="Claimed dishes">
            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>Dish</Th>
                    <Th>Course</Th>
                    <Th>Bringer</Th>
                    <Th numeric>Servings</Th>
                    <Th>Diets</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </thead>
                <tbody>
                  {dishes.map((d) => {
                    const isDup = duplicateIds.has(d.id);
                    const canEdit = user?.isAdmin || user?.sub === d.bringerSub;
                    return (
                      <Tr key={d.id}>
                        <Td className="font-medium">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{d.name}</span>
                            {isDup && <Badge tone="warn">Duplicate</Badge>}
                          </div>
                        </Td>
                        <Td>{COURSE_LABELS[d.course]}</Td>
                        <Td>{d.bringerName}</Td>
                        <Td numeric>{d.servings}</Td>
                        <Td className="text-xs text-muted">{d.diets}</Td>
                        <Td>
                          <Badge
                            tone={
                              d.status === 'arrived'
                                ? 'ok'
                                : d.status === 'confirmed'
                                  ? 'info'
                                  : 'neutral'
                            }
                          >
                            {d.status}
                          </Badge>
                        </Td>
                        <Td>
                          {canEdit && (
                            <div className="flex items-center gap-2">
                              {d.status !== 'arrived' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    handleStatusChange(
                                      d,
                                      d.status === 'planned' ? 'confirmed' : 'arrived',
                                    )
                                  }
                                >
                                  {d.status === 'planned' ? 'Confirm' : 'Mark arrived'}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDelete(d)}
                              >
                                Remove
                              </Button>
                            </div>
                          )}
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
          </Section>
          </>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
