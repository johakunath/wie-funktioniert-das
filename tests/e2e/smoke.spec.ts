import { expect, test, type Page } from '@playwright/test';

const THINGS = ['Bagger', 'Klospülung', 'Türschloss', 'Taschenlampe', 'Fahrradgang', 'Reißverschluss', 'Aufzug', 'Automotor', 'Waschmaschine', 'Rakete', 'Martinshorn', 'Staubsauger', 'Kühlschrank', 'Pendeluhr', 'Klavier', 'Dampflok', 'Betonmischer', 'Müllauto', 'Feuerwehrauto', 'U-Boot', 'Rolltreppe', 'Spieluhr', 'Schleuse', 'Windrad', 'Toaster', 'Nähmaschine', 'Kaugummiautomat', 'Geldautomat', 'Heizung', 'Wärmepumpe', 'Straßenbahn', 'Kaffeemaschine', 'Triebwerk', 'Kugelschreiber', 'Kran', 'Fotoapparat', 'Hubschrauber', 'Regenschirm', 'Wasserhahn', 'Spülmaschine', 'Ampel', 'Feuerlöscher', 'Rasenmäher', 'Achterbahn', 'Fahrradklingel', 'Scannerkasse', 'Rauchmelder', 'Bahnschranke', 'Seifenspender', 'Zapfsäule', 'Luftpumpe', 'Waage'];

function listen(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
async function open(page: Page, name: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name }).click();
  await expect(page.locator('[data-ready=true]')).toBeVisible({ timeout: 60_000 });
}

for (const name of THINGS) {
  test(`${name}: opens, comes apart, runs, can be followed, and goes back to the shelf`, async ({ page }) => {
    const errors = listen(page);
    await open(page, name);

    await page.getByRole('button', { name: 'Ganz auseinander' }).click();
    await expect(page.getByRole('slider', { name: 'Aufmachen' })).toHaveAttribute('aria-valuenow', '100', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Zu', exact: true }).click();
    await expect(page.getByRole('slider', { name: 'Aufmachen' })).toHaveAttribute('aria-valuenow', '0', { timeout: 20_000 });

    await page.getByRole('button', { name: 'Anmachen' }).click();
    await expect(page.getByRole('button', { name: 'Langsam' })).toBeVisible();

    await page.getByRole('button', { name: /Was passiert, wenn/ }).click();
    await expect(page.locator('.card')).toContainText('Was passiert, wenn');
    await page.getByRole('button', { name: 'Mehr wissen' }).click();
    await expect(page.locator('#adult')).toBeVisible();

    await page.getByRole('button', { name: 'Verfolgen' }).click();
    await expect(page.locator('.caption')).toBeVisible();
    await page.getByRole('button', { name: 'Zurück zur Maschine' }).click();
    await expect(page.getByRole('slider', { name: 'Aufmachen' })).toBeVisible();

    await page.getByRole('button', { name: 'Regal' }).click();
    await expect(page.getByRole('heading', { name: 'Wie funktioniert das?' })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('a tap on the machine names a part', async ({ page }) => {
  await open(page, 'Bagger');
  await page.mouse.click(560, 330);
  await expect(page.locator('.card h1')).not.toBeEmpty();
});

test('pushing the lever lifts the arm', async ({ page }) => {
  await open(page, 'Bagger');
  await page.getByRole('button', { name: 'Anmachen' }).click();
  type Machine = { machine: { model: { keepInView(): number[][] } } };
  const height = (): Promise<number> => page.evaluate(() => (window as unknown as Machine).machine.model.keepInView()[1][1]);
  const before = await height();
  const box = (await page.getByRole('slider', { name: 'Ausleger' }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 12);
  // Hold until it is up: without a graphics card a few frames can take seconds.
  await expect.poll(height, { timeout: 60_000 }).toBeGreaterThan(before + 0.05);
  await page.mouse.up();
});

test('a link opens straight on a thing', async ({ page }) => {
  await page.goto('/#klospuelung');
  await expect(page.locator('[data-ready=true]')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Anmachen' })).toBeVisible();
});

test('a broken link opens the shelf', async ({ page }) => {
  const errors = listen(page);
  await page.goto('/#%');
  await expect(page.getByRole('heading', { name: 'Wie funktioniert das?' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a thing that is closed gives its graphics memory back', async ({ page }) => {
  await open(page, 'Waage');
  type Kept = { kept: WebGL2RenderingContext };
  await page.evaluate(() => void ((window as unknown as Kept).kept = document.querySelector('canvas')!.getContext('webgl2')!));
  const lost = (): Promise<boolean> => page.evaluate(() => (window as unknown as Kept).kept.isContextLost());
  expect(await lost()).toBe(false);
  await page.getByRole('button', { name: 'Regal' }).click();
  await expect.poll(lost).toBe(true);
  // The next one gets a fresh picture.
  await page.getByRole('button', { name: 'Kran', exact: true }).click();
  await expect(page.locator('[data-ready=true]')).toBeVisible({ timeout: 60_000 });
  expect(await page.evaluate(() => document.querySelector('canvas')!.getContext('webgl2')!.isContextLost())).toBe(false);
});

test('the Martinshorn is silent until somebody taps, and falls silent again', async ({ page }) => {
  await open(page, 'Martinshorn');
  type Horn = { machine: { speaker: { ear: AnalyserNode | null }; model: { sound(): { tones: { power: number }[] } } } };
  const awake = (): Promise<boolean> => page.evaluate(() => (window as unknown as Horn).machine.speaker.ear !== null);
  const power = (): Promise<number> => page.evaluate(() => Math.max(...(window as unknown as Horn).machine.model.sound().tones.map((t) => t.power)));
  await page.getByRole('button', { name: 'Anmachen' }).click();
  expect(await awake()).toBe(false);
  await page.getByRole('button', { name: 'Ta', exact: true }).click();
  expect(await awake()).toBe(true);
  await expect.poll(power, { timeout: 20_000 }).toBe(0);
});

test('the Spieluhr plays as soon as it is switched on, and falls silent again', async ({ page }) => {
  await open(page, 'Spieluhr');
  type Box = { machine: { speaker: { ear: AnalyserNode | null }; model: { sound(): { tongues: { count: number }[] } } } };
  const notes = (): Promise<number> => page.evaluate(() => (window as unknown as Box).machine.model.sound().tongues.reduce((n, t) => n + t.count, 0));
  const awake = (): Promise<boolean> => page.evaluate(() => (window as unknown as Box).machine.speaker.ear !== null);
  expect(await awake()).toBe(false);
  await page.getByRole('button', { name: 'Anmachen' }).click();
  expect(await awake()).toBe(true);
  // A machine that draws one frame a second needs a minute for a few notes.
  await expect.poll(notes, { timeout: 90_000 }).toBeGreaterThan(2);
  await page.getByRole('button', { name: 'Anmachen' }).click();
  const loud = (): Promise<number> => page.evaluate(() => {
    const ear = (window as unknown as Box).machine.speaker.ear!;
    const wave = new Float32Array(ear.fftSize);
    ear.getFloatTimeDomainData(wave);
    return Math.max(...wave.map(Math.abs));
  });
  await expect.poll(loud, { timeout: 20_000 }).toBeLessThan(0.001);
});

test('a slide follows the hand even while the machine is at rest', async ({ page }) => {
  await open(page, 'Toaster');
  await page.getByRole('button', { name: 'Anmachen' }).click();
  const slide = page.getByRole('slider', { name: 'Hell oder dunkel' });
  const before = Number(await slide.getAttribute('aria-valuenow'));
  await slide.press('ArrowRight');
  await expect(slide).toHaveAttribute('aria-valuenow', String(before + 10));
  await slide.press('ArrowRight');
  await expect(slide).toHaveAttribute('aria-valuenow', String(before + 20));
});

test('the drum of the Ampel runs on by itself after it was turned with the arrow keys', async ({ page }) => {
  await open(page, 'Ampel');
  await page.getByRole('button', { name: 'Anmachen' }).click();
  type Light = { machine: { model: { value(control: string): number } } };
  const turned = (): Promise<number> => page.evaluate(() => (window as unknown as Light).machine.model.value('walze'));
  const before = await turned();
  await page.getByRole('slider', { name: 'Walze drehen' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(turned, { timeout: 60_000 }).toBeGreaterThan(before + 0.02);
  await page.getByRole('button', { name: 'Drücken' }).click();
  // The hand moves it by a twentieth of a turn at most, the motor goes on.
  await expect.poll(turned, { timeout: 90_000 }).toBeGreaterThan(before + 0.12);
});

test('on a phone the cut machine stands in the part of the screen that no control covers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'Kran');
  type Camera = { machine: { open(slider: number): void; stage: { goHome(fly?: boolean): void; camera: { position: { toArray(): number[] } } } } };
  const [after, home] = await page.evaluate(() => {
    const { machine } = window as unknown as Camera;
    machine.open(0.29);
    const after = machine.stage.camera.position.toArray();
    machine.stage.goHome(false);
    return [after, machine.stage.camera.position.toArray()];
  });
  after.forEach((v, i) => expect(v).toBeCloseTo(home[i], 1));
});

test('the shelf stands where it was left', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Kran', exact: true }).click();
  await expect(page.locator('[data-ready=true]')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Regal' }).click();
  await expect(page.getByRole('button', { name: 'Kran', exact: true })).toBeInViewport();
});

test('a second finger on a lever does not turn the picture', async ({ page }) => {
  await open(page, 'Kran');
  await page.getByRole('button', { name: 'Anmachen' }).click();
  await expect(page.getByRole('button', { name: 'Langsam' })).toBeVisible();
  type View = { machine: { stage: { camera: { position: { x: number; z: number } }; controls: { target: { x: number; z: number } } } } };
  const angle = (): Promise<number> => page.evaluate(() => {
    const { camera, controls } = (window as unknown as View).machine.stage;
    return Math.atan2(camera.position.x - controls.target.x, controls.target.z - camera.position.z);
  });
  const box = (await page.locator('.controls [role=slider]').first().boundingBox())!;
  const lever = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const touch = await page.context().newCDPSession(page);
  const send = (type: string, dy: number, dx: number): Promise<unknown> => touch.send('Input.dispatchTouchEvent', { type: type as 'touchMove', touchPoints: [{ x: 560 + dx, y: 330, id: 1 }, { x: lever.x, y: lever.y + dy, id: 2 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 560, y: 330, id: 1 }] });
  const before = await angle();
  await send('touchStart', 0, 0);
  for (let i = 1; i <= 12; i++) await send('touchMove', -i * 3, i % 2);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => Math.abs((await angle()) - before)).toBeLessThan(0.1);
});

test.describe('an old page after an update', () => {
  test.use({ serviceWorkers: 'block' });

  test('loads itself anew, once', async ({ page }) => {
    await page.goto('/');
    // The file of the thing is gone, as it is after a new version was published.
    let old = true;
    let loads = 0;
    page.on('request', (request) => {
      if (!request.isNavigationRequest()) return;
      old = false;
      loads++;
    });
    await page.route(/assets\/model-.*\.js/, (route) => (old ? route.fulfill({ status: 404 }) : route.continue()));
    await page.getByRole('button', { name: 'Waage', exact: true }).click();
    await expect(page.locator('[data-ready=true]')).toBeVisible({ timeout: 60_000 });
    expect(loads).toBe(1);
  });
});

for (const [held, width, height] of [['upright', 390, 780], ['upright, small', 360, 600], ['sideways', 844, 390], ['sideways, small', 667, 320]] as const) {
  test.describe(`on a phone held ${held}`, () => {
    test.use({ viewport: { width, height } });

    test('no control covers another, and one button leaves only the picture', async ({ page }) => {
      const errors = listen(page);
      for (const name of ['Bagger', 'Kran', 'Ampel']) {
        await open(page, name);
        await page.getByRole('button', { name: 'Anmachen' }).click();
        await expect(page.getByRole('button', { name: 'Langsam' })).toBeVisible();
        const covered = (): Promise<string[]> => page.evaluate(() => {
          const boxes = [...document.querySelectorAll('.machine button, .machine [role=slider]')]
            .filter((e) => !e.closest('.card') && !e.parentElement!.closest('.bar'))
            .concat([...document.querySelectorAll('.bar')])
            .map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent ?? '', box: e.getBoundingClientRect() }))
            .filter(({ box }) => box.width);
          return boxes.flatMap((a, i) => [
            ...(a.box.left < 0 || a.box.top < 0 || a.box.right > innerWidth || a.box.bottom > innerHeight ? [`${a.name} is cut off`] : []),
            ...boxes.slice(i + 1).filter((b) => a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1).map((b) => `${a.name} and ${b.name}`),
          ]);
        });
        await expect.poll(covered, { message: name }).toEqual([]);
      }

      await page.getByRole('button', { name: 'Nur das Bild' }).click();
      await expect(page.getByRole('slider', { name: 'Aufmachen' })).toBeHidden();
      await expect(page.getByRole('button', { name: 'Regal' })).toBeHidden();
      // What one plays with stays.
      await expect(page.getByRole('slider', { name: 'Walze drehen' })).toBeVisible();
      await page.getByRole('button', { name: 'Knöpfe zeigen' }).click();
      await expect(page.getByRole('slider', { name: 'Aufmachen' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Regal' })).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}
