import { describe, expect, it } from 'vitest';

import type { Dish, Guest } from '../model';
import {
  computeCourseCoverage,
  computeDietCoverage,
  computeLogistics,
  expectedHeadcount,
  findDuplicates,
  jaccardSimilarity,
  normaliseDishTokens,
  requiredServings,
  suggest,
} from './rules';

const mkGuest = (overrides: Partial<Guest> = {}): Guest => ({
  id: 'g1',
  potluckId: 'p1',
  guestSub: 'u1',
  name: 'Guest',
  diet: 'none',
  partySize: 1,
  coming: 'yes',
  ...overrides,
});

const mkDish = (overrides: Partial<Dish> = {}): Dish => ({
  id: 'd1',
  potluckId: 'p1',
  bringerSub: 'u1',
  bringerName: 'Bringer',
  name: 'Dish',
  course: 'main',
  servings: 8,
  diets: 'none',
  needsHeat: false,
  needsFridge: false,
  status: 'confirmed',
  ...overrides,
});

describe('Rule 1: Required servings & maybe-as-half', () => {
  it('treats yes=1, maybe=0.5, no=0 in expectedHeadcount and requiredServings', () => {
    const guests: Guest[] = [
      mkGuest({ id: 'g1', partySize: 4, coming: 'yes' }), // 4
      mkGuest({ id: 'g2', partySize: 4, coming: 'maybe' }), // 2
      mkGuest({ id: 'g3', partySize: 3, coming: 'no' }), // 0
    ];
    expect(expectedHeadcount(guests)).toBe(6);
    expect(requiredServings(guests, 'main')).toBe(6); // 6 * 1.0
    expect(requiredServings(guests, 'side')).toBe(7.8); // 6 * 1.3
    expect(requiredServings(guests, 'starter')).toBe(4.2); // 6 * 0.7
    expect(requiredServings(guests, 'drink')).toBe(9); // 6 * 1.5
  });

  it('caps display coverage at 130% while flagging overCovered above 110%', () => {
    const guests = [mkGuest({ partySize: 10, coming: 'yes' })];
    const dishes = [mkDish({ course: 'dessert', servings: 20 })]; // 200%
    const cov = computeCourseCoverage(guests, dishes).find((c) => c.course === 'dessert')!;
    expect(cov.rawPct).toBe(200);
    expect(cov.displayPct).toBe(130);
    expect(cov.overCovered).toBe(true);
  });
});

describe('Rule 2: Dietary coverage', () => {
  it('flags a diet group with no safe main and clears it when a qualifying dish is added', () => {
    const guests = [
      mkGuest({ id: 'g1', partySize: 2, coming: 'yes', diet: 'vegan' }),
      mkGuest({ id: 'g2', partySize: 2, coming: 'maybe', diet: 'vegan' }), // 3 expected vegan guests -> needs 4.5 servings
    ];
    const initialDishes = [mkDish({ id: 'd1', course: 'main', servings: 10, diets: 'none' })];
    const before = computeDietCoverage(guests, initialDishes);
    const veganBefore = before.groups.find((g) => g.diet === 'vegan')!;
    expect(veganBefore.hasSafeMain).toBe(false);
    expect(veganBefore.covered).toBe(false);

    const afterDishes = [
      ...initialDishes,
      mkDish({ id: 'd2', course: 'main', servings: 6, diets: 'vegan, gluten-free' }),
    ];
    const after = computeDietCoverage(guests, afterDishes);
    const veganAfter = after.groups.find((g) => g.diet === 'vegan')!;
    expect(veganAfter.hasSafeMain).toBe(true);
    expect(veganAfter.covered).toBe(true);
  });

  it('requires a single dish to satisfy all constraints for multi-constraint guests', () => {
    const guests = [
      mkGuest({ id: 'g1', name: 'Nadia', partySize: 1, coming: 'yes', diet: 'vegan, gluten-free' }),
    ];
    const dishes = [
      mkDish({ id: 'd1', course: 'main', servings: 6, diets: 'vegan' }),
      mkDish({ id: 'd2', course: 'main', servings: 6, diets: 'gluten-free' }),
    ];
    const res = computeDietCoverage(guests, dishes);
    expect(res.multiConstraintGaps).toHaveLength(1);
    expect(res.multiConstraintGaps[0].guestName).toBe('Nadia');

    const fixed = computeDietCoverage(guests, [
      ...dishes,
      mkDish({ id: 'd3', course: 'main', servings: 4, diets: 'vegan, gluten-free' }),
    ]);
    expect(fixed.multiConstraintGaps).toHaveLength(0);
  });
});

describe('Rule 3: Duplicate detection', () => {
  it('flags near-identical dish names in the same course using Jaccard >= 0.6', () => {
    const a = normaliseDishTokens('Roasted Beet and Goat Cheese Salad');
    const b = normaliseDishTokens('Classic Roasted Beet Goat Cheese Salad');
    expect(jaccardSimilarity(a, b)).toBeGreaterThanOrEqual(0.6);

    const pairs = findDuplicates([
      mkDish({ id: 'd1', course: 'salad', name: 'Roasted Beet and Goat Cheese Salad' }),
      mkDish({ id: 'd2', course: 'salad', name: 'Classic Roasted Beet Goat Cheese Salad' }),
      mkDish({ id: 'd3', course: 'main', name: 'Roasted Beet and Goat Cheese Salad' }), // different course
    ]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].course).toBe('salad');
  });
});

describe('Rule 4: Suggestion priority', () => {
  it('names the diet gap first, then largest deficit, never an over-covered course', () => {
    const guests = [
      mkGuest({ id: 'g1', partySize: 8, coming: 'yes', diet: 'none' }),
      mkGuest({ id: 'g2', partySize: 2, coming: 'yes', diet: 'vegan' }),
    ];
    const dishes = [
      mkDish({ id: 'd1', course: 'dessert', servings: 20, diets: 'none' }), // 200% over-covered
    ];
    const first = suggest(guests, dishes);
    expect(first.kind).toBe('diet-gap');
    expect(first.diet).toBe('vegan');

    // Add vegan main -> now suggests largest deficit (drink = 15, side = 13, etc.), never dessert
    const second = suggest(guests, [
      ...dishes,
      mkDish({ id: 'd2', course: 'main', servings: 10, diets: 'vegan' }),
    ]);
    expect(second.kind).toBe('course-deficit');
    expect(second.course).not.toBe('dessert');
    expect(second.course).toBe('drink'); // 10 * 1.5 = 15 deficit
  });
});

describe('Rule 5: Logistics warnings', () => {
  it('flags when heat or fridge dishes exceed host capacity', () => {
    const dishes = [
      mkDish({ id: 'd1', needsHeat: true }),
      mkDish({ id: 'd2', needsHeat: true }),
      mkDish({ id: 'd3', needsHeat: true, needsFridge: true }),
    ];
    const status = computeLogistics({ ovenSlots: 2, fridgeShelves: 2 }, dishes);
    expect(status.heatOver).toBe(true);
    expect(status.fridgeOver).toBe(false);
  });
});
