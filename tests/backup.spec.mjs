import { test, expect } from '@playwright/test';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await offlinePhotos(page); });

const part = (id, name, qty, upd, more = {}) => ({ id, name, qty, upd, cat: 'oth', noimg: 1, ...more });
const open = async (page, items_, projects_ = []) => {
  await page.goto('/?lang=en'); await ready(page);
  await page.evaluate(([i, p]) => { items = i.map(migrate); projects = p.map(migProj); save(); saveProj(); render(true); }, [items_, projects_]);
};
const load = (page, data) => page.setInputFiles('#imp', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
const list = page => page.evaluate(() => Object.fromEntries(items.map(i => [i.name, i.qty])));

const HERE = [part(1, 'LED', 5, 100), part(2, 'Servo', 2, 300), part(3, 'Only here', 1, 50), part(4, 'Fuse', 9, 10, { loc: 'Box 2' })];
const FILE = { app: 'komponent-depo', version: 2, exported: '2026-01-01T10:00:00Z',
  items: [part(1, 'LED', 8, 200), part(2, 'Servo', 7, 200), part(90, 'New one', 3, 20), part(91, ' fuse', 4, 99, { loc: 'box 2' })],
  projects: [{ id: 7, name: 'Lamp', upd: 5, parts: [{ id: 91, qty: 2 }, { id: 1, qty: 1 }] }] };

test('merging keeps the version changed last and loses nothing', async ({ page }) => {
  const errors = trackErrors(page);
  await open(page, HERE);
  await load(page, FILE);
  await expect(page.locator('#sheet .hist')).toContainText('New from the file1');
  await expect(page.locator('#sheet .hist')).toContainText('Newer in the file2');
  await expect(page.locator('#sheet .hist')).toContainText('Same or newer here1');
  await expect(page.locator('#sheet .hist')).toContainText('Only here, stays1');
  await page.click('#bakMrg');
  expect(await list(page)).toEqual({ LED: 8, Servo: 2, 'Only here': 1, ' fuse': 4, 'New one': 3 });
  // The project from the file points at the part that was already here.
  expect(await page.evaluate(() => projects.map(p => p.parts))).toEqual([[{ id: 4, qty: 2 }, { id: 1, qty: 1 }]]);
  // Loading the same file again changes nothing.
  await load(page, FILE);
  await expect(page.locator('#sheet .hist')).not.toContainText('New');
  await page.click('#bakMrg');
  expect(Object.keys(await list(page))).toHaveLength(5);
  expect(await page.evaluate(() => projects.length)).toBe(1);
  errors();
});

test('replacing can be undone', async ({ page }) => {
  await open(page, HERE, [{ id: 1, name: 'Mine', parts: [] }]);
  await load(page, FILE);
  await page.click('#bakRep');
  expect(await list(page)).toEqual({ LED: 8, Servo: 7, 'New one': 3, ' fuse': 4 });
  expect(await page.evaluate(() => projects.map(p => p.name))).toEqual(['Lamp']);
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await list(page)).toEqual({ LED: 5, Servo: 2, 'Only here': 1, Fuse: 9 });
  expect(await page.evaluate(() => projects.map(p => p.name))).toEqual(['Mine']);
});

test('an empty vault takes the backup without a question', async ({ page }) => {
  await open(page, []);
  await load(page, FILE.items); // the old format: just the list
  await expect.poll(() => list(page)).toMatchObject({ LED: 8, Servo: 7 });
});

test('a wrong file changes nothing', async ({ page }) => {
  await open(page, HERE);
  for (const bad of ['hello', '{"items":[null]}', '{"a":1}']) {
    await load(page, bad);
    await expect(page.locator('#toast')).toContainText('isn’t a Komponent Depo backup');
  }
  expect(Object.keys(await list(page))).toHaveLength(4);
});
