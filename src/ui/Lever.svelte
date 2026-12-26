<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    icon: string;
    oninput: (value: number) => void;
  }
  let { label, icon, oninput }: Props = $props();
  let value = $state(0);
  let slot: HTMLDivElement;

  function set(next: number): void {
    value = Math.min(1, Math.max(-1, next));
    oninput(value);
  }
  function fromPointer(event: PointerEvent): void {
    const box = slot.getBoundingClientRect();
    set(-((event.clientY - box.top) / box.height - 0.5) * 2.9);
  }
  function down(event: PointerEvent): void {
    slot.setPointerCapture(event.pointerId);
    fromPointer(event);
  }
  function move(event: PointerEvent): void {
    if (slot.hasPointerCapture(event.pointerId)) fromPointer(event);
  }
  function key(event: KeyboardEvent): void {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    set(event.type === 'keyup' ? 0 : event.key === 'ArrowUp' ? 1 : -1);
  }
</script>

<div class="lever">
  <div
    class="slot surface"
    bind:this={slot}
    role="slider"
    tabindex="0"
    aria-orientation="vertical"
    aria-label={label}
    aria-valuemin="-1"
    aria-valuemax="1"
    aria-valuenow={Number(value.toFixed(2))}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={() => set(0)}
    onpointercancel={() => set(0)}
    onkeydown={key}
    onkeyup={key}
  >
    <svg class="arrow" viewBox="0 0 30 16"><path d="M5 12 15 4l10 8" /></svg>
    <svg class="arrow down" viewBox="0 0 30 16"><path d="M5 4 15 12 25 4" /></svg>
    <span class={['knob', value !== 0 && 'held']} style:transform="translate(-50%, {-50 - value * 88}%)"><Icon name={icon} size={36} /></span>
  </div>
  <span class="label">{label}</span>
</div>

<style>
  .lever {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    font-size: 15px;
    line-height: 1.12;
  }
  .slot {
    position: relative;
    width: 76px;
    height: 204px;
    border-radius: 38px;
    touch-action: none;
    cursor: grab;
  }
  .arrow {
    position: absolute;
    left: 50%;
    top: 12px;
    width: 28px;
    margin-left: -14px;
    fill: none;
    stroke: var(--ink-2);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .down {
    top: auto;
    bottom: 12px;
  }
  .knob {
    position: absolute;
    left: 50%;
    top: 50%;
    display: grid;
    place-items: center;
    width: 62px;
    height: 62px;
    border-radius: 50%;
    background: var(--on);
    color: var(--on-ink);
    box-shadow: 0 3px 9px rgba(0, 0, 0, 0.3);
    transition: transform 0.16s cubic-bezier(0.2, 1.4, 0.5, 1);
    pointer-events: none;
  }
  .held {
    transition: none;
  }
  @media (max-height: 640px), (max-width: 760px) {
    .lever {
      gap: 3px;
      font-size: 12px;
    }
    .slot {
      width: 54px;
      height: 130px;
    }
    .arrow {
      width: 22px;
      margin-left: -11px;
    }
    .knob {
      width: 44px;
      height: 44px;
    }
    .knob :global(svg) {
      width: 28px;
      height: 28px;
    }
  }
</style>
