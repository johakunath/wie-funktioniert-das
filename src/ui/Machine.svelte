<script lang="ts">
  import { onMount } from 'svelte';
  import { Vector3, type Object3D } from 'three';
  import { Kit } from '../engine/kit';
  import { MARKS, phasesAt } from '../engine/opening';
  import { Ride, Smooth } from '../engine/ride';
  import { Speaker } from '../engine/sound';
  import { hush, speak } from '../engine/speech';
  import { Stage } from '../engine/stage';
  import type { Thing, ThingModel } from '../engine/types';
  import Lever from './Lever.svelte';
  import OpenSlider from './OpenSlider.svelte';
  import PartCard from './PartCard.svelte';
  import Push from './Push.svelte';
  import RideBar from './RideBar.svelte';
  import RoundButton from './RoundButton.svelte';
  import Slide from './Slide.svelte';
  import Turn from './Turn.svelte';

  let { thing, onback }: { thing: Thing; onback: () => void } = $props();

  let canvas: HTMLCanvasElement;
  let ready = $state(false);
  let failed = $state(false);
  let slider = $state(0);
  let running = $state(false);
  let slow = $state(false);
  let experiment = $state(false);
  let part = $state<string | null>(null);
  let asked = $state(false);
  let more = $state(false);
  let riding = $state(false);
  let rideAt = $state(0);
  let ridePlaying = $state(true);
  let station = $state(0);
  /** Where the kept controls (slide, turn) stand. */
  let standing = $state<Record<string, number>>({});
  let pointer = $state('');
  /** Phones only: the picture alone, with nothing but what is needed to play. */
  let full = $state(false);
  /** What covers the picture on a phone, in CSS pixels. */
  let dockWide = $state(0);
  let dockHigh = $state(0);
  let cardWide = $state(0);
  let cardHigh = $state(0);

  let stage: Stage | undefined;
  let model: ThingModel | undefined;
  let ride: Ride | null = null;
  const speaker = new Speaker();
  let glide = 0;
  let sliderBefore = 0;
  let runningBefore = false;
  const at = new Vector3();
  const smooth = new Smooth();

  const phases = $derived(phasesAt(slider));
  /** High above the ground the sky is dark. */
  let dark = $state(false);
  const night = $derived(phases.glass > 0.5 || dark);
  const texts = $derived(thing.texts);
  const card = $derived.by(() => {
    if (riding) return null;
    if (part) return { title: texts.parts[part].name, kid: texts.parts[part].kid, adult: texts.parts[part].adult };
    if (asked) return { title: `Was passiert, wenn ${texts.experiment.question}?`, kid: texts.experiment.kid, adult: texts.experiment.adult };
    return null;
  });

  function open(value: number): void {
    slider = value;
    stage?.setPhases(phasesAt(value));
  }

  function glideTo(target: number): void {
    cancelAnimationFrame(glide);
    const from = slider;
    const begin = performance.now();
    const duration = 500 + Math.abs(target - from) * 1500;
    const tick = (now: number): void => {
      const t = Math.min(1, (now - begin) / duration);
      open(from + (target - from) * t * t * (3 - 2 * t));
      if (t < 1) glide = requestAnimationFrame(tick);
    };
    glide = requestAnimationFrame(tick);
  }

  function drag(value: number): void {
    cancelAnimationFrame(glide);
    open(value);
  }

  function select(next: string | null, object?: Object3D, index?: number): void {
    if (model?.sound) speaker.wake();
    // Playing it is enough: nobody wants to hear the name of a key with every tone.
    if (next && model?.tap?.(next, object, index)) {
      // An open card goes on pointing at its own part.
      if (part) stage?.select(part);
      return void stage?.touchModel();
    }
    part = next && texts.parts[next] ? next : null;
    if (part) {
      asked = false;
      speak(`${texts.parts[part].name}. ${texts.parts[part].kid}`);
    }
    stage?.select(part);
  }

  function closeCard(): void {
    part = null;
    asked = false;
    stage?.select(null);
    hush();
  }

  function setRunning(on: boolean): void {
    running = on;
    // The controls go away, perhaps under a finger that still holds one.
    if (!on) for (const control of thing.controls) if (control.kind === 'lever' || control.kind === 'turn') model?.input(control.id, control.kind === 'lever' ? 0 : Number.NaN);
    if (on && model?.musical) speaker.wake();
    model?.setRunning(on);
    stage?.touchModel();
  }

  function setExperiment(on: boolean): void {
    experiment = on;
    if (on && model?.sound) speaker.wake();
    model?.setExperiment(on);
    part = null;
    stage?.select(null);
    asked = on;
    if (on) {
      if (!running) setRunning(true);
      speak(`Was passiert, wenn ${texts.experiment.question}? ${texts.experiment.kid}`);
    } else hush();
    stage?.touchModel();
  }

  function startRide(): void {
    if (!stage || !model) return;
    closeCard();
    if (experiment) setExperiment(false);
    runningBefore = running;
    setRunning(false);
    sliderBefore = slider;
    riding = true;
    ridePlaying = true;
    glideTo(MARKS.glass);
    ride = new Ride(texts.stations, (index, aloud) => {
      station = index;
      if (aloud) speak(texts.stations[index].text);
    });
    model.ride(0);
    showRide();
  }

  /** `dt`: the drop moved by itself. Without it somebody has put it there. */
  function showRide(dt?: number): void {
    if (!ride || !stage || !model) return;
    rideAt = ride.s;
    ridePlaying = ride.playing;
    model.ride(ride.s);
    dark = false;
    const narrow = canvas.clientWidth < canvas.clientHeight ? 1.5 : 1;
    const [x, y, z] = ride.view();
    model.pathAt(ride.s, at);
    if (dt === undefined) smooth.reset();
    smooth.apply(at, dt ?? 0);
    stage.follow(at, [x * narrow, y * narrow, z * narrow], Math.min(model.home.size[1] * 0.012, Math.hypot(x, y, z) * 0.035));
    stage.touchModel();
  }

  function stopRide(): void {
    if (!riding) return;
    riding = false;
    ride = null;
    hush();
    model?.ride(null);
    stage?.stopFollowing();
    glideTo(sliderBefore);
    setRunning(runningBefore);
  }

  function keep(): void {
    const next: Record<string, number> = {};
    for (const control of thing.controls) if (control.kind === 'slide' || control.kind === 'turn') next[control.id] = model?.value(control.id) ?? 0;
    standing = next;
  }

  function work(control: string, value: number): void {
    if (model?.sound) speaker.wake();
    model?.input(control, value);
    // A machine at rest reports nothing, but its knob has moved.
    keep();
    stage?.touchModel();
  }

  function drawPointer(): void {
    const card = document.querySelector('.card-place .card');
    const spot = part ? stage?.anchorOnScreen() : null;
    if (!spot || !card) {
      pointer = '';
      return;
    }
    const box = card.getBoundingClientRect();
    const below = box.top > canvas.clientHeight * 0.45;
    const x = below ? Math.min(box.right - 24, Math.max(box.left + 24, spot.x)) : box.left;
    const y = below ? box.top : box.top + 40;
    const inside = spot.x > box.left - 10 && spot.x < box.right + 10 && spot.y > box.top - 10 && spot.y < box.bottom + 10;
    pointer = inside ? '' : below ? `M${spot.x} ${spot.y}L${x} ${y}` : `M${spot.x} ${spot.y}L${Math.min(x - 30, spot.x + (x - spot.x) * 0.5)} ${y}L${x} ${y}`;
  }

  function layout(): void {
    if (!stage || !canvas) return;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const phone = w <= 760 || h <= 640;
    const narrow = phone && h >= w;
    // On a phone the thing gets all the room that is left, also beside the text of the experiment.
    const dock = running && !riding;
    const text = asked && !full;
    stage.setMargins(
      narrow
        ? { top: (full ? 14 : 64) + (text ? cardHigh : 0), right: 12, bottom: (full ? 14 : 122) + (dock ? dockHigh + 8 : 0), left: 12 }
        : phone
          ? { top: 12, right: Math.max(14, dock ? dockWide + 18 : 0, text ? cardWide + 18 : 0), bottom: full ? 12 : 64, left: full ? 14 : 68 }
          : { top: 30, right: 190, bottom: 118, left: 128 },
    );
  }

  $effect(() => {
    void [running, riding, asked, full, dockWide, dockHigh, cardWide, cardHigh];
    layout();
  });

  function setFull(on: boolean): void {
    full = on;
    // The bars of the browser go as well, where it can do that. An iPhone cannot.
    if (on) void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }

  onMount(() => {
    let gone = false;
    const observer = new ResizeObserver(layout);
    void (async () => {
      try {
        const { create } = await thing.load();
        if (gone) return;
        stage = new Stage(canvas);
        layout();
        model = create(new Kit());
        stage.show(model);
        stage.onPick = select;
        stage.onFrame = drawPointer;
        stage.onTick = (dt) => {
          if (ride) {
            if (ride.step(slow ? dt * 0.4 : dt) || !smooth.settled) showRide(dt);
            else if (ridePlaying !== ride.playing) ridePlaying = ride.playing;
            // The drop waits while its sentence is read; the thing around it may go on.
            return model!.step(slow ? dt * 0.4 : dt);
          }
          const moved = model!.step(slow ? dt * 0.2 : dt);
          if (model!.sound) speaker.play(model!.sound());
          if (moved) {
            keep();
            dark = (model!.around?.().dark ?? 0) > 0.5;
          }
          return moved;
        };
        observer.observe(canvas);
        keep();
        ready = true;
        // For tests and screenshots.
        Object.assign(window, { machine: { stage, model, open, setRunning, setExperiment, startRide, stopRide, select, ride: () => ride, showRide, speaker } });
      } catch (error) {
        console.error(error);
        failed = true;
      }
    })();
    return () => {
      gone = true;
      if (full) setFull(false);
      cancelAnimationFrame(glide);
      observer.disconnect();
      hush();
      speaker.close();
      stage?.dispose();
    };
  });
</script>

<!-- The back button of the phone ends it too. -->
<svelte:document onfullscreenchange={() => { if (!document.fullscreenElement) full = false; }} />

<!-- The camera listens on the whole page. A finger on a control must not be taken for the one that turns the thing. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class={['machine', night && 'night', riding && 'riding', full && 'full']} data-ready={ready} onpointermove={(e) => e.target !== canvas && e.stopPropagation()}>
  <canvas bind:this={canvas} aria-label="{thing.name} in 3D. Mit einem Finger drehen, mit zwei Fingern größer machen."></canvas>
  {#if pointer}
    <svg class="pointer" aria-hidden="true"><path d={pointer} /></svg>
  {/if}

  {#if failed}
    <p class="notice surface">Das 3D-Bild lässt sich auf diesem Gerät nicht zeigen. Bitte die Seite neu laden oder einen aktuellen Browser verwenden.</p>
  {/if}

  <nav class="corner">
    <RoundButton icon="shelf" label="Regal" onclick={onback} />
    {#if !riding}<RoundButton icon="home" label="Ganz sehen" onclick={() => stage?.goHome()} />{/if}
    <div class="whole"><RoundButton icon={full ? 'shrink' : 'grow'} label={full ? 'Knöpfe zeigen' : 'Nur das Bild'} onclick={() => setFull(!full)} /></div>
  </nav>

  {#if card}
    <div class="card-place" bind:clientWidth={cardWide} bind:clientHeight={cardHigh}>
      <PartCard {...card} {more} onmore={(on) => (more = on)} onspeak={() => speak(`${card.title}. ${card.kid}`)} onclose={closeCard} />
    </div>
  {/if}

  {#if riding}
    <div class="caption surface" aria-live="polite">
      <h1>{texts.stations[station].title}</h1>
      <p>{texts.stations[station].text}</p>
    </div>
    <div class="slider">
      <RideBar
        stations={texts.stations}
        s={rideAt}
        playing={ridePlaying}
        onscrub={(s) => {
          ride?.scrub(s);
          hush();
          showRide();
        }}
        ontoggle={() => {
          ride?.toggle();
          showRide();
        }}
        onclose={stopRide}
      />
    </div>
  {:else}
    <div class="actions">
      <RoundButton icon="run" label="Anmachen" toggle on={running} onclick={() => setRunning(!running)} />
      <RoundButton icon="follow" label="Verfolgen" onclick={startRide} />
      <RoundButton icon="what" label="Was passiert, wenn?" toggle on={experiment} onclick={() => setExperiment(!experiment)} />
    </div>
    <div class="slider" style:--dock="{running ? dockWide : 0}px">
      <OpenSlider value={slider} onchange={drag} onglide={glideTo} />
    </div>
    {#if running}
      <div class="dock" bind:clientWidth={dockWide} bind:clientHeight={dockHigh}><div class="slow"><RoundButton icon="snail" label="Langsam" toggle on={slow} onclick={() => (slow = !slow)} /></div>
      <div class={['controls', { wide: thing.controls.length > 2 && thing.controls.some((c) => c.kind === 'turn'), many: thing.controls.length > 3 }]}>
        {#each thing.controls as control (control.id)}
          {#if control.kind === 'lever'}
            <Lever label={control.label} icon={control.icon} oninput={(v) => work(control.id, v)} />
          {:else if control.kind === 'push'}
            <Push label={control.label} icon={control.icon} oninput={(v) => work(control.id, v)} />
          {:else if control.kind === 'slide'}
            <Slide label={control.label} icon={control.icon} value={standing[control.id] ?? 0} oninput={(v) => work(control.id, v)} />
          {:else}
            <Turn label={control.label} icon={control.icon} value={standing[control.id] ?? 0} oninput={(v) => work(control.id, v)} />
          {/if}
        {/each}
      </div></div>
    {/if}
  {/if}
</div>

<style>
  .machine {
    position: fixed;
    inset: 0;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
  .pointer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.6;
  }
  .corner,
  .actions,
  .slider,
  .dock,
  .card-place,
  .caption {
    position: absolute;
  }
  .corner {
    left: max(12px, env(safe-area-inset-left));
    top: max(16px, env(safe-area-inset-top));
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .actions {
    left: max(12px, env(safe-area-inset-left));
    bottom: max(18px, env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .slider {
    left: 132px;
    right: 300px;
    max-width: 640px;
    margin: 0 auto;
    bottom: max(22px, env(safe-area-inset-bottom));
  }
  .riding .slider {
    left: 24px;
    right: 24px;
    max-width: 860px;
  }
  .dock {
    right: max(16px, env(safe-area-inset-right));
    bottom: max(18px, env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 18px;
    pointer-events: none;
  }
  .dock > * {
    pointer-events: auto;
  }
  .controls {
    display: flex;
    flex-wrap: wrap-reverse;
    justify-content: flex-end;
    align-items: flex-end;
    gap: 12px;
    max-width: 268px;
  }
  /* Knob and button side by side, or the column would reach into the text card. */
  .controls.wide {
    max-width: 340px;
  }
  /* Four controls: two rows of two. */
  .controls.many {
    max-width: 390px;
  }
  .card-place {
    right: max(18px, env(safe-area-inset-right));
    top: max(18px, env(safe-area-inset-top));
    max-width: calc(100% - 36px);
  }
  .caption {
    left: 50%;
    top: max(20px, env(safe-area-inset-top));
    width: min(560px, calc(100% - 260px));
    transform: translateX(-50%);
    padding: 14px 24px 18px;
    border-radius: 20px;
    text-align: center;
  }
  .caption h1 {
    font-size: 24px;
    font-weight: 600;
  }
  .caption p {
    font-size: 19px;
  }
  .notice {
    position: absolute;
    left: 50%;
    top: 40%;
    width: min(420px, 90%);
    transform: translateX(-50%);
    padding: 20px;
    border-radius: 20px;
  }

  .whole {
    display: none;
  }

  /* Phones: small controls, so the thing is what one sees. */
  @media (max-height: 640px), (max-width: 760px) {
    .whole {
      display: block;
    }
    .corner {
      left: max(8px, env(safe-area-inset-left));
      top: max(8px, env(safe-area-inset-top));
      flex-direction: row;
      gap: 8px;
    }
    .controls {
      gap: 8px;
      max-width: none;
    }
    .controls.wide {
      max-width: none;
    }
    .controls.many {
      --rail: 150px;
      max-width: 310px;
    }
    .caption {
      padding: 6px 14px 8px;
      border-radius: 14px;
    }
    .caption h1 {
      font-size: 17px;
    }
    .caption p {
      font-size: 15px;
      line-height: 1.3;
    }
    /* The picture alone. The button that brings everything back stays in its place, and so do the controls of a running thing. */
    .full .pointer,
    .full .actions,
    .full .slider,
    .full .slow,
    .full .card-place,
    .full .caption {
      display: none;
    }
    .full .corner > :global(:not(.whole)) {
      visibility: hidden;
    }
    .full .whole {
      opacity: 0.6;
    }
  }

  /* Phones held sideways */
  @media (max-height: 640px) and (orientation: landscape), (max-width: 760px) and (orientation: landscape) {
    .actions {
      left: max(8px, env(safe-area-inset-left));
      bottom: 8px;
      gap: 6px;
    }
    .slider {
      left: calc(max(8px, env(safe-area-inset-left)) + 60px);
      right: calc(max(8px, env(safe-area-inset-right)) + var(--dock, 0px) + 12px);
      bottom: 8px;
    }
    .riding .slider {
      bottom: 8px;
    }
    .dock {
      right: max(8px, env(safe-area-inset-right));
      bottom: 6px;
      flex-direction: row;
      gap: 8px;
    }
    .card-place {
      right: max(8px, env(safe-area-inset-right));
      top: 8px;
      /* Four controls may reach up to it. Then one reads first and closes it. */
      z-index: 1;
    }
    .caption {
      top: 8px;
      width: min(460px, calc(100% - 240px));
    }
  }

  /* Phones held upright: everything stacks along the lower edge. */
  @media (max-height: 640px) and (orientation: portrait), (max-width: 760px) and (orientation: portrait) {
    .actions {
      left: 0;
      right: 0;
      bottom: max(8px, env(safe-area-inset-bottom));
      flex-direction: row;
      justify-content: center;
      gap: 20px;
    }
    .slider,
    .riding .slider {
      left: 10px;
      right: 10px;
      bottom: calc(max(8px, env(safe-area-inset-bottom)) + 56px);
    }
    .riding .slider {
      bottom: max(10px, env(safe-area-inset-bottom));
    }
    .dock {
      left: 8px;
      right: 8px;
      bottom: calc(max(8px, env(safe-area-inset-bottom)) + 112px);
      flex-direction: row;
      justify-content: space-between;
      gap: 6px;
    }
    .full .dock {
      bottom: max(10px, env(safe-area-inset-bottom));
      justify-content: center;
    }
    .card-place {
      left: 8px;
      right: 8px;
      top: calc(max(8px, env(safe-area-inset-top)) + 54px);
      max-width: none;
      display: flex;
      justify-content: flex-end;
    }
    .caption {
      top: calc(max(8px, env(safe-area-inset-top)) + 54px);
      width: calc(100% - 20px);
    }
  }
</style>
