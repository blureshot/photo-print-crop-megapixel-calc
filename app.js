(function () {
  'use strict';
  var P = window.PhotoCalc;
  var $ = function (id) { return document.getElementById(id); };
  function f(n, d) { return Number(n).toLocaleString('en-US', { maximumFractionDigits: d === undefined ? 1 : d }); }
  function v(id) { var n = parseFloat(String($(id).value).replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; }
  function label(k, s) { return s[2] === 'cm' && !/^A\d/.test(k) ? f(s[0], 1) + ' x ' + f(s[1], 1) + ' cm' : /^A\d/.test(k) ? k + ' (' + s[0] + ' x ' + s[1] + ' cm)' : k === 'wallet' ? 'Wallet (2.5 x 3.5 in)' : s[0] + ' x ' + s[1] + ' in'; }
  function fill(sel, map, def) {
    Object.keys(map).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = label(k, map[k]); if (k === def) o.selected = true; $(sel).appendChild(o); });
  }
  fill('pPrint', P.PRINTS, '20x30cm'); fill('sPrint', P.PRINTS, '20x30cm'); fill('rPrint', P.PRINTS, '10x15cm'); fill('sOrig', P.ORIGINALS, '4x6in');

  function file() {
    var w = v('pw'), h = v('ph');
    if (!w || !h) return;
    var r = P.printFromPixels(w, h, $('pPrint').value), need = P.pixelsFor($('pPrint').value, 300);
    $('fPpi').textContent = f(r.ppi, 0); $('fGrade').textContent = r.grade;
    $('fCrop').textContent = r.crop.width + ' x ' + r.crop.height; $('fLost').textContent = f(r.crop.lostPct) + ' % cut';
    $('fMp').textContent = f(w * h / 1e6); $('fNeed').textContent = '300 PPI needs ' + f(need.megapixels) + ' MP';
    $('fMax').tBodies[0].innerHTML = [300, 240, 150].map(function (d) { var m = P.maxPrint(w, h, d); return '<tr><td>' + d + '</td><td class="num">' + f(m.wIn, 1) + ' x ' + f(m.hIn, 1) + '</td><td class="num">' + f(m.wCm) + ' x ' + f(m.hCm) + '</td></tr>'; }).join('');
    region();
  }
  function scan() {
    var r = P.scanDpi($('sOrig').value, $('sPrint').value, parseInt($('sPpi').value, 10));
    $('sDpi').textContent = r.dpi + ' DPI'; $('sExact').textContent = 'exact ' + f(r.exactDpi, 0) + ', x' + f(r.enlargement, 2);
    $('sPx').textContent = r.scanPx.width + ' x ' + r.scanPx.height; $('sMp').textContent = f(r.scanPx.megapixels) + ' MP';
    $('sTiff').textContent = f(r.tiffMB) + ' MB'; $('sTiff48').textContent = '48-bit ' + f(r.tiff48MB) + ' MB';
    $('sCrop').textContent = r.crop.lostPct > 0.05 ? 'The print has a different shape: ' + f(r.crop.lostPct) + ' % of the scan is cropped (' + r.crop.width + ' x ' + r.crop.height + ' px left).' : 'Same shape as the print, nothing is cropped.';
  }
  function region() {
    var w = v('pw'), h = v('ph'), rw = Math.min(100, v('rw')), rh = Math.min(100, v('rh'));
    if (!w || !h || !rw || !rh) return;
    var r = P.cropRegion(w, h, rw, rh, $('rPrint').value);
    $('rPx').textContent = r.width + ' x ' + r.height; $('rMp').textContent = f(r.megapixels, 2) + ' MP';
    $('r300').textContent = f(r.max300.wCm) + ' x ' + f(r.max300.hCm) + ' cm';
    $('rPpi').textContent = f(r.print.ppi, 0) + ' PPI'; $('rGrade').textContent = r.print.grade;
  }
  function dist() {
    var d = v('dcm'); if (!d) return;
    $('dPpi').textContent = f(P.viewingPpi(d, 'cm'), 0);
    $('d150').textContent = f(P.sharpDistance(150, 'cm'), 0) + ' cm';
  }
  ['pw', 'ph'].forEach(function (id) { $(id).addEventListener('input', file); });
  $('pPrint').addEventListener('change', file);
  ['sOrig', 'sPrint', 'sPpi'].forEach(function (id) { $(id).addEventListener('change', scan); });
  ['rw', 'rh'].forEach(function (id) { $(id).addEventListener('input', region); });
  $('rPrint').addEventListener('change', region);
  $('dcm').addEventListener('input', dist);
  file(); scan(); dist();
})();
