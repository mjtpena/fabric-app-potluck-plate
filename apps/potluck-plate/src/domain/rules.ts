import type { Course, DietTag, Dish, Guest, Potluck } from '../model';
import {
  COMING_WEIGHTS,
  COURSES,
  COURSE_LABELS,
  DEFAULT_FRIDGE_SHELVES,
  DEFAULT_OVEN_SLOTS,
  DIET_LABELS,
  DIET_SERVINGS_MULTIPLIER,
  DIET_TAGS,
  DUPLICATE_JACCARD_THRESHOLD,
  MAX_DISPLAY_COVERAGE,
  OVER_COVERED_THRESHOLD,
  SERVINGS_PER_PERSON,
  STOP_WORDS,
} from './config';

/** Parse a comma-separated diet string into normalised diet tags (excluding 'none'). */
export function parseDiets(raw: string): Exclude<DietTag, 'none'>[] {
  const valid = new Set<string>(DIET_TAGS);
  const seen = new Set<Exclude<DietTag, 'none'>>();
  for (const part of raw.split(',')) {
    const clean = part.trim().toLowerCase();
    if (clean && clean !== 'none' && valid.has(clean)) {
      seen.add(clean as Exclude<DietTag, 'none'>);
    }
  }
  return [...seen];
}

/** Format diet tags back into a canonical comma-separated string. */
export function formatDiets(tags: readonly string[]): string {
  const parsed = parseDiets(tags.join(','));
  return parsed.length ? parsed.join(', ') : 'none';
}

/** Rule 1: Expected headcount from guests (yes = 1, maybe = 0.5, no = 0). */
export function expectedHeadcount(guests: readonly Guest[]): number {
  return guests.reduce((sum, g) => sum + g.partySize * COMING_WEIGHTS[g.coming], 0);
}

/** Rule 1: Required servings for a given course. */
export function requiredServings(guests: readonly Guest[], course: Course): number {
  const headcount = expectedHeadcount(guests);
  return Math.round(headcount * SERVINGS_PER_PERSON[course] * 10) / 10;
}

export interface CourseCoverage {
  course: Course;
  label: string;
  dishes: Dish[];
  servings: number;
  required: number;
  /** Raw ratio servings / required (0 if required is 0). */
  ratio: number;
  /** Display ratio capped at MAX_DISPLAY_COVERAGE (1.3 = 130%). */
  displayRatio: number;
  /** Rounded percentage for display (capped at 130). */
  displayPct: number;
  /** Uncapped rounded percentage. */
  rawPct: number;
  deficit: number;
  overCovered: boolean;
}

/** Rule 1: Course-by-course coverage summary. */
export function computeCourseCoverage(
  guests: readonly Guest[],
  dishes: readonly Dish[],
): CourseCoverage[] {
  return COURSES.map((course) => {
    const courseDishes = dishes.filter((d) => d.course === course);
    const servings = courseDishes.reduce((sum, d) => sum + d.servings, 0);
    const required = requiredServings(guests, course);
    const ratio = required > 0 ? servings / required : 0;
    const displayRatio = Math.min(ratio, MAX_DISPLAY_COVERAGE);
    const displayPct = Math.round(displayRatio * 100);
    const rawPct = Math.round(ratio * 100);
    const deficit = Math.max(0, Math.round((required - servings) * 10) / 10);
    return {
      course,
      label: COURSE_LABELS[course],
      dishes: courseDishes,
      servings,
      required,
      ratio,
      displayRatio,
      displayPct,
      rawPct,
      deficit,
      overCovered: ratio > OVER_COVERED_THRESHOLD,
    };
  });
}

/** Does a dish satisfy all required dietary constraints? */
export function dishSatisfiesAll(dish: Dish, constraints: readonly Exclude<DietTag, 'none'>[]): boolean {
  if (constraints.length === 0) return true;
  const dishDiets = new Set(parseDiets(dish.diets));
  // Vegan implies vegetarian and dairy-free
  if (dishDiets.has('vegan')) {
    dishDiets.add('vegetarian');
    dishDiets.add('dairy-free');
  }
  return constraints.every((c) => dishDiets.has(c));
}

export interface DietGroupStatus {
  diet: Exclude<DietTag, 'none'>;
  label: string;
  expectedGuests: number;
  requiredServings: number;
  qualifyingMainServings: number;
  qualifyingSideServings: number;
  totalQualifyingServings: number;
  hasSafeMain: boolean;
  covered: boolean;
  qualifyingDishes: Dish[];
}

export interface MultiConstraintGap {
  guestId: string;
  guestName: string;
  constraints: Exclude<DietTag, 'none'>[];
  expectedParty: number;
  covered: boolean;
}

/** Rule 2: Dietary coverage across all diet groups and multi-constraint guests. */
export function computeDietCoverage(
  guests: readonly Guest[],
  dishes: readonly Dish[],
): { groups: DietGroupStatus[]; multiConstraintGaps: MultiConstraintGap[] } {
  const mainOrSide = dishes.filter((d) => d.course === 'main' || d.course === 'side');
  const groups: DietGroupStatus[] = [];

  for (const diet of DIET_TAGS) {
    const matchingGuests = guests.filter(
      (g) => g.coming !== 'no' && parseDiets(g.diet).includes(diet),
    );
    const expectedGuests = matchingGuests.reduce(
      (sum, g) => sum + g.partySize * COMING_WEIGHTS[g.coming],
      0,
    );
    if (expectedGuests <= 0) continue;

    const req = Math.ceil(expectedGuests * DIET_SERVINGS_MULTIPLIER * 10) / 10;
    const qualifying = mainOrSide.filter((d) => dishSatisfiesAll(d, [diet]));
    const mainServings = qualifying
      .filter((d) => d.course === 'main')
      .reduce((s, d) => s + d.servings, 0);
    const sideServings = qualifying
      .filter((d) => d.course === 'side')
      .reduce((s, d) => s + d.servings, 0);
    const total = mainServings + sideServings;
    const hasSafeMain = mainServings > 0;
    const covered = hasSafeMain && total >= req;

    groups.push({
      diet,
      label: DIET_LABELS[diet],
      expectedGuests,
      requiredServings: req,
      qualifyingMainServings: mainServings,
      qualifyingSideServings: sideServings,
      totalQualifyingServings: total,
      hasSafeMain,
      covered,
      qualifyingDishes: qualifying,
    });
  }

  // Also check guests with multiple simultaneous constraints
  const multiConstraintGaps: MultiConstraintGap[] = [];
  for (const g of guests) {
    if (g.coming === 'no') continue;
    const constraints = parseDiets(g.diet);
    if (constraints.length < 2) continue;
    const expectedParty = g.partySize * COMING_WEIGHTS[g.coming];
    const req = expectedParty * DIET_SERVINGS_MULTIPLIER;
    const qualifying = mainOrSide.filter((d) => dishSatisfiesAll(d, constraints));
    const total = qualifying.reduce((s, d) => s + d.servings, 0);
    const hasMain = qualifying.some((d) => d.course === 'main');
    if (!hasMain || total < req) {
      multiConstraintGaps.push({
        guestId: g.id,
        guestName: g.name,
        constraints,
        expectedParty,
        covered: false,
      });
    }
  }

  return { groups, multiConstraintGaps };
}

/** Rule 3: Normalise a dish name into a set of meaningful tokens. */
export function normaliseDishTokens(name: string): Set<string> {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length > 1 && !STOP_WORDS.has(tok));
  return new Set(cleaned);
}

/** Rule 3: Jaccard similarity between two token sets. */
export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  for (const tok of a) {
    if (b.has(tok)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface DuplicatePair {
  dishA: Dish;
  dishB: Dish;
  course: Course;
  similarity: number;
}

/** Rule 3: Find duplicate dish pairs within the same course (Jaccard >= 0.6). */
export function findDuplicates(dishes: readonly Dish[]): DuplicatePair[] {
  const pairs: DuplicatePair[] = [];
  const tokenMap = new Map<string, Set<string>>();
  for (const d of dishes) {
    tokenMap.set(d.id, normaliseDishTokens(d.name));
  }
  for (let i = 0; i < dishes.length; i++) {
    for (let j = i + 1; j < dishes.length; j++) {
      const a = dishes[i];
      const b = dishes[j];
      if (a.course !== b.course) continue;
      const sim = jaccardSimilarity(tokenMap.get(a.id)!, tokenMap.get(b.id)!);
      if (sim >= DUPLICATE_JACCARD_THRESHOLD) {
        pairs.push({ dishA: a, dishB: b, course: a.course, similarity: Math.round(sim * 100) / 100 });
      }
    }
  }
  return pairs;
}

export interface DishSuggestion {
  kind: 'diet-gap' | 'course-deficit' | 'balanced';
  course: Course;
  diet?: Exclude<DietTag, 'none'>;
  servingsNeeded: number;
  headline: string;
  detail: string;
}

/**
 * Rule 4: Pure suggestion for what the next person should bring.
 * Priority:
 * 1. Any dietary group without a safe main (or under 1.5x coverage), sorted by expected guests desc.
 * 2. The course with the largest weighted deficit, never a course already over 110%.
 */
export function suggest(guests: readonly Guest[], dishes: readonly Dish[]): DishSuggestion {
  const { groups } = computeDietCoverage(guests, dishes);
  const missingMain = groups
    .filter((g) => !g.hasSafeMain)
    .sort((a, b) => b.expectedGuests - a.expectedGuests);

  if (missingMain.length > 0) {
    const gap = missingMain[0];
    const servingsNeeded = Math.max(4, Math.ceil(gap.requiredServings));
    return {
      kind: 'diet-gap',
      course: 'main',
      diet: gap.diet,
      servingsNeeded,
      headline: `Bring a ${gap.label.toLowerCase()} main (${servingsNeeded} servings)`,
      detail: `${gap.expectedGuests} expected ${gap.label.toLowerCase()} guest${gap.expectedGuests === 1 ? '' : 's'} currently have no safe main dish.`,
    };
  }

  const underDiet = groups
    .filter((g) => !g.covered)
    .sort((a, b) => (b.requiredServings - b.totalQualifyingServings) - (a.requiredServings - a.totalQualifyingServings));

  if (underDiet.length > 0) {
    const gap = underDiet[0];
    const servingsNeeded = Math.max(2, Math.ceil(gap.requiredServings - gap.totalQualifyingServings));
    return {
      kind: 'diet-gap',
      course: 'main',
      diet: gap.diet,
      servingsNeeded,
      headline: `Bring a ${gap.label.toLowerCase()} main or side (${servingsNeeded} servings)`,
      detail: `${gap.label} guests need ${gap.requiredServings} servings total (${gap.totalQualifyingServings} covered so far).`,
    };
  }

  const coverage = computeCourseCoverage(guests, dishes);
  const eligible = coverage
    .filter((c) => !c.overCovered && c.deficit > 0)
    .sort((a, b) => b.deficit - a.deficit);

  if (eligible.length > 0) {
    const top = eligible[0];
    const servingsNeeded = Math.max(2, Math.ceil(top.deficit));
    return {
      kind: 'course-deficit',
      course: top.course,
      servingsNeeded,
      headline: `Bring a ${top.label.toLowerCase()} (${servingsNeeded} servings)`,
      detail: `${top.label} is at ${top.displayPct}% coverage (${top.servings} of ${Math.ceil(top.required)} servings needed).`,
    };
  }

  return {
    kind: 'balanced',
    course: 'drink',
    servingsNeeded: 4,
    headline: 'The table is balanced',
    detail: 'Every course and dietary group is covered. A light drink or garnish is welcome.',
  };
}

export interface LogisticsStatus {
  heatCount: number;
  ovenSlots: number;
  heatOver: boolean;
  fridgeCount: number;
  fridgeShelves: number;
  fridgeOver: boolean;
  heatDishes: Dish[];
  fridgeDishes: Dish[];
}

/** Rule 5: Logistics warnings for oven slots and fridge shelves. */
export function computeLogistics(
  potluck: Pick<Potluck, 'ovenSlots' | 'fridgeShelves'>,
  dishes: readonly Dish[],
): LogisticsStatus {
  const ovenSlots = potluck.ovenSlots ?? DEFAULT_OVEN_SLOTS;
  const fridgeShelves = potluck.fridgeShelves ?? DEFAULT_FRIDGE_SHELVES;
  const heatDishes = dishes.filter((d) => d.needsHeat);
  const fridgeDishes = dishes.filter((d) => d.needsFridge);
  return {
    heatCount: heatDishes.length,
    ovenSlots,
    heatOver: heatDishes.length > ovenSlots,
    fridgeCount: fridgeDishes.length,
    fridgeShelves,
    fridgeOver: fridgeDishes.length > fridgeShelves,
    heatDishes,
    fridgeDishes,
  };
}
