import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import type { FreshAccount } from './fresh-account';
import {
  completeGame,
  insertCategory,
  insertGame,
  updateGame,
} from './games-db';

/** Sizes of the F17 contract (Prerequisites). */
export const PHONE = { width: 390, height: 844 } as const;
export const DESKTOP = { width: 1280, height: 800 } as const;

export type Rgb = [number, number, number];

const COVERS = resolve(process.cwd(), 'tests/fixtures/covers');

/** One of the solid cover fixtures of `tests/fixtures/covers/`. */
export function coverPng(name: 'white' | 'black' | 'red'): Buffer {
  return readFileSync(resolve(COVERS, `${name}.png`));
}

export const IGDB_COVER =
  'https://images.igdb.com/igdb/image/upload/t_cover_big/f17cover.jpg';
export const PHOTO_URL = 'https://photos.example.test/me.png';

export function sideNav(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Navegação lateral' });
}

export function mainNav(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Navegação principal' });
}

/**
 * Everything named "Adicionar jogo" in the accessibility tree: the "+" on the
 * phone, the side navigation item on the desktop (never both at once).
 */
export function addGameControls(page: Page): Locator {
  return page
    .getByRole('link', { name: 'Adicionar jogo' })
    .or(page.getByRole('button', { name: 'Adicionar jogo' }));
}

/** Answers every image of the IGDB host with the given solid cover. */
export async function routeCovers(
  page: Page,
  answer: 'white' | 'black' | 'red' | 'fail' = 'red',
): Promise<void> {
  await page.route('https://images.igdb.com/**', (route) =>
    answer === 'fail'
      ? route.fulfill({ status: 404, body: '' })
      : route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: coverPng(answer),
        }),
  );
}

/** Answers the photo host with a status (200 serves a small PNG) and records the requests. */
export async function routePhoto(
  page: Page,
  status: number,
): Promise<{ referers: (string | undefined)[] }> {
  const seen: { referers: (string | undefined)[] } = { referers: [] };
  await page.route('https://photos.example.test/**', (route) => {
    seen.referers.push(route.request().headers().referer);
    return status === 200
      ? route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: coverPng('white'),
        })
      : route.fulfill({ status, body: '' });
  });
  return seen;
}

/** Answers `/api/games-search` with the F03 fixture. */
export async function routeSearch(page: Page): Promise<void> {
  const body = readFileSync(
    resolve(process.cwd(), 'tests/fixtures/games-search/zelda.json'),
    'utf8',
  );
  await page.route('**/api/games-search*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body }),
  );
  await routeCovers(page, 'red');
}

/** GAME_FULL of the contract: Switch 2, bought, playing, cover, long title, a completion, two history rows. */
export async function createGameFull(account: FreshAccount): Promise<string> {
  await insertCategory(account, 'Aventura');
  const id = await insertGame(account, {
    title: `Titulo muito longo ${'x'.repeat(100)}`.slice(0, 120),
    platform: 'switch2',
    cover_url: IGDB_COVER,
    release_precision: 'year',
    release_date: '2027-01-01',
    ownership: 'COMPRADO',
    purchase_planned: false,
    purchased_on: '2026-11-02',
    backlog_status: 'NA_FILA',
    backlog_added_at: new Date().toISOString(),
    category_genre: 'adventure',
  });
  await completeGame(account, id, {
    month: '2026-11-01',
    rating: 8,
    comment: 'Muito bom',
  });
  await updateGame(account, id, {
    backlog_status: 'JOGANDO',
    pre_completion_status: null,
    started_on: '2026-12-01',
    release_precision: 'month',
    release_date: '2027-03-01',
  });
  return id;
}

/** GAME_PLAIN of the contract: 3DS, no cover, out of the backlog. */
export async function createGamePlain(account: FreshAccount): Promise<string> {
  return insertGame(account, {
    title: 'Jogo Simples',
    platform: '3ds',
    ownership: 'COMPRADO',
    purchase_planned: false,
    purchased_on: '2026-12-01',
    category_genre: 'adventure',
  });
}

/** GAME_UNKNOWN of the contract: a platform that is not in the catalog (the database accepts it). */
export async function createGameUnknown(
  account: FreshAccount,
): Promise<string> {
  return insertGame(account, {
    title: 'Jogo Dreamcast',
    platform: 'dreamcast',
    ownership: 'COMPRADO',
    purchase_planned: false,
    purchased_on: '2026-12-01',
    category_genre: 'adventure',
  });
}

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Every visible element of the page whose box leaves the window on the left or on the right. */
export async function clippedHorizontally(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = window.innerWidth;
    const out: string[] = [];
    for (const el of Array.from(
      document.querySelectorAll<HTMLElement>('body *'),
    )) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (el.closest('[aria-hidden="true"]') !== null) continue;
      if (el.closest('.sr-only') !== null || style.position === 'absolute') {
        continue;
      }
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      // scrollable ancestors may legitimately hold wider content
      let scroller = el.parentElement;
      let inside = false;
      while (scroller !== null && scroller !== document.body) {
        const overflowX = getComputedStyle(scroller).overflowX;
        if (overflowX === 'auto' || overflowX === 'scroll') inside = true;
        scroller = scroller.parentElement;
      }
      if (inside) continue;
      if (box.left < -1 || box.right > width + 1) {
        out.push(
          `${el.tagName.toLowerCase()}: ${el.textContent.trim().slice(0, 30)}`,
        );
      }
    }
    return out;
  });
}

/** Converts any CSS color to [r, g, b, a] (0 to 255), through a canvas of the page. */
export async function cssToRgba(
  page: Page,
  css: string,
): Promise<[number, number, number, number]> {
  return page.evaluate((value) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context === null)
      return [0, 0, 0, 0] as [number, number, number, number];
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a] as [number, number, number, number];
  }, css);
}

function channel(value: number): number {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two colors. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** Text color and the first opaque-enough background up the tree, of an element. */
export async function textAndBackground(
  locator: Locator,
): Promise<{ fg: Rgb; bg: Rgb }> {
  const page = locator.page();
  const css = await locator.evaluate((element) => {
    const backgrounds: string[] = [];
    for (let el: Element | null = element; el !== null; el = el.parentElement) {
      backgrounds.push(getComputedStyle(el).backgroundColor);
    }
    return { color: getComputedStyle(element).color, backgrounds };
  });
  const [fr, fg, fb] = await cssToRgba(page, css.color);
  for (const background of css.backgrounds) {
    const [r, g, b, a] = await cssToRgba(page, background);
    if (a > 0) return { fg: [fr, fg, fb], bg: [r, g, b] };
  }
  return { fg: [fr, fg, fb], bg: [0, 0, 0] };
}

/** Color of the first drawn mark inside the element: the fill of an svg shape, else the text color. */
export async function markColor(locator: Locator): Promise<Rgb> {
  const page = locator.page();
  const css = await locator.evaluate((element) => {
    const shape = element.querySelector('svg path, svg circle, svg rect');
    if (shape !== null) {
      const fill = getComputedStyle(shape).fill;
      if (fill !== 'none') return fill;
    }
    return getComputedStyle(element).color;
  });
  const [r, g, b] = await cssToRgba(page, css);
  return [r, g, b];
}

/** RGBA pixels of a screenshot region, decoded inside the page. */
export async function readPixels(
  page: Page,
  clip: { x: number; y: number; width: number; height: number },
): Promise<{ width: number; height: number; data: number[] }> {
  const png = await page.screenshot({ clip, animations: 'disabled' });
  const base64 = png.toString('base64');
  return page.evaluate(async (encoded) => {
    const image = new Image();
    image.src = `data:image/png;base64,${encoded}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context === null) throw new Error('no 2d context');
    context.drawImage(image, 0, 0);
    const data = Array.from(
      context.getImageData(0, 0, canvas.width, canvas.height).data,
    );
    return { width: canvas.width, height: canvas.height, data };
  }, base64);
}

/** The pixels of one column of the window, from `top` to `bottom`, as [r, g, b]. */
export async function pixelColumn(
  page: Page,
  x: number,
  top: number,
  bottom: number,
): Promise<Rgb[]> {
  const { width, height, data } = await readPixels(page, {
    x,
    y: top,
    width: 1,
    height: bottom - top,
  });
  expect(width).toBe(1);
  const column: Rgb[] = [];
  for (let row = 0; row < height; row += 1) {
    column.push([
      data[row * 4] ?? 0,
      data[row * 4 + 1] ?? 0,
      data[row * 4 + 2] ?? 0,
    ]);
  }
  return column;
}

/** Largest difference, in any channel, between neighbouring pixels of a column. */
export function largestStep(column: readonly Rgb[]): number {
  let largest = 0;
  for (let i = 1; i < column.length; i += 1) {
    const a = column[i - 1];
    const b = column[i];
    if (a === undefined || b === undefined) continue;
    for (let c = 0; c < 3; c += 1) {
      largest = Math.max(largest, Math.abs((a[c] ?? 0) - (b[c] ?? 0)));
    }
  }
  return largest;
}

/** The theme background (`--color-bg`) as a color. */
export async function themeBackground(page: Page): Promise<Rgb> {
  const css = await page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue('--color-bg')
      .trim(),
  );
  const [r, g, b] = await cssToRgba(page, css);
  return [r, g, b];
}

/**
 * Worst contrast between the text of `locator` and the pixels behind it:
 * the text is made transparent, the region is photographed, and every pixel
 * is compared with the real text color.
 */
export async function worstContrastOverBackdrop(
  locator: Locator,
): Promise<number> {
  const page = locator.page();
  const color = await locator.evaluate((element) => {
    const previous = element.style.cssText;
    element.setAttribute('data-f17-prev', previous);
    return getComputedStyle(element).color;
  });
  const [fr, fg, fb] = await cssToRgba(page, color);
  await locator.evaluate((element) => {
    element.style.setProperty('color', 'transparent', 'important');
    element.style.setProperty('text-shadow', 'none', 'important');
    for (const child of Array.from(element.querySelectorAll('svg'))) {
      child.style.setProperty('visibility', 'hidden', 'important');
    }
  });
  try {
    const box = await locator.boundingBox();
    if (box === null) throw new Error('element has no box');
    const { data } = await readPixels(page, {
      x: Math.max(0, Math.floor(box.x)),
      y: Math.max(0, Math.floor(box.y)),
      width: Math.max(1, Math.floor(box.width)),
      height: Math.max(1, Math.floor(box.height)),
    });
    let worst = Infinity;
    for (let i = 0; i < data.length; i += 4) {
      const ratio = contrastRatio(
        [fr, fg, fb],
        [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0],
      );
      worst = Math.min(worst, ratio);
    }
    return worst;
  } finally {
    await locator.evaluate((element) => {
      element.style.cssText = element.getAttribute('data-f17-prev') ?? '';
      element.removeAttribute('data-f17-prev');
    });
  }
}

/** True when the focused element has a visible indicator, is inside the window and nothing covers it. */
export async function focusIsVisible(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (el === null || el === document.body) return 'nothing has focus';
    const style = getComputedStyle(el);
    const outline =
      style.outlineStyle !== 'none' &&
      Number.parseFloat(style.outlineWidth) > 0;
    const shadow = style.boxShadow !== 'none';
    // a focus ring may sit on the element that wraps a visually hidden input
    const wrapper = el.closest('label, [role="radio"], [role="switch"]');
    const wrapperStyle = wrapper === null ? null : getComputedStyle(wrapper);
    const wrapperRing =
      wrapperStyle !== null &&
      (wrapperStyle.boxShadow !== 'none' ||
        (wrapperStyle.outlineStyle !== 'none' &&
          Number.parseFloat(wrapperStyle.outlineWidth) > 0));
    const hasFocusWithin =
      wrapper !== null && wrapper.matches(':focus-within') && wrapperRing;
    if (!outline && !shadow && !hasFocusWithin) {
      return `no focus indicator on <${el.tagName.toLowerCase()}>`;
    }
    const box = el.getBoundingClientRect();
    if (
      box.left < 0 ||
      box.top < 0 ||
      box.right > window.innerWidth ||
      box.bottom > window.innerHeight
    ) {
      return `focused <${el.tagName.toLowerCase()}> is outside the window`;
    }
    const probe = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
    if (probe !== null && !el.contains(probe) && !probe.contains(el)) {
      return `focused <${el.tagName.toLowerCase()}> is covered by <${probe.tagName.toLowerCase()}>`;
    }
    return null;
  });
}

/** Presses Tab until `target` has focus (at most `max` times); checks the indicator at each step. */
export async function tabTo(
  page: Page,
  target: Locator,
  max = 80,
): Promise<void> {
  for (let step = 0; step < max; step += 1) {
    await page.keyboard.press('Tab');
    const problem = await focusIsVisible(page);
    expect(problem, `after Tab ${String(step + 1)}`).toBeNull();
    const reached = await target
      .first()
      .evaluate((el) => el === document.activeElement)
      .catch(() => false);
    if (reached) return;
  }
  throw new Error(`Tab never reached the target in ${String(max)} presses`);
}

/**
 * Opens `path` as the app does when a screen is opened from a tab: through the
 * router, with the origin tab in the history state (`{ from }`), without a reload.
 */
export async function openWithOrigin(
  page: Page,
  path: string,
  from: string,
): Promise<void> {
  await page.evaluate(
    ([target, origin]) => {
      const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
      window.history.pushState(
        { usr: { from: origin }, key: `f17-${String(idx + 1)}`, idx: idx + 1 },
        '',
        target,
      );
      window.dispatchEvent(
        new PopStateEvent('popstate', { state: window.history.state }),
      );
    },
    [path, from] as const,
  );
}

/** Hides the scrollbars so a column of pixels at the window edge is page background only. */
export async function hideScrollbars(page: Page): Promise<void> {
  await page.addStyleTag({
    content:
      'html{scrollbar-width:none !important}::-webkit-scrollbar{display:none !important}',
  });
}

/** Color of the pixel at the top right corner of the window (gradient of the screen). */
export async function topSample(page: Page): Promise<Rgb> {
  const size = page.viewportSize();
  const x = (size?.width ?? 390) - 3;
  const [pixel] = await pixelColumn(page, x, 2, 3);
  return pixel ?? [0, 0, 0];
}

export function colorDistance(a: Rgb, b: Rgb): number {
  return Math.max(
    Math.abs(a[0] - b[0]),
    Math.abs(a[1] - b[1]),
    Math.abs(a[2] - b[2]),
  );
}

/** Marks every visible, enabled control of the page with `data-audit` and returns how many. */
export async function markControls(page: Page): Promise<number> {
  return page.evaluate(() => {
    const items = Array.from(
      document.querySelectorAll<HTMLElement>(
        'button, input:not([type=radio]):not([type=hidden]), select, textarea, a[href], [role=switch]',
      ),
    ).filter(
      (el) =>
        el.getClientRects().length > 0 &&
        !el.matches(':disabled') &&
        el.getAttribute('tabindex') !== '-1' &&
        el.closest('[aria-hidden="true"]') === null &&
        getComputedStyle(el).visibility !== 'hidden',
    );
    items.forEach((el, index) => {
      el.setAttribute('data-audit', String(index));
    });
    return items.length;
  });
}

export interface TabWalk {
  /** Indexes (data-audit) in the order Tab reached them. */
  order: number[];
  /** Controls Tab never reached. */
  unreached: number[];
  /** Focus problems found along the way. */
  problems: string[];
  /** Per control: inside the side navigation / skip link, and its left edge. */
  info: { index: number; side: boolean; left: number; text: string }[];
}

/** Walks the whole page with Tab and reports what it reached, in which order, and what was wrong. */
export async function walkWithTab(page: Page): Promise<TabWalk> {
  const total = await markControls(page);
  const info = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-audit]')).map(
      (el) => ({
        index: Number(el.getAttribute('data-audit')),
        side:
          el.closest('nav[aria-label="Navegação lateral"]') !== null ||
          el.textContent.trim() === 'Pular para o conteúdo',
        left: el.getBoundingClientRect().left,
        text: (el.textContent.trim() === ''
          ? (el.getAttribute('aria-label') ?? '')
          : el.textContent
        )
          .trim()
          .slice(0, 30),
      }),
    ),
  );
  const order: number[] = [];
  const problems: string[] = [];
  await resetFocusStart(page);
  for (let step = 0; step < total * 2 + 12; step += 1) {
    await page.keyboard.press('Tab');
    const index = await page.evaluate(() => {
      const value = document.activeElement?.getAttribute('data-audit');
      return value === null || value === undefined ? null : Number(value);
    });
    if (index === null) continue;
    if (order.includes(index)) break;
    order.push(index);
    const problem = await focusIsVisible(page);
    if (problem !== null) problems.push(`#${String(index)}: ${problem}`);
  }
  const unreached = Array.from({ length: total }, (_, i) => i).filter(
    (i) => !order.includes(i),
  );
  return { order, unreached, problems, info };
}

/**
 * Moves Chromium's sequential focus starting point to the top of the page:
 * `blur()` does not, so a Tab walk would start where the last focus was. A
 * temporary element first in the body is focused and removed.
 */
export async function resetFocusStart(page: Page): Promise<void> {
  await page.evaluate(() => {
    const marker = document.createElement('div');
    marker.setAttribute('tabindex', '-1');
    document.body.prepend(marker);
    marker.focus();
    marker.remove();
  });
}
