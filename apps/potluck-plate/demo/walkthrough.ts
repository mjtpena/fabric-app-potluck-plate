import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  appId: 'potluck-plate',
  title: 'Potluck Plate',
  scenes: [
    {
      name: 'plate-overview',
      path: '/',
      say: [
        'A holiday potluck usually ends up with seven desserts, one main, and guests with dietary needs eating crisps.',
        'Potluck Plate turns the whole meal into a single ceramic dinner plate seen from above.',
        'Each radial zone is a course, with a meniscus ring that fills toward one hundred percent coverage based on who is really coming.',
        'Around the rim sit dietary tokens: lit in jade when covered by a safe main, hollow when a group is still missing one.',
      ],
    },
    {
      name: 'lenses-and-today',
      path: '/',
      say: [
        'Switching to the Diets lens highlights which dishes actually satisfy dietary constraints.',
        'The Duplicates lens exposes two near-identical roasted beet salads joined by a stitched seam.',
        'In the Today panel, clicking the missing vegan main focuses the rim token immediately.',
        'Flipping to Guest view highlights your own dish and shows what to bring next.',
      ],
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Diets/ }).click();
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Duplicates/ }).click();
        await page.getByRole('button', { name: /No vegan main/ }).click();
        await page.getByRole('radiogroup', { name: 'View as' }).getByRole('radio', { name: 'Guest' }).click();
      },
    },
    {
      name: 'signup-clears-gap',
      path: '/signup',
      say: [
        'On the Sign-up Sheet, What’s Missing always puts a dietary gap ahead of any course deficit, and never suggests an over-covered course like dessert.',
        'One click pre-fills the form for a vegan main.',
        'Once Marcus claims a Roasted Lentil Wellington, the vegan main gap clears across the plate and the dietary roster.',
        'And the Warmer Board tracks oven slots and fridge shelves so the host is never surprised on the night.',
      ],
      act: async (page) => {
        await page.getByRole('button', { name: 'Use suggestion' }).click();
        await page.getByLabel('Dish name').fill('Roasted Lentil Wellington');
        await page.getByRole('button', { name: 'Claim dish' }).click();
      },
    },
    {
      name: 'run-of-the-table',
      path: '/table',
      say: [
        'Run of the Table gives the host a printable course-by-course checklist with diet tags and arrival status.',
        'Potluck Plate: balanced courses, safe mains for every diet, and no duplicate salads.',
      ],
    },
  ],
};
