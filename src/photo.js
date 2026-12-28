/* photo-print-crop-megapixel-calc: scan DPI, megapixels, crop and print sharpness math. No dependencies.
   Node: require('./src/photo.js'). Browser: window.PhotoCalc. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.PhotoCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CM_PER_IN = 2.54;
  var SCAN_STEPS = [300, 400, 600, 800, 1200, 1600, 2400, 3200, 4800, 6400];

  var PRINTS = {
    '10x15cm': [10, 15, 'cm'], '13x18cm': [13, 18, 'cm'], '15x20cm': [15, 20, 'cm'], '20x25cm': [20, 25, 'cm'],
    '20x30cm': [20, 30, 'cm'], '30x40cm': [30, 40, 'cm'], '40x50cm': [40, 50, 'cm'], '50x70cm': [50, 70, 'cm'],
    'A5': [14.8, 21, 'cm'], 'A4': [21, 29.7, 'cm'], 'A3': [29.7, 42, 'cm'],
    '4x6in': [4, 6, 'in'], '5x7in': [5, 7, 'in'], '8x10in': [8, 10, 'in'], '8.5x11in': [8.5, 11, 'in'],
    '11x14in': [11, 14, 'in'], '12x18in': [12, 18, 'in'], '16x20in': [16, 20, 'in'], '20x30in': [20, 30, 'in']
  };
  var ORIGINALS = {
    'wallet': [2.5, 3.5, 'in'], '3.5x5in': [3.5, 5, 'in'], '4x6in': [4, 6, 'in'], '5x7in': [5, 7, 'in'], '8x10in': [8, 10, 'in'],
    '6x6cm': [6, 6, 'cm'], '9x13cm': [9, 13, 'cm'], '10x15cm': [10, 15, 'cm'], '13x18cm': [13, 18, 'cm']
  };

  function num(v, name, min) {
    var n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
    if (typeof n !== 'number' || !isFinite(n)) throw new Error(name + ' must be a number');
    if (min !== undefined && !(n > min)) throw new Error(name + ' must be > ' + min);
    return n;
  }
  function toIn(v, unit) { return unit === 'cm' ? v / CM_PER_IN : v; }
  function unitOf(u) { u = u || 'in'; if (u !== 'in' && u !== 'cm') throw new Error('unit must be in or cm'); return u; }

  /** Parse "20x30cm", "8x10in", "A4" or a preset name into [w, h, unit]. */
  function size(spec, fallbackUnit) {
    if (Array.isArray(spec)) return [num(spec[0], 'width', 0), num(spec[1], 'height', 0), unitOf(spec[2] || fallbackUnit)];
    var s = String(spec).trim();
    if (PRINTS[s]) return PRINTS[s].slice();
    if (ORIGINALS[s]) return ORIGINALS[s].slice();
    var up = s.toUpperCase();
    if (PRINTS[up]) return PRINTS[up].slice();
    var m = s.toLowerCase().replace(/\s+/g, '').replace(',', '.').match(/^(\d+(?:\.\d+)?)[x\u00d7*](\d+(?:\.\d+)?)(cm|in|mm|")?$/);
    if (!m) throw new Error('size must look like 20x30cm, 8x10in or A4: ' + spec);
    var w = parseFloat(m[1]), h = parseFloat(m[2]), u = m[3] === '"' ? 'in' : (m[3] || fallbackUnit || 'in');
    if (u === 'mm') { w /= 10; h /= 10; u = 'cm'; }
    return [num(w, 'width', 0), num(h, 'height', 0), u];
  }

  // Match orientation: compare long side with long side.
  function sides(w, h) { return w >= h ? [w, h] : [h, w]; }

  /** Pixels needed for a print: inches x PPI on each side. */
  function pixelsFor(print, ppi) {
    var p = size(print), d = num(ppi === undefined ? 300 : ppi, 'ppi', 0);
    var w = Math.round(toIn(p[0], p[2]) * d), h = Math.round(toIn(p[1], p[2]) * d);
    return { width: w, height: h, megapixels: w * h / 1e6, ppi: d };
  }

  /** Crop pixels W x H to the aspect ratio of a print (fill: the print is covered, the extra is cut). */
  function cropToAspect(pxW, pxH, print) {
    var W = num(pxW, 'pxW', 0), H = num(pxH, 'pxH', 0), p = size(print);
    var img = sides(W, H), pr = sides(p[0], p[1]);
    var target = pr[0] / pr[1], ratio = img[0] / img[1];
    var keepL = img[0], keepS = img[1];
    if (ratio > target) keepL = Math.floor(img[1] * target + 1e-9);
    else if (ratio < target) keepS = Math.floor(img[0] / target + 1e-9);
    var lost = 1 - keepL * keepS / (img[0] * img[1]);
    var landscape = W >= H;
    return { width: landscape ? keepL : keepS, height: landscape ? keepS : keepL, lostPct: lost * 100, aspect: pr[0] / pr[1] };
  }

  function grade(ppi) {
    if (ppi >= 300) return 'excellent';
    if (ppi >= 240) return 'very good';
    if (ppi >= 200) return 'good';
    if (ppi >= 150) return 'fine at arm\'s length';
    if (ppi >= 100) return 'soft up close, fine on a wall';
    return 'visibly soft';
  }

  /** An existing file printed at a size: crop to the print shape, effective PPI, grade. */
  function printFromPixels(pxW, pxH, print) {
    var c = cropToAspect(pxW, pxH, print), p = size(print);
    var pl = sides(toIn(p[0], p[2]), toIn(p[1], p[2]));
    var cl = Math.max(c.width, c.height);
    var ppi = cl / pl[0];
    return { crop: c, ppi: ppi, grade: grade(ppi), print: p, upscaleFor300: Math.max(1, 300 / ppi) };
  }

  /** Largest print at a given PPI, in inches and cm. */
  function maxPrint(pxW, pxH, ppi) {
    var W = num(pxW, 'pxW', 0), H = num(pxH, 'pxH', 0), d = num(ppi === undefined ? 300 : ppi, 'ppi', 0);
    return { ppi: d, wIn: W / d, hIn: H / d, wCm: W / d * CM_PER_IN, hCm: H / d * CM_PER_IN };
  }

  /** Scan resolution for an original so that it fills a print at the target PPI. */
  function scanDpi(original, print, ppi) {
    var o = size(original), p = size(print), d = num(ppi === undefined ? 300 : ppi, 'ppi', 0);
    var os = sides(toIn(o[0], o[2]), toIn(o[1], o[2])), ps = sides(toIn(p[0], p[2]), toIn(p[1], p[2]));
    var scale = Math.max(ps[0] / os[0], ps[1] / os[1]);
    var exact = scale * d;
    var step = null;
    for (var i = 0; i < SCAN_STEPS.length; i++) if (SCAN_STEPS[i] >= exact - 1e-9) { step = SCAN_STEPS[i]; break; }
    var dpi = step || Math.ceil(exact);
    var w = Math.round(os[0] * dpi), h = Math.round(os[1] * dpi);
    var crop = cropToAspect(w, h, p);
    return {
      exactDpi: exact, dpi: dpi, enlargement: scale,
      scanPx: { width: w, height: h, megapixels: w * h / 1e6 },
      crop: crop, tiffMB: w * h * 3 / 1e6, tiff48MB: w * h * 6 / 1e6
    };
  }

  /** PPI the eye can resolve at a viewing distance (1 arc minute of visual acuity). */
  function viewingPpi(distance, unit) {
    var d = toIn(num(distance, 'distance', 0), unitOf(unit));
    return 1 / (d * Math.tan(Math.PI / 180 / 60));
  }

  /** Viewing distance at which a PPI looks sharp (inverse of viewingPpi). */
  function sharpDistance(ppi, unit) {
    var d = 1 / (num(ppi, 'ppi', 0) * Math.tan(Math.PI / 180 / 60));
    return unitOf(unit) === 'cm' ? d * CM_PER_IN : d;
  }

  /** Crop a region out of a photo (for example one face in a group shot) and print it. regionPct: share of the width and height kept. */
  function cropRegion(pxW, pxH, regionWPct, regionHPct, print) {
    var rw = num(regionWPct, 'regionWPct', 0), rh = num(regionHPct === undefined ? regionWPct : regionHPct, 'regionHPct', 0);
    if (rw > 100 || rh > 100) throw new Error('region must be <= 100 %');
    var w = Math.round(num(pxW, 'pxW', 0) * rw / 100), h = Math.round(num(pxH, 'pxH', 0) * rh / 100);
    var out = { width: w, height: h, megapixels: w * h / 1e6, max300: maxPrint(w, h, 300) };
    if (print) out.print = printFromPixels(w, h, print);
    return out;
  }

  return {
    CM_PER_IN: CM_PER_IN, SCAN_STEPS: SCAN_STEPS, PRINTS: PRINTS, ORIGINALS: ORIGINALS,
    size: size, pixelsFor: pixelsFor, cropToAspect: cropToAspect, printFromPixels: printFromPixels,
    maxPrint: maxPrint, scanDpi: scanDpi, viewingPpi: viewingPpi, sharpDistance: sharpDistance,
    cropRegion: cropRegion, grade: grade
  };
});
