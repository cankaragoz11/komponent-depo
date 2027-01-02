import { test, expect } from '@playwright/test';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await offlinePhotos(page); });
const open = async (page) => {
  await page.goto('/?lang=en'); await ready(page);
  await page.evaluate(() => { items = [['Arduino Uno R3', 'mod', 1], ['SG90 Servo', 'mot', 1]].map(([name, cat, qty], k) => migrate({ id: k + 1, name, cat, qty, loc: 'Box ' + k })); projects = []; save(); saveProj(); setTab('projects'); render(); });
};

test('a project is planned in three steps from the vault, the catalogue and a new name', async ({ page }) => {
  const clean = trackErrors(page);
  await open(page);
  await page.click('#newBtn');
  await page.click('#wzOwn');
  await expect(page.locator('#wzNext')).toBeDisabled();
  await page.fill('#wzName', 'Robot <b>arm</b>');
  await page.press('#wzName', 'Enter');
  await page.fill('#wzQ', 'servo');
  const row = (n) => page.locator('#wzL .ctr', { hasText: n });
  await row('SG90 Servo').locator('.cta').click();
  await row('SG90 Servo').locator('[data-w="1"]').click();
  await page.fill('#wzQ', 'pca9685'); await row('PCA9685').locator('.cta').click();
  await page.fill('#wzQ', 'my own bracket'); await page.click('text=Use “my own bracket” as a new part');
  await expect(page.locator('#wzL .ctr.on')).toHaveCount(3);
  await page.click('#wzNext');
  await expect(page.locator('.wzr')).toHaveText('3 parts are missing. They go on your shopping list.');
  await expect(page.locator('h3.wzq')).toHaveText('Robot <b>arm</b>');
  expect(await page.evaluate(() => [projects.length, items.length])).toEqual([0, 2]);
  await page.click('#wzNext');
  expect(await page.evaluate(() => [projects.length, projects[0].name, projects[0].parts.map((r) => [items.find((i) => i.id === r.id).name, r.qty])])).toEqual([1, 'Robot <b>arm</b>', [['SG90 Servo', 2], ['PCA9685', 1], ['my own bracket', 1]]]);
  await page.reload(); await ready(page);
  expect(await page.evaluate(() => [projects.length, projects[0].parts.length, items.length])).toEqual([1, 3, 4]);
  clean();
});

test('going back keeps what was chosen, and closing creates nothing', async ({ page }) => {
  await open(page);
  await page.evaluate(() => openStart());
  await page.click('#wzOwn'); await page.fill('#wzName', 'Lamp'); await page.click('#wzNext');
  await page.locator('#wzL .ctr', { hasText: 'Arduino' }).locator('.cta').click();
  await page.click('#wzNext');
  await expect(page.locator('.wzr')).toHaveText('You have everything. You can start building.');
  await page.click('text=Back'); await expect(page.locator('#wzL .ctr.on')).toHaveCount(1);
  await page.click('text=Back'); await expect(page.locator('#wzName')).toHaveValue('Lamp');
  await page.click('text=Back'); await expect(page.locator('#wzIdea')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => projects.length)).toBe(0);
});

test('a quantity of zero takes a part out again', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { startWizard(); W.name = 'X'; wzGo(1); });
  await page.locator('#wzL .ctr', { hasText: 'Arduino' }).locator('.cta').click();
  await page.locator('#wzL .qn').fill('0'); await page.locator('#wzL .qn').press('Tab');
  await expect(page.locator('#wzL .ctr.on')).toHaveCount(0);
  await page.click('#wzNext');
  await expect(page.locator('#sheet')).toContainText('No parts chosen yet');
});
