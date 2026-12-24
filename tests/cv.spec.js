// What the page has to do in every browser. These tests look at behaviour and
// not at pixels, because everything on the page moves.

import { expect, test } from '@playwright/test';

// Opens the page and waits until its text has its final size, because the font
// moves everything a little when it arrives.
async function open(page) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/js/);
  await page.evaluate(() => document.fonts.ready.then(() => null));
  await expect(page.locator('.stage__path').first()).not.toBeEmpty();
}

// Collects everything that goes wrong on a page, blocked resources included.
function watch(page) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('requestfailed', (request) => problems.push(`not loaded: ${request.url()}`));
  page.on('response', (response) => {
    const missing = response.status() >= 400 && !response.request().isNavigationRequest();
    if (missing) problems.push(`${response.status()}: ${response.url()}`);
  });
  return problems;
}

// How many different colours a canvas shows, and a number that changes when
// the drawing does.
const look = (canvas) => canvas.evaluate((element) => {
  const { data } = element.getContext('2d').getImageData(0, 0, element.width, element.height);
  const colours = new Set();
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const colour = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    colours.add(colour);
    sum = (Math.imul(sum, 31) + colour) | 0;
  }
  return { colours: colours.size, sum };
});

const drawn = (canvas) => expect.poll(async () => (await look(canvas)).colours, 'the canvas is empty').toBeGreaterThan(3);

async function moving(canvas) {
  const { sum } = await look(canvas);
  await expect.poll(async () => (await look(canvas)).sum, 'the canvas stands still').not.toBe(sum);
}

// Kept in the report, to see how the page looks in each browser. In WebKit it
// makes the console complain about a style that Playwright adds, so the tests
// that read the console take none.
async function photo(page, testInfo, name) {
  await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
}

test('the page loads without problems and fits the screen', async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(1000); // a few frames of everything
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, 'the page scrolls sideways').toBeLessThanOrEqual(0);
  expect(problems).toEqual([]);
});

test('the portrait and the greeting are drawn and move', async ({ page }, testInfo) => {
  await open(page);
  const portrait = page.locator('.portrait canvas');
  await drawn(portrait);
  await moving(portrait);
  await page.waitForTimeout(1500); // the portrait takes a moment to appear
  await photo(page, testInfo, 'home');

  await page.locator('#contacto').evaluate((element) => element.scrollIntoView());
  const banner = page.locator('.banner');
  await drawn(banner);
  await moving(banner);
  await photo(page, testInfo, 'contact');
});

test('the pause button stops and resumes the motion', async ({ page }) => {
  await open(page);
  const portrait = page.locator('.portrait canvas');
  await drawn(portrait);
  await page.getByRole('button', { name: 'Parar las animaciones' }).click();
  await expect(page.locator('html')).toHaveClass(/still/);
  await page.waitForTimeout(200);
  const { sum } = await look(portrait);
  await page.waitForTimeout(600);
  expect((await look(portrait)).sum, 'the portrait still moves').toBe(sum);

  await page.getByRole('button', { name: 'Reanudar las animaciones' }).click();
  await moving(portrait);
});

const QUESTIONS = [
  '¿En qué trabajas ahora?', '¿De qué estás más orgulloso?', '¿Qué hiciste en el CERN?', '¿Haces algo por tu cuenta?',
  '¿Qué tal en equipo?', '¿Cuál es tu punto débil?', '¿Qué herramientas usas?', '¿Qué idiomas hablas?',
];

test('every question opens its answer and its animation', async ({ page }, testInfo) => {
  await open(page);
  const screen = page.locator('.interview .stage__screen');
  await expect(page.locator('.ask')).toHaveCount(QUESTIONS.length);
  await page.locator('.interview .work').evaluate((element) => element.scrollIntoView());
  // The first one starts open, and a click on it would close it.
  for (const [i, question] of QUESTIONS.entries()) {
    if (i) await page.locator('.ask summary', { hasText: question }).click();
    await expect(page.locator('.ask[open]')).toHaveCount(1);
    await expect(page.locator('.ask[open] .ask__answer')).toBeVisible();
    await expect(page.locator('.interview .stage__path')).toHaveText(question);
    await expect(page.locator('.interview .stage__count')).toHaveText(`${i + 1}/${QUESTIONS.length}`);
    await page.waitForTimeout(900); // past the noise and the scrolling
    await expect(page.locator('.ask[open] summary')).toBeInViewport();
    await drawn(screen);
    await moving(screen);
    await photo(page, testInfo, `question ${i + 1}`);
  }
});

test('a typed question finds its answer', async ({ page }) => {
  await open(page);
  const input = page.getByRole('textbox', { name: 'Escribe otra pregunta' });
  const reply = page.locator('.ask-reply');
  const ask = async (question) => {
    await input.fill(question);
    await input.press('Enter');
  };
  for (const [typed, question] of [
    ['¿Hablas inglés?', '¿Qué idiomas hablas?'],
    ['cual es tu mayor DEFECTO', '¿Cuál es tu punto débil?'],
    ['¿Sabes Python?', '¿Qué herramientas usas?'],
    ['¿Cómo llevas trabajar en equipo?', '¿Qué tal en equipo?'],
    ['háblame de tu tesis', '¿En qué trabajas ahora?'],
    ['¿Qué te gustaría mejorar?', '¿Cuál es tu punto débil?'],
    ['¿Por qué deberíamos contratarte?', '¿De qué estás más orgulloso?'],
  ]) {
    await ask(typed);
    await expect(page.locator('.ask[open] summary')).toHaveText(question);
    await expect(reply).toContainText(question);
  }
  await ask('¿Cuánto quieres cobrar?');
  await expect(reply.getByRole('link', { name: 'Escríbeme' })).toBeVisible();
  for (const typed of ['¿Qué estudiaste?', '¿Algún curso?', '¿Te gusta debatir?']) {
    await ask(typed);
    await expect.poll(() => page.locator('#camino').evaluate((element) => Math.abs(Math.round(element.getBoundingClientRect().top))), typed).toBeLessThanOrEqual(2);
  }
});

test('the lander keeps the score', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Pilotar la nave' }).click();
  await expect(page.getByRole('button', { name: 'Motor' })).toBeVisible();
  // Nobody is flying, so it falls.
  await expect(page.locator('.game__score')).toContainText('de 1', { timeout: 20_000 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Motor' })).toBeHidden();
});

// Phones set to large text give the page fewer pixels than any phone has.
test.describe('on a narrow page', () => {
  test.use({ viewport: { width: 280, height: 560 } });

  test('everything fits', async ({ page }) => {
    await open(page);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, 'the page scrolls sideways').toBeLessThanOrEqual(0);
    const hidden = await page.locator('.bar__windows').evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(hidden, 'the status bar cuts a section').toBeLessThanOrEqual(0);
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('everything is there and nothing moves', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('button', { name: 'Reanudar las animaciones' })).toBeVisible();
    const portrait = page.locator('.portrait canvas');
    await drawn(portrait);
    const { sum } = await look(portrait);
    await page.waitForTimeout(600);
    expect((await look(portrait)).sum).toBe(sum);
    await drawn(page.locator('.interview .stage__screen'));
    await expect(page.locator('.lede').first()).toHaveCSS('clip-path', 'none');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the page reads in full and the questions open', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.portrait img')).toBeVisible();
    await expect(page.locator('.lede').first()).toHaveCSS('clip-path', 'none');
    await page.locator('.ask summary', { hasText: '¿Qué idiomas hablas?' }).click();
    await expect(page.getByText('Nativo')).toBeVisible();
    for (const extra of ['.stage', '.ask-line', '.game__start']) await expect(page.locator(extra).first()).toBeHidden();
  });
});
