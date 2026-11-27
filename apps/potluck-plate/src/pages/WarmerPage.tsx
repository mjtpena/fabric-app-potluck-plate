import { useCallback, useMemo, useState, type FormEvent } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AdminOnly, AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  Field,
  InlineError,
  Input,
  Meter,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { COURSE_LABELS } from '../domain/config';
import { computeLogistics } from '../domain/rules';
import { loadPotluckSnapshot, updatePotluckSettings } from '../domain/store';
import type { Schema } from '../model';

export function WarmerPage() {
  const { store, me: user } = useApp<Schema>();
  const load = useCallback(() => loadPotluckSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const potluck = state.data?.potluck ?? null;
  const dishes = state.data?.dishes ?? [];
  const logistics = useMemo(
    () => computeLogistics(potluck ?? { ovenSlots: 4, fridgeShelves: 4 }, dishes),
    [potluck, dishes],
  );

  const [ovenInput, setOvenInput] = useState('');
  const [fridgeInput, setFridgeInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSaveCapacity = async (e: FormEvent) => {
    e.preventDefault();
    if (!potluck || !user) return;
    setError(null);
    setSaving(true);
    try {
      await updatePotluckSettings(store, user, potluck, {
        ovenSlots: Number(ovenInput || logistics.ovenSlots),
        fridgeShelves: Number(fridgeInput || logistics.fridgeShelves),
      });
      setOvenInput('');
      setFridgeInput('');
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update capacities.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-6">
        <PageHeader title="Warmer Board" />

        <DataState
          state={state}
          isEmpty={(d) => !d.potluck}
          empty={<div className="text-sm text-muted">No potluck found.</div>}
        >
          {() => (
          <>
          <StatStrip>
            <Stat
              label="Oven slots used"
              value={`${logistics.heatCount} / ${logistics.ovenSlots}`}
              tone={logistics.heatOver ? 'bad' : 'ok'}
            />
            <Stat
              label="Fridge shelves used"
              value={`${logistics.fridgeCount} / ${logistics.fridgeShelves}`}
              tone={logistics.fridgeOver ? 'bad' : 'ok'}
            />
          </StatStrip>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-fg">Oven capacity</span>
                <Badge tone={logistics.heatOver ? 'bad' : 'ok'}>
                  {logistics.heatOver ? 'Over capacity' : 'Within limit'}
                </Badge>
              </div>
              <div className="mt-3">
                <Meter
                  value={logistics.heatCount}
                  max={Math.max(1, logistics.ovenSlots)}
                  tone={logistics.heatOver ? 'bad' : 'ok'}
                />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-fg">Fridge capacity</span>
                <Badge tone={logistics.fridgeOver ? 'bad' : 'ok'}>
                  {logistics.fridgeOver ? 'Over capacity' : 'Within limit'}
                </Badge>
              </div>
              <div className="mt-3">
                <Meter
                  value={logistics.fridgeCount}
                  max={Math.max(1, logistics.fridgeShelves)}
                  tone={logistics.fridgeOver ? 'bad' : 'ok'}
                />
              </div>
            </div>
          </div>

          <AdminOnly>
            <Section title="Host kitchen capacity">
              <form onSubmit={handleSaveCapacity} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="Oven slots" htmlFor="oven-slots">
                  <Input
                    id="oven-slots"
                    type="number"
                    min={1}
                    max={20}
                    value={ovenInput || String(logistics.ovenSlots)}
                    onChange={(e) => setOvenInput(e.target.value)}
                  />
                </Field>
                <Field label="Fridge shelves" htmlFor="fridge-shelves">
                  <Input
                    id="fridge-shelves"
                    type="number"
                    min={1}
                    max={20}
                    value={fridgeInput || String(logistics.fridgeShelves)}
                    onChange={(e) => setFridgeInput(e.target.value)}
                  />
                </Field>
                <div className="flex items-end">
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? 'Saving…' : 'Update capacity'}
                  </Button>
                </div>
                {error && (
                  <div className="sm:col-span-3">
                    <InlineError error={error} />
                  </div>
                )}
              </form>
            </Section>
          </AdminOnly>

          <Section title="Dishes needing heat">
            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>Dish</Th>
                    <Th>Course</Th>
                    <Th>Bringer</Th>
                    <Th numeric>Servings</Th>
                  </Tr>
                </thead>
                <tbody>
                  {logistics.heatDishes.map((d) => (
                    <Tr key={d.id}>
                      <Td className="font-medium">{d.name}</Td>
                      <Td>{COURSE_LABELS[d.course]}</Td>
                      <Td>{d.bringerName}</Td>
                      <Td numeric>{d.servings}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          </Section>

          <Section title="Dishes needing fridge">
            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>Dish</Th>
                    <Th>Course</Th>
                    <Th>Bringer</Th>
                    <Th numeric>Servings</Th>
                  </Tr>
                </thead>
                <tbody>
                  {logistics.fridgeDishes.map((d) => (
                    <Tr key={d.id}>
                      <Td className="font-medium">{d.name}</Td>
                      <Td>{COURSE_LABELS[d.course]}</Td>
                      <Td>{d.bringerName}</Td>
                      <Td numeric>{d.servings}</Td>
                    </Tr>
                  ))}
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
