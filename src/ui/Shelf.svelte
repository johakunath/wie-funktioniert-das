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

  // Free places show that there is room for the next question.
  const PER_BOARD = 3;
  const boards = $derived.by(() => {
    const count = Math.max(2, Math.ceil((things.length + 1) / PER_BOARD));
    return Array.from({ length: count }, (_, b) => Array.from({ length: PER_BOARD }, (_, i) => things[b * PER_BOARD + i] ?? null));
  });
</script>

<main class="shelf">
  <header>
    <h1>Wie funktioniert das?</h1>
    <button class="tool" aria-pressed={muted} aria-label={muted ? 'Vorlesen einschalten' : 'Vorlesen ausschalten'} onclick={() => onmute(!muted)}><Icon name={muted ? 'mute' : 'say'} size={34} /></button>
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
              <button class="thing" onclick={() => { speak(thing.question); onopen(thing.id); }}>
                <img src="./things/{thing.id}.webp" alt="" draggable="false" />
                <span class="plinth"></span>
                <span class="name">{thing.name}</span>
              </button>
            {:else}
              <span class="plinth"></span>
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
    background: linear-gradient(#dce1e2, #ccd3d5);
  }
  header {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: max(18px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right)) 0 max(32px, env(safe-area-inset-left));
  }
  h1 {
    flex: 1;
    font-size: 26px;
    font-weight: 600;
  }
  .tool {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    color: var(--ink-2);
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
    gap: 26px;
    padding: 10px 0 40px;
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
  /* The board itself: top face, front edge, and the shadow it throws on the wall. */
  .board::before,
  .board::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
  }
  .board::before {
    bottom: 0;
    height: 44px;
    background: linear-gradient(#eef1f1 0 30px, #c3cacc 30px 33px, #d5dbdc 33px);
    box-shadow: 0 22px 26px -10px rgba(40, 54, 60, 0.38);
  }
  .board::after {
    display: none;
  }
  .place {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    height: 100%;
  }
  .plinth {
    display: block;
    width: 84%;
    height: 17px;
    margin: 0 auto;
    border-radius: 4px;
    background: linear-gradient(#f8fafa 0 6px, #cfd6d8 6px);
    box-shadow: 0 5px 7px -3px rgba(40, 54, 60, 0.4);
  }
  .thing {
    width: 100%;
    color: #22292c;
  }
  .thing img {
    display: block;
    width: 100%;
    height: min(33vh, 25vw);
    object-fit: contain;
    object-position: bottom;
    margin-bottom: -5px;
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
    bottom: -29px;
    z-index: 2;
    font-size: 19px;
    font-weight: 600;
    line-height: 20px;
  }
  .board:has(.name)::before {
    height: 62px;
    bottom: -18px;
    background: linear-gradient(#eef1f1 0 30px, #c3cacc 30px 32px, #dfe4e5 32px);
  }
  @media (max-width: 760px) {
    h1 {
      font-size: 22px;
    }
    .boards {
      justify-content: flex-start;
      gap: 44px;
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
