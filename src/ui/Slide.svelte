<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    icon: string;
    /** Where the machine really is; the knob follows it, not the finger. */
    value: number;
    oninput: (value: number) => void;
  }
  let { label, icon, value, oninput }: Props = $props();
  let rail: HTMLDivElement;

  function fromPointer(event: PointerEvent): void {
    const box = rail.getBoundingClientRect();
    oninput(Math.min(1, Math.max(0, (event.clientX - box.left - 34) / (box.width - 68))));
  }
  function down(event: PointerEvent): void {
    rail.setPointerCapture(event.pointerId);
    fromPointer(event);
  }
  function move(event: PointerEvent): void {
    if (rail.hasPointerCapture(event.pointerId)) fromPointer(event);
  }
  function key(event: KeyboardEvent): void {
    const step = { ArrowRight: 0.1, ArrowLeft: -0.1 }[event.key];
    if (!step) return;
    event.preventDefault();
    oninput(Math.min(1, Math.max(0, value + step)));
  }
</script>

<div class="slide">
  <div
    class="rail surface"
    bind:this={rail}
    role="slider"
    tabindex="0"
    aria-label={label}
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={Math.round(value * 100)}
    onpointerdown={down}
    onpointermove={move}
    onkeydown={key}
  >
    <svg class="arrow" viewBox="0 0 16 30"><path d="M4 5l8 10-8 10" /></svg>
    <span class="knob" style:left="calc(34px + {value} * (100% - 68px))"><Icon name={icon} size={38} /></span>
  </div>
  <span>{label}</span>
</div>

<style>
  .slide {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    font-size: 15px;
  }
  .rail {
    position: relative;
    width: var(--rail, 232px);
    height: 76px;
    border-radius: 38px;
    touch-action: none;
    cursor: grab;
  }
  .arrow {
    position: absolute;
    right: 16px;
    top: 23px;
    height: 28px;
    fill: none;
    stroke: var(--ink-2);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .knob {
    position: absolute;
    top: 6px;
    display: grid;
    place-items: center;
    width: 62px;
    height: 62px;
    margin-left: -31px;
    border-radius: 50%;
    background: var(--on);
    color: var(--on-ink);
    box-shadow: 0 3px 9px rgba(0, 0, 0, 0.3);
    pointer-events: none;
  }
  @media (max-height: 640px), (max-width: 760px) {
    .slide {
      gap: 3px;
      font-size: 12px;
    }
    .rail {
      width: var(--rail, 154px);
      height: 54px;
    }
    .arrow {
      top: 15px;
      height: 24px;
    }
    .knob {
      top: 4px;
      width: 44px;
      height: 44px;
      margin-left: -22px;
    }
    .knob :global(svg) {
      width: 28px;
      height: 28px;
    }
  }
</style>
