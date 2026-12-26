<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    icon: string;
    /** Turns, as the machine really stands. */
    value: number;
    oninput: (value: number) => void;
  }
  let { label, icon, value, oninput }: Props = $props();
  let disc: HTMLDivElement;
  let last = 0;
  /** Only the first finger turns. With two, every move would look like half a turn. */
  let finger: number | null = null;
  let wanted = 0;

  const angle = (event: PointerEvent): number => {
    const box = disc.getBoundingClientRect();
    return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) / (2 * Math.PI);
  };
  function down(event: PointerEvent): void {
    if (finger !== null) return;
    finger = event.pointerId;
    disc.setPointerCapture(event.pointerId);
    keyed = null;
    released = false;
    last = angle(event);
    wanted = value;
  }
  function move(event: PointerEvent): void {
    if (event.pointerId !== finger) return;
    const now = angle(event);
    let delta = now - last;
    if (delta > 0.5) delta -= 1;
    if (delta < -0.5) delta += 1;
    last = now;
    wanted += delta;
    oninput(wanted);
    // Do not wind up a long way behind a locked key.
    wanted = Math.min(value + 0.12, Math.max(value - 0.12, wanted));
  }
  function lift(event: PointerEvent): void {
    if (event.pointerId !== finger) return;
    finger = null;
    up();
  }
  function up(): void {
    oninput(Number.NaN);
  }
  const STEPS: Record<string, number> = { ArrowRight: 0.05, ArrowLeft: -0.05 };
  /** Where an arrow key wants it. Once the key is up, it lets go as a finger does, but only when the machine has got there. */
  let keyed = $state<number | null>(null);
  let released = $state(false);
  function key(event: KeyboardEvent): void {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    released = false;
    keyed = value + step;
    oninput(keyed);
  }
  function keyUp(event: KeyboardEvent): void {
    if (STEPS[event.key]) released = true;
  }
  function letGo(): void {
    keyed = null;
    released = false;
    up();
  }
  $effect(() => {
    if (released && keyed !== null && Math.abs(value - keyed) < 0.005) letGo();
  });
  $effect(() => {
    if (!released) return;
    // It may be blocked and never get there.
    const late = setTimeout(letGo, 8000);
    return () => clearTimeout(late);
  });
</script>

<div class="turn">
  <div
    class="disc surface"
    bind:this={disc}
    role="slider"
    tabindex="0"
    aria-label={label}
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={Math.round(value * 100)}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={lift}
    onpointercancel={lift}
    onkeydown={key}
    onkeyup={keyUp}
  >
    <div class="hand" style:transform="rotate({value}turn)"><span class="knob"><span style:transform="rotate({-value}turn)"><Icon name={icon} size={34} /></span></span></div>
  </div>
  <span>{label}</span>
</div>

<style>
  .turn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    font-size: 15px;
  }
  .disc {
    position: relative;
    width: 168px;
    height: 168px;
    border-radius: 50%;
    touch-action: none;
    cursor: grab;
  }
  .disc::after {
    content: '';
    position: absolute;
    inset: 62px;
    border-radius: 50%;
    background: var(--track);
  }
  .hand {
    position: absolute;
    inset: 0;
  }
  .knob {
    position: absolute;
    left: 50%;
    top: 6px;
    display: grid;
    place-items: center;
    width: 58px;
    height: 58px;
    margin-left: -29px;
    border-radius: 50%;
    background: var(--on);
    color: var(--on-ink);
    box-shadow: 0 3px 9px rgba(0, 0, 0, 0.3);
    pointer-events: none;
  }
  @media (max-height: 640px), (max-width: 760px) {
    .turn {
      gap: 3px;
      font-size: 12px;
    }
    .disc {
      width: 108px;
      height: 108px;
    }
    .disc::after {
      inset: 42px;
    }
    .knob {
      top: 4px;
      width: 42px;
      height: 42px;
      margin-left: -21px;
    }
    .knob :global(svg) {
      width: 26px;
      height: 26px;
    }
  }
</style>
