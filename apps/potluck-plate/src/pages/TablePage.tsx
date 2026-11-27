import { useCallback, useMemo } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { computeCourseCoverage, expectedHeadcount } from '../domain/rules';
import { loadPotluckSnapshot } from '../domain/store';
import type { Schema } from '../model';

export function TablePage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadPotluckSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const potluck = state.data?.potluck ?? null;
  const guests = state.data?.guests ?? [];
  const dishes = state.data?.dishes ?? [];

  const coverage = useMemo(() => computeCourseCoverage(guests, dishes), [guests, dishes]);
  const headcount = useMemo(() => expectedHeadcount(guests), [guests]);

  return (
    <AppShell>
      <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-6">
        <PageHeader
          title="Run of the Table"
          meta={potluck ? `${potluck.name} · ${headcount} expected guests` : undefined}
          actions={
            <Button variant="secondary" onClick={() => window.print()}>
              Print table list
            </Button>
          }
        />

        <DataState
          state={state}
          isEmpty={(d) => !d.potluck}
          empty={<div className="text-sm text-muted">No potluck found.</div>}
        >
          {() => (
          <>
          {coverage.map((c) => (
            <Section
              key={c.course}
              title={`${c.label} (${c.servings} / ${Math.ceil(c.required)} servings · ${c.displayPct}%)`}
            >
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Dish</Th>
                      <Th>Bringer</Th>
                      <Th numeric>Servings</Th>
                      <Th>Diets</Th>
                      <Th>Kitchen</Th>
                      <Th>Status</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {c.dishes.map((d) => (
                      <Tr key={d.id}>
                        <Td className="font-medium">{d.name}</Td>
                        <Td>{d.bringerName}</Td>
                        <Td numeric>{d.servings}</Td>
                        <Td className="text-xs text-muted">{d.diets}</Td>
                        <Td className="text-xs text-muted">
                          {[d.needsHeat ? 'Heat' : null, d.needsFridge ? 'Fridge' : null]
                            .filter(Boolean)
                            .join(', ') || 'Room temp'}
                        </Td>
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
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>
          ))}
          </>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
