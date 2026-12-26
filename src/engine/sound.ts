import { isMuted } from './speech';
import type { Sound } from './types';

/** What a thing can be heard doing. Only ever starts after a tap, and stops by itself when nobody keeps it going. */
export class Speaker {
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly voices = new Map<number, { tone: OscillatorNode; level: GainNode }>();
  private wind: GainNode | null = null;
  private knocks: number | null = null;
  private readonly struck = new Map<string, { count: number; level: GainNode | null }>();
  /** Many strings at once must not crackle. */
  private chord: DynamicsCompressorNode | null = null;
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
      this.chord = new DynamicsCompressorNode(context, { threshold: -14, ratio: 8, attack: 0.002, release: 0.2 });
      this.chord.connect(this.ear);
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

  play({ tones, hiss, knock, strings, tongues, bells }: Sound): void {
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
    for (const [list, kind] of [[strings, 'string'], [tongues, 'tongue'], [bells, 'bell']] as const) list?.forEach(({ hz, count, power, level }, i) => {
      // A piano only names the strings that were played, so there the place in the list changes. A comb has two tongues with the same pitch.
      const name = kind === 'string' ? `string ${hz}` : `${kind} ${i}`;
      const string = this.struck.get(name) ?? { count: 0, level: null };
      this.struck.set(name, string);
      if (count !== string.count) {
        string.count = count;
        string.level?.gain.setTargetAtTime(0, this.context!.currentTime, 0.01);
        string.level = quiet || level < 0.02 ? null : { string: this.strike, tongue: this.pluck, bell: this.ring }[kind].call(this, hz, power);
      } else if (string.level) this.set(string.level.gain, quiet ? 0 : level);
    });
    if (knock) {
      if (this.knocks !== null && knock.count !== this.knocks && knock.power > 0 && !quiet) this.hit(knock.hz, knock.power);
      this.knocks = knock.count;
    }
  }

  /** A struck string: overtones that die away the quicker the higher they are. A soft blow has fewer of them. */
  private strike(hz: number, power: number): GainNode {
    const context = this.context!;
    const now = context.currentTime;
    const level = new GainNode(context, { gain: 1 });
    level.connect(this.chord!);
    const long = 1.7 * Math.sqrt(262 / hz);
    for (let k = 1; k <= 7 && k * hz < 9000; k++) {
      const tone = new OscillatorNode(context, { type: 'sine', frequency: hz * k * Math.sqrt(1 + 0.0004 * k * k) });
      const gain = new GainNode(context, { gain: 0 });
      const loud = (0.2 * power * Math.abs(Math.sin((k * Math.PI) / 8)) * Math.exp(-(k - 1) * (0.75 - 0.4 * power))) / Math.sin(Math.PI / 8) / k;
      gain.gain.setTargetAtTime(loud, now, 0.0015);
      const fades = long / (1 + 0.45 * (k - 1));
      gain.gain.setTargetAtTime(0, now + 0.008, fades);
      tone.connect(gain).connect(level);
      tone.start(now);
      tone.stop(now + fades * 6);
    }
    return level;
  }

  /** A steel tongue that is let go: nearly a pure tone, its overtones do not fit it and die away at once. */
  private pluck(hz: number, power: number): GainNode {
    const context = this.context!;
    const now = context.currentTime;
    const level = new GainNode(context, { gain: 1 });
    level.connect(this.chord!);
    const long = 0.9 * Math.sqrt(523 / hz);
    for (const [ratio, loud, fades] of [[1, 0.2, long], [2, 0.03, long * 0.5], [6.27, 0.035, 0.09], [17.5, 0.012, 0.03]]) {
      if (hz * ratio > 14000) continue;
      const tone = new OscillatorNode(context, { type: 'sine', frequency: hz * ratio });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setTargetAtTime(loud * power, now, 0.001);
      gain.gain.setTargetAtTime(0, now + 0.006, fades);
      tone.connect(gain).connect(level);
      tone.start(now);
      tone.stop(now + fades * 6 + 0.05);
    }
    return level;
  }

  /** A bell of thin metal: high overtones that do not fit each other. Each tone is there twice, a little apart, and that makes it quaver. */
  private ring(hz: number, power: number): GainNode {
    const context = this.context!;
    const now = context.currentTime;
    const level = new GainNode(context, { gain: 1 });
    level.connect(this.chord!);
    for (const [ratio, loud, fades] of [[1, 0.11, 1.1], [1.004, 0.07, 1.1], [2.62, 0.07, 0.45], [2.635, 0.04, 0.45], [4.75, 0.03, 0.16]]) {
      if (hz * ratio > 14000) continue;
      const tone = new OscillatorNode(context, { type: 'sine', frequency: hz * ratio });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setTargetAtTime(loud * power, now, 0.001);
      gain.gain.setTargetAtTime(0, now + 0.006, fades);
      tone.connect(gain).connect(level);
      tone.start(now);
      tone.stop(now + fades * 6);
    }
    return level;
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
    this.context = this.out = this.wind = this.ear = this.chord = this.noise = null;
    this.knocks = null;
    this.voices.clear();
    this.struck.clear();
  }
}
