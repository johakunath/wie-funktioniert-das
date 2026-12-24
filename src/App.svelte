<script lang="ts">
  import { setMuted } from './engine/speech';
  import { THINGS } from './things';
  import Machine from './ui/Machine.svelte';
  import Shelf from './ui/Shelf.svelte';

  const fromAddress = (): string | null => {
    const id = decodeURIComponent(location.hash.slice(1));
    return THINGS.some((thing) => thing.id === id) ? id : null;
  };
  const remembered = (): boolean => {
    try {
      return localStorage.getItem('stumm') === '1';
    } catch {
      return false;
    }
  };

  let open = $state(fromAddress());
  let muted = $state(remembered());
  const thing = $derived(THINGS.find((t) => t.id === open));

  $effect(() => {
    setMuted(muted);
    try {
      localStorage.setItem('stumm', muted ? '1' : '0');
    } catch {
      // Private browsing: the choice just lasts until the page closes.
    }
  });

  function back(): void {
    if (history.state?.fromShelf) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search);
      open = null;
    }
  }
  function show(id: string): void {
    history.pushState({ fromShelf: true }, '', `#${id}`);
    open = id;
  }
</script>

<svelte:window onpopstate={() => (open = fromAddress())} onhashchange={() => (open = fromAddress())} />

{#if thing}
  {#key thing.id}
    <Machine {thing} onback={back} />
  {/key}
{:else}
  <Shelf things={THINGS} {muted} onmute={(on) => (muted = on)} onopen={show} />
{/if}
