import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type PotluckStatus = 'open' | 'locked';
export type ComingStatus = 'yes' | 'maybe' | 'no';
export type Course = 'starter' | 'main' | 'side' | 'salad' | 'bread' | 'dessert' | 'drink';
export type DishStatus = 'planned' | 'confirmed' | 'arrived';
export type DietTag =
  | 'none'
  | 'vegetarian'
  | 'vegan'
  | 'gluten-free'
  | 'dairy-free'
  | 'nut-free'
  | 'halal'
  | 'kosher';

export const limits = {
  potluckName: { min: 3, max: 80 },
  guestName: { min: 1, max: 100 },
  dishName: { min: 2, max: 80 },
  diets: { max: 120 },
  servings: { min: 1, max: 100 },
  partySize: { min: 1, max: 20 },
} as const;

export interface Potluck {
  id: string;
  name: string;
  date: string;
  headcount: number | null;
  hostSub: string;
  status: PotluckStatus;
  ovenSlots: number | null;
  fridgeShelves: number | null;
}

export interface Guest {
  id: string;
  potluckId: string;
  guestSub: string;
  name: string;
  diet: string;
  partySize: number;
  coming: ComingStatus;
}

export interface Dish {
  id: string;
  potluckId: string;
  bringerSub: string;
  bringerName: string;
  name: string;
  course: Course;
  servings: number;
  diets: string;
  needsHeat: boolean;
  needsFridge: boolean;
  status: DishStatus;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Potluck: Potluck;
  Guest: Guest;
  Dish: Dish;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Potluck: {
    name: 'Potluck',
    fields: {
      id: 'uuid',
      name: 'text',
      date: 'date',
      headcount: 'int',
      hostSub: 'text',
      status: 'text',
      ovenSlots: 'int',
      fridgeShelves: 'int',
    },
  },
  Guest: {
    name: 'Guest',
    fields: {
      id: 'uuid',
      potluckId: 'uuid',
      guestSub: 'text',
      name: 'text',
      diet: 'text',
      partySize: 'int',
      coming: 'text',
    },
  },
  Dish: {
    name: 'Dish',
    fields: {
      id: 'uuid',
      potluckId: 'uuid',
      bringerSub: 'text',
      bringerName: 'text',
      name: 'text',
      course: 'text',
      servings: 'int',
      diets: 'text',
      needsHeat: 'bool',
      needsFridge: 'bool',
      status: 'text',
    },
  },
};
