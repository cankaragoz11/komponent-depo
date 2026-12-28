import { expect, test } from '@playwright/test';
import { ready, trackErrors } from './helpers.mjs';

/** Commons answers with `n` photos of the searched part; Openverse with one photo or a refusal. */
async function sources(page, { commons, openverse }) {
  const asked = [];
  await page.route(/wikipedia\.org/, (route) => route.fulfill({ json: {} }));
  await page.route(/upload\.wikimedia\.org|thumbs\.test/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' }));
  await page.route(/commons\.wikimedia\.org/, (route) => {
    const names = ['', ' module', ' sensor', ' close', ' on table', ' new', ' old', ' pair'].slice(0, commons);
    const pages = Object.fromEntries(names.map((x, i) => [i + 1, { index: i + 1, title: `File:DHT22${x}.jpg`, imageinfo: [{ mime: 'image/jpeg', width: 800, height: 600, thumburl: `https://upload.wikimedia.org/${i}.jpg` }] }]));
    return route.fulfill({ json: { query: { pages } } });
  });
  await page.route(/openverse\.org/, (route) => {
    asked.push(new URL(route.request().url()));
    if (openverse === 'full') return route.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*' }, json: {} });
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { results: [{ id: 'x', title: 'DHT22 up close', thumbnail: 'https://thumbs.test/x.jpg', tags: [] }] } });
  });
  // The example parts look for their own photos; start with a quiet, empty page of the app.
  await page.addInitScript(() => localStorage.removeItem('kd_ov_off'));
  await page.goto('/?lang=en');
  await ready(page);
  await page.evaluate(async () => {
    items.forEach((i) => (i.noimg = 1));
    while (filling) await new Promise((r) => setTimeout(r, 50));
    localStorage.removeItem('kd_ov_off');
  });
  asked.length = 0;
  return asked;
}
const find = (page, q) => page.evaluate((q) => { delete IC['v4|' + q.toLowerCase()]; return findImgs(q); }, q);

test('Openverse is only asked when Commons has few photos, and within its limits', async ({ page }) => {
  const noErrors = trackErrors(page);
  const asked = await sources(page, { commons: 2, openverse: 'ok' });
  const urls = await find(page, 'DHT22 sensor');
  expect(urls).toContain('https://thumbs.test/x.jpg');
  expect(asked).toHaveLength(1);
  expect(Number(asked[0].searchParams.get('page_size'))).toBeLessThanOrEqual(20);
  noErrors();
});

test('with enough photos on Commons, Openverse is left alone', async ({ page }) => {
  const asked = await sources(page, { commons: 8, openverse: 'ok' });
  expect((await find(page, 'DHT22')).length).toBeGreaterThanOrEqual(6);
  expect(asked).toHaveLength(0);
});

test('when Openverse says its daily limit is used up, it is not asked again', async ({ page }) => {
  const asked = await sources(page, { commons: 1, openverse: 'full' });
  expect(await find(page, 'DHT22')).toHaveLength(1);
  await find(page, 'DHT22 sensor');
  await find(page, 'DHT22 module');
  expect(asked).toHaveLength(1);
});
