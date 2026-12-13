let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext;
  if (!Ctx) return null;
  if (!context) context = new Ctx();
  if (context.state === "suspended") void context.resume();
  return context;
}

function tone(
  ctx: AudioContext,
  start: number,
  frequency: number,
  duration: number,
  volume: number,
  type: OscillatorType,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function clink(ctx: AudioContext, start: number): void {
  tone(ctx, start, 1680, 0.09, 0.16, "triangle");
  tone(ctx, start, 2460, 0.06, 0.05, "sine");

  const length = Math.floor(ctx.sampleRate * 0.025);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index++) {
    const fade = 1 - index / length;
    data[index] = (Math.random() * 2 - 1) * fade * fade;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 1400;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.14, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.04);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(start);
  noise.stop(start + 0.05);
}

function chime(ctx: AudioContext, start: number): void {
  [523.25, 659.25, 783.99].forEach((frequency, index) => {
    tone(ctx, start + index * 0.07, frequency, 0.32, 0.12, "sine");
  });
}

export function playCoinSound(kind: "move" | "complete"): void {
  const ctx = audio();
  if (!ctx) return;
  const start = ctx.currentTime;
  if (kind === "complete") chime(ctx, start);
  else clink(ctx, start);
}
