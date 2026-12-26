<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    title: string;
    kid: string;
    adult?: string;
    more: boolean;
    onmore: (on: boolean) => void;
    onspeak: () => void;
    onclose: () => void;
  }
  let { title, kid, adult, more, onmore, onspeak, onclose }: Props = $props();
</script>

<aside class="card surface" aria-live="polite">
  <header>
    <h1 class={[title.length > 20 && 'long']}>{title}</h1>
    <button class="round say" aria-label="Vorlesen" onclick={onspeak}><Icon name="say" size={28} /></button>
    <button class="round" aria-label="Schließen" onclick={onclose}><Icon name="close" size={26} /></button>
  </header>
  <p>{kid}</p>
  {#if adult}
    {#if more}<p class="adult" id="adult">{adult}</p>{/if}
    <button class="more" aria-expanded={more} aria-controls="adult" onclick={() => onmore(!more)}>{more ? 'Weniger' : 'Mehr wissen'}</button>
  {/if}
</aside>

<style>
  .card {
    width: 344px;
    max-width: 100%;
    padding: 16px 14px 8px 20px;
    border-radius: 20px;
    -webkit-user-select: text;
    user-select: text;
  }
  header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
  }
  h1 {
    flex: 1;
    font-size: 25px;
    font-weight: 600;
    line-height: 1.1;
    hyphens: auto;
  }
  .long {
    font-size: 20px;
    line-height: 1.18;
  }
  p {
    padding-right: 8px;
    font-size: 18px;
  }
  .adult {
    max-height: 34vh;
    margin-top: 10px;
    overflow-y: auto;
    font-size: 16px;
    line-height: 1.45;
    color: var(--ink-2);
  }
  .round {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    color: var(--ink-2);
  }
  .say {
    background: var(--on);
    color: var(--on-ink);
  }
  .more {
    height: 46px;
    font-size: 16px;
    font-weight: 600;
    color: var(--ink-2);
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  @media (max-height: 640px), (max-width: 760px) {
    .card {
      width: 290px;
      padding: 8px 8px 4px 14px;
      border-radius: 16px;
    }
    header {
      gap: 2px;
      margin-bottom: 2px;
    }
    h1 {
      font-size: 19px;
    }
    .long {
      font-size: 16px;
    }
    p {
      font-size: 15px;
      line-height: 1.3;
    }
    .adult {
      font-size: 14px;
    }
    .round {
      width: 40px;
      height: 40px;
    }
    .round :global(svg) {
      width: 22px;
      height: 22px;
    }
    .more {
      height: 36px;
      font-size: 14px;
    }
  }
</style>
