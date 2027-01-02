import { test, expect } from '@playwright/test';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

const STOCK = [
  { id: 1, name: '10k Ohm Direnç', cat: 'res', qty: 40 },
  { id: 2, name: '1k Resistor', cat: 'res', qty: 5 },
  { id: 3, name: 'Arduino Uno R3', cat: 'mod', qty: 1 },
  { id: 4, name: 'HC-SR04', cat: 'sen', qty: 3 },
  { id: 5, name: '100nF capacitor', cat: 'cap', qty: 25 },
  { id: 6, name: 'SG90 Servo', cat: 'mot', qty: 0 },
  { id: 7, name: 'ESP32-CAM', cat: 'mod', qty: 1 },
  { id: 8, name: 'ESP32 DevKit V1', cat: 'mod', qty: 2 },
  { id: 9, name: 'LED red 5mm', cat: 'led', qty: 12 },
  { id: 10, name: 'LM358P', cat: 'ic', qty: 4, sku: 'C7950' },
  { id: 11, name: 'Breadboard', cat: 'tool', qty: 2 },
];
const KICAD = `"Reference","Value","Datasheet","Footprint","Qty","DNP"
"C1,C2,C3","100n","~","Capacitor_SMD:C_0603_1608Metric","3",""
"R1,R2","10k","~","Resistor_SMD:R_0603_1608Metric","2",""
"R3","4k7","~","Resistor_SMD:R_0603_1608Metric","1",""
"R9","1k","~","Resistor_SMD:R_0603_1608Metric","1","DNP"
"U1","LM358","","Package_SO:SOIC-8","1",""`;
const JLC = `Comment,Designator,Footprint,LCSC Part #
10k,"R1, R2, R3",0603,C25804
LM358DR2G,U1,SOIC-8,C7950`;

test.beforeEach(async ({ page }) => { await offlinePhotos(page); });
const open = async (page, lang = 'en') => {
  await page.goto('/?lang=' + lang); await ready(page);
  await page.evaluate(s => { items = s.map(migrate); projects = [migProj({ id: 50, name: 'Robot', parts: [{ id: 3, qty: 1 }] }, 0)]; save(); saveProj(); setTab('projects'); render(); openProject(50); }, STOCK);
};
const lines = (page, text) => page.evaluate(x => readBom(x).map(l => [l.name, l.qty, l.to]), text);

test('lines are read the way people write them', async ({ page }) => {
  await open(page);
  const read = async s => (await page.evaluate(x => bomLine(x), s));
  for (const [text, name, qty] of [
    ['3x 10k resistor', '10k resistor', 3], ['- 2 x LED', 'LED', 2], ['10k direnç 4 adet', '10k direnç', 4], ['5 adet kırmızı LED', 'kırmızı LED', 5],
    ['Servo motor: 2', 'Servo motor', 2], ['Servo motor x2', 'Servo motor', 2], ['Servo motor (x3)', 'Servo motor', 3], ['Servo (2)', 'Servo', 2], ['1. Arduino Uno', 'Arduino Uno', 1],
    ['2 Breadboards', 'Breadboards', 2], ['* HC-SR04 – 2 pcs', 'HC-SR04', 2], ['[ ] 9V battery', '9V battery', 1], ['9 V battery', '9 V battery', 1], ['10 k resistor', '10 k resistor', 1],
    ['16 MHz crystal', '16 MHz crystal', 1], ['16x2 LCD', '16x2 LCD', 1], ['7 segment display', '7 segment display', 1], ['555 timer', '555 timer', 1], ['BC547', 'BC547', 1], ['5 mm LED x 10', '5 mm LED', 10],
    ['LM7805', 'LM7805', 1], ['HC-05', 'HC-05', 1], ['2 Stück Widerstand 220Ω', 'Widerstand 220Ω', 2], ['3 1N4007', '1N4007', 3], ['L298N motor driver', 'L298N motor driver', 1], ['4x AA battery holder', 'AA battery holder', 4],
  ]) expect(await read(text), text).toEqual({ name, qty });
  for (const text of ['', '   ', 'Parts:', 'Malzemeler:', '---', '12', 'https://example.com/robot']) expect(await read(text), text).toBeNull();
});

test('each line finds the right part, and never a different value', async ({ page }) => {
  await open(page);
  expect(await lines(page, `Parts:
3x 10k resistor
2x 4.7k resistor
Arduino Uno
HC-SR04 ultrasonic sensor
100nF capacitor x4
SG90 micro servo
ESP32
ESP32 CAM
5 red LEDs
LM358
LM393
L298N motor driver
breadboard
Jumper wires`)).toEqual([
    ['10k resistor', 3, 1], ['4.7k resistor', 2, 0], ['Arduino Uno', 1, 3], ['HC-SR04 ultrasonic sensor', 1, 4], ['100nF capacitor', 4, 5], ['SG90 micro servo', 1, 6],
    ['ESP32', 1, 8], ['ESP32 CAM', 1, 7], ['red LEDs', 5, 9], ['LM358', 1, 10], ['LM393', 1, 0], ['L298N motor driver', 1, 0], ['breadboard', 1, 11], ['Jumper wires', 1, 0]]);
  expect(await lines(page, '2 adet 10k direnç\n1x 10k Ohm Direnç')).toEqual([['10k direnç', 3, 1]]); // one part, one row
});

test('KiCad and JLCPCB files are read, with unplaced parts left out', async ({ page }) => {
  await open(page);
  expect(await lines(page, KICAD)).toEqual([['100n', 3, 5], ['10k', 2, 1], ['4k7', 1, 0], ['LM358', 1, 10]]);
  expect(await lines(page, KICAD.replaceAll('","', '";"').replaceAll('"\n"', '"\n"'))).toHaveLength(4);
  expect(await lines(page, JLC)).toEqual([['10k', 3, 1], ['LM358DR2G', 1, 10]]);
});

test('the list goes into the project, missing parts into the vault, and undo takes it back', async ({ page }) => {
  const errors = trackErrors(page);
  await open(page);
  await page.click('#bomBtn');
  await page.getByRole('button', { name: 'Read the rows' }).click();
  await expect(page.locator('#bErr')).toContainText('No parts found');
  await page.fill('#bTxt', '2x Arduino Uno\n3x 10k resistor\n1x L298N motor driver\n1x Breadboard');
  await page.getByRole('button', { name: 'Read the rows' }).click();
  await expect(page.locator('#bSum')).toContainText('3 found in your vault, 1 not.');
  await page.locator('.oline input').nth(3).uncheck();
  await page.locator('.oline select').nth(1).focus();
  await page.locator('.oline select').nth(1).selectOption({ label: '1k Resistor' });
  await expect(page.locator('#bGo')).toHaveText('Add 3 parts to the project');
  await page.click('#bGo');
  const state = () => page.evaluate(() => ({ parts: projects[0].parts.map(r => [items.find(i => i.id === r.id).name, r.qty]), n: items.length, short: buyLines().map(x => x.it.name) }));
  expect(await state()).toMatchObject({ parts: [['Arduino Uno R3', 2], ['1k Resistor', 3], ['L298N motor driver', 1]], n: 12 });
  expect((await state()).short).toContain('L298N motor driver');
  await expect(page.locator('#bom')).toContainText('L298N motor driver');
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await state()).toMatchObject({ parts: [['Arduino Uno R3', 1]], n: 11 });
  errors();
});

test('a file works too, cancel leaves the project alone, and names are shown as text', async ({ page }) => {
  const errors = trackErrors(page);
  await open(page, 'tr');
  await page.click('#bomBtn');
  await page.setInputFiles('#bomF', { name: 'robot.csv', mimeType: 'text/csv', buffer: Buffer.from(KICAD.replace('LM358', '<img src=x onerror=alert(1)>')) });
  await expect(page.locator('.oline')).toHaveCount(4);
  await expect(page.locator('.olist img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Listeyi düzenle' }).click();
  await expect(page.locator('#bTxt')).toHaveValue(/Reference/);
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await expect(page.locator('#p_name')).toHaveValue('Robot');
  expect(await page.evaluate(() => [projects[0].parts.length, items.length])).toEqual([1, 11]);
  errors();
});

test('22k and 2.2k are different parts', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { items.push(migrate({ id: 90, name: '2.2k resistor', cat: 'res', qty: 5 }), migrate({ id: 91, name: '22k resistor', cat: 'res', qty: 5 })); });
  expect(await lines(page, '22k resistor\n2.2k resistor\n2,2k resistor')).toEqual([['22k resistor', 1, 91], ['2.2k resistor', 2, 90]]);
  expect(await page.evaluate(() => { items = items.filter((i) => i.id !== 91); return findPart('', '22k resistor') ?? null; })).toBeNull();
});

test('a part number never matches a longer one, and a potentiometer is no resistor', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { items.push(migrate({ id: 92, name: '10k potentiometer', cat: 'res', qty: 900 }), migrate({ id: 93, name: 'Arduino Nano V3 2 pcs', cat: 'mod', qty: 1 })); });
  expect(await lines(page, 'LM35\nLM358\n10k resistor\n10k pot\nArduino Nano V3')).toEqual([['LM35', 1, 0], ['LM358', 1, 10], ['10k resistor', 1, 1], ['10k pot', 1, 92], ['Arduino Nano V3', 1, 93]]);
});
