<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    icon: string;
    label: string;
    on?: boolean;
    /** Set for buttons that switch something on and off. */
    toggle?: boolean;
    onclick: () => void;
  }
  let { icon, label, on = false, toggle = false, onclick }: Props = $props();
</script>

<button class={['button', on && 'on']} aria-pressed={toggle ? on : undefined} {onclick}>
  <span class="disc surface"><Icon name={icon} /></span>
  <span class="label">{label}</span>
</button>

<style>
  .button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    width: 104px;
    font-size: 15px;
    line-height: 1.12;
    text-align: center;
    color: var(--ink);
  }
  .disc {
    display: grid;
    place-items: center;
    width: 76px;
    height: 76px;
    border-radius: 50%;
  }
  .on .disc {
    background: var(--on);
    border-color: var(--on);
    color: var(--on-ink);
  }
  .button:active .disc {
    transform: scale(0.95);
  }
  @media (max-height: 640px), (max-width: 760px) {
    .button {
      width: 84px;
      font-size: 13px;
    }
    .disc {
      width: 60px;
      height: 60px;
    }
    .disc :global(svg) {
      width: 34px;
      height: 34px;
    }
  }
</style>
