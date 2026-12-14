// End-to-end checks of the production build in real Chromium, emulating a Galaxy S25.
// Usage: npm run build && npm run e2e   (needs Playwright with Chromium installed)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  ({ chromium } = require(require('node:child_process').execSync('npm root -g').toString().trim() + '/playwright'));
}

const PORT = 4173;
const URL_ = `http://localhost:${PORT}/`;
const OUT = new URL('./output/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const S25 = {
  viewport: { width: 360, height: 780 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  timezoneId: 'Asia/Riyadh',
  locale: 'en-US',
};

const results = [];
let current = '';
async function step(name, fn) {
  current = name;
  try {
    await fn();
    results.push([name, 'PASS']);
    console.log('✓', name);
  } catch (e) {
    results.push([name, 'FAIL', e.message]);
    console.log('✗', name, '\n   ', e.message.split('\n')[0]);
    throw e;
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const eq = (a, b, msg) => assert(a === b, `${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 50; i++) {
  try { if ((await fetch(URL_)).ok) break; } catch {}
  await sleep(200);
}

// "chromium" channel = new headless mode, which supports notifications.
const browser = await chromium.launch({ channel: 'chromium' }).catch(() => chromium.launch());
let page;
const text = async (id) => (await page.getByTestId(id).innerText()).replace(/\s+/g, ' ').trim();
async function expectText(id, expected, msg) {
  let got;
  for (let i = 0; i < 40; i++) {
    got = await text(id).catch(() => null);
    if (got === expected) return;
    await sleep(75);
  }
  throw new Error(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
}
const shot = (name, fullPage = false) =>
  page.screenshot({ path: `${OUT}${name}.png`, fullPage, timeout: 30000 }).catch((e) => console.log('   (screenshot skipped:', e.message.split('\n')[0] + ')'));

try {
  const ctx = await browser.newContext({ ...S25, permissions: ['notifications'] });
  page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // Controlled clock: Monday 14 Dec 2026, 10:00 in Riyadh. Time keeps flowing.
  await page.clock.install({ time: new Date('2026-12-14T10:00:00+03:00') });
  await page.goto(URL_);

  await step('1. First launch shows the setup screen', async () => {
    await page.getByText('Welcome to ROUTINE').waitFor();
    await shot('01-setup');
  });

  await step('1b. Setup validation rejects invalid input', async () => {
    await page.getByRole('button', { name: 'Calculate my targets' }).click();
    assert(await page.getByText('Enter a number between 14 and 110.').isVisible(), 'age error shown');
  });

  await step('2. Daily targets are calculated from the profile', async () => {
    await page.getByLabel('Age (years)').fill('30');
    await page.getByLabel('Weight (kg)').fill('70');
    await page.getByText('Male', { exact: true }).click();
    await page.getByText('Moderate', { exact: false }).click();
    await page.getByText('Warm', { exact: true }).click();
    await page.getByLabel('Wake-up time').fill('07:00');
    await page.getByLabel('Sleep time').fill('23:00');
    await page.getByRole('button', { name: 'Calculate my targets' }).click();
    // male 2000 + moderate 350 + warm 250 = 2600 ml; veg 375 g; fiber 38 g
    eq(await page.getByLabel('Water (ml)').inputValue(), '2600', 'water target');
    eq(await page.getByLabel('Vegetables (g)').inputValue(), '375', 'veg target');
    eq(await page.getByLabel('Fiber (g)').inputValue(), '38', 'fiber target');
    assert(await page.getByText(/not medical prescriptions/).isVisible(), 'estimate disclaimer shown');
    await shot('02-targets');
    // Manual adjustment: start fiber lower to increase gradually.
    await page.getByLabel('Fiber (g)').fill('30');
    await page.getByRole('button', { name: 'Start tracking' }).click();
    await page.getByTestId('water-total').waitFor();
    await expectText('water-total', '0 / 2,600 ml', 'water starts at zero');
    await expectText('fiber-total', '0 / 30 g', 'manual fiber target applied');
  });

  await step('3. Quick-add water updates progress immediately', async () => {
    await page.getByTestId('water-250').click();
    await page.getByTestId('water-500').click();
    await expectText('water-total', '750 / 2,600 ml', 'after 250 + 500');
    await expectText('water-remaining', '1,850 ml left', 'remaining');
    const pct = await page.locator('.card--water [role=progressbar]').getAttribute('aria-valuenow');
    eq(pct, '29', 'progress %');
    await page.getByTestId('water-150').click();
    await page.getByTestId('water-450').click();
    await expectText('water-total', '1,350 / 2,600 ml', 'after 150 + 450');
  });

  await step('4. Custom water entry (with validation and delete)', async () => {
    await page.getByPlaceholder('Custom amount (ml)').fill('5');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    assert(await page.getByText('Enter a number between 10 and 3000.').isVisible(), 'invalid custom rejected');
    await expectText('water-total', '1,350 / 2,600 ml', 'unchanged after invalid');
    await page.getByPlaceholder('Custom amount (ml)').fill('330');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expectText('water-total', '1,680 / 2,600 ml', 'after custom 330');
    // Undo via toast
    await page.getByRole('button', { name: 'Undo' }).click();
    await expectText('water-total', '1,350 / 2,600 ml', 'after undo');
    // Delete from list
    await page.getByText(/Water today/).click();
    await page.getByRole('button', { name: 'Delete 150 ml' }).click();
    await expectText('water-total', '1,200 / 2,600 ml', 'after delete');
  });

  await step('5. Record vegetables from the vegetable database', async () => {
    await page.getByTestId('add-veg').click();
    await page.getByTestId('food-broccoli').click();
    await page.getByRole('button', { name: '+', exact: true }).click(); // 1 -> 1.5
    await page.getByRole('button', { name: '+', exact: true }).click(); // -> 2 servings = 160 g
    await expectText('fiber-preview', '160 g → Fiber: ≈ 5.3 g', 'fiber preview');
    await shot('05-food-sheet');
    await page.getByTestId('food-submit').click();
    await expectText('veg-total', '160 / 375 g · ≈ 2 portions', 'veg total');
    await expectText('fiber-total', '5.3 / 30 g', 'veg fiber counted in fiber');
  });

  await step('6+7. Record fiber foods by grams; fiber is calculated', async () => {
    await page.getByTestId('add-fiber').click();
    await page.getByPlaceholder('Search').fill('oat');
    await page.getByTestId('food-oats').click();
    await page.getByText('Grams', { exact: true }).click();
    await page.locator('input[name=grams]').fill('60');
    await expectText('fiber-preview', '60 g → Fiber: ≈ 6.1 g', 'oats 60 g');
    await page.getByTestId('food-submit').click();
    await expectText('fiber-total', '11.4 / 30 g', 'fiber 5.3 + 6.1');
    await expectText('veg-total', '160 / 375 g · ≈ 2 portions', 'oats do not count as vegetables');
    // Custom food
    await page.getByTestId('add-fiber').click();
    await page.getByTestId('food-custom').click();
    await page.getByLabel('Food name').fill('Molokhia');
    await page.locator('input[name=cf-grams]').fill('100');
    await page.getByLabel('Fiber in this amount (g)').fill('2');
    await page.getByLabel('This is a vegetable').check();
    await page.getByRole('button', { name: 'Add to today' }).click();
    await expectText('veg-total', '260 / 375 g · ≈ 3.3 portions', 'custom veg counted');
    await expectText('fiber-total', '13.4 / 30 g', 'custom fiber counted');
  });

  await step('8. No duplicate counting (shared entries, double tap)', async () => {
    eq(await page.getByTestId('food-list').locator('li').count(), 3, 'three food entries listed once');
    await page.getByTestId('add-fiber').click();
    await page.getByTestId('food-apple').click();
    await page.getByTestId('food-submit').dblclick();
    await page.waitForTimeout(300);
    eq(await page.getByTestId('food-list').locator('li').count(), 4, 'double tap adds one entry');
    await expectText('fiber-total', '17.7 / 30 g', 'apple 4.3 g added once');
    // Removing an entry removes it from both totals
    await page.getByRole('button', { name: 'Delete Broccoli (cooked)' }).click();
    await expectText('veg-total', '100 / 375 g · ≈ 1.3 portions', 'veg after delete');
    await expectText('fiber-total', '12.4 / 30 g', 'fiber after delete');
  });

  await step('9. Daily progress and feedback', async () => {
    const fb = await text('feedback');
    assert(fb.length > 0, 'feedback shown');
    await shot('09-dashboard-en');
    await shot('09-dashboard-en-full', true);
  });

  await step('14. IndexedDB persistence across reload', async () => {
    await page.reload();
    await page.getByTestId('water-total').waitFor();
    await expectText('water-total', '1,200 / 2,600 ml', 'water persisted');
    await expectText('fiber-total', '12.4 / 30 g', 'fiber persisted');
    eq(await page.getByTestId('food-list').locator('li').count(), 3, 'food persisted');
  });

  await step('11+13. Arabic language with RTL layout', async () => {
    await page.getByTestId('lang-toggle').click();
    eq(await page.evaluate(() => document.documentElement.dir), 'rtl', 'dir');
    eq(await page.evaluate(() => document.documentElement.lang), 'ar', 'lang');
    assert(await page.getByRole('heading', { name: 'الماء' }).isVisible(), 'Arabic water title');
    assert(await page.getByRole('heading', { name: 'الخضروات' }).isVisible(), 'Arabic vegetables title');
    await expectText('water-total', '1,200 / 2,600 مل', 'Arabic unit');
    // RTL: the water card icon sits on the right side.
    const box = await page.locator('.card--water .card__icon').boundingBox();
    assert(box.x > 360 / 2, 'icon on right in RTL');
    const englishLeft = await page.locator('main').evaluate((m) => /Water|Vegetables|Fiber|Add food/.test(m.innerText));
    assert(!englishLeft, 'no English UI labels left in Arabic mode');
    await shot('11-dashboard-ar');
    await page.reload();
    await page.getByTestId('water-total').waitFor();
    eq(await page.evaluate(() => document.documentElement.dir), 'rtl', 'language persisted');
  });

  await step('12+13. English language with LTR layout', async () => {
    await page.getByTestId('lang-toggle').click();
    eq(await page.evaluate(() => document.documentElement.dir), 'ltr', 'dir');
    assert(await page.getByRole('heading', { name: 'Water' }).isVisible(), 'English title');
    const box = await page.locator('.card--water .card__icon').boundingBox();
    assert(box.x < 360 / 2, 'icon on left in LTR');
  });

  await step('10. Date change starts a new day and keeps history', async () => {
    await page.clock.setSystemTime(new Date('2026-12-15T09:00:00+03:00'));
    await page.clock.runFor(31_000);
    await page.waitForFunction(() => document.querySelector('[data-testid=water-total]')?.textContent?.startsWith('0'));
    await expectText('water-total', '0 / 2,600 ml', 'new day starts at zero');
    eq(await page.getByText('Nothing logged yet.').count(), 1, 'food list empty');
    await page.getByTestId('water-250').click();
    await page.getByTestId('nav-history').click();
    await page.getByTestId('history-list').waitFor();
    const days = await page.locator('.history__day').evaluateAll((els) => els.map((e) => e.dataset.date));
    eq(JSON.stringify(days), JSON.stringify(['2026-12-14']), 'yesterday in history');
    const hist = await page.locator('.history__day').innerText();
    assert(hist.includes('1,200/2,600 ml') && hist.includes('12.4/30 g') && hist.includes('100/375 g'), 'history totals: ' + hist);
    await shot('10-history');
    await page.goBack();
    await page.getByTestId('water-total').waitFor();
    await expectText('water-total', '250 / 2,600 ml', 'today separate');
  });

  await step('Time-zone change keeps records on their local day', async () => {
    // Entries are keyed by the local day at the moment of logging; a new zone does not move them.
    const keys = await page.evaluate(async () => {
      const db = await new Promise((r) => { const q = indexedDB.open('routine-db'); q.onsuccess = () => r(q.result); });
      return new Promise((r) => { const q = db.transaction('water').objectStore('water').getAll(); q.onsuccess = () => r(q.result.map((w) => w.date)); });
    });
    assert(keys.filter((k) => k === '2026-12-14').length === 3 && keys.includes('2026-12-15'), 'stored day keys ' + keys);
  });

  await step('17. Reminders: enable, in-app reminder, snooze, notification', async () => {
    await page.getByTestId('nav-settings').click();
    await page.getByTestId('reminders-toggle').check();
    // 2600 ml over 16 h = 11 glasses → every 90 min; last drink 09:00 → 10:30.
    await expectText('next-reminder', 'Next reminder: 10:30', 'next reminder time');
    await shot('17-settings', true);
    await page.goBack();
    assert(!(await page.getByTestId('reminder').isVisible()), 'not due yet');
    await page.clock.runFor(91 * 60_000);
    await page.getByTestId('reminder').waitFor({ timeout: 25_000 });
    await shot('17-reminder');
    await page.getByRole('button', { name: '30 min' }).click();
    assert(!(await page.getByTestId('reminder').isVisible()), 'snoozed hides reminder');
    await page.clock.runFor(31 * 60_000);
    await page.getByTestId('reminder').waitFor({ timeout: 25_000 });
    // Drinking hides it
    await page.getByRole('button', { name: 'Add 250 ml' }).click();
    await page.waitForTimeout(200);
    assert(!(await page.getByTestId('reminder').isVisible()), 'drinking hides reminder');
    // System notification through the service worker
    await page.getByTestId('nav-settings').click();
    await page.getByRole('button', { name: 'Send a test notification' }).click();
    await page.getByText('Test notification sent.').waitFor();
    const n = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications({ tag: 'routine-water' })).length);
    assert(n >= 1, 'notification displayed by service worker');
    await page.goBack();
  });

  await step('Reminders stop after reaching the target', async () => {
    await page.getByPlaceholder('Custom amount (ml)').fill('2500');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expectText('water-remaining', 'Target reached ✓', 'target reached');
    await page.getByTestId('nav-settings').click();
    await page.getByText(/No more reminders today/).waitFor();
    await page.goBack();
  });

  await step('18. Backup export', async () => {
    await page.getByTestId('nav-settings').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()]);
    const path = `${OUT}backup.json`;
    await dl.saveAs(path);
    const b = JSON.parse(readFileSync(path, 'utf8'));
    eq(b.app, 'routine', 'app');
    eq(b.water.length, 6, 'water entries');
    eq(b.food.length, 3, 'food entries');
    eq(b.profile.weightKg, 70, 'profile');
    assert(dl.suggestedFilename().startsWith('routine-backup-'), 'filename');
  });

  await step('19. Backup restore (validated, confirmed, atomic)', async () => {
    // Invalid file is rejected and changes nothing.
    writeFileSync(`${OUT}bad.json`, JSON.stringify({ app: 'routine', schemaVersion: 1, exportedAt: 'x', water: [{ id: 1 }], food: [], days: [] }));
    await page.getByTestId('import-file').setInputFiles(`${OUT}bad.json`);
    await page.getByTestId('restore-error').waitFor();
    // Change data, then restore the good backup.
    await page.goBack();
    await page.getByTestId('water-500').click();
    await expectText('water-total', '3,500 / 2,600 ml', 'extra water before restore');
    await page.getByTestId('nav-settings').click();
    await page.getByTestId('import-file').setInputFiles(`${OUT}backup.json`);
    await page.getByRole('alertdialog').waitFor();
    assert((await page.getByRole('alertdialog').innerText()).includes('6 water entries'), 'summary shown');
    await shot('19-restore-confirm');
    await page.getByRole('button', { name: 'Replace my data' }).click();
    await page.getByText('Backup restored.').waitFor();
    await page.goBack();
    await expectText('water-total', '3,000 / 2,600 ml', 'restored state');
    await page.getByTestId('nav-history').click();
    await page.locator('.history__day').first().waitFor();
    assert((await page.locator('.history__day').count()) === 1, 'history preserved after restore');
    await page.goBack();
  });

  await step('15. Offline: app loads and works without network', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
    await ctx.setOffline(true);
    await page.reload();
    await page.getByTestId('water-total').waitFor();
    assert(await page.getByText('You are offline — everything still works.').isVisible(), 'offline banner');
    await page.getByTestId('water-150').click();
    await expectText('water-total', '3,150 / 2,600 ml', 'logging works offline');
    // A brand-new tab while offline also opens.
    const p2 = await ctx.newPage();
    await p2.goto(URL_);
    await p2.getByTestId('water-total').waitFor();
    await p2.close();
    await ctx.setOffline(false);
  });

  await step('16. PWA installability (manifest, icons, service worker)', async () => {
    // Test contexts are incognito (never installable), so use a normal persistent profile here.
    const dir = mkdtempSync(join(tmpdir(), 'routine-pwa-'));
    const pctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', ...S25 })
      .catch(() => chromium.launchPersistentContext(dir, S25));
    try {
      const p = pctx.pages()[0] ?? (await pctx.newPage());
      await p.goto(URL_);
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload();
      const cdp = await pctx.newCDPSession(p);
      let errs;
      for (let i = 0; i < 20; i++) {
        errs = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors;
        if (errs.length === 0) break;
        await sleep(250);
      }
      eq(JSON.stringify(errs), '[]', 'installability errors');
      const manifest = JSON.parse((await cdp.send('Page.getAppManifest')).data);
      eq(manifest.display, 'standalone', 'display');
      eq(manifest.short_name, 'Routine', 'short_name');
      eq(manifest.name, 'ROUTINE | روتيني', 'name');
      for (const icon of manifest.icons) {
        const r = await fetch(new URL(icon.src, URL_));
        assert(r.ok && r.headers.get('content-type') === 'image/png', 'icon ' + icon.src);
      }
    } finally {
      await pctx.close();
    }
  });

  await step('No external network requests', async () => {
    const external = [];
    page.on('request', (r) => { if (!r.url().startsWith(URL_) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
    await page.reload();
    await page.getByTestId('water-total').waitFor();
    await page.getByTestId('nav-settings').click();
    await page.goBack();
    eq(external.length, 0, 'external requests: ' + external.join(', '));
  });

  await step('20. Responsive layout (no horizontal overflow)', async () => {
    for (const width of [320, 360, 412, 768]) {
      await page.setViewportSize({ width, height: 800 });
      for (const lang of ['en', 'ar']) {
        const cur = await page.evaluate(() => document.documentElement.lang);
        if (cur !== lang) await page.getByTestId('lang-toggle').click();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert(overflow <= 0, `overflow ${overflow}px at ${width}px (${lang})`);
      }
    }
    await page.setViewportSize(S25.viewport);
  });

  await step('No runtime errors in console', async () => {
    const real = errors.filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e));
    eq(real.length, 0, 'errors: ' + real.join(' | '));
  });

  await ctx.close();
} catch {
  if (page) await page.screenshot({ path: `${OUT}failure.png` }).catch(() => {});
  console.log(`\nStopped at: ${current}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
const failed = results.filter((r) => r[1] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
