import { test, expect } from '@playwright/test';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await offlinePhotos(page); });
const open = async (page, list, lang = 'en') => {
  await page.goto('/?lang=' + lang); await ready(page);
  if (list) await page.evaluate((s) => { items = s.map(([name, cat, qty], k) => migrate({ id: k + 1, name, cat, qty })); projects = []; save(); saveProj(); render(); }, list);
};
const BLINK = [['Arduino Uno R3', 'mod', 1], ['5mm LED', 'led', 3], ['220 Ohm', 'res', 10]];

test('every project idea is complete and uses catalogue parts', async ({ page }) => {
  await open(page);
  const bad = await page.evaluate(() => {
    const out = [], ids = new Set();
    for (const r of RECIPES) {
      if (ids.has(r.id)) out.push(`${r.id} twice`); ids.add(r.id);
      for (const k of ['n', 'd', 't']) if ((r[k] || (k === 't' ? [1, 1, 1] : [])).length !== 3) out.push(`${r.id}: ${k}`);
      if (![1, 2, 3].includes(r.lv)) out.push(`${r.id}: level`);
      for (const p of r.parts) if (p.any.some((c) => !c)) out.push(`${r.id}: unknown part`);
      for (const w of r.wires) if (!w.includes(' → ')) out.push(`${r.id}: wire ${w}`);
      if (!r.wires.some((w) => /GND|−/.test(w))) out.push(`${r.id}: no ground`);
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test('no Arduino pin is used for two things in one build', async ({ page }) => {
  await open(page);
  const bad = await page.evaluate(() => {
    const out = [], I2C = new Set(['A4', 'A5', 'GPIO21', 'GPIO22']);
    for (const r of RECIPES) {
      const seen = {};
      for (const w of r.wires) {
        const ends = w.split(' → '), pins = [ends[0], ends.at(-1)].flatMap((e) => {
          const m = e.match(/^D(\d+)…D(\d+)$/); if (m) { const [a, b] = [+m[1], +m[2]].sort((x, y) => x - y); return Array.from({ length: b - a + 1 }, (_, k) => 'D' + (a + k)); }
          return /^(D\d+|A\d|GPIO\d+)$/.test(e) ? [e] : [];
        });
        for (const p of pins) { (seen[p] ??= []).push(w); }
      }
      for (const p in seen) if (seen[p].length > 1 && !I2C.has(p) && !(r.id === 'night' && p === 'A0')) out.push(`${r.id}: ${p} in ${seen[p].join(' | ')}`);
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test('ideas you can build come first, and the vault part is recognised', async ({ page }) => {
  await open(page, BLINK);
  const first = await page.evaluate(() => { const I = recipeList()[0]; return [I.r.id, I.miss, I.rows.map((x) => x.it?.name)]; });
  expect(first).toEqual(['blink', 0, ['Arduino Uno R3', '5mm LED', '220 Ohm']]);
});

test('a traffic light needs the three colours, a blinking LED takes any', async ({ page }) => {
  await open(page, BLINK);
  const states = (id) => page.evaluate((id) => recipeInfo(RECIPES.find((r) => r.id === id)).rows.map((y) => y.s), id);
  expect(await states('traffic')).toEqual(['ok', 'out', 'out', 'out', 'ok']);
  await page.evaluate(() => { items.push(...['LED red 5mm', 'Sarı LED', 'green led 3mm'].map((name, k) => migrate({ id: 20 + k, name, cat: 'led', qty: 1 }))); });
  expect(await states('traffic')).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
  expect(await states('dice')).toEqual(['ok', 'low', 'ok', 'out']);
});

test('the stock of one drawer is shared between the lines that use it', async ({ page }) => {
  await open(page, [['220Ω resistor', 'res', 1]]);
  const r = await page.evaluate(() => { const R = (n) => ({ any: [CATALOG.find((c) => c.names[0] === n)], qty: 1 }); return recipeInfo({ parts: [R('220Ω resistor'), R('220Ω resistor')] }).rows.map((y) => y.s); });
  expect(r).toEqual(['ok', 'out']);
});

test('having everything makes every idea possible', async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => { items = CATALOG.map((c) => catItem(c, c.id + 1, 9)); return recipeList().filter((I) => I.miss).map((I) => I.r.id); })).toEqual([]);
});

test('an idea becomes a project, missing parts join the vault with 0, undo removes both', async ({ page }) => {
  const clean = trackErrors(page);
  await open(page, [['Arduino Uno R3', 'mod', 1], ['10k Ohm', 'res', 10]]);
  await page.click('.tab[data-tab=projects]');
  await expect(page.locator('.ideabar')).toHaveText('See what you can build with your parts');
  await page.click('.ideabar');
  await page.click('.idea:has-text("Automatic night light")');
  await expect(page.locator('.idb')).toContainText('10k Ohm');
  await expect(page.locator('#sheet')).toContainText('3 parts missing');
  await page.click('text=Start this project');
  await expect(page.locator('#p_name')).toHaveValue('Automatic night light');
  await expect(page.locator('#p_note')).toHaveValue(/A0→?.*10k → GND/s);
  expect(await page.evaluate(() => [projects.length, projects[0].parts.length, items.map((i) => [i.name, i.qty])])).toEqual([1, 5, [['Arduino Uno R3', 1], ['10k Ohm', 10], ['LDR', 0], ['White LED 5mm', 0], ['220Ω resistor', 0]]]);
  expect(await page.evaluate(() => buyLines().length)).toBeGreaterThanOrEqual(3);
  await page.click('.toast button');
  expect(await page.evaluate(() => [projects.length, items.length])).toEqual([0, 2]);
  clean();
});

test('the filter shows only what can be built now', async ({ page }) => {
  await open(page, BLINK);
  await page.click('.tab[data-tab=projects]');
  await expect(page.locator('.ideabar')).toHaveText('You can build 1 project with your parts');
  await page.click('.ideabar');
  await expect(page.locator('.idea')).toHaveCount(24);
  await page.check('#ideaOnly');
  await expect(page.locator('.idea')).toHaveCount(1);
});

test('wiring is readable in Turkish', async ({ page }) => {
  await open(page, BLINK, 'tr');
  await page.evaluate(() => openIdea('plant'));
  await expect(page.locator('.wires')).toContainText('röle');
  await expect(page.locator('.wires')).not.toContainText(/relay|pump\b|soil/);
});
