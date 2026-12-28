'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/photo.js');
const { main } = require('../bin/photo-calc.js');
const near = (a, b, eps) => assert.ok(Math.abs(a - b) <= (eps || 1e-9), `${a} != ${b}`);

test('size parser', () => {
  assert.deepStrictEqual(P.size('20x30cm'), [20, 30, 'cm']);
  assert.deepStrictEqual(P.size('8 x 10 in'), [8, 10, 'in']);
  assert.deepStrictEqual(P.size('a4'), [21, 29.7, 'cm']);
  assert.deepStrictEqual(P.size('100x150mm'), [10, 15, 'cm']);
  assert.deepStrictEqual(P.size('5x7'), [5, 7, 'in']);
  assert.deepStrictEqual(P.size('13,5x18cm'), [13.5, 18, 'cm']);
  assert.deepStrictEqual(P.size('wallet'), [2.5, 3.5, 'in']);
  assert.throws(() => P.size('big'), /size must look like/);
});

test('pixels for a print', () => {
  assert.deepStrictEqual(P.pixelsFor('8x10in'), { width: 2400, height: 3000, megapixels: 7.2, ppi: 300 });
  const a4 = P.pixelsFor('A4');
  assert.strictEqual(a4.width, 2480);
  assert.strictEqual(a4.height, 3508);
  assert.strictEqual(P.pixelsFor('4x6in', 150).width, 600);
});

test('crop to aspect keeps orientation', () => {
  const l = P.cropToAspect(6000, 4000, '8x10in');
  assert.deepStrictEqual([l.width, l.height], [5000, 4000]);
  near(l.lostPct, 100 / 6, 1e-9);
  const p = P.cropToAspect(4000, 6000, '8x10in');
  assert.deepStrictEqual([p.width, p.height], [4000, 5000]);
  const same = P.cropToAspect(3600, 2400, '4x6in');
  assert.strictEqual(same.lostPct, 0);
  const tall = P.cropToAspect(3000, 3000, '10x15cm');
  assert.deepStrictEqual([tall.width, tall.height], [3000, 2000]);
});

test('effective PPI and grade of an existing file', () => {
  const r = P.printFromPixels(4032, 3024, '20x30cm');
  assert.deepStrictEqual([r.crop.width, r.crop.height], [4032, 2688]);
  near(r.ppi, 4032 / (30 / 2.54), 1e-9);
  assert.strictEqual(r.grade, 'excellent');
  const s = P.printFromPixels(1600, 1200, 'A4');
  assert.ok(s.ppi > 130 && s.ppi < 140);
  assert.strictEqual(s.grade, 'soft up close, fine on a wall');
  near(s.upscaleFor300, 300 / s.ppi);
  assert.strictEqual(P.grade(300), 'excellent');
  assert.strictEqual(P.grade(240), 'very good');
  assert.strictEqual(P.grade(99), 'visibly soft');
});

test('max print size', () => {
  const m = P.maxPrint(4032, 3024, 300);
  near(m.wIn, 13.44);
  near(m.hIn, 10.08);
  near(m.wCm, 13.44 * 2.54);
});

test('scan DPI for an enlargement', () => {
  const r = P.scanDpi('4x6in', '20x30cm', 300);
  near(r.exactDpi, 30 / 2.54 / 6 * 300, 1e-9);
  assert.strictEqual(r.dpi, 600);
  assert.deepStrictEqual([r.scanPx.width, r.scanPx.height], [3600, 2400]);
  near(r.tiffMB, 3600 * 2400 * 3 / 1e6);
  const w = P.scanDpi('wallet', '8x10in');
  near(w.exactDpi, 960);
  assert.strictEqual(w.dpi, 1200);
  assert.deepStrictEqual([w.crop.width, w.crop.height], [3750, 3000]);
  assert.strictEqual(P.scanDpi('4x6in', '4x6in').dpi, 300);
  assert.strictEqual(P.scanDpi('4x6in', '4x6in', 200).dpi, 300);
  assert.strictEqual(P.scanDpi('3.5x5in', '40x50cm', 300).dpi, 1600);
});

test('viewing distance', () => {
  near(P.viewingPpi(12), 286.4788894851836, 1e-9);
  near(P.viewingPpi(30.48, 'cm'), P.viewingPpi(12), 1e-9);
  near(P.sharpDistance(P.viewingPpi(40, 'cm'), 'cm'), 40, 1e-9);
  assert.throws(() => P.viewingPpi(0), /must be > 0/);
});

test('crop a region', () => {
  const r = P.cropRegion(4000, 3000, 25, 25, '10x15cm');
  assert.deepStrictEqual([r.width, r.height], [1000, 750]);
  near(r.megapixels, 0.75);
  assert.strictEqual(r.print.grade, 'fine at arm\'s length');
  assert.throws(() => P.cropRegion(4000, 3000, 120), /<= 100/);
});

test('CLI', () => {
  const lines = [];
  const out = s => lines.push(s);
  assert.strictEqual(main(['scan', '4x6in', '20x30cm'], out), 0);
  assert.match(lines[0], /^scan at 600 DPI/);
  lines.length = 0;
  assert.strictEqual(main(['print', '4032x3024', '20x30cm'], out), 0);
  assert.match(lines[0], /341 PPI, excellent/);
  lines.length = 0;
  assert.strictEqual(main(['max', '4032x3024'], out), 0);
  assert.strictEqual(lines.length, 3);
  lines.length = 0;
  assert.strictEqual(main(['need', 'A4', '--json'], out), 0);
  assert.strictEqual(JSON.parse(lines[0]).height, 3508);
  lines.length = 0;
  assert.throws(() => main(['print', '4032', 'A4'], out), /pixels must look like/);
});
