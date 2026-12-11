/**
 * Screenshots for the Bible Books + Chapter Checklist merge exploration.
 *
 * Captures the current pages (baseline) and each prototype under
 * `web/app/pages/prototypes/books-checklist/`, at mobile and desktop sizes, in
 * a default and an interactive state, then composes side-by-side comparison
 * images with sharp.
 *
 * Prerequisites: `npm run dev:api` and `npm run dev:web` running.
 * Usage: npx tsx scripts/take-books-checklist-mockups.ts
 */

import { chromium, type Page } from 'playwright';
import sharp from 'sharp';
import { Bible } from '@mybiblelog/shared';
import fs from 'node:fs/promises';
import path from 'node:path';
import useRepositories from '../api/repositories/useRepositories';
import {
  dateString,
  getScreenshotUserId,
  SCREENSHOT_EMAIL,
  SCREENSHOT_PASSWORD,
  seedLocaleContent,
  setupUser,
  teardownUser,
} from './lib/screenshot-seed';

const BASE_URL = process.env.SITE_URL ?? 'http://localhost:3000';
const OUT_DIR = 'docs/design/books-checklist';
const SHOT_DIR = path.join(OUT_DIR, 'screenshots');
const CMP_DIR = path.join(OUT_DIR, 'comparisons');
const SCALE = 2;

const VIEWPORTS = {
  mobile: { width: 375, height: 667 },
  desktop: { width: 1280, height: 800 },
} as const;
type Viewport = keyof typeof VIEWPORTS;
type State = 'default' | 'interactive';

const HIDE_UI_CSS = `
  .floating-action-button { display: none !important; }
  #nuxt-devtools-container, #vue-tracer-overlay, nuxt-devtools-inspect-panel { display: none !important; }
`;

const PROTO = '/prototypes/books-checklist';
// Book used for the interactive states: Mark, seeded below to be partly read so
// the chapter grids show a mix of checked, unchecked and partial chapters.
const focusBook = 41;

async function seedFocusBook() {
  const repositories = await useRepositories();
  const owner = getScreenshotUserId();
  const first = Bible.makeVerseId(focusBook, 1, 1);
  const last = Bible.getLastBookVerseId(focusBook);
  for (const entry of await repositories.logEntries.listByOwner(owner)) {
    if (entry.startVerseId <= last && entry.endVerseId >= first) {
      await repositories.logEntries.deleteByIdForOwner(owner, entry.id);
    }
  }
  const chapters = [1, 2, 3, 4, 5, 6, 7, 9, 11];
  for (const [i, chapter] of chapters.entries()) {
    await repositories.logEntries.create(owner, {
      date: dateString(30 - i * 2),
      startVerseId: Bible.makeVerseId(focusBook, chapter, 1),
      endVerseId: Bible.makeVerseId(focusBook, chapter, Bible.getChapterVerseCount(focusBook, chapter)),
    });
  }
  // A partly read chapter, so verse-level segment bars have something to show.
  await repositories.logEntries.create(owner, {
    date: dateString(4),
    startVerseId: Bible.makeVerseId(focusBook, 12, 1),
    endVerseId: Bible.makeVerseId(focusBook, 12, 20),
  });
}

async function waitForBooks(page: Page, selector: string) {
  await page.waitForFunction(sel => document.querySelectorAll(sel).length >= 66, selector, { timeout: 30000 });
  await page.waitForTimeout(600);
}

async function expandFocusBook(page: Page, cardSelector: string, toggleSelector: string) {
  await waitForBooks(page, cardSelector);
  const card = page.locator(`${cardSelector}[data-book-index="${focusBook}"]`);
  // A click that lands before hydration is lost, so retry until the grid opens.
  for (let attempt = 0; attempt < 5; attempt++) {
    await card.locator(toggleSelector).first().click();
    try {
      await page.waitForSelector('[data-testid="chapter-card"]', { timeout: 2000 });
      break;
    }
    catch { /* retry */ }
  }
  // Put the expanded card just under the sticky site nav.
  await card.evaluate((el) => {
    const nav = document.querySelector('nav')?.getBoundingClientRect().height ?? 0;
    window.scrollBy(0, el.getBoundingClientRect().top - nav - 12);
  });
  await page.waitForTimeout(400);
}

/** Checks the first unchecked chapter and waits for the celebration to land. */
async function checkFirstOpenChapter(page: Page) {
  const open = page.locator('[data-testid="chapter-card"]:not([data-complete])').first();
  const chapter = await open.getAttribute('data-chapter');
  await open.evaluate(el => el.scrollIntoView({ block: 'center' }));
  // Retry: a click that lands before hydration is lost.
  for (let attempt = 0; attempt < 5; attempt++) {
    await open.locator('button').first().click();
    try {
      await page.waitForSelector(`[data-testid="chapter-card"][data-chapter="${chapter}"][data-complete]`, { timeout: 3000 });
      break;
    }
    catch { /* retry */ }
  }
  // Let the checkmark draw and particle burst finish, so the shot shows the end state.
  await page.waitForTimeout(1800);
}

type Option = {
  slug: string;
  label: string;
  states: Record<State, { path: () => string; label: string; prepare: (page: Page) => Promise<void>; cleanup?: () => Promise<void> }>;
};

const OPTIONS: Option[] = [
  {
    slug: 'current-books',
    label: 'Current: Bible Books',
    states: {
      default: { path: () => '/books', label: 'list', prepare: p => waitForBooks(p, '[data-testid="bible-report-book"]:not([disabled])') },
      interactive: { path: () => `/books/${focusBook}`, label: 'book page', prepare: p => p.waitForSelector('[data-testid="book-report-chapter"]:not([disabled])').then(() => p.waitForTimeout(400)) },
    },
  },
  {
    slug: 'current-checklist',
    label: 'Current: Checklist',
    states: {
      default: { path: () => '/checklist', label: 'list', prepare: p => waitForBooks(p, '[data-testid="book-card"]') },
      interactive: { path: () => '/checklist', label: 'book expanded', prepare: p => expandFocusBook(p, '[data-testid="book-card"]', '.book-card--header') },
    },
  },
  {
    slug: 'a-toggle',
    label: 'A: Mode toggle',
    states: {
      default: { path: () => `${PROTO}/a-toggle`, label: 'Progress mode', prepare: p => waitForBooks(p, '[data-testid="proto-book"]') },
      interactive: { path: () => `${PROTO}/a-toggle?mode=checklist`, label: 'Checklist mode, expanded', prepare: p => expandFocusBook(p, '[data-testid="proto-book"]', '[data-testid="proto-expand"]') },
    },
  },
  {
    slug: 'b-unified',
    label: 'B: Unified card',
    states: {
      default: { path: () => `${PROTO}/b-unified`, label: 'list', prepare: p => waitForBooks(p, '[data-testid="proto-book"]') },
      interactive: { path: () => `${PROTO}/b-unified`, label: 'book expanded', prepare: p => expandFocusBook(p, '[data-testid="proto-book"]', '[data-testid="proto-expand"]') },
    },
  },
  {
    slug: 'c-split',
    label: 'C: Split-tap card',
    states: {
      default: { path: () => `${PROTO}/c-split`, label: 'list', prepare: p => waitForBooks(p, '[data-testid="proto-book"]') },
      interactive: { path: () => `${PROTO}/c-split`, label: 'chip opened', prepare: p => expandFocusBook(p, '[data-testid="proto-book"]', '[data-testid="proto-expand"]') },
    },
  },
  {
    slug: 'd-detail',
    label: 'D: Checklist on book page',
    states: {
      default: { path: () => `${PROTO}/d-detail?book=${focusBook}`, label: 'book page', prepare: p => p.waitForSelector('[data-testid="chapter-card"]').then(() => p.waitForTimeout(600)) },
      interactive: {
        path: () => `${PROTO}/d-detail?book=${focusBook}`,
        label: 'chapter checked',
        prepare: async (p) => {
          await p.waitForSelector('[data-testid="chapter-card"]');
          await checkFirstOpenChapter(p);
        },
        // Undo the checked chapter so later captures start from the same data.
        cleanup: seedFocusBook,
      },
    },
  },
];

const shotPath = (slug: string, state: State, viewport: Viewport) =>
  path.join(SHOT_DIR, `${slug}-${state}-${viewport}.png`);

async function login(page: Page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('form input[type="password"]', { timeout: 15000 });
  // Wait out hydration so the submit handler is attached (slow on a cold dev server).
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
  await page.locator('form input[type="text"]').fill(SCREENSHOT_EMAIL);
  await page.locator('form input[type="password"]').fill(SCREENSHOT_PASSWORD);
  await page.locator('form button').first().click({ force: true });
  await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 20000 });
}

async function capture(page: Page) {
  await fs.mkdir(SHOT_DIR, { recursive: true });
  for (const viewport of Object.keys(VIEWPORTS) as Viewport[]) {
    await page.setViewportSize(VIEWPORTS[viewport]);
    for (const option of OPTIONS) {
      for (const state of ['default', 'interactive'] as State[]) {
        const spec = option.states[state];
        await page.goto(`${BASE_URL}${spec.path()}`, { waitUntil: 'domcontentloaded' });
        await spec.prepare(page);
        await page.mouse.move(0, 0);
        await page.addStyleTag({ content: HIDE_UI_CSS });
        await page.waitForTimeout(200);
        const file = shotPath(option.slug, state, viewport);
        await page.screenshot({ path: file });
        console.log(`  ✓ ${file}`);
        await spec.cleanup?.();
      }
    }
  }
}

// --- Comparison composition ---

type Cell = { file: string; label: string; sublabel?: string };
const LABEL_HEIGHT = 130;
const GAP = 32;
const BG = { r: 236, g: 239, b: 243, alpha: 1 };

const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function labelSvg(text: string, sublabel: string | undefined, width: number) {
  return Buffer.from(
    `<svg width="${width}" height="${LABEL_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <text x="${width / 2}" y="52" text-anchor="middle"
        font-family="DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="bold" fill="#1f2933">${escapeXml(text)}</text>
      <text x="${width / 2}" y="100" text-anchor="middle"
        font-family="DejaVu Sans, Arial, sans-serif" font-size="28" fill="#52606d">${escapeXml(sublabel ?? '')}</text>
    </svg>`,
  );
}

/** Lays cells out in rows; each row's cells are resized to that row's cell width. */
async function composeGrid(rows: Array<{ cellWidth: number; cells: Cell[] }>, outFile: string, title: string) {
  const prepared = await Promise.all(rows.map(async row => Promise.all(row.cells.map(async (cell) => {
    const buffer = await sharp(cell.file).resize({ width: row.cellWidth }).png().toBuffer();
    const { height } = await sharp(buffer).metadata();
    return { ...cell, buffer, width: row.cellWidth, height: height! };
  }))));

  const titleHeight = 120;
  const rowHeights = prepared.map(row => LABEL_HEIGHT + Math.max(...row.map(c => c.height)));
  const width = GAP + Math.max(...prepared.map(row => row.reduce((sum, c) => sum + c.width + GAP, 0)));
  const height = titleHeight + rowHeights.reduce((sum, h) => sum + h + GAP, 0);

  const composites: sharp.OverlayOptions[] = [{
    input: Buffer.from(`<svg width="${width}" height="${titleHeight}" xmlns="http://www.w3.org/2000/svg">
      <text x="${GAP}" y="80" font-family="DejaVu Sans, Arial, sans-serif" font-size="48" font-weight="bold" fill="#111827">${escapeXml(title)}</text>
    </svg>`),
    top: 0,
    left: 0,
  }];
  let top = titleHeight;
  prepared.forEach((row, i) => {
    let left = GAP;
    for (const cell of row) {
      composites.push({ input: labelSvg(cell.label, cell.sublabel, cell.width), top, left });
      composites.push({ input: cell.buffer, top: top + LABEL_HEIGHT, left });
      left += cell.width + GAP;
    }
    top += rowHeights[i] + GAP;
  });

  await sharp({ create: { width, height, channels: 4, background: BG } })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toFile(outFile);
  console.log(`  ✓ ${outFile}`);
}

const chunk = <T>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

async function compare() {
  await fs.mkdir(CMP_DIR, { recursive: true });
  const MOBILE_CELL = 750;
  const DESKTOP_CELL = 1280;

  for (const state of ['default', 'interactive'] as State[]) {
    await composeGrid(
      [{ cellWidth: MOBILE_CELL, cells: OPTIONS.map(o => ({ file: shotPath(o.slug, state, 'mobile'), label: o.label, sublabel: o.states[state].label })) }],
      path.join(CMP_DIR, `mobile-${state}.png`),
      `Mobile — ${state} state`,
    );
    await composeGrid(
      chunk(OPTIONS, 3).map(group => ({
        cellWidth: DESKTOP_CELL,
        cells: group.map(o => ({ file: shotPath(o.slug, state, 'desktop'), label: o.label, sublabel: o.states[state].label })),
      })),
      path.join(CMP_DIR, `desktop-${state}.png`),
      `Desktop — ${state} state`,
    );
  }

  for (const option of OPTIONS) {
    await composeGrid(
      [
        { cellWidth: MOBILE_CELL, cells: (['default', 'interactive'] as State[]).map(s => ({ file: shotPath(option.slug, s, 'mobile'), label: 'Mobile', sublabel: option.states[s].label })) },
        { cellWidth: DESKTOP_CELL, cells: (['default', 'interactive'] as State[]).map(s => ({ file: shotPath(option.slug, s, 'desktop'), label: 'Desktop', sublabel: option.states[s].label })) },
      ],
      path.join(CMP_DIR, `${option.slug}.png`),
      option.label,
    );
  }
}

async function main() {
  const onlyCompare = process.argv.includes('--compare-only');
  if (!onlyCompare) {
    await setupUser();
    await seedLocaleContent('en');
    await seedFocusBook();
    // PLAYWRIGHT_CHROMIUM_PATH lets a machine with a mismatched browser build point at its own Chromium.
    const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {});
    const context = await browser.newContext({ viewport: VIEWPORTS.mobile, deviceScaleFactor: SCALE });
    const page = await context.newPage();
    page.on('pageerror', err => console.error(`  [pageerror] ${err.message}`));
    try {
      await login(page);
      await capture(page);
    }
    finally {
      await browser.close();
      await teardownUser();
    }
  }
  await compare();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
