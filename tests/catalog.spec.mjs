import { test, expect } from '@playwright/test';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await offlinePhotos(page); });
const open = async (page, lang = 'en') => { await page.goto('/?lang=' + lang); await ready(page); };
const stock = (page, list) => page.evaluate((s) => { items = s.map(migrate); projects = []; save(); saveProj(); render(); }, list);

test('every catalogue entry is complete and named once', async ({ page }) => {
  await open(page);
  const bad = await page.evaluate(() => {
    const out = [], seen = new Set();
    for (const c of CATALOG) {
      if (!CATS[c.cat]) out.push(`${c.names[0]}: category ${c.cat}`);
      if (CTYPE[c.type]?.length !== 3) out.push(`${c.names[0]}: type ${c.type}`);
      if (c.names.length !== 1 && c.names.length !== 3) out.push(`${c.names[0]}: ${c.names.length} names`);
      if (c.names.some((n) => !n.trim())) out.push(`${c.id}: empty name`);
      const k = nameKey(c.names[0]); if (seen.has(k)) out.push(`${c.names[0]} twice`); seen.add(k);
    }
    const used = new Set(CATALOG.map((c) => c.type));
    for (const k in CTYPE) if (!used.has(k)) out.push(`type ${k} is never used`);
    return out;
  });
  expect(bad).toEqual([]);
  expect(await page.evaluate(() => CATALOG.length)).toBeGreaterThan(170);
});

test('an entry finds itself in the vault and never another entry', async ({ page }) => {
  await open(page);
  const wrong = await page.evaluate(() => {
    const out = [];
    for (const l of ['en', 'tr', 'de']) {
      lang = l;
      const all = CATALOG.map((c) => migrate({ id: c.id + 1, name: catName(c), cat: c.cat, qty: 5 }));
      items = all;
      for (const c of CATALOG) { const i = catOwned(c); if (i?.id !== c.id + 1) out.push(`${l}: ${catName(c)} -> ${i?.name}`); }
      /* Without the part itself no other entry may stand in for it. */
      for (const c of CATALOG) { items = all.filter((i) => i.id !== c.id + 1); const i = catOwned(c); if (i) out.push(`${l}: no ${catName(c)}, took ${i.name}`); }
    }
    return out;
  });
  expect(wrong).toEqual([]);
});

test('parts added in one language are recognised in another', async ({ page }) => {
  await open(page, 'tr');
  await stock(page, [{ id: 1, name: 'Toprak nemi sensörü', cat: 'sen', qty: 1 }, { id: 2, name: '10k Ohm Direnç', cat: 'res', qty: 9 }]);
  const who = (n) => page.evaluate((n) => { lang = 'en'; return catOwned(CATALOG.find((c) => c.names[0] === n))?.id ?? null; }, n);
  expect(await who('Soil moisture sensor')).toBe(1);
  expect(await who('10k resistor')).toBe(2);
  expect(await who('1k resistor')).toBeNull();
  expect(await who('Water level sensor')).toBeNull();
});

test('the catalogue is searched in every language', async ({ page }) => {
  await open(page);
  const find = (q) => page.evaluate((q) => catFind(q).map((c) => c.names[0]), q);
  expect(await find('sıcaklık')).toContain('DHT22');
  expect(await find('temperature i2c')).toContain('BME280');
  expect(await find('Abstand')).toEqual(['HC-SR04', 'VL53L0X']);
  expect(await find('esp32 cam')).toEqual(['ESP32-CAM']);
  expect(await find('zzz')).toEqual([]);
});

test('chosen parts go into stock, owned ones are topped up, and undo takes it back', async ({ page }) => {
  const clean = trackErrors(page);
  await open(page);
  await stock(page, [{ id: 1, name: 'HC-SR04', cat: 'sen', qty: 2, loc: 'Box 1' }]);
  await page.click('#catBtn');
  await expect(page.locator('#ctGo')).toBeDisabled();
  await page.fill('#ctQ', 'hc-sr04');
  await expect(page.locator('.ctr')).toContainText('2 in stock');
  await page.click('.cta'); await page.click('.ctr .qb:last-child');
  await page.fill('#ctQ', 'servo sg90'); await page.click('.cta');
  await page.locator('.ctr .qn').fill('5'); await page.locator('.ctr .qn').press('Tab');
  await expect(page.locator('#ctGo')).toHaveText('Add 2 parts');
  await page.click('#ctGo');
  const now = () => page.evaluate(() => items.map((i) => [i.name, i.cat, i.qty, i.loc]));
  expect(await now()).toEqual([['HC-SR04', 'sen', 4, 'Box 1'], ['SG90 servo', 'mot', 5, '']]);
  await page.click('.toast button');
  expect(await now()).toEqual([['HC-SR04', 'sen', 2, 'Box 1']]);
  clean();
});

test('a part that is not in the catalogue can be added by hand from there', async ({ page }) => {
  await open(page);
  await page.click('#catBtn');
  await page.fill('#ctQ', 'flux capacitor 88');
  await expect(page.locator('#ctList')).toContainText('Not in the catalogue');
  await page.click('#ctList button');
  await expect(page.locator('#f_name')).toHaveValue('flux capacitor 88');
});

test('typing a name suggests catalogue parts and one tap fills the form', async ({ page }) => {
  await open(page);
  await page.click('#newBtn');
  await page.locator('#f_name').pressSequentially('bme');
  await page.click('#ctSug .chip');
  await expect(page.locator('#f_name')).toHaveValue('BME280');
  await expect(page.locator('#f_cat')).toHaveValue('sen');
  await expect(page.locator('#f_desc')).toHaveValue('Temperature and humidity sensor · 3.3 V · I²C');
  await expect(page.locator('#f_qty')).toBeFocused();
  await page.locator('#f_name').fill('something else');
  await expect(page.locator('#ctSug .chip')).toHaveCount(0);
});
