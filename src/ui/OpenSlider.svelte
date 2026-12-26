<script lang="ts">
  import { MARKS } from '../engine/opening';

  interface Props {
    value: number;
    onchange: (value: number) => void;
    /** A mark was tapped: glide there. */
    onglide: (value: number) => void;
  }
  let { value, onchange, onglide }: Props = $props();
  let rail: HTMLDivElement;

  function fromPointer(event: PointerEvent): void {
    const box = rail.getBoundingClientRect();
    onchange(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)));
  }
  function down(event: PointerEvent): void {
    rail.setPointerCapture(event.pointerId);
    fromPointer(event);
  }
  function move(event: PointerEvent): void {
    if (rail.hasPointerCapture(event.pointerId)) fromPointer(event);
  }
  function key(event: KeyboardEvent): void {
    const step = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 }[event.key];
    if (!step) return;
    event.preventDefault();
    onchange(Math.min(1, Math.max(0, value + step)));
  }
</script>

<div class="bar surface">
  <button class="mark" aria-label="Zu" onclick={() => onglide(MARKS.closed)}>
    <svg viewBox="0 0 48 40"><path class="solid" d="M8 12 24 4l16 8v16l-16 8-16-8z" /></svg>
  </button>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class="rail"
    bind:this={rail}
    role="slider"
    tabindex="0"
    aria-label="Aufmachen"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={Math.round(value * 100)}
    onpointerdown={down}
    onpointermove={move}
    onkeydown={key}
  >
    <div class="groove"><i style:width="{value * 100}%"></i></div>
    <span class="tick" style:left="{MARKS.glass * 100}%"></span>
    <span class="knob" style:left="{value * 100}%"></span>
  </div>
  <button class="mark" aria-label="Ganz auseinander" onclick={() => onglide(MARKS.apart)}>
    <svg viewBox="0 0 48 40"><path d="M9 9 24 2l15 7-15 7zM5 15l14 7v14L5 29zM43 15l-14 7v14l14-7z" /></svg>
  </button>
</div>

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 16px;
    width: 100%;
    height: 76px;
    padding: 0 16px;
    border-radius: 38px;
  }
  .mark {
    flex: none;
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
  }
  .mark svg {
    width: 44px;
    height: 37px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linejoin: round;
  }
  .solid {
    fill: currentColor;
  }
  .rail {
    position: relative;
    flex: 1;
    height: 72px;
    touch-action: none;
    cursor: pointer;
  }
  .groove {
    position: absolute;
    inset: 31px 0;
    border-radius: 5px;
    background: var(--track);
    overflow: hidden;
  }
  .groove i {
    display: block;
    height: 100%;
    background: var(--on);
  }
  .tick {
    position: absolute;
    top: 22px;
    width: 2px;
    height: 28px;
    margin-left: -1px;
    border-radius: 1px;
    background: var(--ink-2);
    opacity: 0.45;
  }
  .knob {
    position: absolute;
    top: 9px;
    width: 54px;
    height: 54px;
    margin-left: -27px;
    border-radius: 50%;
    background: var(--knob);
    border: 1px solid var(--line);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
    pointer-events: none;
  }
  @media (max-height: 640px), (max-width: 760px) {
    .bar {
      gap: 8px;
      height: 48px;
      padding: 0 8px;
    }
    .mark {
      width: 44px;
      height: 48px;
    }
    .mark svg {
      width: 32px;
      height: 27px;
    }
    .rail {
      height: 48px;
    }
    .groove {
      inset: 20px 0;
    }
    .tick {
      top: 12px;
      height: 24px;
    }
    .knob {
      top: 4px;
      width: 40px;
      height: 40px;
      margin-left: -20px;
    }
  }
</style>
