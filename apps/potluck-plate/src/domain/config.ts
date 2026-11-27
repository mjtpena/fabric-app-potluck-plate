import type { ComingStatus, Course, DietTag } from '../model';

export const COURSES: readonly Course[] = [
  'starter',
  'main',
  'side',
  'salad',
  'bread',
  'dessert',
  'drink',
] as const;

export const COURSE_LABELS: Record<Course, string> = {
  starter: 'Starter',
  main: 'Main',
  side: 'Side',
  salad: 'Salad',
  bread: 'Bread',
  dessert: 'Dessert',
  drink: 'Drink',
};

export const DIET_TAGS: readonly Exclude<DietTag, 'none'>[] = [
  'vegetarian',
  'vegan',
  'gluten-free',
  'dairy-free',
  'nut-free',
  'halal',
  'kosher',
] as const;

export const DIET_LABELS: Record<DietTag, string> = {
  none: 'No restrictions',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  'gluten-free': 'Gluten-free',
  'dairy-free': 'Dairy-free',
  'nut-free': 'Nut-free',
  halal: 'Halal',
  kosher: 'Kosher',
};

/** Rule 1: RSVP weights — a "maybe" counts as half. */
export const COMING_WEIGHTS: Record<ComingStatus, number> = {
  yes: 1,
  maybe: 0.5,
  no: 0,
};

/** Rule 1: Required servings per expected person by course. */
export const SERVINGS_PER_PERSON: Record<Course, number> = {
  starter: 0.7,
  main: 1.0,
  side: 1.3,
  salad: 0.8,
  bread: 0.6,
  dessert: 1.0,
  drink: 1.5,
};

/** Rule 1: Display coverage cap (over is waste). */
export const MAX_DISPLAY_COVERAGE = 1.3;

/** Rule 2: Dietary servings multiplier per expected guest in the group. */
export const DIET_SERVINGS_MULTIPLIER = 1.5;

/** Rule 3: Jaccard similarity threshold for duplicate dish detection. */
export const DUPLICATE_JACCARD_THRESHOLD = 0.6;

/** Rule 4: Never suggest a course already above this coverage ratio. */
export const OVER_COVERED_THRESHOLD = 1.1;

/** Today panel: courses below this coverage ratio are surfaced as under-covered. */
export const UNDER_COVERED_THRESHOLD = 0.7;

/** Rule 5: Default logistics capacities (host-configurable on Potluck). */
export const DEFAULT_OVEN_SLOTS = 4;
export const DEFAULT_FRIDGE_SHELVES = 4;

/** Stop words stripped before duplicate comparison. */
export const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'the',
  'with',
  'of',
  'in',
  'on',
  'for',
  'to',
  'my',
  'our',
  'homemade',
  'classic',
  'festive',
  'winter',
  'holiday',
  'fresh',
  'warm',
  'spiced',
]);
