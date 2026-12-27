import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

const PARTS = [
  { id: 1, name: 'LM358', sku: 'C7950', cat: 'ic', qty: 1, low: 5, price: 2, pkg: 'SOIC-8' },
  { id: 2, name: 'Header, 2x5 "male"', cat: 'oth', qty: 3, low: 1, price: 1 },
  { id: 3, name: 'ESP32', sku: 'C82899', cat: 'mcu', qty: 9, low: 2, price: 5 },
];
const open = async (page) => {
  await offlinePhotos(page);
  await page.goto('/?lang=en'); await ready(page);
  await page.evaluate((s) => {
    items = s.map(migrate); cur = 'USD';
    projects = [migProj({ id: 1, name: 'Robot', parts: [{ id: 1, qty: 4 }, { id: 2, qty: 10 }] })];
    save(); saveProj(); render(true); shopList();
  }, PARTS);
};

test('a part that is low and short for a project is one line, counted once', async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  // LM358: low level asks for 9, the project for 3. The header only misses 7 for the project.
  const rows = page.locator('.buy');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('LM358');
  await expect(rows.nth(0)).toContainText('Robot');
  await expect(rows.nth(0).locator('.bq')).toContainText('9 pcs');
  await expect(rows.nth(1).locator('.bq')).toContainText('7 pcs');
  expect(await page.evaluate(() => money(9 * 2 + 7))).toBe(await page.locator('.total b').textContent());
  await expect(page.locator('#shopN')).toHaveText('2');
  errors();
});

test('the order file lists every part once and can be read back when it arrives', async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Order file (CSV)' }).click()]);
  expect(file.suggestedFilename()).toMatch(/^komponent-depo-order-\d{4}-\d\d-\d\d\.csv$/);
  const text = await readFile(await file.path(), 'utf8');
  expect(text).toBe('\uFEFFSupplier Part Number,Part Name,Quantity,Package,Description\r\nC7950,LM358,9,SOIC-8,\r\n,"Header, 2x5 ""male""",7,,\r\n');
  await expect(page.locator('.toast').last()).toContainText('1 part has no shop part number');

  await page.evaluate(() => openOrder());
  await page.fill('#oTxt', text);
  await page.getByRole('button', { name: 'Read the rows' }).click();
  await expect(page.locator('#oSum')).toHaveText('2 rows, 0 new, 2 already in your vault');
  await page.click('#oGo');
  expect(await page.evaluate(() => items.map((i) => i.qty))).toEqual([10, 10, 9]);
  await page.evaluate(() => shopList());
  await expect(page.locator('.buy')).toHaveCount(0);
  errors();
});
