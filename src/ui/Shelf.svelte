<script module lang="ts">
  /** Where the shelf stood when a thing was opened. */
  let stood = 0;
</script>

<script lang="ts">
  import { speak } from '../engine/speech';
  import type { Thing } from '../engine/types';
  import Icon from './Icon.svelte';

  interface Props {
    things: Thing[];
    muted: boolean;
    onmute: (on: boolean) => void;
    onopen: (id: string) => void;
  }
  let { things, muted, onmute, onopen }: Props = $props();
  let about = $state(false);
  let shelf: HTMLElement;

  /** The gear of the app icon stands for the o in the title. */
  const GEAR = 'M-7.64 -37.22L-5.68 -47.66L5.68 -47.66L7.64 -37.22L18.07 -33.43L26.28 -40.16L34.99 -32.86L29.78 -23.6L35.33 -13.99L45.95 -13.87L47.93 -2.68L37.99 1.06L36.06 11.99L44.12 18.91L38.44 28.75L28.42 25.23L19.91 32.37L21.64 42.84L10.96 46.73L5.55 37.59L-5.55 37.59L-10.96 46.73L-21.64 42.84L-19.91 32.37L-28.42 25.23L-38.44 28.75L-44.12 18.91L-36.06 11.99L-37.99 1.06L-47.93 -2.68L-45.95 -13.87L-35.33 -13.99L-29.78 -23.6L-34.99 -32.86L-26.28 -40.16L-18.07 -33.43ZM15 0A15 15 0 1 0 -15 0A15 15 0 1 0 15 0Z';
  const PER_BOARD = 3;
  const boards = $derived.by(() => {
    const count = Math.max(2, Math.ceil(things.length / PER_BOARD));
    return Array.from({ length: count }, (_, b) => Array.from({ length: PER_BOARD }, (_, i) => things[b * PER_BOARD + i] ?? null));
  });
</script>

<main class="shelf" bind:this={shelf} {@attach (shelf) => void (shelf.scrollTop = stood)}>
  <header>
    <h1 aria-label="Wie funktioniert das?">
      <span aria-hidden="true">Wie funkti<svg class="gear" viewBox="-48 -48 96 96"><clipPath id="gear"><path clip-rule="evenodd" d={GEAR} /></clipPath><g clip-path="url(#gear)"><path fill="#E5A62B" d="M-60-60H60V60H-60z" /><path fill="#FBE3AE" d="M0 0 19.35-77.62 64.72-47.02 79.81 5.58z" /><path fill="#D2261C" d="M0 0 19.35-77.62 32-74 12.8 2.8zM0 0 79.81 5.58 80.5-8 .9-13z" /></g></svg>niert das?</span>
    </h1>
    <button class="tool" aria-pressed={muted} aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'} onclick={() => onmute(!muted)}><Icon name={muted ? 'mute' : 'say'} size={34} /></button>
    <button class="tool" aria-label="Für Erwachsene" aria-expanded={about} onclick={() => (about = !about)}><Icon name="info" size={34} /></button>
  </header>

  {#if about}
    <section class="about surface">
      <h2>Für Erwachsene</h2>
      <p>Jedes Ding kann dasselbe: drehen, aufmachen, anmachen, verfolgen und „Was passiert, wenn ...?“. Antippen nennt den Namen und einen Satz, „Mehr wissen“ ist für dich.</p>
      <p>Rot heißt immer: Hier ist etwas aufgeschnitten. Es gibt keine Punkte, kein Quiz und keinen Ton, den niemand angetippt hat.</p>
      <p>Die Mechanik ist berechnet, nicht gemalt. Wo etwas vereinfacht ist, steht es im <a href="https://github.com/johakunath/wie-funktioniert-das" target="_blank" rel="noopener">Projekt auf GitHub</a>.</p>
      <button onclick={() => (about = false)}>Schließen</button>
    </section>
  {/if}

  <div class="boards">
    {#each boards as board, b (b)}
      <div class="board">
        {#each board as thing, i (i)}
          <div class="place">
            {#if thing}
              <button class="thing" onclick={() => { stood = shelf.scrollTop; speak(thing.question); onopen(thing.id); }}>
                <img src="./things/{thing.id}.webp" alt="" draggable="false" />
                <span class="name">{thing.name}</span>
              </button>
            {/if}
          </div>
        {/each}
      </div>
    {/each}
  </div>
</main>

<style>
  .shelf {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    color: #33291e;
    /* A wall in the morning: the sun falls through two window panes. It stays while the boards scroll. */
    background: linear-gradient(114deg, transparent 19.8%, var(--sun) 21%, var(--sun) 32.6%, transparent 33.8%, transparent 35.2%, var(--sun) 36.4%, var(--sun) 47.6%, transparent 48.8%) var(--wall);
    --wall: #efe7da;
    --sun: #fffbef;
  }
  header {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: max(18px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right)) 0 max(32px, env(safe-area-inset-left));
  }
  h1 {
    flex: 1;
    font-size: clamp(25px, 3.6vw, 46px);
    font-weight: 800;
    line-height: 1.2;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }
  .gear {
    width: 0.74em;
    height: 0.74em;
    margin: 0 0.035em;
    vertical-align: -0.08em;
  }
  .tool {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    color: #5b4c3a;
  }
  .about {
    position: absolute;
    z-index: 2;
    right: 22px;
    top: 82px;
    width: min(440px, calc(100% - 44px));
    padding: 20px 24px 10px;
    border-radius: 20px;
    background: #fff;
  }
  .about h2 {
    font-size: 21px;
  }
  .about p {
    margin-top: 8px;
  }
  .about a {
    color: inherit;
  }
  .about button {
    height: 48px;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .boards {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-evenly;
    gap: 46px;
    padding: 14px 0 64px;
  }
  .board {
    position: relative;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    align-items: end;
    gap: 3%;
    min-height: min(33vh, 25vw);
    padding: 0 4% 30px;
  }
  /* The board itself: top face, front edge with its grain and the name on it, and the shadow it throws on the wall. */
  .board::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: -20px;
    height: 52px;
    background:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1280' height='38' fill='none' stroke='%23a87c45' stroke-opacity='.34'%3E%3Cpath d='M0 3.0C200 1.0 420 6.0 640 3.0S1080 1.2 1280 3.0' stroke-width='0.6'/%3E%3Cpath d='M0 6.3C200 5.4 420 9.1 640 6.3S1080 4.6 1280 6.3' stroke-width='1.0'/%3E%3Cpath d='M0 9.6C200 9.8 420 12.2 640 9.6S1080 8.0 1280 9.6' stroke-width='1.4'/%3E%3Cpath d='M0 12.9C200 11.2 420 15.3 640 12.9S1080 11.5 1280 12.9' stroke-width='0.6'/%3E%3Cpath d='M0 16.2C200 15.6 420 18.4 640 16.2S1080 14.9 1280 16.2' stroke-width='1.0'/%3E%3Cpath d='M0 19.5C200 20.0 420 21.5 640 19.5S1080 18.3 1280 19.5' stroke-width='1.4'/%3E%3Cpath d='M0 22.8C200 21.4 420 24.6 640 22.8S1080 21.7 1280 22.8' stroke-width='0.6'/%3E%3Cpath d='M0 26.1C200 25.8 420 27.7 640 26.1S1080 25.1 1280 26.1' stroke-width='1.0'/%3E%3Cpath d='M0 29.4C200 30.2 420 30.8 640 29.4S1080 28.6 1280 29.4' stroke-width='1.4'/%3E%3Cpath d='M0 32.7C200 31.6 420 33.9 640 32.7S1080 32.0 1280 32.7' stroke-width='0.6'/%3E%3Cpath d='M0 36.0C200 36.0 420 37.0 640 36.0S1080 35.4 1280 36.0' stroke-width='1.0'/%3E%3C/svg%3E") 0 14px repeat-x,
      linear-gradient(#e9cfa3 0 13px, #b98f58 13px 14px, #d9b57f 14px 49px, #b48a55 49px);
    box-shadow: 0 20px 22px -9px rgba(80, 58, 30, 0.42);
  }
  .board:nth-child(even)::before {
    background-position:
      -470px 14px,
      0 0;
  }
  .place {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    height: 100%;
  }
  .thing {
    width: 100%;
    color: #3b2a16;
  }
  .thing img {
    /* A long touch would open the browser's menu for pictures. */
    pointer-events: none;
    display: block;
    width: 100%;
    height: min(33vh, 25vw);
    object-fit: contain;
    object-position: bottom;
    margin-bottom: -7px;
    position: relative;
    z-index: 1;
    transition: transform 0.18s;
    transform-origin: 50% 100%;
  }
  .thing:active img {
    transform: scale(1.03);
  }
  .name {
    position: absolute;
    left: 0;
    right: 0;
    bottom: -43px;
    z-index: 2;
    font-size: 19px;
    font-weight: 600;
    line-height: 20px;
  }
  @media (max-width: 760px) {
    .boards {
      justify-content: flex-start;
      padding-top: 30px;
    }
    .name {
      font-size: 15px;
    }
    .thing img {
      height: 27vw;
    }
  }
</style>
