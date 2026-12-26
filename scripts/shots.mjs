/**
 * Pictures of every state of a thing, to look at before publishing. Run `npm run build` first.
 *   npm run shots -- bagger            all states into .shots/
 *   npm run shots -- bagger closed ride-3
 *   npm run shots -- --thumbs          the pictures on the shelf (public/things/*.webp)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { preview } from 'vite';

const [first, ...only] = process.argv.slice(2);
const server = await preview({ preview: { port: 4199, strictPort: true }, logLevel: 'error' });
const url = 'http://localhost:4199/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const TABLET = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
/** Things that only show at work what they are for: control, value, seconds before the shelf picture. */
const AT_WORK = { heizung: ['waerme', 0.8, 50], waermepumpe: ['waerme', 0.8, 50], strassenbahn: ['on', 1, 5], kaffeemaschine: ['on', 1, 30], triebwerk: ['on', 1, 22], kugelschreiber: ['schreiben', 0.86, 14], kran: ['on', 1, 12], fotoapparat: ['on', 1, 3], hubschrauber: ['on', 1, 9], regenschirm: ['on', 1, 4], wasserhahn: ['on', 1, 1.4], spuelmaschine: ['on', 1, 4], ampel: ['on', 1, 4], feuerloescher: ['on', 1, 5], rasenmaeher: ['schieben', 0.7, 4], achterbahn: ['los', 1, 15.75], fahrradklingel: ['on', 1, 7], scannerkasse: ['ware', 0.5, 4.2], rauchmelder: ['rauch', 1, 5.5], bahnschranke: ['zug', 0.42, 6], seifenspender: ['pumpen', 1, 0.32], zapfsaeule: ['hebel', 1, 3], luftpumpe: ['pumpen', 1, 1.15] };

async function open(id, viewport, scale = 1) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale, locale: 'de-DE' });
  page.on('pageerror', (e) => console.log('  page error:', e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && console.log(`  ${m.type()}:`, m.text().slice(0, 400)));
  await page.goto(url + (id ? `#${id}` : ''));
  if (id) await page.waitForSelector('[data-ready=true]', { timeout: 60000 });
  return page;
}

const slider = (page, v) => page.evaluate((v) => window.machine.open(v), v);

const STATES = {
  closed: async () => {},
  cut: (p) => slider(p, 0.29),
  glass: (p) => slider(p, 0.55),
  apart: async (p) => { await slider(p, 1); await p.evaluate(() => window.machine.stage.goHome(false)); },
  run: async (p) => { await slider(p, 0.29); await p.evaluate(() => window.machine.setRunning(true)); },
  experiment: async (p) => { await slider(p, 0.29); await p.evaluate(() => window.machine.setExperiment(true)); },
  behind: async (p) => { await slider(p, 0.29); await p.evaluate(() => { const c = window.machine.stage; c.camera.position.x *= -1; c.camera.position.z *= -1; c.controls.update(); c.touchModel(); }); },
};

if (first === '--thumbs') {
  await mkdir('public/things', { recursive: true });
  const page = await open(null, TABLET);
  const ids = only.length ? only : await page.$$eval('.thing img', (list) => list.map((i) => i.getAttribute('src').match(/([^/]+)\.webp/)[1]));
  await page.close();
  for (const id of ids) {
    const p = await open(id, { width: 900, height: 700 });
    const png = await p.evaluate(async (work) => {
      const { stage, open, model } = window.machine;
      open(0.29);
      if (work) model.setRunning(true);
      if (work && work[0] !== 'on') model.input(work[0], work[1]);
      for (let i = 0; work && i < work[2] * 60; i++) model.step(1 / 60);
      // Step back from a small inside, the shelf shows the whole thing.
      const home = window.machine.model.home;
      const close = 1 + (home.cutZoom ?? 0);
      if (close !== 1) {
        const { camera, controls } = stage;
        const [x, y, z] = home.cutShift ?? [0, 0, 0];
        // The camera would go along with a thing that drives. Here it stays.
        const [ax, ay, az] = model.around?.().along ?? [0, 0, 0];
        camera.position.sub(controls.target).multiplyScalar(1.06 / close).add(controls.target);
        for (const v of [camera.position, controls.target]) v.set(v.x - x - ax, v.y - y - ay, v.z - z - az);
        controls.update();
      }
      return stage.portrait();
    }, AT_WORK[id]);
    const buffer = Buffer.from(png.split(',')[1], 'base64');
    await writeFile(`public/things/${id}.webp`, await sharp(buffer).trim({ threshold: 2 }).resize({ width: 760, height: 620, fit: 'inside' }).webp({ quality: 86, alphaQuality: 90 }).toBuffer());
    console.log(`public/things/${id}.webp`);
    await p.close();
  }
} else {
  await mkdir('.shots', { recursive: true });
  const wanted = (name) => !only.length || only.includes(name);
  if (!first || first === 'shelf') {
    for (const [name, viewport] of [['shelf', TABLET], ['shelf-phone', PHONE]]) {
      const p = await open(null, viewport);
      await p.screenshot({ path: `.shots/${name}.png` });
      await p.close();
    }
  } else {
    for (const [name, prepare] of Object.entries(STATES)) {
      if (!wanted(name)) continue;
      const p = await open(first, TABLET);
      await prepare(p);
      await p.waitForTimeout(500);
      await p.screenshot({ path: `.shots/${first}-${name}.png` });
      await p.close();
      console.log(`.shots/${first}-${name}.png`);
    }
    if (wanted('phone')) {
      const p = await open(first, PHONE, 2);
      await STATES.run(p);
      await p.waitForTimeout(500);
      await p.screenshot({ path: `.shots/${first}-phone.png` });
      await p.close();
    }
    if (!only.length || only.some((n) => n.startsWith('ride'))) {
      const p = await open(first, TABLET);
      await p.evaluate(() => { window.machine.startRide(); window.machine.ride().playing = false; });
      await p.waitForTimeout(1600);
      const stops = await p.evaluate(() => window.machine.ride().stations.map((s) => s.at));
      for (const [i, at] of stops.entries()) {
        if (only.length && !only.includes('ride') && !only.includes(`ride-${i}`)) continue;
        await p.evaluate((at) => {
          const m = window.machine;
          for (let s = m.ride().s; s < at; s += 0.004) { m.ride().scrub(s); m.showRide(); }
          m.ride().scrub(at); m.showRide();
        }, at);
        await p.waitForTimeout(2600);
        await p.screenshot({ path: `.shots/${first}-ride-${i}.png` });
        console.log(`.shots/${first}-ride-${i}.png`);
      }
      await p.close();
    }
  }
}
await browser.close();
await server.close();
process.exit(0);
