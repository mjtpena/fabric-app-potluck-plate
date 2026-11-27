import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const HOST = 'Clara Vance';
const GUEST = 'Marcus Reid';

test('smoke: loads plate, switches lens, focuses Today item, matches List view, and creates a dish', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await openApp(page, '/', HOST);
  await expect(page.getByRole('img', { name: /Potluck ceramic dinner plate/i })).toBeVisible();

  // AC5: Plate coverage rings equal percentages in List view
  const dessertZoneText = await page.getByTestId('plate-zone-dessert').textContent();
  const mainZoneText = await page.getByTestId('plate-zone-main').textContent();
  expect(dessertZoneText).toContain('130%');
  expect(mainZoneText).toContain('75%');

  // Switch lens
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Duplicates/ }).click();

  // Focus a Today item
  if (info.project.name === 'phone') {
    await page.getByRole('button', { name: /^Today/ }).click();
  }
  await page.getByRole('button', { name: /No vegan main/i }).click();
  await expect(page.getByText(/No safe main yet/i)).toBeVisible();

  // Switch to List view and verify percentages match plate
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByTestId('list-cov-dessert')).toHaveText('130%');
  await expect(page.getByTestId('list-cov-main')).toHaveText('75%');

  // AC2 & AC4: Sign-up sheet suggests vegan main first; adding a vegan main clears the gap
  await openApp(page, '/signup', GUEST);
  await expect(page.getByText(/Bring a vegan main/i)).toBeVisible();
  await page.getByRole('button', { name: 'Use suggestion' }).click();
  await page.getByLabel('Dish name').fill('Roasted Lentil Wellington');
  await page.getByRole('button', { name: 'Claim dish' }).click();

  await expect(page.getByText('Roasted Lentil Wellington')).toBeVisible();
  // Suggestion should now move on from vegan main to a course deficit (never dessert)
  await expect(page.getByText(/Bring a vegan main/i)).toHaveCount(0);
  await expect(page.getByText(/Bring a dessert/i)).toHaveCount(0);

  // AC3: Duplicate salads are flagged on Sign-up Sheet
  await expect(page.getByText('Duplicate').first()).toBeVisible();

  // ?nowebgl fallback still renders cleanly
  await openApp(page, '/?nowebgl=1', HOST);
  await expect(page.getByRole('img', { name: /Potluck ceramic dinner plate/i })).toBeVisible();

  expect(errors).toEqual([]);
});
