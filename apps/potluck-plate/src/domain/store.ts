import type { DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import {
  limits,
  type ComingStatus,
  type Course,
  type Dish,
  type DishStatus,
  type Guest,
  type Potluck,
  type PotluckStatus,
  type Schema,
} from '../model';
import { formatDiets } from './rules';

export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class PermissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export interface PotluckSnapshot {
  potluck: Potluck | null;
  guests: Guest[];
  dishes: Dish[];
}

export async function loadPotluckSnapshot(store: DataStore<Schema>): Promise<PotluckSnapshot> {
  const [potlucks, guests, dishes] = await Promise.all([
    store.repo('Potluck').list(),
    store.repo('Guest').list(),
    store.repo('Dish').list(),
  ]);
  const potluck = potlucks[0] ?? null;
  if (!potluck) return { potluck: null, guests: [], dishes: [] };
  return {
    potluck,
    guests: guests
      .filter((g) => g.potluckId === potluck.id)
      .sort((a, b) => a.name.localeCompare(b.name)),
    dishes: dishes
      .filter((d) => d.potluckId === potluck.id)
      .sort((a, b) => a.course.localeCompare(b.course) || a.name.localeCompare(b.name)),
  };
}

export interface AddDishInput {
  potluckId: string;
  name: string;
  course: Course;
  servings: number;
  diets: string[];
  needsHeat: boolean;
  needsFridge: boolean;
}

export async function addDish(
  store: DataStore<Schema>,
  user: Person,
  input: AddDishInput,
): Promise<Dish> {
  const potluck = await store.repo('Potluck').get(input.potluckId);
  if (!potluck) throw new RuleError('Potluck not found.');
  if (potluck.status === 'locked' && !user.isAdmin && potluck.hostSub !== user.sub) {
    throw new PermissionError('This potluck is locked. Only the host can add dishes now.');
  }
  const name = input.name.trim();
  if (name.length < limits.dishName.min || name.length > limits.dishName.max) {
    throw new RuleError(
      `Dish name must be between ${limits.dishName.min} and ${limits.dishName.max} characters.`,
    );
  }
  const servings = Math.round(Number(input.servings));
  if (!Number.isFinite(servings) || servings < limits.servings.min || servings > limits.servings.max) {
    throw new RuleError(
      `Servings must be between ${limits.servings.min} and ${limits.servings.max}.`,
    );
  }
  return store.repo('Dish').create({
    potluckId: input.potluckId,
    bringerSub: user.sub,
    bringerName: user.displayName,
    name,
    course: input.course,
    servings,
    diets: formatDiets(input.diets),
    needsHeat: Boolean(input.needsHeat),
    needsFridge: Boolean(input.needsFridge),
    status: 'planned',
  });
}

export async function updateDishStatus(
  store: DataStore<Schema>,
  user: Person,
  dish: Dish,
  status: DishStatus,
): Promise<Dish> {
  if (dish.bringerSub !== user.sub && !user.isAdmin) {
    throw new PermissionError('Only the person bringing this dish or the host can update its status.');
  }
  return store.repo('Dish').update(dish.id, { status });
}

export async function removeDish(
  store: DataStore<Schema>,
  user: Person,
  dish: Dish,
): Promise<void> {
  if (dish.bringerSub !== user.sub && !user.isAdmin) {
    throw new PermissionError('Only the person bringing this dish or the host can remove it.');
  }
  await store.repo('Dish').remove(dish.id);
}

export interface UpsertGuestInput {
  potluckId: string;
  name: string;
  diet: string[];
  partySize: number;
  coming: ComingStatus;
}

export async function upsertGuestRsvp(
  store: DataStore<Schema>,
  user: Person,
  existing: Guest | null,
  input: UpsertGuestInput,
): Promise<Guest> {
  const name = input.name.trim();
  if (name.length < limits.guestName.min || name.length > limits.guestName.max) {
    throw new RuleError('Guest name is required.');
  }
  const partySize = Math.round(Number(input.partySize));
  if (!Number.isFinite(partySize) || partySize < limits.partySize.min || partySize > limits.partySize.max) {
    throw new RuleError(`Party size must be between ${limits.partySize.min} and ${limits.partySize.max}.`);
  }
  const diet = formatDiets(input.diet);
  if (existing) {
    if (existing.guestSub !== user.sub && !user.isAdmin) {
      throw new PermissionError('You can only edit your own RSVP.');
    }
    return store.repo('Guest').update(existing.id, {
      name,
      diet,
      partySize,
      coming: input.coming,
    });
  }
  return store.repo('Guest').create({
    potluckId: input.potluckId,
    guestSub: user.sub,
    name,
    diet,
    partySize,
    coming: input.coming,
  });
}

export async function updatePotluckSettings(
  store: DataStore<Schema>,
  user: Person,
  potluck: Potluck,
  patch: Partial<Pick<Potluck, 'status' | 'ovenSlots' | 'fridgeShelves' | 'headcount'>>,
): Promise<Potluck> {
  if (!user.isAdmin && potluck.hostSub !== user.sub) {
    throw new PermissionError('Only the host can change potluck settings or lock the table.');
  }
  const next: Partial<Potluck> = {};
  if (patch.status !== undefined) next.status = patch.status as PotluckStatus;
  if (patch.ovenSlots !== undefined) next.ovenSlots = Math.max(1, Math.min(20, Math.round(patch.ovenSlots ?? 4)));
  if (patch.fridgeShelves !== undefined)
    next.fridgeShelves = Math.max(1, Math.min(20, Math.round(patch.fridgeShelves ?? 4)));
  if (patch.headcount !== undefined) next.headcount = patch.headcount;
  return store.repo('Potluck').update(potluck.id, next);
}
