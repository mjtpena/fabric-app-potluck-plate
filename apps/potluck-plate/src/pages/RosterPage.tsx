import { useCallback, useMemo, useState, type FormEvent } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AdminOnly, AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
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

import { DIET_LABELS, DIET_TAGS } from '../domain/config';
import { computeDietCoverage, expectedHeadcount, parseDiets } from '../domain/rules';
import { loadPotluckSnapshot, updatePotluckSettings, upsertGuestRsvp } from '../domain/store';
import type { ComingStatus, Schema } from '../model';

export function RosterPage() {
  const { store, me: user } = useApp<Schema>();
  const load = useCallback(() => loadPotluckSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const potluck = state.data?.potluck ?? null;
  const guests = state.data?.guests ?? [];
  const dishes = state.data?.dishes ?? [];

  const myGuest = useMemo(
    () => guests.find((g) => g.guestSub === user?.sub) ?? null,
    [guests, user?.sub],
  );

  const [partySize, setPartySize] = useState<string>('');
  const [coming, setComing] = useState<ComingStatus>('yes');
  const [diets, setDiets] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeParty = partySize !== '' ? partySize : String(myGuest?.partySize ?? 1);
  const activeComing = myGuest ? (partySize !== '' || diets !== null ? coming : myGuest.coming) : coming;
  const activeDiets = diets ?? (myGuest ? parseDiets(myGuest.diet) : []);

  const headcount = useMemo(() => expectedHeadcount(guests), [guests]);
  const { groups: dietGroups } = useMemo(() => computeDietCoverage(guests, dishes), [guests, dishes]);
  const maybeCount = guests.filter((g) => g.coming === 'maybe').length;

  const toggleDiet = (tag: string) => {
    const base = activeDiets;
    setDiets(base.includes(tag) ? base.filter((t) => t !== tag) : [...base, tag]);
  };

  const handleSaveRsvp = async (e: FormEvent) => {
    e.preventDefault();
    if (!potluck || !user) return;
    setError(null);
    setSaving(true);
    try {
      await upsertGuestRsvp(store, user, myGuest, {
        potluckId: potluck.id,
        name: user.displayName,
        diet: activeDiets,
        partySize: Number(activeParty),
        coming: activeComing,
      });
      setPartySize('');
      setDiets(null);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save RSVP.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLock = async () => {
    if (!potluck || !user) return;
    setError(null);
    try {
      await updatePotluckSettings(store, user, potluck, {
        status: potluck.status === 'open' ? 'locked' : 'open',
      });
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update lock status.');
    }
  };

  return (
    <AppShell>
      <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-6">
        <PageHeader
          title="Dietary Roster"
          actions={
            potluck && (
              <AdminOnly>
                <Button variant="secondary" onClick={handleToggleLock}>
                  {potluck.status === 'open' ? 'Lock table' : 'Unlock table'}
                </Button>
              </AdminOnly>
            )
          }
        />

        <DataState
          state={state}
          isEmpty={(d) => !d.potluck}
          empty={<div className="text-sm text-muted">No potluck found.</div>}
        >
          {() => (
          <>
          <StatStrip>
            <Stat label="Weighted headcount" value={headcount} />
            <Stat label="Guests listed" value={guests.length} />
            <Stat label="Maybes (0.5×)" value={maybeCount} />
            <Stat
              label="Table status"
              value={potluck?.status === 'locked' ? 'Locked' : 'Open'}
              tone={potluck?.status === 'locked' ? 'warn' : 'ok'}
            />
          </StatStrip>

          <Section title="Your RSVP & diet">
            <form onSubmit={handleSaveRsvp} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="RSVP" htmlFor="rsvp-coming">
                <Select
                  id="rsvp-coming"
                  value={activeComing}
                  onChange={(e) => {
                    setComing(e.target.value as ComingStatus);
                    if (partySize === '') setPartySize(activeParty);
                  }}
                >
                  <option value="yes">Yes (1.0×)</option>
                  <option value="maybe">Maybe (0.5×)</option>
                  <option value="no">No (0×)</option>
                </Select>
              </Field>
              <Field label="Party size" htmlFor="rsvp-party">
                <Input
                  id="rsvp-party"
                  type="number"
                  min={1}
                  max={20}
                  value={activeParty}
                  onChange={(e) => setPartySize(e.target.value)}
                />
              </Field>
              <div className="sm:col-span-2">
                <div className="mb-1.5 text-xs font-medium text-muted">Dietary needs</div>
                <div className="flex flex-wrap gap-3">
                  {DIET_TAGS.map((tag) => (
                    <Checkbox
                      key={tag}
                      label={DIET_LABELS[tag]}
                      checked={activeDiets.includes(tag)}
                      onChange={() => toggleDiet(tag)}
                    />
                  ))}
                </div>
              </div>
              {error && (
                <div className="sm:col-span-2">
                  <InlineError error={error} />
                </div>
              )}
              <div className="sm:col-span-2">
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save RSVP'}
                </Button>
              </div>
            </form>
          </Section>

          <Section title="Diet groups">
            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>Diet</Th>
                    <Th numeric>Expected</Th>
                    <Th numeric>Safe servings</Th>
                    <Th numeric>Target (1.5×)</Th>
                    <Th>Safe main</Th>
                  </Tr>
                </thead>
                <tbody>
                  {dietGroups.map((g) => (
                    <Tr key={g.diet}>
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
          </Section>

          <Section title="Guest list">
            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>Guest</Th>
                    <Th>RSVP</Th>
                    <Th numeric>Party</Th>
                    <Th>Diet</Th>
                  </Tr>
                </thead>
                <tbody>
                  {guests.map((g) => (
                    <Tr key={g.id}>
                      <Td className="font-medium">{g.name}</Td>
                      <Td>
                        <Badge
                          tone={
                            g.coming === 'yes' ? 'ok' : g.coming === 'maybe' ? 'warn' : 'neutral'
                          }
                        >
                          {g.coming}
                        </Badge>
                      </Td>
                      <Td numeric>{g.partySize}</Td>
                      <Td className="text-xs text-muted">{g.diet}</Td>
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
