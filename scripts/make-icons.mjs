// Generates the PNG app icons from SVG using the locally installed Playwright Chromium.
// Run: npm run icons
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });

// Water drop with a leaf inside: water + vegetables/fiber.
const mark = (scale = 1) => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M256 86c62 74 118 140 118 210a118 118 0 0 1-236 0c0-70 56-136 118-210z" fill="#FFFFFF"/>
    <path d="M206 330c0-62 38-104 104-114-6 66-44 106-104 114z" fill="#2FB36B"/>
    <path d="M206 330l66-66" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round"/>
    <path d="M236 152c-26 34-44 64-48 94" stroke="#8FDDF0" stroke-width="12" stroke-linecap="round" fill="none"/>
  </g>`;
const bg = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#3EC1E6"/><stop offset="1" stop-color="#0B4F8A"/></linearGradient></defs>`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}
  <rect width="512" height="512" rx="112" fill="url(#g)"/>${mark(1)}</svg>`;
// Maskable: full-bleed background, artwork inside the 80% safe zone.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}
  <rect width="512" height="512" fill="url(#g)"/>${mark(0.78)}</svg>`;
// Monochrome badge for the Android status bar.
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path d="M256 60c70 84 134 158 134 238a134 134 0 0 1-268 0c0-80 64-154 134-238z" fill="#FFFFFF"/></svg>`;

writeFileSync(new URL('favicon.svg', out), icon);

const browser = await chromium.launch();
const page = await browser.newPage();
async function render(svg, size, name) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">
    <img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${size}" height="${size}" style="display:block"></body></html>`);
  await page.waitForTimeout(50);
  writeFileSync(new URL(name, out), await page.screenshot({ omitBackground: true }));
}
await render(icon, 192, 'icon-192.png');
await render(icon, 512, 'icon-512.png');
await render(maskable, 192, 'maskable-192.png');
await render(maskable, 512, 'maskable-512.png');
await render(maskable, 180, 'apple-touch-icon.png');
await render(badge, 96, 'badge-96.png');
await browser.close();
console.log('Icons written to public/icons');
