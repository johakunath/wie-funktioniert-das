import { isMuted } from './speech';
import type { Sound } from './types';

/** What a thing can be heard doing. Only ever starts after a tap, and stops by itself when nobody keeps it going. */
export class Speaker {
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly voices = new Map<number, { tone: OscillatorNode; level: GainNode }>();
  private wind: GainNode | null = null;
  private knocks: number | null = null;
  private noise: AudioBuffer | null = null;
  /** For tests: listens to what comes out. */
  ear: AnalyserNode | null = null;

  /** Browsers only let sound start from a tap. */
  wake(): void {
    if (isMuted() || typeof AudioContext === 'undefined') return;
    if (!this.context) {
      const context = new AudioContext();
      // A horn is not a pure tone: many overtones, the bell lets the middle ones out best.
      const bell = new BiquadFilterNode(context, { type: 'peaking', frequency: 1300, gain: 7, Q: 0.8 });
      const soft = new BiquadFilterNode(context, { type: 'lowpass', frequency: 3200, Q: 0.4 });
      this.out = new GainNode(context, { gain: 0.09 });
      this.ear = new AnalyserNode(context, { fftSize: 16384 });
      this.out.connect(bell).connect(soft).connect(this.ear).connect(context.destination);
      this.context = context;
      const noise = new AudioBuffer({ length: context.sampleRate * 2, sampleRate: context.sampleRate });
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = noise;
      const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
      const thin = new BiquadFilterNode(context, { type: 'highpass', frequency: 1800 });
      this.wind = new GainNode(context, { gain: 0 });
      source.connect(thin).connect(this.wind).connect(this.out);
      source.start();
    }
    void this.context.resume();
  }

  play({ tones, hiss, knock }: Sound): void {
    if (!this.context || !this.out) return;
    const quiet = isMuted();
    for (const { hz, power } of tones) {
      let voice = this.voices.get(hz);
      if (!voice) {
        if (power <= 0) continue;
        voice = { tone: new OscillatorNode(this.context, { type: 'sawtooth', frequency: hz }), level: new GainNode(this.context, { gain: 0 }) };
        voice.tone.connect(voice.level).connect(this.out);
        voice.tone.start();
        this.voices.set(hz, voice);
      }
      this.set(voice.level.gain, quiet ? 0 : power * power);
    }
    if (this.wind) this.set(this.wind.gain, quiet ? 0 : hiss * 0.5);
    if (knock) {
      if (this.knocks !== null && knock.count !== this.knocks && knock.power > 0 && !quiet) this.hit(knock.hz, knock.power);
      this.knocks = knock.count;
    }
  }

  /** Metal on metal: a short crack and a hum that dies away at once. */
  private hit(hz: number, power: number): void {
    const { context, noise, ear } = this;
    if (!context || !noise || !ear) return;
    const now = context.currentTime;
    const level = new GainNode(context, { gain: 0 });
    level.gain.setValueAtTime(power * 0.5, now);
    level.gain.exponentialRampToValueAtTime(0.0005, now + 0.07);
    const crack = new AudioBufferSourceNode(context, { buffer: noise });
    const band = new BiquadFilterNode(context, { type: 'bandpass', frequency: hz, Q: 3 });
    const body = new OscillatorNode(context, { type: 'triangle', frequency: hz * 0.42 });
    const low = new GainNode(context, { gain: 0.35 });
    crack.connect(band).connect(level);
    body.connect(low).connect(level);
    level.connect(ear);
    crack.start(now, Math.random());
    body.start(now);
    crack.stop(now + 0.08);
    body.stop(now + 0.08);
  }

  /** Follow the machine, and fall silent when the next picture does not come (another tab, a closed lid). */
  private set(level: AudioParam, value: number): void {
    const now = this.context!.currentTime;
    level.cancelScheduledValues(now);
    level.setTargetAtTime(value, now, 0.012);
    if (value > 0) level.setTargetAtTime(0, now + 0.35, 0.03);
  }

  close(): void {
    void this.context?.close();
    this.context = this.out = this.wind = this.ear = this.noise = null;
    this.knocks = null;
    this.voices.clear();
  }
}
