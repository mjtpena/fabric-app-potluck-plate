/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-host', name: 'Clara Vance', email: 'clara@example.com', isAdmin: true, role: 'Host' },
  { sub: 'demo-guest', name: 'Marcus Reid', email: 'marcus@example.com', isAdmin: false, role: 'Guest' },
  { sub: 'demo-vegan', name: 'Priya Nair', email: 'priya@example.com', isAdmin: false, role: 'Guest (Vegan)' },
];

export const config: AppConfig<Schema> = {
  appId: 'potluck-plate',
  title: 'Potluck Plate',
  tagline: 'Course, diet & portion potluck balancer',
  accent: 'jade',
  logoPaths: [
    'M12 2.5a9.5 9.5 0 1 0 0 19a9.5 9.5 0 1 0 0-19Z',
    'M12 6.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11Z',
    'M12 2.5v4',
    'M20.2 16.8l-3.5-2',
    'M3.8 16.8l3.5-2',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'The Plate', end: true },
    { to: '/signup', label: 'Sign-up Sheet' },
    { to: '/roster', label: 'Dietary Roster' },
    { to: '/warmer', label: 'Warmer Board' },
    { to: '/table', label: 'Run of the Table' },
    { to: '/about', label: 'About' },
  ],
};
