import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { ComingStatus, Course, DishStatus, Schema } from './model';

function addDaysIso(base: Date, days: number): string {
  const d = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

interface SeedGuest {
  sub: string;
  name: string;
  diet: string;
  partySize: number;
  coming: ComingStatus;
}

interface SeedDish {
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

/**
 * Deterministic seed:
 * - Potluck in 9 days
 * - 28 guests (weighted headcount = 32.0, including 5 maybes)
 * - 3 vegan guests (expected 3) with NO vegan main
 * - 18 dishes: 4 desserts too many (>130% coverage), 2 duplicate salads
 */
export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const existing = await store.repo('Potluck').list();
  if (existing.length > 0) return;

  const potluck = await store.repo('Potluck').create({
    name: 'Winter Solstice Table',
    date: addDaysIso(ctx.now, 9),
    headcount: 32,
    hostSub: 'demo-host',
    status: 'open',
    ovenSlots: 4,
    fridgeShelves: 4,
  });

  // 28 guests: 23 yes (sum partySize = 29), 5 maybe (sum partySize = 6 -> 3.0 weighted) => 32.0 expected headcount
  const guests: SeedGuest[] = [
    { sub: 'demo-host', name: 'Clara Vance', diet: 'none', partySize: 2, coming: 'yes' },
    { sub: 'demo-guest', name: 'Marcus Reid', diet: 'none', partySize: 2, coming: 'yes' },
    { sub: 'demo-vegan', name: 'Priya Nair', diet: 'vegan', partySize: 1, coming: 'yes' },
    { sub: 'guest-04', name: 'Owen Gallagher', diet: 'vegan', partySize: 1, coming: 'yes' },
    { sub: 'guest-05', name: 'Tessa Lindholm', diet: 'vegan, gluten-free', partySize: 1, coming: 'yes' },
    { sub: 'guest-06', name: 'Hana Sato', diet: 'gluten-free', partySize: 2, coming: 'yes' },
    { sub: 'guest-07', name: 'David Okafor', diet: 'nut-free', partySize: 2, coming: 'yes' },
    { sub: 'guest-08', name: 'Miriam Al-Mansoor', diet: 'halal', partySize: 2, coming: 'yes' },
    { sub: 'guest-09', name: 'Benji Kowalski', diet: 'vegetarian', partySize: 1, coming: 'yes' },
    { sub: 'guest-10', name: 'Sonia Delgado', diet: 'vegetarian', partySize: 1, coming: 'yes' },
    { sub: 'guest-11', name: 'Liam Brennan', diet: 'none', partySize: 1, coming: 'yes' },
    { sub: 'guest-12', name: 'Nora Lindqvist', diet: 'dairy-free', partySize: 1, coming: 'yes' },
    { sub: 'guest-13', name: 'Elias Haddad', diet: 'halal', partySize: 1, coming: 'yes' },
    { sub: 'guest-14', name: 'Chloe Beaumont', diet: 'none', partySize: 2, coming: 'yes' },
    { sub: 'guest-15', name: 'Gavin Chen', diet: 'nut-free', partySize: 1, coming: 'yes' },
    { sub: 'guest-16', name: 'Rachel Goldstein', diet: 'kosher', partySize: 1, coming: 'yes' },
    { sub: 'guest-17', name: 'Mateo Silva', diet: 'none', partySize: 1, coming: 'yes' },
    { sub: 'guest-18', name: 'Freya Holm', diet: 'vegetarian', partySize: 1, coming: 'yes' },
    { sub: 'guest-19', name: 'Tariq Aziz', diet: 'none', partySize: 1, coming: 'yes' },
    { sub: 'guest-20', name: 'Isabel Morales', diet: 'gluten-free', partySize: 1, coming: 'yes' },
    { sub: 'guest-21', name: 'Keith McAllister', diet: 'none', partySize: 1, coming: 'yes' },
    { sub: 'guest-22', name: 'Yuki Tanaka', diet: 'none', partySize: 1, coming: 'yes' },
    { sub: 'guest-23', name: 'Simone Laurent', diet: 'none', partySize: 1, coming: 'yes' },
    // 5 maybes (partySize sum = 6 -> weighted 3.0)
    { sub: 'guest-24', name: 'Julian Mercer', diet: 'none', partySize: 2, coming: 'maybe' },
    { sub: 'guest-25', name: 'Amina Diallo', diet: 'halal', partySize: 1, coming: 'maybe' },
    { sub: 'guest-26', name: 'Samir Patel', diet: 'vegetarian', partySize: 1, coming: 'maybe' },
    { sub: 'guest-27', name: 'Lydia Park', diet: 'dairy-free', partySize: 1, coming: 'maybe' },
    { sub: 'guest-28', name: 'Victor Alvarez', diet: 'none', partySize: 1, coming: 'maybe' },
  ];

  for (const g of guests) {
    await store.repo('Guest').create({
      potluckId: potluck.id,
      guestSub: g.sub,
      name: g.name,
      diet: g.diet,
      partySize: g.partySize,
      coming: g.coming,
    });
  }

  // 18 dishes:
  // - Starters: 2 (14 servings / 22.4 req = 63% -> under 70%)
  // - Mains: 3 (24 servings / 32 req = 75%, NO vegan main!)
  // - Sides: 3 (26 servings / 41.6 req = 63% -> under 70%)
  // - Salads: 2 DUPLICATES ("Roasted Beet & Goat Cheese Salad" & "Roasted Beet Goat Cheese Salad")
  // - Bread: 1 (12 servings / 19.2 req = 63% -> under 70%)
  // - Desserts: 6 (52 servings / 32 req = 163% -> capped 130%, 4 desserts too many!)
  // - Drinks: 1 (24 servings / 48 req = 50% -> under 70%)
  const dishes: SeedDish[] = [
    // Starters
    {
      bringerSub: 'demo-host',
      bringerName: 'Clara Vance',
      name: 'Whipped Feta & Pomegranate Crostini',
      course: 'starter',
      servings: 8,
      diets: 'vegetarian, nut-free',
      needsHeat: false,
      needsFridge: true,
      status: 'confirmed',
    },
    {
      bringerSub: 'guest-14',
      bringerName: 'Chloe Beaumont',
      name: 'Smoked Trout & Dill Blinis',
      course: 'starter',
      servings: 6,
      diets: 'nut-free',
      needsHeat: false,
      needsFridge: true,
      status: 'planned',
    },
    // Mains (none vegan!)
    {
      bringerSub: 'demo-guest',
      bringerName: 'Marcus Reid',
      name: 'Herb-Crusted Roast Chicken',
      course: 'main',
      servings: 10,
      diets: 'gluten-free, dairy-free, nut-free, halal',
      needsHeat: true,
      needsFridge: false,
      status: 'confirmed',
    },
    {
      bringerSub: 'guest-09',
      bringerName: 'Benji Kowalski',
      name: 'Wild Mushroom & Gruyere Galette',
      course: 'main',
      servings: 8,
      diets: 'vegetarian, nut-free',
      needsHeat: true,
      needsFridge: false,
      status: 'confirmed',
    },
    {
      bringerSub: 'guest-16',
      bringerName: 'Rachel Goldstein',
      name: 'Braised Brisket with Shallots',
      course: 'main',
      servings: 6,
      diets: 'gluten-free, dairy-free, nut-free, kosher',
      needsHeat: true,
      needsFridge: false,
      status: 'planned',
    },
    // Sides
    {
      bringerSub: 'guest-06',
      bringerName: 'Hana Sato',
      name: 'Maple-Glazed Carrots & Parsnips',
      course: 'side',
      servings: 10,
      diets: 'vegan, vegetarian, gluten-free, dairy-free, nut-free, halal, kosher',
      needsHeat: true,
      needsFridge: false,
      status: 'confirmed',
    },
    {
      bringerSub: 'guest-11',
      bringerName: 'Liam Brennan',
      name: 'Rosemary Potato Gratin',
      course: 'side',
      servings: 10,
      diets: 'vegetarian, gluten-free, nut-free',
      needsHeat: true,
      needsFridge: false,
      status: 'planned',
    },
    {
      bringerSub: 'guest-12',
      bringerName: 'Nora Lindqvist',
      name: 'Charred Broccolini with Lemon',
      course: 'side',
      servings: 6,
      diets: 'vegan, vegetarian, gluten-free, dairy-free, nut-free',
      needsHeat: false,
      needsFridge: false,
      status: 'confirmed',
    },
    // Salads (2 duplicates!)
    {
      bringerSub: 'guest-07',
      bringerName: 'David Okafor',
      name: 'Roasted Beet & Goat Cheese Salad',
      course: 'salad',
      servings: 10,
      diets: 'vegetarian, gluten-free, nut-free',
      needsHeat: false,
      needsFridge: true,
      status: 'confirmed',
    },
    {
      bringerSub: 'guest-18',
      bringerName: 'Freya Holm',
      name: 'Roasted Beet Goat Cheese Salad',
      course: 'salad',
      servings: 8,
      diets: 'vegetarian, gluten-free',
      needsHeat: false,
      needsFridge: true,
      status: 'planned',
    },
    // Bread
    {
      bringerSub: 'guest-17',
      bringerName: 'Mateo Silva',
      name: 'Rosemary Sea Salt Focaccia',
      course: 'bread',
      servings: 12,
      diets: 'vegan, vegetarian, dairy-free, nut-free',
      needsHeat: false,
      needsFridge: false,
      status: 'confirmed',
    },
    // Desserts (6 dishes -> 52 servings, way over!)
    {
      bringerSub: 'guest-08',
      bringerName: 'Miriam Al-Mansoor',
      name: 'Cardamom Pistachio Baklava',
      course: 'dessert',
      servings: 10,
      diets: 'vegetarian, halal',
      needsHeat: false,
      needsFridge: false,
      status: 'confirmed',
    },
    {
      bringerSub: 'guest-10',
      bringerName: 'Sonia Delgado',
      name: 'Burnt Basque Cheesecake',
      course: 'dessert',
      servings: 10,
      diets: 'vegetarian, gluten-free, nut-free',
      needsHeat: false,
      needsFridge: true,
      status: 'confirmed',
    },
    {
      bringerSub: 'guest-15',
      bringerName: 'Gavin Chen',
      name: 'Dark Chocolate Espresso Tart',
      course: 'dessert',
      servings: 8,
      diets: 'vegetarian, nut-free',
      needsHeat: false,
      needsFridge: false,
      status: 'planned',
    },
    {
      bringerSub: 'guest-20',
      bringerName: 'Isabel Morales',
      name: 'Poached Pear Almond Cake',
      course: 'dessert',
      servings: 8,
      diets: 'vegetarian, gluten-free',
      needsHeat: false,
      needsFridge: false,
      status: 'planned',
    },
    {
      bringerSub: 'guest-22',
      bringerName: 'Yuki Tanaka',
      name: 'Matcha White Chocolate Cookies',
      course: 'dessert',
      servings: 8,
      diets: 'vegetarian, nut-free',
      needsHeat: false,
      needsFridge: false,
      status: 'confirmed',
    },
    {
      bringerSub: 'guest-23',
      bringerName: 'Simone Laurent',
      name: 'Spiced Gingerbread Loaf',
      course: 'dessert',
      servings: 8,
      diets: 'vegetarian, nut-free',
      needsHeat: false,
      needsFridge: false,
      status: 'planned',
    },
    // Drink
    {
      bringerSub: 'guest-13',
      bringerName: 'Elias Haddad',
      name: 'Mulled Cranberry & Orange Punch',
      course: 'drink',
      servings: 24,
      diets: 'vegan, vegetarian, gluten-free, dairy-free, nut-free, halal, kosher',
      needsHeat: false,
      needsFridge: false,
      status: 'confirmed',
    },
  ];

  for (const d of dishes) {
    await store.repo('Dish').create({
      potluckId: potluck.id,
      ...d,
    });
  }
}
