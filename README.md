# Photo print, crop and megapixel calculator

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/blureshot/photo-print-crop-megapixel-calc)

Homebrew (macOS, Linux): `brew install blureshot/tap/photo-print-crop-megapixel-calc`

**Open it:** https://blureshot.github.io/photo-print-crop-megapixel-calc/

Small math for anyone who prints photos: family archives, old scans, phone pictures. Give it pixels and a paper size and it tells you:

- **how sharp the print will be**: the image is cropped to the shape of the paper (10 x 15 cm, 20 x 30 cm, A4, 8 x 10 in and others), then the effective PPI and a plain grade,
- **how much the crop cuts**, in pixels and percent,
- **the largest print** at 300, 240 and 150 PPI, in inches and cm,
- **the scan DPI** an old print needs for an enlargement (4 x 6 in to a 20 x 30 cm print and so on), with the scan size in pixels and as a TIFF,
- **how far you can crop in** on a detail (one face in a group photo) and still print it,
- **the PPI the eye resolves** at a viewing distance.

It is a static page (HTML, CSS and plain JavaScript, no build step, network requests blocked by its Content Security Policy) and a Node CLI with zero dependencies. No image is opened: you type the pixel size.

## Command line

Node.js 18 or newer:

```
git clone https://github.com/blureshot/photo-print-crop-megapixel-calc
cd photo-print-crop-megapixel-calc

$ node bin/photo-calc.js print 4032x3024 20x30cm
20 x 30 cm: 341 PPI, excellent
crop to 4032 x 2688 px, 11.1 % cut

$ node bin/photo-calc.js print 1600x1200 A4
21 x 29.7 cm: 137 PPI, soft up close, fine on a wall
crop to 1600 x 1131 px, 5.8 % cut
for 300 PPI the image needs x2.19 more pixels per side

$ node bin/photo-calc.js scan wallet 8x10in
scan at 1200 DPI (exact 960), enlargement x3.2
scan: 4200 x 3000 px, 12.6 MP, 24-bit TIFF 37.8 MB, 48-bit 75.6 MB
crop to the print shape: 3750 x 3000 px, 10.7 % of the image cut

$ node bin/photo-calc.js max 4032x3024
300 PPI: 13.44 x 10.08 in, 34.1 x 25.6 cm
240 PPI: 16.8 x 12.6 in, 42.7 x 32 cm
150 PPI: 26.88 x 20.16 in, 68.3 x 51.2 cm

$ node bin/photo-calc.js region 4000x3000 25 10x15cm
region: 1000 x 750 px, 0.75 MP, at 300 PPI up to 8.5 x 6.4 cm
10 x 15 cm: 169 PPI, fine at arm's length

$ node bin/photo-calc.js distance 50
at 50 cm the eye resolves about 175 PPI (1 arc minute)
```

Sizes: presets such as `10x15cm`, `20x30cm`, `A4`, `A3`, `4x6in`, `8x10in`, `wallet` (`photo-calc sizes` lists them) or any `WxH` with `cm`, `mm` or `in`. Every command takes `--json`.

## How it calculates

| Value | Formula |
|---|---|
| Pixels for a print | inches x PPI per side, 1 in = 2.54 cm (A4 at 300 PPI = 2480 x 3508) |
| Crop | cut the image to the paper's aspect ratio so it fills the print, long side to long side |
| Effective PPI | pixels on the long side after the crop / long side of the print in inches |
| Scan DPI | target PPI x max(print long / original long, print short / original short), rounded up to 300, 400, 600, 800, 1200, 1600, 2400, 3200, 4800 or 6400 |
| TIFF size | width x height x 3 bytes (24-bit) or x 6 (48-bit), uncompressed |
| Viewing distance | 1 / (distance in inches x tan(1/60 degree)): 1 arc minute of visual acuity |

Grades: 300 PPI and up *excellent*, 240 *very good*, 200 *good*, 150 *fine at arm's length*, 100 *soft up close, fine on a wall*, below that *visibly soft*. These follow common print-lab guidance; a print hung on a wall and seen from two meters can use far fewer pixels than a photo held in the hand.

Pixels are only one part of sharpness. Focus, motion blur, film grain and heavy JPEG compression matter as much, and upscaling adds pixels but not detail the original never had.

For scanning negatives, slides and Polaroids, see the sister tool [photo-scan-dpi-print-calc](https://github.com/blureshot/photo-scan-dpi-print-calc).

## As a library

```js
const P = require('./src/photo.js');
P.printFromPixels(4032, 3024, '20x30cm'); // { ppi: 341.4, grade: 'excellent', crop: {...} }
P.scanDpi('4x6in', 'A3', 300);            // { dpi: 1200, exactDpi: ..., scanPx: {...} }
P.viewingPpi(50, 'cm');                   // 174.6
```

## Docker

Public image (`node:20-alpine`, runs as a non-root user):

```
docker run --rm ghcr.io/blureshot/photo-print-crop-megapixel-calc scan 10x15cm 30x45cm
docker run --rm ghcr.io/blureshot/photo-print-crop-megapixel-calc print 4032x3024 A4
docker run --rm ghcr.io/blureshot/photo-print-crop-megapixel-calc max 6000x4000 --ppi 240
```

## Tests

```
node --test test/*.test.js
```

## Related

If the photo you want to print is faded, torn or scratched, [EraPic](https://erapic.com/?utm_source=github&utm_campaign=scan-dpi-calc) restores and colorizes old photos.

## License

MIT
