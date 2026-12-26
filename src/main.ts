import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-800.css';
import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';

// After an update the old page may still be open while its files are already gone. Then load the new one, once.
window.addEventListener('vite:preloadError', () => {
  try {
    const last = Number(sessionStorage.getItem('neu') ?? 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem('neu', String(Date.now()));
  } catch {
    return; // Without a memory it could go round and round.
  }
  location.reload();
});

mount(App, { target: document.getElementById('app')! });
