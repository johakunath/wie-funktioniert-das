/** German speech from the browser. Only ever called from a tap. */
let voice: SpeechSynthesisVoice | null = null;
let muted = false;
let speaking = false;

const available = (): boolean => typeof speechSynthesis !== 'undefined';

function pickVoice(): void {
  const german = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('de'));
  voice = german.find((v) => v.localService && v.default) ?? german.find((v) => v.localService) ?? german[0] ?? null;
}

if (available()) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export function speak(text: string): void {
  if (!available() || muted) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'de-DE';
  if (voice) utterance.voice = voice;
  utterance.rate = 0.92;
  utterance.onstart = () => (speaking = true);
  utterance.onend = utterance.onerror = () => (speaking = false);
  speechSynthesis.speak(utterance);
}

export function hush(): void {
  speaking = false;
  if (available()) speechSynthesis.cancel();
}

export const isSpeaking = (): boolean => speaking;

export const isMuted = (): boolean => muted;

export function setMuted(on: boolean): void {
  muted = on;
  if (on) hush();
}
