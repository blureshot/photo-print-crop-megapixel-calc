#!/usr/bin/env node
'use strict';
const P = require('../src/photo.js');

const HELP = `photo-calc: scan DPI, megapixels, crop and print sharpness (offline, no dependencies)

usage:
  photo-calc scan ORIGINAL PRINT [--ppi 300]     DPI to scan an old print for an enlargement
  photo-calc print WxH PRINT                      crop and effective PPI of an image at a print size
  photo-calc max WxH [--ppi 300]                  largest print at 300 / 240 / 150 PPI
  photo-calc need PRINT [--ppi 300]               pixels and megapixels a print needs
  photo-calc region WxH PCT [PRINT]               crop PCT % of width and height, then print it
  photo-calc distance D [--unit cm|in]            PPI the eye resolves at a viewing distance
  photo-calc sizes                                list presets

sizes: 4x6in, 8x10in, 20x30cm, 13x18cm, A4, A3, wallet ... or any WxH with cm, mm or in.
pixels: 4032x3024
options: --json, -h
More: https://erapic.com/?utm_source=github&utm_campaign=scan-dpi-calc`;

function parse(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '-h' || a === '--help') o.help = true;
    else if (a.startsWith('--')) o[a.slice(2)] = argv[++i];
    else o._.push(a);
  }
  return o;
}
function px(s) {
  const m = String(s || '').toLowerCase().match(/^(\d+)\s*[x\u00d7*]\s*(\d+)$/);
  if (!m) throw new Error('pixels must look like 4032x3024: ' + s);
  return [parseInt(m[1], 10), parseInt(m[2], 10)];
}
const f = (n, d) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d === undefined ? 1 : d });
const sz = p => `${f(p[0], 2)} x ${f(p[1], 2)} ${p[2]}`;

function main(argv, out) {
  const o = parse(argv);
  const [cmd, a, b, c] = o._;
  if (o.help || !cmd) { out(HELP); return o.help ? 0 : 2; }
  let r;
  if (cmd === 'scan') {
    r = P.scanDpi(a, b, o.ppi);
    if (!o.json) {
      out(`scan at ${r.dpi} DPI (exact ${f(r.exactDpi, 0)}), enlargement x${f(r.enlargement, 2)}`);
      out(`scan: ${r.scanPx.width} x ${r.scanPx.height} px, ${f(r.scanPx.megapixels)} MP, 24-bit TIFF ${f(r.tiffMB)} MB, 48-bit ${f(r.tiff48MB)} MB`);
      out(`crop to the print shape: ${r.crop.width} x ${r.crop.height} px, ${f(r.crop.lostPct)} % of the image cut`);
    }
  } else if (cmd === 'print') {
    const [w, h] = px(a);
    r = P.printFromPixels(w, h, b);
    if (!o.json) {
      out(`${sz(r.print)}: ${f(r.ppi, 0)} PPI, ${r.grade}`);
      out(`crop to ${r.crop.width} x ${r.crop.height} px, ${f(r.crop.lostPct)} % cut`);
      if (r.upscaleFor300 > 1) out(`for 300 PPI the image needs x${f(r.upscaleFor300, 2)} more pixels per side`);
    }
  } else if (cmd === 'max') {
    const [w, h] = px(a);
    r = (o.ppi ? [o.ppi] : [300, 240, 150]).map(d => P.maxPrint(w, h, d));
    if (!o.json) r.forEach(m => out(`${m.ppi} PPI: ${f(m.wIn, 2)} x ${f(m.hIn, 2)} in, ${f(m.wCm)} x ${f(m.hCm)} cm`));
  } else if (cmd === 'need') {
    r = P.pixelsFor(a, o.ppi);
    if (!o.json) out(`${sz(P.size(a))} at ${r.ppi} PPI: ${r.width} x ${r.height} px, ${f(r.megapixels)} MP`);
  } else if (cmd === 'region') {
    const [w, h] = px(a);
    r = P.cropRegion(w, h, b, b, c);
    if (!o.json) {
      out(`region: ${r.width} x ${r.height} px, ${f(r.megapixels, 2)} MP, at 300 PPI up to ${f(r.max300.wCm)} x ${f(r.max300.hCm)} cm`);
      if (r.print) out(`${sz(r.print.print)}: ${f(r.print.ppi, 0)} PPI, ${r.print.grade}`);
    }
  } else if (cmd === 'distance') {
    const unit = o.unit || 'cm';
    r = { distance: Number(a), unit, ppi: P.viewingPpi(a, unit) };
    if (!o.json) out(`at ${a} ${unit} the eye resolves about ${f(r.ppi, 0)} PPI (1 arc minute)`);
  } else if (cmd === 'sizes') {
    r = { prints: P.PRINTS, originals: P.ORIGINALS };
    if (!o.json) { out('prints:    ' + Object.keys(P.PRINTS).join(', ')); out('originals: ' + Object.keys(P.ORIGINALS).join(', ')); }
  } else { out(HELP); return 2; }
  if (o.json) out(JSON.stringify(r, null, 2));
  return 0;
}

if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2), s => console.log(s)); }
  catch (e) { console.error('error: ' + e.message); process.exitCode = 2; }
}
module.exports = { main };
