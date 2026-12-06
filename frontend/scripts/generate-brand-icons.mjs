/**
 * Rasterize approved GainzAlgo brand SVG into Expo/Android icon assets.
 * Usage: node scripts/generate-brand-icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, '../assets');

const STROKE = '#54EF35';
const BG = '#111111';
const PATH = 'M23 82 L47 45 L67 67 L96 26';

function renderPng(svg, size) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
  });
  return resvg.render().asPng();
}

function writePng(filename, png) {
  const out = path.join(assetsDir, filename);
  fs.writeFileSync(out, png);
  console.log(`Wrote ${filename} (${png.length} bytes)`);
}

/** Full app icon / splash tile: solid background + logo. */
function iconSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 120 120">
  <rect width="120" height="120" fill="${BG}"/>
  <path d="${PATH}" fill="none" stroke="${STROKE}" stroke-width="10"
        stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}

/**
 * Adaptive foreground: transparent canvas, logo scaled into the 72/108 safe zone
 * so circular / rounded launcher masks do not crop the stroke.
 */
function foregroundSvg() {
  // 18dp inset on each side of 108dp → scale 120 design into 72.
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 108 108">
  <g transform="translate(18 18) scale(0.6)">
    <path d="${PATH}" fill="none" stroke="${STROKE}" stroke-width="10"
          stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

function backgroundSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 120 120">
  <rect width="120" height="120" fill="${BG}"/>
</svg>`;
}

/** Monochrome layer: green mark on transparent (system may tint). */
function monochromeSvg() {
  return foregroundSvg();
}

/** Splash image: same mark on brand background for expo-splash-screen. */
function splashSvg() {
  return iconSvg();
}

/** Compact favicon. */
function faviconSvg() {
  return iconSvg();
}

fs.mkdirSync(assetsDir, { recursive: true });

writePng('icon.png', renderPng(iconSvg(), 1024));
writePng('android-icon-foreground.png', renderPng(foregroundSvg(), 1024));
writePng('android-icon-background.png', renderPng(backgroundSvg(), 1024));
writePng('android-icon-monochrome.png', renderPng(monochromeSvg(), 1024));
writePng('splash-icon.png', renderPng(splashSvg(), 1024));
writePng('favicon.png', renderPng(faviconSvg(), 48));

console.log('Brand icons generated.');
