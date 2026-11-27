import { AppMarker } from './AppMarker.js';
import { Dish } from './Dish.js';
import { Guest } from './Guest.js';
import { Person } from './Person.js';
import { Potluck } from './Potluck.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Potluck: Potluck;
  Guest: Guest;
  Dish: Dish;
};

export const schema = [Person, AppMarker, Potluck, Guest, Dish];
