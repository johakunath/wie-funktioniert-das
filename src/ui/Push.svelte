<script lang="ts">
  import Icon from './Icon.svelte';
  let { label, icon, oninput }: { label: string; icon: string; oninput: (value: number) => void } = $props();
  // At once, and also while another finger holds a lever: a second finger never makes a click. The click is for the keyboard.
</script>

<button class="push" onpointerdown={(e) => e.button === 0 && oninput(1)} onclick={(e) => e.detail === 0 && oninput(1)}>
  <span class="cap"><Icon name={icon} size={64} /></span>
  <span>{label}</span>
</button>

<style>
  .push {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 7px;
    font-size: 16px;
  }
  .cap {
    display: grid;
    place-items: center;
    width: 128px;
    height: 128px;
    border-radius: 50%;
    background: var(--on);
    color: var(--on-ink);
    box-shadow: 0 0 0 7px var(--face), 0 10px 22px rgba(0, 0, 0, 0.22);
    transition: transform 0.1s;
  }
  .push:active .cap {
    transform: scale(0.93);
  }
  @media (max-height: 640px), (max-width: 760px) {
    .push {
      gap: 7px;
      min-width: 76px;
      font-size: 12px;
    }
    .cap {
      width: 66px;
      height: 66px;
      box-shadow: 0 0 0 4px var(--face), 0 6px 14px rgba(0, 0, 0, 0.22);
    }
    .cap :global(svg) {
      width: 38px;
      height: 38px;
    }
  }
</style>
