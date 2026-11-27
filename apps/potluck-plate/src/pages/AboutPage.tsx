import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  COMING_WEIGHTS,
  COURSE_LABELS,
  COURSES,
  DEFAULT_FRIDGE_SHELVES,
  DEFAULT_OVEN_SLOTS,
  DIET_SERVINGS_MULTIPLIER,
  DUPLICATE_JACCARD_THRESHOLD,
  MAX_DISPLAY_COVERAGE,
  OVER_COVERED_THRESHOLD,
  SERVINGS_PER_PERSON,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 sm:p-6">
        <PageHeader title="About Potluck Plate" />

        <Section title="What it does">
          <p className="text-sm leading-relaxed text-muted">
            Everyone claims a dish; Potluck Plate tracks coverage by course against how many people
            are really coming (a &ldquo;maybe&rdquo; counts as half), verifies that every dietary
            group has a safe main, flags near-duplicate dishes in the same course, and suggests what
            the next person should bring.
          </p>
        </Section>

        <Section title="Rules and thresholds">
          <TableWrap>
            <Table>
              <thead>
                <Tr>
                  <Th>Rule</Th>
                  <Th>Threshold / Formula</Th>
                </Tr>
              </thead>
              <tbody>
                <Tr>
                  <Td className="font-medium">RSVP weights</Td>
                  <Td>
                    Yes = {COMING_WEIGHTS.yes}, Maybe = {COMING_WEIGHTS.maybe}, No ={' '}
                    {COMING_WEIGHTS.no}
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Course servings per person</Td>
                  <Td>
                    {COURSES.map((c) => `${COURSE_LABELS[c]} ${SERVINGS_PER_PERSON[c]}`).join(', ')}
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Coverage display cap / over-covered</Td>
                  <Td>
                    Capped at {Math.round(MAX_DISPLAY_COVERAGE * 100)}%; courses above{' '}
                    {Math.round(OVER_COVERED_THRESHOLD * 100)}% are never suggested
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Dietary coverage</Td>
                  <Td>
                    At least one safe main or side with &ge; {DIET_SERVINGS_MULTIPLIER}× servings
                    per expected guest in each dietary group (all constraints satisfied)
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Duplicate detection</Td>
                  <Td>
                    Jaccard token similarity &ge; {DUPLICATE_JACCARD_THRESHOLD} within the same
                    course after stop-word removal
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Default kitchen logistics</Td>
                  <Td>
                    {DEFAULT_OVEN_SLOTS} oven slots, {DEFAULT_FRIDGE_SHELVES} fridge shelves (host
                    configurable; locked table restricts new dishes to host)
                  </Td>
                </Tr>
              </tbody>
            </Table>
          </TableWrap>
        </Section>

        <Callout tone="info" title="Planning support note">
          Potluck Plate supports meal planning and dietary coordination; it is not medical or
          allergen-safety advice. Guests with severe allergies should always confirm ingredients
          directly with the person who prepared the dish.
        </Callout>
      </div>
    </AppShell>
  );
}
