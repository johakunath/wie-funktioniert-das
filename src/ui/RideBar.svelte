<script lang="ts">
  import type { Station } from '../engine/types';
  import Icon from './Icon.svelte';

  interface Props {
    stations: Station[];
    s: number;
    playing: boolean;
    onscrub: (s: number) => void;
    ontoggle: () => void;
    onclose: () => void;
  }
  let { stations, s, playing, onscrub, ontoggle, onclose }: Props = $props();
  let rail: HTMLDivElement;

  function fromPointer(event: PointerEvent): void {
    const box = rail.getBoundingClientRect();
    onscrub(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)));
  }
  function down(event: PointerEvent): void {
    rail.setPointerCapture(event.pointerId);
    fromPointer(event);
  }
  function move(event: PointerEvent): void {
    if (rail.hasPointerCapture(event.pointerId)) fromPointer(event);
  }
  function key(event: KeyboardEvent): void {
    const step = { ArrowRight: 0.02, ArrowLeft: -0.02 }[event.key];
    if (!step) return;
    event.preventDefault();
    onscrub(Math.min(1, Math.max(0, s + step)));
  }
</script>

<div class="bar surface">
  <button class="round" aria-label={playing ? 'Anhalten' : 'Weiterfahren'} onclick={ontoggle}><Icon name={playing ? 'pause' : 'play'} size={34} /></button>
  <div
    class="rail"
    bind:this={rail}
    role="slider"
    tabindex="0"
    aria-label="Der Weg"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={Math.round(s * 100)}
    onpointerdown={down}
    onpointermove={move}
    onkeydown={key}
  >
    <div class="way"></div>
    {#each stations as station (station.at)}<i class={[s >= station.at - 0.004 && 'past']} style:left="{station.at * 100}%"></i>{/each}
    <svg class="drop" style:left="{s * 100}%" viewBox="0 0 40 48"><path d="M20 3c9 12 15 19 15 27a15 15 0 0 1-30 0C5 22 11 15 20 3z" /></svg>
  </div>
  <button class="round" aria-label="Zurück zur Maschine" onclick={onclose}><Icon name="close" size={32} /></button>
</div>

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 20px;
    width: 100%;
    height: 76px;
    padding: 0 12px;
    border-radius: 38px;
  }
  .round {
    flex: none;
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
  }
  .rail {
    position: relative;
    flex: 1;
    height: 72px;
    touch-action: none;
    cursor: pointer;
  }
  .way {
    position: absolute;
    left: 0;
    right: 0;
    top: 35px;
    border-top: 3px dotted var(--ink-2);
  }
  i {
    position: absolute;
    top: 28px;
    width: 16px;
    height: 16px;
    margin-left: -8px;
    border-radius: 50%;
    border: 2px solid var(--ink);
    background: var(--wall);
  }
  :global(.night) i {
    background: #16404b;
  }
  i.past {
    background: var(--ink);
  }
  .drop {
    position: absolute;
    top: 10px;
    width: 38px;
    height: 46px;
    margin-left: -19px;
    fill: #ffa62b;
    stroke: #fff;
    stroke-width: 2.5;
    pointer-events: none;
  }
  @media (max-height: 640px), (max-width: 760px) {
    .bar {
      gap: 14px;
      height: 48px;
      padding: 0 4px;
    }
    .round {
      width: 44px;
      height: 44px;
    }
    .round :global(svg) {
      width: 26px;
      height: 26px;
    }
    .rail {
      height: 48px;
    }
    .way {
      top: 23px;
    }
    i {
      top: 17px;
      width: 14px;
      height: 14px;
      margin-left: -7px;
    }
    .drop {
      top: 3px;
      width: 32px;
      height: 40px;
      margin-left: -16px;
    }
  }
</style>
